<template>
  <ion-label position="stacked">{{ localize(label) }}</ion-label>
  
  <div class="slider-container">
    <ion-range
      class="float-range"
      :min="currentMin"
      :max="hasFixedValue ? currentMax + step : currentMax"
      :step="step"
      :value="rangeValue"
      :disabled="rangeDisabled"
      pin="false"
      snaps="true"
      :ticks="showTicks"
      @ionChange="onRangeChange"
      @ionInput="onRangeInput"
    ></ion-range>

    <ion-chip
      v-if="!isEditing"
      class="float-chip"
      :class="{ 'float-chip-invalid': preservedValueError }"
      :disabled="disabled"
      :aria-invalid="preservedValueError ? true : undefined"
      :title="preservedValueError ? localize(preservedValueError) : undefined"
      @click="startEditing"
    >
      {{ displayValue }}
    </ion-chip>

    <ion-input
      v-else
      class="float-input"
      v-model="inputValue"
      inputmode="decimal"
      @ionBlur="finishEditing"
      @keyup.enter="finishEditing"
      @ionInput="onInputChange"
      ref="floatInputRef"
      :class="{ 'invalid-input': isInvalid }"
    ></ion-input>
  </div>
  
  <div v-if="isInvalid" class="error-message" role="status">
    {{ errorMessage }}
  </div>
</template>

<script setup>
import { ref, watch, computed, nextTick } from 'vue';
import { useRangeTicks } from '@/composables/useRangeTicks';

const props = defineProps({
  label: String,
  value: String,
  min: {
    type: Number,
    default: 0
  },
  max: {
    type: Number,
    default: 100
  },
  step: {
    type: Number,
    default: 0.01
  },
  precision: {
    type: Number,
    default: 2
  },
  groupName: String,
  paramName: String,
  disabled: Boolean,
  preserveValue: Boolean,
  localize: {
    type: Function,
    required: true
  }
});

const currentValue = ref(props.preserveValue && !props.value ? null : parseFloat(props.value) || 0);
const isInvalid = ref(false);
const errorMessage = ref('');
const currentMin = ref(props.min);
const currentMax = ref(props.max);
const isEditing = ref(false);
const inputValue = ref('');
const floatInputRef = ref(null);
const showTicks = useRangeTicks(
  () => currentMin.value,
  () => currentMax.value,
  () => props.step,
);
const emit = defineEmits(['update:value']);

// Format the display value with the correct number of decimal places
const displayValue = computed(() => {
  return currentValue.value?.toFixed(props.precision) ?? '—';
});

const hasFixedValue = computed(() => props.preserveValue && currentMin.value === currentMax.value);
const rangeDisabled = computed(() => props.disabled || hasFixedValue.value);

const preservedValueError = computed(() => {
  if (!props.preserveValue || props.disabled) return undefined;
  if (currentValue.value === null) return '@thresholdNotSet';
  if (currentValue.value < currentMin.value || currentValue.value > currentMax.value) return '@thresholdOutOfRange';
  return undefined;
});

const rangeValue = computed(() => {
  if (!props.preserveValue) return currentValue.value;
  const value = currentValue.value ?? (currentMin.value + currentMax.value) / 2;
  return Math.min(currentMax.value, Math.max(currentMin.value, value));
});

// Watch for min/max props changes
watch(() => props.min, (newMin) => {
  currentMin.value = newMin;
  validateCurrentValue();
});

watch(() => props.max, (newMax) => {
  currentMax.value = newMax;
  validateCurrentValue();
});

// Validate current value against new constraints
const validateCurrentValue = () => {
  if (props.preserveValue) return;
  if (currentValue.value < currentMin.value) {
    isInvalid.value = true;
    errorMessage.value = `Value should be at least ${currentMin.value}`;
    // Auto-adjust to minimum value
    currentValue.value = currentMin.value;
    emit('update:value', { 
      newValue: currentValue.value.toString(),
      groupName: props.groupName, 
      paramName: props.paramName 
    });
  } else if (currentValue.value > currentMax.value) {
    isInvalid.value = true;
    errorMessage.value = `Value should not exceed ${currentMax.value}`;
    // Auto-adjust to maximum value
    currentValue.value = currentMax.value;
    emit('update:value', { 
      newValue: currentValue.value.toString(),
      groupName: props.groupName, 
      paramName: props.paramName 
    });
  } else {
    isInvalid.value = false;
    errorMessage.value = '';
  }
};

const onRangeChange = (event) => {
  if (rangeDisabled.value) return;
  let newValue = parseFloat(event.detail.value);
  
  // Ensure the value is properly rounded to respect precision
  newValue = parseFloat(newValue.toFixed(props.precision));
  
  currentValue.value = newValue;
  emit('update:value', { 
    newValue: newValue.toString(), 
    groupName: props.groupName, 
    paramName: props.paramName 
  });
};

const onRangeInput = (event) => {
  if (rangeDisabled.value) return;
  let newValue = parseFloat(event.detail.value);
  
  // Ensure the value is properly rounded to respect precision
  newValue = parseFloat(newValue.toFixed(props.precision));
  
  currentValue.value = newValue;
};

const startEditing = async () => {
  if (props.disabled) return;
  inputValue.value = hasFixedValue.value
    ? currentMin.value.toFixed(props.precision)
    : currentValue.value === null ? '' : displayValue.value;
  isEditing.value = true;
  
  await nextTick();
  
  setTimeout(() => {
    if (floatInputRef.value) {
      if (typeof floatInputRef.value.setFocus === 'function') {
        floatInputRef.value.setFocus();
      } else {
        const nativeInput = floatInputRef.value.$el.querySelector('input');
        if (nativeInput) {
          nativeInput.focus();
          nativeInput.select();
        }
      }
    }
  }, 50);
};

const onInputChange = (event) => {
  if (event.target && event.target.value !== undefined) {
    inputValue.value = event.target.value;
  }
};

const finishEditing = () => {
  if (props.disabled || !isEditing.value) return;
  if (props.preserveValue) {
    const text = inputValue.value.trim().replace(',', '.');
    const value = /^-?(?:\d+(?:\.\d*)?|\.\d+)$/.test(text) ? Number(text) : NaN;
    currentValue.value = Number.isFinite(value) ? Number(value.toFixed(props.precision)) : null;
    isEditing.value = false;
    emit('update:value', {
      newValue: currentValue.value?.toString() ?? '',
      groupName: props.groupName,
      paramName: props.paramName,
    });
    return;
  }
  if (!inputValue.value) {
    inputValue.value = displayValue.value;
    isEditing.value = false;
    return;
  }
  
  // Handle decimal input with localization (comma or period)
  const sanitizedValue = inputValue.value.toString().replace(',', '.');
  const floatValue = parseFloat(sanitizedValue);
  
  if (!isNaN(floatValue)) {
    // Round to the specified precision
    const roundedValue = parseFloat(floatValue.toFixed(props.precision));
    
    // Check if the value is within range
    if (roundedValue >= currentMin.value && roundedValue <= currentMax.value) {
      currentValue.value = roundedValue;
      isInvalid.value = false;
      errorMessage.value = '';
      emit('update:value', { 
        newValue: roundedValue.toString(), 
        groupName: props.groupName, 
        paramName: props.paramName 
      });
    } else {
      isInvalid.value = true;
      if (roundedValue < currentMin.value) {
        errorMessage.value = `Value should be at least ${currentMin.value}`;
        currentValue.value = currentMin.value;
      } else {
        errorMessage.value = `Value should not exceed ${currentMax.value}`;
        currentValue.value = currentMax.value;
      }
      emit('update:value', { 
        newValue: currentValue.value.toString(), 
        groupName: props.groupName, 
        paramName: props.paramName 
      });
    }
  }
  
  setTimeout(() => {
    isEditing.value = false;
  }, 100);
};

watch(() => props.disabled, (disabled) => {
  if (disabled) isEditing.value = false;
});

watch(() => props.value, (newValue) => {
  if (props.preserveValue && !newValue) {
    currentValue.value = null;
    return;
  }
  if (newValue) {
    const parsedValue = parseFloat(newValue);
    if (!isNaN(parsedValue)) {
      currentValue.value = parsedValue;
      validateCurrentValue();
      if (!isEditing.value) {
        inputValue.value = displayValue.value;
      }
    }
  }
});
</script>

<style scoped>
.separator {
  flex: 0.3 1 0px;
  width: 1%;
  height: 100%;
}

.slider-container {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  margin-top: 6px;
}

.float-range {
  flex: 1;
  min-width: 0;
  --bar-height: 5px;
  --bar-border-radius: 999px;
  --bar-background: rgba(var(--ion-color-primary-rgb), 0.2);
  --bar-background-active: var(--ion-color-primary);
  --knob-size: 28px;
  --padding-start: 4px;
  --padding-end: 4px;
}

.float-range.range-disabled {
  opacity: 1;
}

.float-range.range-disabled::part(bar),
.float-range.range-disabled::part(tick) {
  background-color: rgba(var(--ion-color-primary-rgb), 0.15);
}

.float-range.range-disabled::part(bar-active),
.float-range.range-disabled::part(tick-active),
.float-range.range-disabled::part(knob) {
  background-color: rgba(var(--ion-color-primary-rgb), 0.45);
}

.float-range.range-disabled::part(knob) {
  outline-color: var(--app-surface);
}

.float-chip, .float-input {
  --background: var(--ion-color-primary);
  --color: white;
  width: 86px;
  justify-content: center;
  border-radius: 999px;
  --border-radius: 999px;
  margin: 0;
  flex-shrink: 0;
  font-weight: 700;
  box-shadow: 0 3px 9px rgba(var(--ion-color-primary-rgb), 0.22);
}

.float-input {
  --padding-end: 12px;
  --padding-start: 12px;
  text-align: center;
  font-family: inherit;
  font-size: inherit;
  min-height: unset;
  height: 32px;
  --highlight-color-focused: white;
}

.float-chip-invalid {
  --background: var(--ion-color-danger);
}

.float-chip[aria-disabled='true'] {
  box-shadow: none;
}

.float-input::part(input) {
  text-align: center;
  padding: 0;
  margin: 0;
}

.invalid-input {
  --border-color: var(--ion-color-danger);
  --highlight-color-valid: var(--ion-color-danger);
}

.error-message {
  color: var(--ion-color-danger);
  font-size: 0.8rem;
  margin: 4px 0;
}

ion-range::part(pin) {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  border-radius: 50%;
  transform: scale(1.01);
  min-width: 28px;
  height: 28px;
  transition: transform 120ms ease, background 120ms ease;
  z-index: 10;
}

ion-range::part(pin)::before {
  content: none;
}

@media (max-width: 600px) {
  .float-chip, .float-input {
    width: 76px;
    font-size: 0.8rem;
  }

  ion-label {
    font-size: 0.9rem;
  }
}
</style>
