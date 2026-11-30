import { computed, ref, shallowRef } from 'vue';
import { alertController } from '@ionic/vue';
import type { useBle, DeviceLike } from '@/composables/useBle';
import { getDeviceDevEui, SHARED_OTA_APP_KEY_HEX } from '@/utils/BLE/operationCredentials';
import {
  dryRunFirmwareImage,
  formatFirmwareDryRun,
  type FirmwareDryRunResult,
} from '@/utils/BLE/firmwareImage';
import {
  runFirmwareUpdateTransfer,
  type FirmwareUpdateProgress,
} from '@/utils/BLE/firmwareUpdateTransfer';
import { writeFirmwareDiagnosticLine } from '@/utils/BLE/firmwareUpdateDiagnostics';
import {
  clearFirmwareRecoveryDevice,
  loadFirmwareRecoveryDevice,
  saveFirmwareRecoveryDevice,
  type FirmwareRecoveryDevice,
} from '@/utils/BLE/firmwareUpdateRecovery';


type FirmwareUpdateOptions = {
  isEnabled: () => boolean;
  getCredentials?: (device: DeviceLike) => { osaKeyHex: string; devEuiHex: string };
  stopDebugSubscriptions?: () => Promise<void>;
  onLog?: (line: string) => void;
};

export function useFirmwareUpdate(
  ble: ReturnType<typeof useBle>,
  options?: FirmwareUpdateOptions,
) {
  const updateLogs = ref<string[]>([]);
  const firmwareFile = ref<File | null>(null);
  const firmwareMetadataFile = ref<File | null>(null);
  const firmwareDryRunRunning = ref(false);
  const firmwareDryRunResult = shallowRef<FirmwareDryRunResult | null>(null);
  const firmwareUpdateRunning = ref(false);
  const firmwareUpdateProgress = ref('');
  const firmwareUpdateError = ref('');
  const firmwareUpdateStatus = shallowRef<FirmwareUpdateProgress | null>(null);
  const firmwareTransferRateBps = ref(0);
  const firmwareRecoveryDevice = ref<FirmwareRecoveryDevice | null>(loadFirmwareRecoveryDevice());

  function logUpdate(line: string) {
    updateLogs.value.unshift(line);
    if (updateLogs.value.length > 200) updateLogs.value.pop();
    writeFirmwareDiagnosticLine(line);
    options?.onLog?.(line);
  }

  function clearUpdateLogs() {
    updateLogs.value = [];
  }

  function selectFirmwareFile(file: File | null) {
    firmwareFile.value = file;
    firmwareDryRunResult.value = null;
    firmwareUpdateProgress.value = '';
    firmwareUpdateError.value = '';
    firmwareUpdateStatus.value = null;
    firmwareTransferRateBps.value = 0;
    if (file) logUpdate(`[FW dry-run] Selected firmware: ${file.name}`);
  }

  function selectFirmwareMetadataFile(file: File | null) {
    firmwareMetadataFile.value = file;
    firmwareDryRunResult.value = null;
    firmwareUpdateProgress.value = '';
    firmwareUpdateError.value = '';
    firmwareUpdateStatus.value = null;
    firmwareTransferRateBps.value = 0;
    logUpdate(file
      ? `[FW dry-run] Selected metadata: ${file.name}`
      : '[FW dry-run] Metadata cleared');
  }

  async function runFirmwareDryRun() {
    if (options?.isEnabled() === false || firmwareDryRunRunning.value) return;
    const selectedFirmware = firmwareFile.value;
    if (!selectedFirmware) {
      logUpdate('[FW dry-run] Select a .bin, .hex, or .ihex firmware first');
      return;
    }

    firmwareDryRunRunning.value = true;
    try {
      const raw = new Uint8Array(await selectedFirmware.arrayBuffer());
      const metadataText = firmwareMetadataFile.value
        ? await firmwareMetadataFile.value.text()
        : undefined;
      const result = await dryRunFirmwareImage(selectedFirmware.name, raw, metadataText);
      firmwareDryRunResult.value = result;
      for (const line of formatFirmwareDryRun(result).reverse()) logUpdate(line);
    } catch (error: any) {
      firmwareDryRunResult.value = null;
      logUpdate(`[FW dry-run] FAIL: ${error?.message ?? error}`);
    } finally {
      firmwareDryRunRunning.value = false;
    }
  }

  function formatUpdateProgress(progress: FirmwareUpdateProgress): string {
    if (progress.phase === 'transfer') {
      return `${progress.percent}% (${progress.transferred}/${progress.total} bytes)`;
    }
    return progress.phase;
  }

  async function confirmDestructiveFirmwareUpdate(result: FirmwareDryRunResult): Promise<boolean> {
    const alert = await alertController.create({
      header: 'Start firmware update?',
      message: [
        `Profile: ${result.layout.systemProfile}`,
        `Firmware: ${result.image.fileName}`,
        `Transfer: ${result.image.transferSize} bytes`,
        `Protected mask: 0x${result.image.protectedMask.toString(16).padStart(2, '0').toUpperCase()}`,
        '',
        'PREPARE will erase Flash. There is no rollback. Keep the app open and the sensor powered.',
      ].join('<br>'),
      backdropDismiss: false,
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        { text: 'Start update', role: 'destructive' },
      ],
    });
    await alert.present();
    const resultEvent = await alert.onDidDismiss();
    return resultEvent.role === 'destructive';
  }

  async function startFirmwareUpdate() {
    if (options?.isEnabled() === false || firmwareUpdateRunning.value) return;
    const selectedFirmware = firmwareFile.value;
    const rememberedDevice = ble.connectedDevice.value
      ?? (firmwareRecoveryDevice.value?.loaderDeviceId
        ? firmwareRecoveryDevice.value
        : ble.lastConnectedDevice.value ?? firmwareRecoveryDevice.value);
    if (!selectedFirmware || !rememberedDevice?.deviceId || !rememberedDevice.name) {
      const message = 'A firmware and a known application device are required';
      firmwareUpdateError.value = message;
      logUpdate(`[FW update] ${message}`);
      return;
    }

    firmwareUpdateRunning.value = true;
    firmwareUpdateProgress.value = 'validating';
    firmwareUpdateError.value = '';
    firmwareUpdateStatus.value = null;
    firmwareTransferRateBps.value = 0;
    let transferStartedAt: number | undefined;
    let screenWakeLock: { release(): Promise<void> } | undefined;
    try {
      const raw = new Uint8Array(await selectedFirmware.arrayBuffer());
      const metadataText = firmwareMetadataFile.value
        ? await firmwareMetadataFile.value.text()
        : undefined;
      const result = await dryRunFirmwareImage(selectedFirmware.name, raw, metadataText);
      firmwareDryRunResult.value = result;
      if (!result.metadataVerified) {
        throw new Error('A verified .sha256.json sidecar is mandatory for a real update');
      }
      if (!await confirmDestructiveFirmwareUpdate(result)) {
        firmwareUpdateProgress.value = 'canceled';
        logUpdate('[FW update] Canceled before reboot; Flash was not modified');
        return;
      }

      const selectedLoader = firmwareRecoveryDevice.value?.deviceId === rememberedDevice.deviceId
        ? firmwareRecoveryDevice.value
        : null;
      const { osaKeyHex, devEuiHex } = options?.getCredentials?.(rememberedDevice) ?? {
        osaKeyHex: SHARED_OTA_APP_KEY_HEX,
        devEuiHex: 'devEuiHex' in rememberedDevice
          ? rememberedDevice.devEuiHex || getDeviceDevEui(rememberedDevice)
          : getDeviceDevEui(rememberedDevice),
      };
      firmwareRecoveryDevice.value = {
        deviceId: rememberedDevice.deviceId,
        name: rememberedDevice.name,
        devEuiHex,
        ...(selectedLoader
          ? {
            loaderDeviceId: selectedLoader.loaderDeviceId,
            loaderName: selectedLoader.loaderName,
          }
          : {}),
      };
      saveFirmwareRecoveryDevice(firmwareRecoveryDevice.value);

      try {
        const wakeLock = (navigator as Navigator & {
          wakeLock?: { request(type: 'screen'): Promise<{ release(): Promise<void> }> };
        }).wakeLock;
        screenWakeLock = await wakeLock?.request('screen');
        if (screenWakeLock) logUpdate('[FW update] Screen wake lock acquired');
      } catch {
        logUpdate('[FW update] Screen wake lock unavailable; keep the app visible');
      }

      if (ble.connected.value) await options?.stopDebugSubscriptions?.();
      await runFirmwareUpdateTransfer({
        applicationDeviceId: rememberedDevice.deviceId,
        applicationName: rememberedDevice.name,
        applicationConnected: ble.connected.value && ble.connectedDevice.value?.deviceId === rememberedDevice.deviceId,
        osaKeyHex,
        devEuiHex,
        image: result.image,
        loaderDevice: firmwareRecoveryDevice.value?.loaderDeviceId
          ? {
            deviceId: firmwareRecoveryDevice.value.loaderDeviceId,
            name: firmwareRecoveryDevice.value.loaderName,
          }
          : undefined,
        onLog: logUpdate,
        onProgress: progress => {
          firmwareUpdateStatus.value = progress;
          if (progress.phase === 'transfer') {
            if (progress.transferred === 0 || transferStartedAt === undefined) {
              transferStartedAt = performance.now();
              firmwareTransferRateBps.value = 0;
            } else {
              const elapsedSeconds = (performance.now() - transferStartedAt) / 1000;
              firmwareTransferRateBps.value = elapsedSeconds > 0
                ? progress.transferred / elapsedSeconds
                : 0;
            }
          }
          firmwareUpdateProgress.value = formatUpdateProgress(progress);
        },
        reconnectApplication: async () => {
          const reconnected = await ble.reconnectToLastDevice();
          if (reconnected) await options?.stopDebugSubscriptions?.();
          return reconnected;
        },
        expectApplicationRestart: ble.expectDeviceRestart,
        cancelExpectedApplicationRestart: ble.cancelExpectedDeviceRestart,
      });
      clearFirmwareRecoveryDevice();
      firmwareRecoveryDevice.value = null;
    } catch (error: any) {
      firmwareUpdateError.value = error?.message ?? String(error);
      logUpdate(`[FW update] FAIL: ${firmwareUpdateError.value}`);
      logUpdate('[FW update] If PREPARE was accepted, keep the same firmware selected and press Start update again to resume the active loader');
    } finally {
      try { await screenWakeLock?.release(); } catch { /* already released */ }
      firmwareUpdateRunning.value = false;
    }
  }

  return {
    updateLogs,
    clearUpdateLogs,
    firmwareRecoveryDevice,
    firmwareFileName: computed(() => firmwareFile.value?.name ?? ''),
    firmwareMetadataFileName: computed(() => firmwareMetadataFile.value?.name ?? ''),
    firmwareDryRunRunning,
    firmwareUpdateAvailable: computed(() => (
      firmwareDryRunResult.value?.metadataVerified === true
      && Boolean(ble.connectedDevice.value ?? ble.lastConnectedDevice.value ?? firmwareRecoveryDevice.value)
    )),
    firmwareUpdateRunning,
    firmwareUpdateProgress,
    firmwareUpdateError,
    firmwareUpdateStatus,
    firmwareTransferRateBps,
    selectFirmwareFile,
    selectFirmwareMetadataFile,
    runFirmwareDryRun,
    startFirmwareUpdate,
  };
}
