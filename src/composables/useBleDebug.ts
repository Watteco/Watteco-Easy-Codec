import { ref, watch, onUnmounted } from 'vue';
import {
  startDebugSubscriptions as startBleDebugSubscriptions,
  stopDebugSubscriptions as stopBleDebugSubscriptions,
  dumpServices as dumpBleServices,
  dumpServicesOnly as dumpBleServicesOnly,
  inspectLoraLinkCharacteristics,
} from '@/utils/BLE/connection';
import type { BleSubscriptionTarget } from '@/utils/BLE/connection';
import {
  parseHexToUint8Array,
  writeToCharacteristicByShort,
  writeToCharacteristicInService,
  writeToFf01 as writeFf01Blob,
  readCharacteristicByShort,
  readCharacteristicInServiceByShort,
  downloadConfigurationBlob,
} from '@/utils/BLE/blob';
import { runOsaChallenge, readOsaChallenge } from '@/utils/BLE/osa';
import {
  autoFetchModelFirmware as fetchModelFirmwareFromBle,
  readProductId as readProductIdFromBle,
} from '@/utils/BLE/configReader';
import { OsaKeyStore } from '@/plugins/osaKeyStore';
import { runFirmwareUpdateProbe } from '@/utils/BLE/firmwareUpdateProbe';
import { useDeveloperMode } from '@/composables/useDeveloperMode';
import { useFirmwareUpdate } from '@/composables/useFirmwareUpdate';
import { writeFirmwareDiagnosticLine } from '@/utils/BLE/firmwareUpdateDiagnostics';
import { getDeviceDevEui, SHARED_OTA_APP_KEY_HEX } from '@/utils/BLE/operationCredentials';
import type { useBle } from '@/composables/useBle';

export function useBleDebug(ble: ReturnType<typeof useBle>) {
  const { internalToolsEnabled } = useDeveloperMode();
  const isEnabled = () => internalToolsEnabled.value;
  const debugVisible = ref(false);
  const debugLogs = ref<string[]>([]);
  const debugSubscribed = ref(false);
  const otaProbeRunning = ref(false);
  const debugOtaAppKeyHex = ref(SHARED_OTA_APP_KEY_HEX);
  const debugDevEuiHex = ref('');
  const lastMirroredBleEvent = ref<string>('');
  const debugSubscriptionTargets = ref<BleSubscriptionTarget[]>([]);

  const debugHex = ref('01');
  const modelInfo = ref<string | null>(null);
  const firmwareInfo = ref<string | null>(null);

  const pushDebugLog = (line: string) => {
    debugLogs.value.unshift(line);
    if (debugLogs.value.length > 200) debugLogs.value.pop();
  };

  async function startDebugSubscriptions() {
    if (!isEnabled()) return;
    if (!ble.connected.value || !ble.connectedDevice.value) return;
    if (debugSubscribed.value) return;

    try {
      debugSubscriptionTargets.value = await startBleDebugSubscriptions(
        ble.connectedDevice.value.deviceId,
        pushDebugLog
      );
      debugSubscribed.value = true;
    } catch (error: any) {
      pushDebugLog(`Service discovery failed: ${error?.message ?? error}`);
    }
  }

  async function stopDebugSubscriptions() {
    if (!ble.connectedDevice.value) {
      debugSubscribed.value = false;
      debugSubscriptionTargets.value = [];
      return;
    }

    try {
      await stopBleDebugSubscriptions(
        ble.connectedDevice.value.deviceId,
        debugSubscriptionTargets.value,
        pushDebugLog
      );
    } catch {
      // ignore stop errors and always clean local state
    }

    debugSubscribed.value = false;
    debugSubscriptionTargets.value = [];
  }

  function clearDebugLogs() {
    debugLogs.value = [];
  }

  async function writeToFe61() {
    if (!isEnabled() || !ble.connectedDevice.value) return;
    const bytes = parseHexToUint8Array(debugHex.value);
    if (!bytes) {
      pushDebugLog('Invalid hex');
      return;
    }
    await writeToCharacteristicByShort(ble.connectedDevice.value.deviceId, 'fe61', bytes, pushDebugLog);
  }

  async function writeToFe62() {
    if (!isEnabled() || !ble.connectedDevice.value) return;
    const bytes = parseHexToUint8Array(debugHex.value);
    if (!bytes) {
      pushDebugLog('Invalid hex');
      return;
    }
    await writeToCharacteristicByShort(ble.connectedDevice.value.deviceId, 'fe62', bytes, pushDebugLog);
  }

  async function writeToFf01() {
    if (!isEnabled() || !ble.connectedDevice.value) return;
    const bytes = parseHexToUint8Array(debugHex.value);
    if (!bytes) {
      pushDebugLog('Invalid hex');
      return;
    }
    await writeFf01Blob(ble.connectedDevice.value.deviceId, bytes, pushDebugLog);
  }

  async function writeToFf02() {
    if (!isEnabled() || !ble.connectedDevice.value) return;
    const bytes = parseHexToUint8Array(debugHex.value);
    if (!bytes) {
      pushDebugLog('Invalid hex');
      return;
    }
    await writeToCharacteristicInService(ble.connectedDevice.value.deviceId, 'ff00', 'ff02', bytes, pushDebugLog);
  }

  async function writeToLoraLinkTest() {
    if (!isEnabled() || !ble.connectedDevice.value) return;
    const bytes = parseHexToUint8Array(debugHex.value);
    if (!bytes) {
      pushDebugLog('Invalid hex');
      return;
    }
    await writeToCharacteristicInService(
      ble.connectedDevice.value.deviceId,
      '8002',
      'c002',
      bytes,
      pushDebugLog,
      true,
    );
  }

  async function readFe61() {
    if (!isEnabled() || !ble.connectedDevice.value) return;
    await readCharacteristicByShort(ble.connectedDevice.value.deviceId, 'fe61', pushDebugLog);
  }

  async function readFf01() {
    if (!isEnabled() || !ble.connectedDevice.value) return;
    await readCharacteristicInServiceByShort(ble.connectedDevice.value.deviceId, 'ff00', 'ff01', pushDebugLog);
  }

  async function readFe21InFe20() {
    if (!isEnabled() || !ble.connectedDevice.value) return;
    await readOsaChallenge(ble.connectedDevice.value.deviceId, pushDebugLog);
  }

  async function readLoraLinkInfo() {
    if (!isEnabled() || !ble.connectedDevice.value) return;
    try {
      await inspectLoraLinkCharacteristics(ble.connectedDevice.value.deviceId, pushDebugLog);
    } catch (error: any) {
      pushDebugLog(`LoRa link inspection failed: ${error?.message ?? error}`);
    }
  }

  async function readConfigurationBlob() {
    if (!isEnabled() || !ble.connectedDevice.value) return;
    pushDebugLog('Reading configuration BLOB…');
    try {
      const result = await downloadConfigurationBlob(ble.connectedDevice.value.deviceId, pushDebugLog);
      const crc = result.computedCrc32.toString(16).padStart(8, '0').toUpperCase();
      pushDebugLog([
        `Configuration Blob: ${result.blob.length} bytes, CRC32=0x${crc}`,
        ...result.formattedLines,
      ].join('\n'));
    } catch (error: any) {
      pushDebugLog(`Configuration BLOB read failed: ${error?.message ?? error}`);
    }
  }

  async function runOsaChallengeFe20() {
    if (!isEnabled() || !ble.connectedDevice.value) return;
    return runOsaChallenge(
      ble.connectedDevice.value.deviceId,
      debugOtaAppKeyHex.value,
      debugDevEuiHex.value,
      pushDebugLog,
      true,
    );
  }

  async function readFe62() {
    if (!isEnabled() || !ble.connectedDevice.value) return;
    await readCharacteristicByShort(ble.connectedDevice.value.deviceId, 'fe62', pushDebugLog);
  }

  async function dumpServices() {
    if (!isEnabled() || !ble.connectedDevice.value) return;
    try {
      await dumpBleServices(ble.connectedDevice.value.deviceId, pushDebugLog);
    } catch (error: any) {
      pushDebugLog(`Dump failed: ${error?.message ?? error}`);
    }
  }

  async function dumpServicesOnly() {
    if (!isEnabled() || !ble.connectedDevice.value) return;
    try {
      await dumpBleServicesOnly(ble.connectedDevice.value.deviceId, pushDebugLog);
    } catch (error: any) {
      pushDebugLog(`Dump failed: ${error?.message ?? error}`);
    }
  }

  async function autoFetchModelFirmware() {
    if (!isEnabled() || !ble.connectedDevice.value) {
      pushDebugLog('Not connected');
      return;
    }

    modelInfo.value = null;
    firmwareInfo.value = null;

    const result = await fetchModelFirmwareFromBle(ble.connectedDevice.value.deviceId, pushDebugLog);
    modelInfo.value = result.modelInfo;
    firmwareInfo.value = result.firmwareInfo;
  }

  async function readProductId() {
    if (!isEnabled() || !ble.connectedDevice.value) return;
    await readProductIdFromBle(ble.connectedDevice.value.deviceId, pushDebugLog);
  }

  async function runStoredOsaChallengeFe20() {
    if (!isEnabled() || !ble.connectedDevice.value) return;
    try {
      const stored = await OsaKeyStore.get({ devEui: debugDevEuiHex.value });
      pushDebugLog(`[OSA store] Using valid stored key for ${stored.devEui}; key hidden`);
      return await runOsaChallenge(ble.connectedDevice.value.deviceId, stored.keyHex, stored.devEui, pushDebugLog, true);
    } catch (error: any) {
      pushDebugLog(`[OSA store] Authentication unavailable - ${error?.message ?? error}`);
      return false;
    }
  }

  async function testSecureOsaStorage() {
    if (!isEnabled()) return;
    pushDebugLog('[OSA store] Starting persistent write/read/reuse test…');
    try {
      const devEui = debugDevEuiHex.value;
      const keyHex = debugOtaAppKeyHex.value.replace(/[^0-9a-f]/gi, '').toUpperCase();
      const expiresAt = Date.now() + 7 * 24 * 60 * 60 * 1000;
      await OsaKeyStore.store({ devEui, keyHex, expiresAt });
      const firstRead = await OsaKeyStore.get({ devEui });
      const secondRead = await OsaKeyStore.get({ devEui });
      const verified = firstRead.keyHex === keyHex.toUpperCase() && secondRead.keyHex === firstRead.keyHex;
      pushDebugLog(`[OSA store] ${verified ? 'PASS' : 'FAIL'} - stored and read twice, expires ${new Date(firstRead.expiresAt).toLocaleString()}; key hidden`);
    } catch (error: any) {
      pushDebugLog(`[OSA store] FAIL - ${error?.message ?? error}`);
    }
  }

  async function readStoredOsaKey() {
    if (!isEnabled()) return;
    try {
      const stored = await OsaKeyStore.get({ devEui: debugDevEuiHex.value });
      debugOtaAppKeyHex.value = stored.keyHex;
      pushDebugLog(`[OSA store] Key loaded for ${stored.devEui}; expires ${new Date(stored.expiresAt).toLocaleString()}; key hidden`);
    } catch (error: any) { pushDebugLog(`[OSA store] Read failed - ${error?.message ?? error}`); }
  }

  async function deleteStoredOsaKey() {
    if (!isEnabled()) return;
    try {
      const result = await OsaKeyStore.delete({ devEui: debugDevEuiHex.value });
      pushDebugLog(`[OSA store] ${result.deleted ? 'Key deleted' : 'No key found'} for ${result.devEui}`);
    } catch (error: any) { pushDebugLog(`[OSA store] Delete failed - ${error?.message ?? error}`); }
  }

  async function purgeExpiredOsaKeys() {
    if (!isEnabled()) return;
    try {
      const result = await OsaKeyStore.purgeExpired();
      pushDebugLog(`[OSA store] Purged ${result.purged ?? 0} expired/invalid record(s)`);
    } catch (error: any) { pushDebugLog(`[OSA store] Purge failed - ${error?.message ?? error}`); }
  }

  const firmware = useFirmwareUpdate(ble, {
    isEnabled,
    getCredentials: device => ({
      osaKeyHex: debugOtaAppKeyHex.value,
      devEuiHex: debugDevEuiHex.value || getDeviceDevEui(device),
    }),
    stopDebugSubscriptions,
    onLog: pushDebugLog,
  });

  function logOtaProbe(line: string) {
    pushDebugLog(line);
    writeFirmwareDiagnosticLine(line);
  }

  async function probeOtaLoader() {
    if (!isEnabled() || otaProbeRunning.value) return;
    const device = ble.connectedDevice.value;
    if (!ble.connected.value || !device?.deviceId || !device.name) {
      logOtaProbe('[OTA probe] A named application device must be connected');
      return;
    }

    otaProbeRunning.value = true;
    try {
      await stopDebugSubscriptions();
      await runFirmwareUpdateProbe({
        applicationDeviceId: device.deviceId,
        applicationName: device.name,
        osaKeyHex: debugOtaAppKeyHex.value,
        devEuiHex: debugDevEuiHex.value,
        onLog: logOtaProbe,
        expectApplicationRestart: ble.expectDeviceRestart,
        cancelExpectedApplicationRestart: ble.cancelExpectedDeviceRestart,
      });
    } catch (error: any) {
      logOtaProbe(`[OTA probe] FAIL: ${error?.message ?? error}`);
    } finally {
      otaProbeRunning.value = false;
    }
  }

  watch(
    () => ble.eventsLog.value[0],
    (line) => {
      if (!isEnabled()) return;
      if (!line || line === lastMirroredBleEvent.value) return;
      if (!/\bERROR\b|ATT Application Error|BLE_WRITE_ERROR/i.test(line)) return;
      lastMirroredBleEvent.value = line;
      pushDebugLog(`[TX] ${line}`);
    }
  );

  watch(
    () => ble.connected.value,
    (connectedNow) => {
      if (!isEnabled()) return;
      if (connectedNow) startDebugSubscriptions();
      else stopDebugSubscriptions();
    }
  );

  watch(
    () => ble.connectedDevice.value,
    (device) => {
      debugDevEuiHex.value = device
        ? getDeviceDevEui(device)
        : firmware.firmwareRecoveryDevice.value?.devEuiHex ?? '';
    },
    { immediate: true }
  );

  watch(
    isEnabled,
    (enabled) => {
      if (enabled) {
        void startDebugSubscriptions();
      } else {
        debugVisible.value = false;
        void stopDebugSubscriptions();
      }
    },
    { immediate: true }
  );

  onUnmounted(() => {
    void stopDebugSubscriptions();
  });

  return {
    debugVisible,
    debugLogs,
    debugSubscribed,
    otaProbeRunning,
    debugHex,
    debugOtaAppKeyHex,
    debugDevEuiHex,
    modelInfo,
    firmwareInfo,
    pushDebugLog,
    clearDebugLogs,
    startDebugSubscriptions,
    stopDebugSubscriptions,
    writeToFe61,
    writeToFe62,
    writeToFf01,
    writeToFf02,
    writeToLoraLinkTest,
    readFe61,
    readFf01,
    readFe21InFe20,
    readLoraLinkInfo,
    readConfigurationBlob,
    runOsaChallengeFe20,
    runStoredOsaChallengeFe20,
    readFe62,
    dumpServices,
    dumpServicesOnly,
    readProductId,
    autoFetchModelFirmware,
    testSecureOsaStorage,
    readStoredOsaKey,
    deleteStoredOsaKey,
    purgeExpiredOsaKeys,
    probeOtaLoader,
    ...firmware,
  };
}
