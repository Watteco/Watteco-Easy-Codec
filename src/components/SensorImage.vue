<template>
  <div v-if="imageSrc" class="sensor-image-container">
    <div class="sensor-image-stage">
      <img :src="imageSrc" :alt="altText" class="sensor-image" />
      <button
        v-for="point in points"
        :key="point.field"
        type="button"
        class="sensor-image-point"
        :class="{ 'sensor-image-point-invalid': point.invalid }"
        :data-anchor="point.anchor"
        :style="{ left: `${point.x}%`, top: `${point.y}%` }"
        :disabled="point.disabled"
        :title="point.label"
        :aria-label="`${point.label}, ${point.value}`"
        :aria-expanded="editorOpen && activeField === point.field"
        aria-haspopup="dialog"
        @click="openEditor(point.field, $event)"
      >{{ point.caption ? `${point.caption} · ${point.value}` : point.value }}</button>
    </div>
    <teleport v-if="points?.length || activeField" to="ion-app">
      <ion-popover
        class="sensor-image-popover"
        :is-open="editorOpen"
        :event="triggerEvent"
        :aria-label="points?.find(point => point.field === activeField)?.label"
        :show-backdrop="false"
        @didDismiss="clearEditor"
      >
        <div v-if="activeField" class="sensor-image-editor">
          <slot name="editor" :field="activeField" />
          <ion-button fill="clear" size="small" @click="editorOpen = false">{{ closeLabel }}</ion-button>
        </div>
      </ion-popover>
    </teleport>
  </div>
</template>

<script setup lang="ts">
import { IonButton, IonPopover } from '@ionic/vue';
import { computed, shallowRef, ref, watch } from 'vue';

const props = withDefaults(defineProps<{
  image?: string;
  altText?: string;
  closeLabel?: string;
  points?: {
    field: string;
    x: number;
    y: number;
    anchor?: 'left' | 'right';
    label: string;
    value: string;
    caption?: string;
    disabled: boolean;
    invalid: boolean;
  }[];
}>(), { altText: 'Sensor image' });

const activeField = ref('');
const editorOpen = ref(false);
const triggerEvent = shallowRef<MouseEvent>();

const openEditor = (field: string, event: MouseEvent) => {
  triggerEvent.value = event;
  activeField.value = field;
  editorOpen.value = true;
};

const clearEditor = () => {
  editorOpen.value = false;
  activeField.value = '';
  triggerEvent.value = undefined;
};

watch(() => props.image, () => { editorOpen.value = false; });

// Compute the full image source path
const imageSrc = computed(() => {
  if (props.image) {
    // Prepend the base URL if the image path is relative
    if (props.image.startsWith('http')) {
      return props.image;
    } else {
      return `${import.meta.env.BASE_URL}${props.image}`;
    }
  }
  return null;
});
</script>

<style scoped>
.sensor-image-container {
  display: flex;
  justify-content: center;
  margin: 0;
  width: 100%;
  container-type: inline-size;
}

.sensor-image-stage {
  position: relative;
  max-width: 100%;
}

.sensor-image {
  display: block;
  max-width: 100%;
  max-height: 120px;
  object-fit: contain;
  border-radius: 10px;
}

.sensor-image-point {
  display: none;
  position: absolute;
  transform: translate(-50%, -50%);
  min-height: 23px;
  padding: 2px 6px;
  border: 1px solid var(--app-border-strong);
  border-radius: 6px;
  background: var(--app-surface);
  color: var(--app-text);
  font-size: 0.75rem;
  font-weight: 650;
  white-space: nowrap;
}

.sensor-image-point[data-anchor='left'] {
  transform: translate(0, -50%);
}

.sensor-image-point[data-anchor='right'] {
  transform: translate(-100%, -50%);
}

.sensor-image-point:not(:disabled):hover,
.sensor-image-point:focus-visible {
  border-color: var(--ion-color-primary);
}

.sensor-image-point:not(:disabled) {
  cursor: pointer;
}

.sensor-image-point:focus-visible {
  outline: 2px solid var(--ion-color-primary);
  outline-offset: 2px;
}

.sensor-image-point-invalid {
  color: var(--ion-color-danger);
  border-color: var(--ion-color-danger);
}

.sensor-image-point:disabled {
  opacity: 0.65;
}

.sensor-image-popover {
  --width: 320px;
}

.sensor-image-editor {
  padding: 14px;
}

.sensor-image-editor ion-button {
  display: block;
  width: fit-content;
  margin: 6px 0 0 auto;
}

@container (min-width: 740px) {
  .sensor-image-point {
    display: block;
  }
}

@media (max-width: 600px) {
  .sensor-image {
    max-height: 72px;
  }
}
</style>
