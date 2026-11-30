<template>
  <ble-debug-panel
    v-model:visible="debugVisible"
    v-model:debugHex="debugHex"
    v-model:debugOtaAppKeyHex="debugOtaAppKeyHex"
    v-model:debugDevEuiHex="debugDevEuiHex"
    :logs="debugLogs"
    :connected="ble.connected.value"
    :subscribed="debugSubscribed"
    :ota-probe-running="otaProbeRunning"
    :firmware-file-name="firmwareFileName"
    :firmware-metadata-file-name="firmwareMetadataFileName"
    :firmware-dry-run-running="firmwareDryRunRunning"
    :firmware-update-available="firmwareUpdateAvailable"
    :firmware-update-running="firmwareUpdateRunning"
    :firmware-update-progress="firmwareUpdateProgress"
    @start="startDebugSubscriptions"
    @stop="stopDebugSubscriptions"
    @clear="clearDebugLogs"
    @fetch-model-firmware="autoFetchModelFirmware"
    @write-fe62="writeToFe62"
    @write-ff01="writeToFf01"
    @write-ff02="writeToFf02"
    @write-lora-link-test="writeToLoraLinkTest"
    @read-fe61="readFe61"
    @read-ff01="readFf01"
    @read-fe21="readFe21InFe20"
    @read-lora-link="readLoraLinkInfo"
    @read-product-id="readProductId"
    @read-config-blob="readConfigurationBlob"
    @osa-challenge="props.runManualChallenge(runOsaChallengeFe20)"
    @osa-stored-challenge="props.runStoredChallenge(runStoredOsaChallengeFe20)"
    @dump-services-only="dumpServicesOnly"
    @dump-services="dumpServices"
    @ota-probe="probeOtaLoader"
    @firmware-file="selectFirmwareFile"
    @firmware-metadata-file="selectFirmwareMetadataFile"
    @firmware-dry-run="runFirmwareDryRun"
    @firmware-update="startFirmwareUpdate"
    @test-osa-storage="testSecureOsaStorage"
    @read-osa-storage="readStoredOsaKey"
    @delete-osa-storage="deleteStoredOsaKey"
    @purge-osa-storage="purgeExpiredOsaKeys"
  />
</template>

<script setup lang="ts">
import { watch } from 'vue';
import BleDebugPanel from '@/components/ble/BleDebugPanel.vue';
import type { useBle } from '@/composables/useBle';
import { useBleDebug } from '@/composables/useBleDebug';

type Challenge = () => Promise<boolean | undefined>;

const props = defineProps<{
  ble: ReturnType<typeof useBle>;
  runManualChallenge: (challenge: Challenge) => Promise<void>;
  runStoredChallenge: (challenge: Challenge) => Promise<void>;
  appFrameLog: { line: string } | null;
}>();
const ble = props.ble;
const {
  debugVisible,
  debugLogs,
  debugSubscribed,
  otaProbeRunning,
  firmwareFileName,
  firmwareMetadataFileName,
  firmwareDryRunRunning,
  firmwareUpdateAvailable,
  firmwareUpdateRunning,
  firmwareUpdateProgress,
  debugHex,
  debugOtaAppKeyHex,
  debugDevEuiHex,
  pushDebugLog,
  clearDebugLogs,
  startDebugSubscriptions,
  stopDebugSubscriptions,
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
  dumpServices,
  dumpServicesOnly,
  readProductId,
  autoFetchModelFirmware,
  testSecureOsaStorage,
  readStoredOsaKey,
  deleteStoredOsaKey,
  purgeExpiredOsaKeys,
  probeOtaLoader,
  selectFirmwareFile,
  selectFirmwareMetadataFile,
  runFirmwareDryRun,
  startFirmwareUpdate,
} = useBleDebug(ble);

watch(() => props.appFrameLog, entry => {
  if (entry) pushDebugLog(entry.line);
});
</script>
