<template>
  <div class="height-diagram" :class="{ 'speed-diagram': speed }">
    <div class="height-sketch" :class="{ 'height-reference-sketch': isHeight }">
      <header v-if="!speed" class="height-header">
        <strong>{{ localize('@altoVisualRadar') }}</strong>
        <button v-if="isHeight && fields.TotalHeightCm" type="button" class="height-reference" :class="{ 'height-invalid': fields.TotalHeightCm.invalid }"
          @click="emit('edit', 'TotalHeightCm', $event)">
          <strong>{{ localize('@altoHeightReference') }}</strong>
          <span>{{ fields.TotalHeightCm.value }}</span>
        </button>
      </header>

      <template v-if="range">
        <div class="height-grid height-headings">
          <span>{{ localize('@altoHeightPeriods') }}</span>
          <span>{{ localize('@altoHeightThresholds') }}</span>
          <span>{{ localize('@altoVisualAlarms') }}</span>
        </div>
        <div ref="plot" class="height-grid height-plot">
          <div class="height-bands">
            <div v-for="band in bands" :key="band.field" class="height-band"
              :style="{ top: `${band.top}%`, height: `${band.size}%` }"></div>
          </div>
          <div class="height-period-rail">
            <template v-for="period in periodLabels" :key="period.field">
              <button type="button" class="height-period"
                :class="{ 'height-period-compact': period.compact, 'height-period-linked': period.linked }"
                :style="{ top: `${period.top}%`, height: `${period.height}%` }"
                :aria-label="fieldLabel(period.field)" @click="emit('edit', period.field, $event)">
                <strong>{{ period.caption }}</strong><span>{{ fields[period.field].value }}</span>
              </button>
              <div v-if="period.linked" class="height-period-link" aria-hidden="true"
                :style="{ '--band-center': `${period.anchor}%`, '--label-center': `${period.top + period.height / 2}%` }">
                <span></span>
              </div>
            </template>
          </div>
          <div v-if="speed && range.min < 0 && range.max > 0" class="speed-zero" aria-hidden="true"
            :style="{ top: `${position(0, range)}%` }"></div>
          <div v-for="alarm in alarmGuides" :key="alarm.field" class="height-alarm-guide" aria-hidden="true"
            :style="{ gridColumn: `4 / ${alarm.column}`, '--alarm-position': `${alarm.position}%` }"></div>
          <div v-for="point in thresholdPoints" :key="point.field" class="height-lane"
            :class="{ 'height-alarm': point.alarm, 'height-alarm-connected': point.guide, 'height-lane-unset': point.unset && !fields[point.field].disabled }"
            :style="{ gridColumn: point.column, '--alarm-position': point.guide ? `${point.position}%` : undefined }"
            @click.self="placeThreshold(point.field, $event)">
            <button v-if="point.position !== undefined" type="button" class="height-handle"
              :class="{ 'height-invalid': fields[point.field].invalid && drag?.field !== point.field, 'height-handle-unset': point.unset }"
              :style="{ top: `${point.position}%` }"
              :disabled="fields[point.field].disabled"
              :aria-label="fieldLabel(point.field)"
              @pointerdown="startDrag(point.field, $event)" @pointermove="moveDrag"
              @pointerup="finishDrag" @pointercancel="cancelDrag" @lostpointercapture="cancelDrag"
              @click="clickHandle(point.field, $event)">
              <strong>{{ point.caption }}</strong>
              <span>{{ drag?.field === point.field && drag.moved ? formatAxisValue(drag.value) : fields[point.field].value }}</span>
            </button>
          </div>
          <div class="height-scale">
            <span v-for="tick in ticks" :key="tick.value" class="height-tick" aria-hidden="true" :style="{ top: `${tick.position}%` }">
              {{ formatAxisValue(tick.value) }}
            </span>
            <div v-if="speed && range.min < 0 && range.max > 0" class="speed-directions"
              :style="{ top: `${position(0, range)}%` }">
              <span role="img" :aria-label="localize('@altoSpeedRising')">↑</span>
              <span role="img" :aria-label="localize('@altoSpeedFalling')">↓</span>
            </div>
          </div>
        </div>
        <p v-if="isHeight && range.min > 0" class="height-break">
          {{ localize('@altoHeightScaleBreak').replace('{distance}', formatAxisValue(range.max - range.min)) }}
        </p>
        <p v-if="!speed" class="height-bottom">{{ bottomLabel }}</p>
      </template>
      <p v-else-if="isHeight" class="height-hint">{{ localize('@altoHeightSetReference') }}</p>
    </div>

    <div v-if="unplacedThresholds.length || detachedPeriods.length" class="height-detached">
      <button v-for="point in unplacedThresholds" :key="point.field" type="button" class="height-handle height-unplaced"
        :class="{ 'height-invalid': fields[point.field].invalid, 'height-alarm': point.alarm }"
        :disabled="fields[point.field].disabled" :aria-label="fieldLabel(point.field)"
        @click="emit('edit', point.field, $event)">
        <strong>{{ point.caption }}</strong><span>{{ fields[point.field].value }}</span>
      </button>
      <button v-for="period in detachedPeriods" :key="period.field" type="button" class="height-period"
        :aria-label="fieldLabel(period.field)" @click="emit('edit', period.field, $event)">
        <strong>{{ period.caption }}</strong><span>{{ fields[period.field].value }}</span>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { altoVisualLayout, altoVisualSpeedLayout, type AltoVisualMode } from '@/utils/altoVisualLayout';

type Range = { min: number; max: number };
type Field = { value: string; label: string; disabled: boolean; invalid: boolean; metres?: number; bounds?: Range };
const props = defineProps<{
  mode: AltoVisualMode;
  speed?: boolean;
  range?: Range;
  fields: Record<string, Field>;
  locale: string;
  localize: (key: string) => string;
}>();
const emit = defineEmits<{
  edit: [field: string, event: MouseEvent];
  'update:threshold': [field: string, value: string];
}>();

const isHeight = computed(() => !props.speed && props.mode === 'height_config');
const descending = computed(() => props.speed || isHeight.value);
const layout = computed(() => props.speed ? altoVisualSpeedLayout[props.mode] : altoVisualLayout[props.mode]);
const thresholds = computed(() => {
  const { cadence, alarms } = layout.value;
  const [first, second] = descending.value ? [3, 1] as const : [1, 3] as const;
  return [
    { field: cadence[first][0], caption: cadence[first][1], column: 2, alarm: false },
    { field: cadence[second][0], caption: cadence[second][1], column: 3, alarm: false },
    { field: alarms[first][0], caption: alarms[first][1], column: 5, alarm: true },
    { field: alarms[second][0], caption: alarms[second][1], column: 6, alarm: true },
  ];
});
const periods = computed(() => {
  const { cadence } = layout.value;
  return [cadence[0], cadence[2], cadence[4]].map(([field, caption]) => ({ field, caption }));
});
const standardBandSize = 15;
const periodGap = 1.25;
const plot = ref<HTMLElement>();
const drag = ref<{ field: string; id: number; start: number; value: number; offset: number; moved: boolean }>();
let suppressClick = false;

const numberFormat = computed(() => new Intl.NumberFormat(props.locale, {
  maximumFractionDigits: 2,
  signDisplay: props.speed ? 'exceptZero' : 'auto',
}));
const formatAxisValue = (value: number) => `${numberFormat.value.format(value)} ${props.speed ? 'm/h' : 'm'}`;
const bottomLabel = computed(() => {
  if (isHeight.value) return `${props.localize('@altoVisualBottom')} · ${formatAxisValue(0)}`;
  return props.localize('@altoDistanceWaterReference');
});
const fieldLabel = (field: string) => `${props.fields[field].label}, ${props.fields[field].value}`;
const roundCentimetre = (value: number) => Math.round(value * 100) / 100;
const axisTop = (range: Range) => descending.value ? range.max : range.min;
const axisBottom = (range: Range) => descending.value ? range.min : range.max;
const position = (value: number, range: Range) => (value - axisTop(range)) * 100 / (axisBottom(range) - axisTop(range));
const clamp = (value: number, range: Range) => Math.max(range.min, Math.min(range.max, value));
const plottedMetres = (metres: number | undefined, range: Range) => clamp(metres ?? axisBottom(range), range);

const fieldMetres = (field: string) => drag.value?.moved && drag.value.field === field
  ? drag.value.value
  : props.fields[field]?.metres;

const thresholdPoints = computed(() => thresholds.value.filter(point => props.fields[point.field]).map(point => {
  const metres = fieldMetres(point.field);
  const range = props.range;
  return {
    ...point,
    unset: metres === undefined,
    guide: Boolean(range && point.alarm && metres !== undefined),
    position: range ? position(plottedMetres(metres, range), range) : undefined,
  };
}));
const alarmGuides = computed(() => thresholdPoints.value.filter(point => point.guide));
const unplacedThresholds = computed(() => thresholdPoints.value.filter(point => point.position === undefined));

const ticks = computed(() => {
  const range = props.range;
  if (!range) return [];
  const count = Math.min(4, Math.round((range.max - range.min) * 100));
  return Array.from({ length: count + 1 }, (_, index) => {
    const value = roundCentimetre(axisTop(range) + index * (axisBottom(range) - axisTop(range)) / count);
    return { value, position: position(value, range) };
  });
});

const bands = computed(() => {
  const upper = fieldMetres(layout.value.cadence[1][0]);
  const lower = fieldMetres(layout.value.cadence[3][0]);
  const range = props.range;
  if (!range || upper === undefined || lower === undefined) return [];
  const upperEdge = position(upper, range);
  const lowerEdge = position(lower, range);
  if (upperEdge < 0 || lowerEdge > 100 || upperEdge >= lowerEdge) return [];
  const edges = [0, upperEdge, lowerEdge, 100];
  return periods.value.map((period, index) => ({ ...period, top: edges[index], size: edges[index + 1] - edges[index] }));
});
const periodLabels = computed(() => {
  const labels = bands.value.filter(band => props.fields[band.field]).map(band => {
    const compact = band.size < standardBandSize;
    return { ...band, compact, height: compact ? 9 : 13, anchor: band.top + band.size / 2 };
  });
  let remaining = labels.reduce((height, label) => height + label.height + periodGap, -periodGap);
  let nextTop = 0;
  return labels.map(label => {
    const ideal = label.anchor - label.height / 2;
    const top = Math.max(nextTop, Math.min(ideal, 100 - remaining));
    nextTop = top + label.height + periodGap;
    remaining -= label.height + periodGap;
    return { ...label, top, linked: label.size < label.height || Math.abs(top - ideal) > 0.01 };
  });
});
const detachedPeriods = computed(() => periods.value.filter(period => props.fields[period.field] &&
  !periodLabels.value.some(label => label.field === period.field)));

const heightAt = (field: string, clientY: number) => {
  const range = props.range;
  const bounds = props.fields[field]?.bounds;
  const rect = plot.value?.getBoundingClientRect();
  if (!range || !bounds || bounds.min > bounds.max || !rect?.height) return undefined;
  const value = axisTop(range) + (clientY - rect.top) * (axisBottom(range) - axisTop(range)) / rect.height;
  return clamp(roundCentimetre(value), bounds);
};

const placeThreshold = (field: string, event: MouseEvent) => {
  const { disabled, metres } = props.fields[field];
  if (disabled || metres !== undefined) return;
  const value = heightAt(field, event.clientY);
  if (value !== undefined) emit('update:threshold', field, value.toString());
};

const startDrag = (field: string, event: PointerEvent) => {
  if (drag.value || event.button !== 0 || !props.range || !plot.value) return;
  suppressClick = false;
  const { bounds, metres, disabled } = props.fields[field];
  if (disabled || !bounds || bounds.min > bounds.max) return;
  const { top, height } = plot.value.getBoundingClientRect();
  if (!height) return;
  const value = plottedMetres(metres, props.range);
  drag.value = { field, id: event.pointerId, start: event.clientY, value,
    offset: event.clientY - top - height * position(value, props.range) / 100, moved: false };
  (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
};

const moveDrag = (event: PointerEvent) => {
  const current = drag.value;
  if (!current || current.id !== event.pointerId) return;
  if (!current.moved && Math.abs(event.clientY - current.start) < 4) return;
  const value = heightAt(current.field, event.clientY - current.offset);
  if (value === undefined) return;
  current.value = value;
  current.moved = true;
};

const finishDrag = (event: PointerEvent) => {
  moveDrag(event);
  const current = drag.value;
  if (!current || current.id !== event.pointerId) return;
  drag.value = undefined;
  suppressClick = current.moved;
  if (current.moved) emit('update:threshold', current.field, current.value.toString());
};

const cancelDrag = (event: PointerEvent) => {
  if (drag.value?.id === event.pointerId) drag.value = undefined;
};

const clickHandle = (field: string, event: MouseEvent) => {
  if (!suppressClick || event.detail === 0) emit('edit', field, event);
  suppressClick = false;
};

watch(() => props.range, () => { drag.value = undefined; });
</script>

<style scoped>
.height-diagram { padding: 12px 8px; }
.height-reference-sketch {
  position: relative;
  padding-inline-start: 10px;
  border-inline-start: 2px solid #5da7bf;
}
.height-reference-sketch::before, .height-reference-sketch::after {
  position: absolute;
  inset-inline-start: 0;
  width: 7px;
  border-block-start: 2px solid #5da7bf;
  content: '';
}
.height-reference-sketch::before { inset-block-start: 0; }
.height-reference-sketch::after { inset-block-end: 0; }
.height-header { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px; }
.height-header > strong { padding-inline-start: 4px; }
.height-grid {
  display: grid;
  grid-template-columns: minmax(44px, 1fr) repeat(2, minmax(34px, 1fr)) minmax(47px, .75fr) repeat(2, minmax(34px, 1fr));
  gap: 3px;
}
.height-headings { margin-block: 15px 3px; text-align: center; color: var(--app-text-secondary); font-size: .73rem; font-weight: 650; }
.height-headings span:nth-child(2) { grid-column: 2 / span 2; }
.height-headings span:nth-child(3) { grid-column: 5 / span 2; }
.height-plot { position: relative; height: 320px; margin-block: 24px; }
.speed-zero { position: absolute; inset-inline: 0; border-top: 1px solid #5da7bf; pointer-events: none; }
.height-bands, .height-period-rail, .height-lane, .height-scale, .height-alarm-guide { position: relative; grid-row: 1; }
.height-bands { grid-column: 1 / span 3; }
.height-band {
  position: absolute;
  inset-inline: 0;
  background: rgba(37, 132, 103, .12);
  border-block-start: 1px solid #548f7f;
}
.height-band:nth-child(even) { background: rgba(37, 132, 103, .22); }
.height-period-rail { grid-column: 1; z-index: 1; pointer-events: none; }
.height-period-rail > .height-period {
  position: absolute;
  inset-inline-start: 0;
  width: 100%;
  min-height: 0;
  pointer-events: auto;
}
.height-period-rail > .height-period-compact {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  column-gap: 4px;
  padding: 1px;
  line-height: 1.05;
}
.height-period-compact span { white-space: nowrap; }
.height-period-rail > .height-period-linked { width: calc(100% - 8px); }
.height-period-link { position: absolute; inset-block: 0; inset-inline-end: 0; width: 8px; color: #387563; }
.height-period-link::before, .height-period-link::after { position: absolute; content: ''; }
.height-period-link::before {
  inset-block-start: min(var(--band-center), var(--label-center));
  inset-inline-end: 2px;
  height: calc(max(var(--band-center), var(--label-center)) - min(var(--band-center), var(--label-center)));
  border-inline-end: 1px solid;
}
.height-period-link::after {
  inset-block-start: var(--label-center);
  inset-inline: 0 2px;
  border-block-start: 1px solid;
}
.height-period-link span {
  position: absolute;
  inset-block-start: var(--band-center);
  inset-inline-end: 1px;
  width: 4px;
  height: 4px;
  transform: translateY(-50%);
  border-radius: 50%;
  background: currentColor;
}
.height-lane { border-inline-start: 1px dashed #548f7f; }
.height-lane.height-alarm { border-color: var(--ion-color-primary-shade); }
.height-alarm-guide, .height-alarm-connected::before { pointer-events: none; }
.height-alarm-guide::before, .height-alarm-connected::before {
  position: absolute;
  inset-block-start: var(--alarm-position);
  inset-inline-start: 0;
  border-block-start: 1px solid var(--ion-color-primary-shade);
  content: '';
}
.height-alarm-guide::before { inset-inline-end: -3px; }
.height-alarm-connected::before { inset-inline-start: -1px; inset-inline-end: 50%; }
.height-lane-unset { cursor: crosshair; }
.height-scale { grid-column: 4; border-inline-start: 1px solid var(--app-border-strong); }
.height-tick {
  position: absolute;
  inset-inline-start: 0;
  transform: translateY(-50%);
  color: var(--app-text-secondary);
  white-space: nowrap;
  font-size: clamp(.6rem, 1.4vw, .73rem);
  background: var(--app-surface-subtle);
}
.height-tick::before { content: ''; display: inline-block; width: 4px; margin-inline-end: 2px; border-top: 1px solid; vertical-align: middle; }
.height-reference, .height-period, .height-handle {
  border: 1px solid var(--app-border-strong);
  border-radius: 8px;
  background: var(--app-surface);
  color: var(--app-text);
  font-variant-numeric: tabular-nums;
  cursor: pointer;
}
.height-reference { min-height: 44px; padding: 5px 9px; font-size: .8rem; }
.height-reference span { margin-inline-start: 6px; white-space: nowrap; }
.height-period {
  display: grid;
  place-content: center;
  min-height: 40px;
  padding: 2px;
  font-size: .7rem;
  text-align: center;
}
.height-period strong { color: var(--app-text-secondary); }
.height-handle {
  position: absolute;
  inset-inline: 0;
  transform: translateY(-50%);
  display: grid;
  place-content: center;
  width: min(100%, 74px);
  min-height: 44px;
  margin-inline: auto;
  padding: 1px;
  font-size: clamp(.62rem, 1.5vw, .78rem);
  text-align: center;
  touch-action: none;
  user-select: none;
  cursor: ns-resize;
}
.height-handle strong { color: #268064; }
.height-handle-unset { border-style: dashed; }
.height-alarm strong { color: var(--ion-color-primary-shade); }
.height-invalid { border-color: var(--ion-color-danger); }
.height-invalid span { color: var(--ion-color-danger); }
.height-bottom, .height-break, .height-hint { margin: 0; padding: 8px; color: var(--app-text-secondary); font-size: .8rem; text-align: center; }
.height-bottom { border-block-start: 1px solid #5da7bf; background: rgba(67, 174, 218, .12); }
.height-break { border-block-start: 2px dashed var(--app-border-strong); }
.height-detached { display: flex; flex-wrap: wrap; gap: 5px; padding-block-start: 8px; }
.height-detached button { flex: 1 1 54px; max-width: 74px; }
.height-unplaced { position: static; transform: none; width: auto; margin: 0; cursor: pointer; touch-action: manipulation; }
.height-unplaced:disabled { opacity: .55; cursor: default; }
.height-diagram button:focus-visible { outline: 2px solid var(--ion-color-primary); outline-offset: 1px; }
.speed-diagram .height-grid {
  grid-template-columns: minmax(44px, 1fr) repeat(2, minmax(34px, 1fr)) minmax(58px, .75fr) repeat(2, minmax(34px, 1fr));
}
.speed-diagram .height-tick { background: var(--app-surface); }
.speed-directions {
  position: absolute;
  inset-inline-start: -1px;
  display: grid;
  gap: 8px;
  transform: translate(-50%, -50%);
  color: var(--app-text-secondary);
  font-size: 1rem;
  font-weight: 700;
  line-height: 1;
  pointer-events: none;
}
</style>
