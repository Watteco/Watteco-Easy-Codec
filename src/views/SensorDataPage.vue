<template>
  <ion-page>
    <sensor-mobile-navigation
      active-page="data"
      :localize="localize"
      :status="bannerState"
      :device-name="bannerDeviceName"
      :battery-level="bannerBatteryLevel"
      :lora-wan-status="demoDataEnabled ? 'joined' : undefined"
      :ble-signal-level="demoDataEnabled ? 3 : undefined"
    />

    <ion-content :fullscreen="true" class="sensor-data-content native-with-sensor-navigation">
      <div class="sensor-data-container">
        <template v-if="isDashboardLoading">
          <section class="dashboard-section" role="status" :aria-label="localize('@bleLoading')">
            <h2 class="section-title section-title--skeleton" aria-hidden="true">
              <span class="sensor-section-title-skeleton"></span>
            </h2>
            <div class="sensor-grid" aria-hidden="true">
              <div
                v-for="measurement in loadingDashboardLayout.metricMeasurements"
                :key="`metric-skeleton-${measurement.measId}`"
                class="sensor-card-skeleton"
              >
                <div class="sensor-card-skeleton__heading">
                  <span class="sensor-card-skeleton__icon"></span>
                  <span class="sensor-card-skeleton__line sensor-card-skeleton__line--label"></span>
                </div>
                <span class="sensor-card-skeleton__line sensor-card-skeleton__line--value"></span>
              </div>
              <div
                v-if="loadingDashboardLayout.stateMeasurements.length"
                class="sensor-card-skeleton sensor-card-skeleton--state"
                :class="{
                  'sensor-card-skeleton--state-compact': loadingDashboardLayout.stateMeasurements.length <= 3,
                  'sensor-card-skeleton--state-single': loadingDashboardLayout.stateMeasurements.length === 1,
                  'sensor-card-skeleton--state-wide': loadingDashboardLayout.stateMeasurements.length > 3,
                }"
                :style="{ '--state-columns': loadingStateColumnCount }"
              >
                <div class="sensor-card-skeleton__heading">
                  <span class="sensor-card-skeleton__icon"></span>
                  <span class="sensor-card-skeleton__line sensor-card-skeleton__line--label"></span>
                </div>
                <div class="sensor-card-skeleton__states">
                  <span
                    v-for="measurement in loadingDashboardLayout.stateMeasurements"
                    :key="`state-skeleton-${measurement.measId}`"
                    class="sensor-card-skeleton__state"
                  >
                    <span
                      v-if="loadingDashboardLayout.stateMeasurements.length > 1"
                      class="sensor-card-skeleton__state-label"
                    ></span>
                    <span class="sensor-card-skeleton__state-indicator"></span>
                  </span>
                </div>
              </div>
            </div>
          </section>

          <section
            v-if="loadingDashboardLayout.historyMeasurements.length"
            class="dashboard-section"
            aria-hidden="true"
          >
            <h2 class="section-title section-title--skeleton">
              <span class="sensor-section-title-skeleton sensor-section-title-skeleton--history"></span>
            </h2>
            <div class="sensor-grid">
              <div
                v-for="measurement in loadingDashboardLayout.historyMeasurements"
                :key="`history-skeleton-${measurement.measId}`"
                class="sensor-card-skeleton sensor-card-skeleton--history"
              >
                <span class="sensor-card-skeleton__line sensor-card-skeleton__line--label"></span>
                <span class="sensor-card-skeleton__chart"></span>
              </div>
            </div>
          </section>
        </template>

        <template v-else>
          <section v-if="currentCards.length" class="dashboard-section">
            <h2 class="section-title">{{ localize('@currentValues') }}</h2>
            <div class="sensor-grid">
              <template v-for="currentCard in currentCards" :key="currentCard.key">
                <sensor-metric-card
                  v-if="currentCard.type === 'metric'"
                  :label="currentCard.card.name"
                  :official-label="currentCard.card.officialName"
                  :value="currentCard.card.value"
                  :unit="currentCard.card.unit"
                  :icon="currentCard.card.visual.icon"
                  :accent="currentCard.card.visual.accent"
                  :decimals="currentCard.card.decimals"
                  :compact="currentCard.card.compact"
                  :editable="currentCard.card.counterEndpoint !== null"
                  :disabled="!ble.connected.value || demoDataEnabled || counterUpdateBusy"
                  :updating="counterUpdateStates[currentCard.card.id]?.state === 'sending'"
                  :edit-label="localize('@counterEditLabel')"
                  @edit="openCounterEditor(
                    currentCard.card.id,
                    currentCard.card.counterEndpoint,
                    currentCard.card.value,
                    currentCard.card.name,
                  )"
                />
                <sensor-state-card
                  v-else
                  :label="stateCardLabel"
                  :active-label="localize('@activeState')"
                  :inactive-label="localize('@inactiveState')"
                  :settings-label="localize('@stateDisplaySettingsLabel')"
                  :settings-title="localize('@stateDisplaySettingsTitle')"
                  :mapping-label="localize('@stateDisplayMappingLabel')"
                  :invert-label="localize('@invertStateDisplayLabel')"
                  :settings-note="localize('@stateDisplaySettingsNote')"
                  :close-label="localize('@closeLabel')"
                  :high-label="localize('@highStateLabel')"
                  :low-label="localize('@lowStateLabel')"
                  :preference-key="stateVisualPreferenceKey"
                  :entries="stateEntries"
                  :accent="stateCardVisual?.accent"
                  :icon="stateCardVisual?.icon"
                />
              </template>
            </div>
          </section>

          <section v-if="historyCards.length" class="dashboard-section">
            <h2 class="section-title">{{ localize('@historyLabel') }}</h2>
            <div class="sensor-grid">
              <sensor-history-card
                v-for="card in historyCards"
                :key="`history-${card.measId}`"
                :label="card.name"
                :subtitle="localize('@timestampedValuesLabel')"
                :empty-label="localize('@noHistoryData')"
                :points="card.history"
                :unit="card.unit"
                :accent="card.visual.accent"
                :decimals="card.decimals"
                :min-value="card.visual.historyMin"
                :max-value="card.visual.historyMax"
              />
            </div>
          </section>
        </template>

      </div>
    </ion-content>

    <div v-if="developerModeEnabled" class="debug-corner">
      <div v-show="debugToolsVisible" id="sensor-debug-actions" class="debug-actions">
        <ion-button size="small" fill="solid" color="medium" v-if="internalToolsBuild && internalToolsEnabled" @click="openDebugSensorPicker">
          Sensor: {{ ble.productReference.value ?? 'choose' }}
        </ion-button>
        <ion-button size="small" fill="solid" color="medium" v-if="internalToolsBuild && internalToolsEnabled" @click="cycleBannerPreview">
          Banner: {{ bannerPreviewLabel }}
        </ion-button>
        <ion-button size="small" fill="solid" color="medium" v-if="internalToolsBuild && internalToolsEnabled" @click="demoDataEnabled = !demoDataEnabled">
          Demo data: {{ demoDataEnabled ? 'on' : 'off' }}
        </ion-button>
        <ion-button size="small" fill="solid" color="medium" v-if="internalToolsBuild && internalToolsEnabled" @click="ghostPreviewEnabled = !ghostPreviewEnabled">
          Toggle ghost: {{ ghostPreviewEnabled ? 'on' : 'off' }}
        </ion-button>
        <ion-button size="small" fill="solid" color="medium" @click="openBleMeasurementLog">
          BLE values log
        </ion-button>
        <ion-button
          size="small"
          fill="solid"
          color="medium"
          :disabled="pollingAllMeasurements || !ble.connected.value"
          v-if="internalToolsBuild && internalToolsEnabled"
          @click="pollAllMeasurements"
        >
          {{ pollingAllMeasurements ? 'Polling BLE values…' : 'Poll all BLE values' }}
        </ion-button>
        <ion-button size="small" fill="solid" color="medium" v-if="internalToolsBuild && internalToolsEnabled" @click="clearAllHistories">
          Clear all histories
        </ion-button>
      </div>
      <button
        type="button"
        class="debug-toggle"
        :class="{ 'debug-toggle--collapsed': !debugToolsVisible }"
        :aria-expanded="debugToolsVisible"
        aria-controls="sensor-debug-actions"
        :title="debugToolsVisible ? 'Hide debug tools' : 'Show debug tools'"
        @click="toggleDebugTools"
      >
        {{ debugToolsVisible ? 'Hide' : 'DEV' }}
      </button>
    </div>

    <div v-if="developerModeEnabled && ble.isNative.value" class="app-frame-debug-corner">
      <div v-show="counterFrameDebugVisible" class="app-frame-debug-panel">
        <div class="app-frame-debug-header">
          <strong>APP TX / RX - Counters</strong>
          <ion-button size="small" fill="clear" @click="ble.clearCounterFrameLogs()">
            Clear
          </ion-button>
        </div>
        <div class="app-frame-debug-logs" aria-live="polite">
          <div v-for="(line, index) in ble.counterFrameLogs.value" :key="`${index}-${line}`">
            {{ line }}
          </div>
          <div v-if="ble.counterFrameLogs.value.length === 0" class="app-frame-debug-empty">
            No counter APP frames yet
          </div>
        </div>
      </div>
      <ion-button
        size="small"
        fill="solid"
        color="medium"
        class="app-frame-debug-toggle"
        :aria-expanded="counterFrameDebugVisible"
        @click="counterFrameDebugVisible = !counterFrameDebugVisible"
      >
        {{ counterFrameDebugVisible ? 'Close' : 'APP TX/RX' }}
      </ion-button>
    </div>
  </ion-page>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import axios from 'axios';
import {
  IonButton,
  IonContent,
  IonPage,
  alertController,
  toastController,
  onIonViewDidEnter,
} from '@ionic/vue';
import { useBle } from '@/composables/useBle';
import { getDeviceDevEui, SHARED_OTA_APP_KEY_HEX } from '@/utils/BLE/operationCredentials';
import { useLanguage } from '@/composables/useLanguage';
import { useDeveloperMode } from '@/composables/useDeveloperMode';
import { useTheme } from '@/composables/useTheme';
import type { LanguageCode, Translations } from '@/types/localization';
import { createBundledTranslations } from '@/utils/localization';
import SensorHistoryCard from '@/components/sensor/SensorHistoryCard.vue';
import SensorMetricCard from '@/components/sensor/SensorMetricCard.vue';
import SensorMobileNavigation from '@/components/sensor/SensorMobileNavigation.vue';
import SensorStateCard from '@/components/sensor/SensorStateCard.vue';
import { getAvailableProductChoices } from '@/utils/productMeasurements';
import { getCounterEndpoint, parseCounterValue } from '@/utils/BLE/counterCommands';
import { presentAuthorizationDeniedAlert } from '@/utils/authorizationAlert';
import {
  compareSensorCardLabels,
  getSensorCardLabel,
  getSensorDisplayDecimals,
} from '@/utils/sensorVisuals';
import { playSensorPageTransition } from '@/utils/sensorPageTransition';
import { getSensorDashboardLayout } from '@/utils/sensorDashboardLayout';

import enUS from '/localisation/en_US.json?url';
import frFR from '/localisation/fr_FR.json?url';

const router = useRouter();
const ble = useBle();
const { developerModeEnabled, internalToolsEnabled } = useDeveloperMode();
const internalToolsBuild = __INTERNAL_TOOLS_BUILD__;
const { isDarkMode } = useTheme();
const { currentLanguage } = useLanguage();
const languages = ref<Record<LanguageCode, Translations>>(createBundledTranslations());

onIonViewDidEnter(() => {
  playSensorPageTransition('data', '.sensor-data-content');
});

type HistoryPoint = {
  timestamp: number;
  value: number;
};

type SensorValue = boolean | number | string | null;

const defaultLoadingProductReference = '50-70-260';
const loadingProductReference = computed(() => (
  ble.productReference.value
  ?? ble.connectedDevice.value?.productReference
  ?? ble.lastConnectedDevice.value?.productReference
));
const detectedLoadingDashboardLayout = computed(() => getSensorDashboardLayout(
  loadingProductReference.value,
  isDarkMode.value,
));
const defaultLoadingDashboardLayout = computed(() => getSensorDashboardLayout(
  defaultLoadingProductReference,
  isDarkMode.value,
));
const loadingDashboardLayout = computed(() => {
  const detectedLayout = detectedLoadingDashboardLayout.value;
  return detectedLayout.metricMeasurements.length
    || detectedLayout.stateMeasurements.length
    || detectedLayout.historyMeasurements.length
    ? detectedLayout
    : defaultLoadingDashboardLayout.value;
});
const loadingStateColumnCount = computed(() => {
  const entryCount = loadingDashboardLayout.value.stateMeasurements.length;
  return String(Math.max(1, entryCount > 6 ? Math.ceil(entryCount / 2) : entryCount));
});
const dashboardLayout = computed(() => getSensorDashboardLayout(
  ble.productReference.value,
  isDarkMode.value,
));
const measurementValues = computed<Record<number, SensorValue>>(() => {
  const values: Record<number, SensorValue> = {};
  for (const measurement of dashboardLayout.value.visibleMeasurements) {
    const value = ble.measurementValues.value[measurement.id];
    if (value !== undefined) values[measurement.measId] = value;
  }
  return values;
});
const demoDataEnabled = ref(false);
const ghostPreviewEnabled = ref(false);
const debugToolsStorageKey = 'sensor-debug-tools-visible';
const debugToolsVisible = ref(sessionStorage.getItem(debugToolsStorageKey) === 'true');
const pollingAllMeasurements = ref(false);
const counterFrameDebugVisible = ref(false);
type CounterUpdateState = 'sending' | 'success' | 'error';
const counterUpdateStates = ref<Record<string, { state: CounterUpdateState }>>({});
const counterUpdateBusy = ref(false);
const demoEndTimestamp = Date.now();
const createDemoHistory = (values: number[]): HistoryPoint[] => values.map((value, index) => ({
  timestamp: demoEndTimestamp - (values.length - index - 1) * 5 * 60 * 1000,
  value,
}));
const demoTemperatureHistory = __INTERNAL_TOOLS_BUILD__ ? createDemoHistory([
  20.4, 20.8, 21.1, 21.7, 22.3, 22.1, 22.8, 23.2, 22.9, 23.5, 23.1, 22.7,
]) : [];
const demoHumidityHistory = __INTERNAL_TOOLS_BUILD__ ? createDemoHistory([
  48.2, 49.1, 50.4, 49.8, 51.2, 52.6, 51.9, 50.7, 49.9, 50.5, 51.1, 50.8,
]) : [];
const demoBatteryHistory = __INTERNAL_TOOLS_BUILD__ ? createDemoHistory([
  96, 95, 95, 94, 93, 92, 91, 91, 90, 89, 88, 87,
]) : [];
const getDemoCounterValue = (measId: number): number => 1248 + ((measId - 54) * 137);
const createDemoCounterHistory = (measId: number): HistoryPoint[] => {
  const currentValue = getDemoCounterValue(measId);
  return createDemoHistory([54, 48, 43, 36, 31, 25, 19, 14, 10, 6, 2, 0]
    .map(offset => currentValue - offset));
};
const sensorCards = computed(() => dashboardLayout.value.displayMeasurements);
const batteryCardCount = computed(() => sensorCards.value
  .filter(card => card.visual.category === 'battery')
  .length);
const bannerBatteryLevel = computed(() => (
  demoDataEnabled.value && batteryCardCount.value === 1 ? 87 : undefined
));
const numberedCardCounts = computed(() => sensorCards.value.reduce<Record<string, number>>((counts, card) => {
  if (card.visual.numbered && card.visual.labelKey) {
    counts[card.visual.labelKey] = (counts[card.visual.labelKey] ?? 0) + 1;
  }
  return counts;
}, {}));

const getDemoValue = (measId: number, category?: string): number | null => {
  if (category === 'battery') return 87;
  if (measId >= 54 && measId <= 64) return getDemoCounterValue(measId);
  if ([49, 50, 51].includes(measId)) return 50.8;
  if ([8, ...Array.from({ length: 18 }, (_, index) => 249 + index)].includes(measId)) return 22.7;
  return null;
};

const displayedCards = computed(() => sensorCards.value.map((card) => {
  const isBattery = card.visual.category === 'battery';
  const batteryLevel = ble.measurementValues.value.battery_level_percent;
  const measuredValue = isBattery
    ? (typeof batteryLevel === 'number' ? batteryLevel : null)
    : measurementValues.value[card.measId] ?? null;
  return {
    ...card,
    officialName: card.name,
    name: getSensorCardLabel(
      card.id,
      card.name,
      card.visual,
      localize,
      !card.visual.labelKey || numberedCardCounts.value[card.visual.labelKey] > 1,
    ),
    unit: isBattery ? '%' : card.unit,
    decimals: isBattery ? 0 : getSensorDisplayDecimals(card.decimals, card.visual),
    compact: isBattery && batteryCardCount.value === 1,
    counterEndpoint: getCounterEndpoint(card.id),
    value: demoDataEnabled.value
      ? getDemoValue(card.measId, card.visual.category)
      : typeof measuredValue === 'boolean'
        ? (measuredValue ? localize('@activeState') : localize('@inactiveState'))
        : measuredValue,
  };
}));

const stateEntries = computed(() => dashboardLayout.value.stateMeasurements
  .map((measurement) => {
    const match = measurement.id.match(/^pin_state(?:_(\d+))?$/);
    const inputNumber = match?.[1] ? Number(match[1]) : null;
    return {
      measId: measurement.measId,
      visual: measurement.visual,
      inputNumber,
      label: inputNumber === null
        ? localize('@InputLabel')
        : String(inputNumber),
      value: demoDataEnabled.value
        ? (inputNumber ?? 1) % 2 === 1
        : measurementValues.value[measurement.measId] ?? null,
    };
  })
  .sort((left, right) => (left.inputNumber ?? 0) - (right.inputNumber ?? 0)));

const stateCardVisual = computed(() => stateEntries.value[0]?.visual);
const stateVisualPreferenceKey = computed(() => (
  ble.connectedDevice.value?.deviceId
  ?? ble.lastConnectedDevice.value?.deviceId
  ?? ble.productReference.value
  ?? 'default'
));
const stateCardLabel = computed(() => localize(
  stateEntries.value.length === 1
    ? '@SingleStateLabel'
    : stateCardVisual.value?.labelKey ?? '@PulseStateLabel',
));
const currentMetricMeasurementIds = computed(() => new Set(
  dashboardLayout.value.metricMeasurements.map(measurement => measurement.id),
));
const currentCards = computed(() => [
  ...displayedCards.value
    .filter(card => currentMetricMeasurementIds.value.has(card.id))
    .map(card => ({
      type: 'metric' as const,
      key: `metric-${card.measId}`,
      priority: card.visual.priority ?? 0,
      sortLabel: card.name,
      card,
    })),
  ...(stateEntries.value.length ? [{
    type: 'state' as const,
    key: 'state',
    priority: stateCardVisual.value?.priority ?? 0,
    sortLabel: stateCardLabel.value,
  }] : []),
].sort((left, right) => (
  right.priority - left.priority
  || compareSensorCardLabels(left.sortLabel, right.sortLabel, currentLanguage.value)
)));

const historyMeasurementIds = computed(() => new Set(
  dashboardLayout.value.historyMeasurements.map(measurement => measurement.id),
));
const historyCards = computed(() => displayedCards.value
  .filter(card => historyMeasurementIds.value.has(card.id))
  .map((card) => {
    const historyKey = card.visual.category === 'battery'
      ? 'battery_level_percent'
      : card.id;
    return {
      ...card,
      history: demoDataEnabled.value
        ? card.visual.category === 'battery'
          ? demoBatteryHistory
          : card.measId >= 54 && card.measId <= 64
            ? createDemoCounterHistory(card.measId)
          : [49, 50, 51].includes(card.measId)
            ? demoHumidityHistory
            : demoTemperatureHistory
        : ble.measurementHistory.value[historyKey] ?? [],
    };
  })
  .sort((left, right) => (
    (right.visual.priority ?? 0) - (left.visual.priority ?? 0)
    || compareSensorCardLabels(left.name, right.name, currentLanguage.value)
  )));

type BannerState = 'connected' | 'loading' | 'reconnect' | 'choose';
type BannerPreview = 'actual' | BannerState;

const bannerPreviewStates: BannerPreview[] = ['actual', 'connected', 'reconnect', 'choose'];
const bannerPreviewIndex = ref(0);
watch(internalToolsEnabled, enabled => {
  if (enabled) return;
  demoDataEnabled.value = false;
  ghostPreviewEnabled.value = false;
  bannerPreviewIndex.value = 0;
});
const bannerPreview = computed(() => bannerPreviewStates[bannerPreviewIndex.value]);
const actualBannerState = computed<BannerState>(() => {
  if (ghostPreviewEnabled.value || ble.connectionPhase.value === 'discovering') return 'loading';
  if (ble.connected.value) return 'connected';
  return ble.lastConnectedDevice.value ? 'reconnect' : 'choose';
});
const bannerState = computed<BannerState>(() => (
  bannerPreview.value === 'actual' ? actualBannerState.value : bannerPreview.value
));
const isDashboardLoading = computed(() => (
  ghostPreviewEnabled.value || ble.connectionPhase.value === 'discovering'
));
const bannerDeviceName = computed(() => {
  if (bannerPreview.value === 'connected' && !ble.connectedDevice.value) return 'WS12345678';
  if (bannerPreview.value === 'reconnect' && !ble.lastConnectedDevice.value) return 'WS12345678';
  const device = ble.connectedDevice.value ?? ble.lastConnectedDevice.value;
  return device ? ble.getDeviceName(device) : undefined;
});
const bannerPreviewLabel = computed(() => ({
  actual: 'real',
  connected: 'connected',
  loading: 'loading',
  reconnect: 'reconnect',
  choose: 'choose',
}[bannerPreview.value]));

const openDebugSensorPicker = async () => {
  if (!__INTERNAL_TOOLS_BUILD__ || !internalToolsEnabled.value) return;
  const alert = await alertController.create({
    header: 'Choose a debug sensor',
    inputs: getAvailableProductChoices().map(product => ({
      type: 'radio',
      label: product.label,
      value: product.reference,
      checked: product.reference === ble.productReference.value,
    })),
    buttons: [
      { text: 'Cancel', role: 'cancel' },
      {
        text: 'Choose',
        handler: (reference: string) => {
          if (internalToolsEnabled.value) ble.setProductReference(reference);
        },
      },
    ],
  });
  await alert.present();
};

const openBleMeasurementLog = async () => {
  const currentValues = Object.entries(ble.measurementValues.value)
    .filter(([measurementId]) => measurementId !== 'battery_level_percent')
    .map(([measurementId, value]) => `${measurementId}: ${String(value)}`);
  const lines = ble.eventsLog.value
    .filter(line => (
      (line.includes('[MEAS') && !line.includes('00002a19'))
      || line.includes('[COUNTER EP')
    ))
    .slice(0, 80);
  const message = [
    'Current app values:',
    ...(currentValues.length ? currentValues : ['No counter/state values']),
    '',
    'Recent counter/state BLE activity and counter writes:',
    'READ = initial read, POLL = app read, NOTIFY = sensor notification, SAME = unchanged bytes',
    ...(lines.length ? lines : ['No counter/state BLE activity']),
  ].join('\n');
  const alert = await alertController.create({
    header: 'BLE measurement log',
    message,
    cssClass: 'ble-measurement-log-alert',
    buttons: ['OK'],
  });
  await alert.present();
};

const presentCounterToast = async (message: string, color: 'success' | 'danger' | 'warning') => {
  const toast = await toastController.create({
    message,
    color,
    duration: 2500,
    position: 'bottom',
    positionAnchor: 'sensor-mobile-tabs',
  });
  await toast.present();
};

const openCounterEditor = async (
  measurementId: string,
  endpoint: number | null,
  displayedValue: SensorValue,
  label: string,
) => {
  if (endpoint === null || counterUpdateBusy.value) return;

  const alert = await alertController.create({
    header: label,
    message: localize('@counterValueLabel'),
    inputs: [{
      name: 'counterValue',
      type: 'number',
      value: '',
      min: 0,
      max: 4294967295,
      placeholder: typeof displayedValue === 'number' ? String(displayedValue) : '0',
      attributes: {
        inputmode: 'numeric',
        step: '1',
      },
    }],
    buttons: [
      {
        text: localize('@cancel'),
        role: 'cancel',
      },
      {
        text: `${ble.osaAuthenticated.value === true ? '🔓' : '🔒'} ${localize('@counterConfirmLabel')}`,
        role: 'confirm',
        handler: (values: { counterValue?: unknown }) => {
          const value = parseCounterValue(values.counterValue);
          if (value === null) {
            void presentCounterToast(localize('@counterInvalidValue'), 'warning');
            return false;
          }
          void updateCounter(measurementId, endpoint, value);
          return true;
        },
      },
    ],
  });
  await alert.present();
};

const updateCounter = async (measurementId: string, endpoint: number | null, value: number) => {
  if (endpoint === null || counterUpdateBusy.value) return;
  if (developerModeEnabled.value) counterFrameDebugVisible.value = true;
  counterUpdateBusy.value = true;
  counterUpdateStates.value = {
    ...counterUpdateStates.value,
    [measurementId]: { state: 'sending' },
  };
  try {
    const device = ble.connectedDevice.value;
    await ble.setCounterValue(
      endpoint,
      value,
      SHARED_OTA_APP_KEY_HEX,
      getDeviceDevEui(device),
    );
    counterUpdateStates.value = {
      ...counterUpdateStates.value,
      [measurementId]: { state: 'success' },
    };
    await presentCounterToast(localize('@counterUpdateSuccess'), 'success');
  } catch (error) {
    console.error(`Failed to update counter endpoint ${endpoint}`, error);
    counterUpdateStates.value = {
      ...counterUpdateStates.value,
      [measurementId]: { state: 'error' },
    };
    if (ble.osaAuthenticated.value === false) {
      await presentAuthorizationDeniedAlert(localize);
    } else {
      await presentCounterToast(localize('@counterUpdateFailed'), 'danger');
    }
  } finally {
    counterUpdateBusy.value = false;
  }
};

function clearAllHistories() {
  if (__INTERNAL_TOOLS_BUILD__ && internalToolsEnabled.value) ble.clearMeasurementHistory();
}

const pollAllMeasurements = async () => {
  if (!__INTERNAL_TOOLS_BUILD__ || !internalToolsEnabled.value) return;
  if (pollingAllMeasurements.value) return;
  pollingAllMeasurements.value = true;
  try {
    await ble.pollAllMeasurements();
  } finally {
    pollingAllMeasurements.value = false;
  }
};

const localize = (key: string): string => {
  if (!key.startsWith('@')) return key;
  return languages.value[currentLanguage.value][key.substring(1)] ?? key;
};

onMounted(async () => {
  try {
    const cacheBuster = `?v=${Date.now()}`;
    const [enResponse, frResponse] = await Promise.all([
      axios.get<Translations>(enUS + cacheBuster),
      axios.get<Translations>(frFR + cacheBuster),
    ]);
    languages.value.en = enResponse.data;
    languages.value.fr = frResponse.data;
  } catch (error) {
    console.error('Failed to load localization files', error);
  }
});

const openConfiguration = () => {
  router.push('/tabs/downlink');
};

const cycleBannerPreview = () => {
  bannerPreviewIndex.value = (bannerPreviewIndex.value + 1) % bannerPreviewStates.length;
};

const toggleDebugTools = () => {
  debugToolsVisible.value = !debugToolsVisible.value;
  sessionStorage.setItem(debugToolsStorageKey, String(debugToolsVisible.value));
};
</script>

<style scoped>
.sensor-data-content {
  --background: var(--app-page-background);
}

.native-with-sensor-navigation {
  --padding-top: var(--sensor-mobile-header-height);
  --padding-bottom: calc(62px + env(safe-area-inset-bottom));
}

.sensor-data-container {
  width: min(100%, 720px);
  margin: 0 auto;
  padding: 20px 12px;
}

.dashboard-section + .dashboard-section {
  margin-top: 24px;
}

.section-title {
  margin: 0 4px 10px;
  color: var(--app-text-secondary);
  font-size: 0.9rem;
  font-weight: 700;
  letter-spacing: 0.02em;
}

.sensor-section-title-skeleton {
  display: block;
  width: 118px;
  height: 14px;
  border-radius: 999px;
  background: rgba(var(--ion-color-medium-rgb), 0.18);
}

.section-title--skeleton {
  display: flex;
  min-height: 20px;
  align-items: center;
}

.sensor-section-title-skeleton--history {
  width: 76px;
}

.sensor-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.sensor-card-skeleton {
  position: relative;
  min-height: 102px;
  padding: 12px 14px;
  overflow: hidden;
  background: var(--ion-card-background, var(--ion-background-color));
  border: 1px solid var(--app-nav-border);
  border-radius: 16px;
  box-shadow: 0 4px 14px rgba(28, 35, 45, 0.08);
}

.sensor-card-skeleton::after {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    105deg,
    transparent 30%,
    rgba(var(--ion-color-medium-rgb), 0.12) 46%,
    rgba(var(--ion-color-medium-rgb), 0.2) 50%,
    rgba(var(--ion-color-medium-rgb), 0.12) 54%,
    transparent 70%
  );
  content: '';
  transform: translateX(-100%);
  animation: sensor-card-skeleton-shimmer 1.5s ease-in-out infinite;
}

.sensor-card-skeleton__icon,
.sensor-card-skeleton__line,
.sensor-card-skeleton__chart {
  display: block;
  background: rgba(var(--ion-color-medium-rgb), 0.18);
  border-radius: 999px;
}

.sensor-card-skeleton__icon {
  width: 32px;
  height: 32px;
  margin-bottom: 18px;
  border-radius: 10px;
}

.sensor-card-skeleton__heading {
  display: flex;
  align-items: center;
  gap: 9px;
}

.sensor-card-skeleton__heading .sensor-card-skeleton__icon {
  flex: 0 0 32px;
  margin-bottom: 0;
}

.sensor-card-skeleton__line--label {
  width: 68%;
  height: 10px;
}

.sensor-card-skeleton__line--value {
  width: 48%;
  height: 18px;
  margin-top: 12px;
}

.sensor-card-skeleton--state {
  min-height: 134px;
  padding: 14px;
}

.sensor-card-skeleton--state-compact {
  min-height: 108px;
  padding: 12px 14px 8px;
}

.sensor-card-skeleton--state-wide {
  grid-column: 1 / -1;
}

.sensor-card-skeleton--state .sensor-card-skeleton__line--label {
  width: 72px;
}

.sensor-card-skeleton__states {
  display: grid;
  grid-template-columns: repeat(var(--state-columns), minmax(38px, 1fr));
  gap: 6px;
  margin-top: 12px;
}

.sensor-card-skeleton--state-compact .sensor-card-skeleton__states {
  margin-top: 8px;
}

.sensor-card-skeleton__state {
  display: flex;
  min-width: 38px;
  min-height: 56px;
  align-items: center;
  flex-direction: column;
  gap: 7px;
  padding: 7px 4px 8px;
  border: 1px solid rgba(var(--ion-color-medium-rgb), 0.1);
  border-radius: 12px;
  background: rgba(var(--ion-color-medium-rgb), 0.08);
}

.sensor-card-skeleton--state-single .sensor-card-skeleton__state {
  min-height: 44px;
  flex-direction: row;
  justify-content: center;
  gap: 10px;
  padding: 6px 12px;
}

.sensor-card-skeleton--state-compact:not(.sensor-card-skeleton--state-single) .sensor-card-skeleton__state {
  min-height: 44px;
  gap: 5px;
  padding: 5px 4px 6px;
}

.sensor-card-skeleton__state-label {
  width: 18px;
  height: 8px;
  border-radius: 999px;
  background: rgba(var(--ion-color-medium-rgb), 0.2);
}

.sensor-card-skeleton__state-indicator {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: rgba(var(--ion-color-medium-rgb), 0.25);
  box-shadow: 0 0 0 4px rgba(var(--ion-color-medium-rgb), 0.08);
}

.sensor-card-skeleton--history {
  grid-column: 1 / -1;
  min-height: 239px;
  padding: 16px;
}

.sensor-card-skeleton__chart {
  width: 100%;
  height: 145px;
  margin-top: 24px;
  border-radius: 12px;
  opacity: 0.65;
}

@keyframes sensor-card-skeleton-shimmer {
  to { transform: translateX(100%); }
}

@media (prefers-reduced-motion: reduce) {
  .sensor-card-skeleton::after {
    animation: none;
  }
}


.debug-corner {
  position: fixed;
  left: 12px;
  bottom: calc(64px + env(safe-area-inset-bottom));
  z-index: 1100;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
}

.debug-actions {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
}

.debug-toggle {
  min-width: 52px;
  margin: 4px 4px 0;
  padding: 5px 10px;
  border: 1px solid rgba(255, 255, 255, 0.4);
  border-radius: 999px;
  color: #fff;
  background: rgba(73, 78, 86, 0.9);
  box-shadow: 0 2px 5px rgba(28, 35, 45, 0.2);
  cursor: pointer;
  font-size: 0.68rem;
  font-family: inherit;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.debug-toggle--collapsed {
  min-width: 44px;
  opacity: 0.72;
}

:global(.ble-measurement-log-alert .alert-message) {
  max-height: 50vh;
  overflow: auto;
  text-align: left;
  white-space: pre-wrap;
}

.app-frame-debug-corner {
  position: fixed;
  right: 12px;
  bottom: calc(74px + env(safe-area-inset-bottom));
  z-index: 1100;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 6px;
}

.app-frame-debug-panel {
  width: min(360px, calc(100vw - 24px));
  max-height: 34vh;
  overflow: hidden;
  border: 1px solid var(--app-border);
  border-radius: 10px;
  background: var(--app-surface);
  color: var(--app-text);
  box-shadow: 0 8px 24px rgba(28, 35, 45, 0.24);
}

.app-frame-debug-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4px 8px 4px 12px;
  border-bottom: 1px solid var(--app-border);
}

.app-frame-debug-logs {
  max-height: 26vh;
  padding: 8px 10px;
  overflow: auto;
  font-family: 'Courier New', Courier, monospace;
  font-size: 0.7rem;
  line-height: 1.45;
  overflow-wrap: anywhere;
  user-select: text;
}

.app-frame-debug-empty {
  color: var(--app-text-muted);
  font-style: italic;
}

.app-frame-debug-toggle {
  margin: 0;
  font-size: 0.68rem;
}

</style>
