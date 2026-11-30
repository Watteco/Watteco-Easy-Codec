import { BleClient } from '@capacitor-community/bluetooth-le';
import { computeOsaResp } from '@/utils/wattecoOsa';
import {
  OSA_ADMIN_SERVICE_UUID,
  OSA_CHALLENGE_CHAR_UUID,
  OSA_RESPONSE_CHAR_UUID,
  OSA_STATUS_CHAR_UUID,
} from '@/utils/BLE/characteristics';
import { findCharacteristicByUuid } from '@/utils/BLE/connection';
import { parseHexToUint8Array, toSpacedHex, toUint8ArrayFromBleValue } from '@/utils/BLE/blob';

export type OsaGattProfile = {
  serviceUuid: string;
  challengeUuid: string;
  responseUuid: string;
  statusUuid: string;
  checkExistingSession?: boolean;
};

export const ADMIN_OSA_GATT_PROFILE: OsaGattProfile = {
  serviceUuid: OSA_ADMIN_SERVICE_UUID,
  challengeUuid: OSA_CHALLENGE_CHAR_UUID,
  responseUuid: OSA_RESPONSE_CHAR_UUID,
  statusUuid: OSA_STATUS_CHAR_UUID,
};

export async function runOsaChallenge(
  deviceId: string,
  otaAppKeyHex: string,
  devEuiHex: string,
  onLog: (line: string) => void,
  logHandshake = false,
): Promise<boolean> {
  const otaAppKey = parseHexToUint8Array(otaAppKeyHex);
  const devEui = parseHexToUint8Array(devEuiHex);

  if (!otaAppKey || otaAppKey.length !== 16) {
    onLog('OSA failed: OTA AppKey must be exactly 16 bytes');
    return false;
  }
  if (!devEui || devEui.length !== 8) {
    onLog('OSA failed: DevEUI must be exactly 8 bytes');
    return false;
  }
  onLog(`[OSA] DevEUI used: ${toSpacedHex(devEui).replace(/ /g, '').toUpperCase()}`);

  const challengeChar = await findCharacteristicByUuid(
    deviceId,
    OSA_ADMIN_SERVICE_UUID,
    OSA_CHALLENGE_CHAR_UUID,
    onLog
  );
  const responseChar = await findCharacteristicByUuid(
    deviceId,
    OSA_ADMIN_SERVICE_UUID,
    OSA_RESPONSE_CHAR_UUID,
    onLog
  );
  const statusChar = await findCharacteristicByUuid(
    deviceId,
    OSA_ADMIN_SERVICE_UUID,
    OSA_STATUS_CHAR_UUID,
    onLog
  );

  if (!challengeChar) {
    onLog('OSA failed: challenge characteristic not found in admin service');
    return false;
  }
  if (!responseChar) {
    onLog('OSA failed: response characteristic not found in admin service');
    return false;
  }
  if (!statusChar) {
    onLog('OSA failed: status characteristic not found in admin service');
    return false;
  }

  try {
    const challengeRaw = await BleClient.read(deviceId, challengeChar.service, challengeChar.characteristic);
    const challenge = toUint8ArrayFromBleValue(challengeRaw);
    if (!challenge) {
      onLog('OSA failed: unable to decode challenge value');
      return false;
    }
    if (challenge.length !== 16) {
      onLog(`OSA failed: challenge must be 16 bytes (got ${challenge.length})`);
      return false;
    }

    if (logHandshake) onLog(`${new Date().toLocaleTimeString()} [READ OSA/CHALLENGE] ${toSpacedHex(challenge)}`);

    const response = computeOsaResp(otaAppKey, devEui, challenge);
    const data = new DataView(response.buffer, response.byteOffset, response.byteLength);

    if (responseChar.props.writeWithoutResponse) {
      await BleClient.writeWithoutResponse(deviceId, responseChar.service, responseChar.characteristic, data);
      if (logHandshake) onLog(`${new Date().toLocaleTimeString()} [WRITE-wo OSA/RESPONSE] ${toSpacedHex(response)}`);
    } else if (responseChar.props.write) {
      await BleClient.write(deviceId, responseChar.service, responseChar.characteristic, data);
      if (logHandshake) onLog(`${new Date().toLocaleTimeString()} [WRITE OSA/RESPONSE] ${toSpacedHex(response)}`);
    } else {
      onLog('OSA failed: response characteristic is not writable');
      return false;
    }

    const statusRaw = await BleClient.read(deviceId, statusChar.service, statusChar.characteristic);
    const status = toUint8ArrayFromBleValue(statusRaw);
    if (!status || status.length !== 1 || status[0] !== 0x02) {
      onLog(`OSA failed: AuthStatus=${status ? toSpacedHex(status) : 'unreadable'}`);
      return false;
    }

    onLog('OSA authentication successful (AuthStatus=02)');
    return true;
  } catch (error: any) {
    onLog(`OSA failed: ${error?.message ?? error}`);
    return false;
  }
}

export async function authenticateOsa(
  deviceId: string,
  otaAppKeyHex: string,
  devEuiHex: string,
  onLog: (line: string) => void,
  profile: OsaGattProfile = ADMIN_OSA_GATT_PROFILE,
): Promise<void> {
  const otaAppKey = parseHexToUint8Array(otaAppKeyHex);
  const devEui = parseHexToUint8Array(devEuiHex);
  if (!otaAppKey || otaAppKey.length !== 16) throw new Error('OSA key must be exactly 16 bytes');
  if (!devEui || devEui.length !== 8) throw new Error('DevEUI must be exactly 8 bytes');

  const [challengeChar, responseChar, statusChar] = await Promise.all([
    findCharacteristicByUuid(deviceId, profile.serviceUuid, profile.challengeUuid, onLog),
    findCharacteristicByUuid(deviceId, profile.serviceUuid, profile.responseUuid, onLog),
    findCharacteristicByUuid(deviceId, profile.serviceUuid, profile.statusUuid, onLog),
  ]);
  if (!challengeChar || !responseChar || !statusChar) throw new Error('OSA characteristics not found');

  if (profile.checkExistingSession !== false) {
    try {
      onLog('OSA reading AuthStatus before challenge');
      const currentStatusRaw = await BleClient.read(
        deviceId,
        statusChar.service,
        statusChar.characteristic,
      );
      const currentStatus = toUint8ArrayFromBleValue(currentStatusRaw);
      if (currentStatus?.length === 1 && currentStatus[0] === 0x02) {
        onLog('OSA session already authenticated');
        return;
      }
    } catch (error: any) {
      onLog(`OSA status check failed; starting challenge: ${error?.message ?? error}`);
    }
  }

  onLog('OSA reading AuthChal');
  const challengeRaw = await BleClient.read(deviceId, challengeChar.service, challengeChar.characteristic);
  const challenge = toUint8ArrayFromBleValue(challengeRaw);
  if (!challenge || challenge.length !== 16) throw new Error(`Invalid OSA challenge length: ${challenge?.length ?? 0}`);
  onLog(`OSA AuthChal received (${challenge.length} bytes)`);

  const response = computeOsaResp(otaAppKey, devEui, challenge);
  onLog('OSA writing AuthResp');
  await BleClient.write(
    deviceId,
    responseChar.service,
    responseChar.characteristic,
    new DataView(response.buffer, response.byteOffset, response.byteLength)
  );

  onLog('OSA reading AuthStatus after response');
  const statusRaw = await BleClient.read(deviceId, statusChar.service, statusChar.characteristic);
  const status = toUint8ArrayFromBleValue(statusRaw);
  if (!status || status.length !== 1 || status[0] !== 0x02) {
    throw new Error(`OSA authentication failed (status ${status ? toSpacedHex(status) : 'unreadable'})`);
  }
  onLog('OSA authentication successful');
}

export async function readOsaChallenge(deviceId: string, onLog: (line: string) => void): Promise<void> {
  const challenge = await findCharacteristicByUuid(
    deviceId,
    OSA_ADMIN_SERVICE_UUID,
    OSA_CHALLENGE_CHAR_UUID,
    onLog
  );

  if (!challenge) {
    onLog('OSA challenge char not found in admin service');
    return;
  }

  try {
    const read = await BleClient.read(deviceId, challenge.service, challenge.characteristic);
    onLog(`${new Date().toLocaleTimeString()} [READ OSA/CHALLENGE] ${toSpacedHex(toUint8ArrayFromBleValue(read) || new Uint8Array())}`);
  } catch (error: any) {
    onLog(`Read failed OSA challenge: ${error?.message ?? error}`);
  }
}
