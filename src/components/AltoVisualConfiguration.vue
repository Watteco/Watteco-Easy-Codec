<template>
  <section class="alto-visual">
    <header class="alto-header">
      <h2>Alt’O IHM</h2>
      <ion-button fill="clear" size="small" @click="emit('reset')">{{ localize('@altoVisualReset') }}</ion-button>
    </header>

    <div class="alto-modes" role="group" :aria-label="localize('@altoVisualMode')">
      <button
        v-for="mode in altoVisualModes"
        :key="mode"
        type="button"
        :aria-pressed="activeMode === mode"
        @click="emit('update:mode', activeMode === mode ? null : mode)"
      >{{ localize(mode === 'alto_config' ? '@altoDevDistanceModeLabel' : '@altoDevHeightConfigLabel') }}</button>
    </div>

    <p v-if="!layout" class="alto-empty">{{ localize('@selectAtLeastOneMode') }}</p>
    <div v-else class="alto-content">
      <alto-level-diagram
        v-if="activeMode"
        :key="activeMode"
        class="alto-diagram"
        :mode="activeMode"
        :fields="fields"
        :range="range"
        :locale="locale"
        :localize="localize"
        @edit="openEditor"
        @update:threshold="(field, value) => emit('update:threshold', field, value)"
      />

      <div class="alto-panels">
        <div v-for="{ title, keys, toggle } in panels" :key="title" class="alto-panel"
          :class="{ 'alto-panel-with-tools': toggle }">
          <details @toggle="onPanelToggle(toggle, $event)">
            <summary>{{ localize(title) }}</summary>
            <alto-level-diagram
              v-if="title === '@altoVisualSpeed' && activeMode && speedRange && toggle && fields[toggle].checked"
              :key="activeMode"
              class="alto-speed-diagram"
              :mode="activeMode"
              :fields="fields"
              :range="speedRange"
              :locale="locale"
              :localize="localize"
              speed
              @edit="openEditor"
              @update:threshold="(field, value) => emit('update:threshold', field, value)"
            />
            <div v-if="keys.length" class="alto-panel-fields">
              <button
                v-for="key in keys"
                :key="key"
                type="button"
                class="alto-setting"
                :aria-label="fieldLabel(fields[key])"
                @click="openEditor(key, $event)"
              ><span>{{ fields[key].label }}</span><strong>{{ fields[key].value }}</strong></button>
            </div>
          </details>
          <div v-if="toggle" class="alto-panel-tools">
            <ion-toggle
              :checked="fields[toggle].checked"
              @ionChange="emit('update:toggle', toggle, $event.detail.checked)"
            >{{ fields[toggle].label }}</ion-toggle>
            <configuration-field-help
              v-if="fields[toggle].description"
              :label="fields[toggle].label"
              :help-label="localize('@configurationFieldHelp')"
              :descriptions="[fields[toggle].description]"
            />
          </div>
        </div>
      </div>
    </div>

    <teleport to="ion-app">
      <ion-popover
        class="alto-editor-popover"
        :is-open="editorOpen"
        :event="triggerEvent"
        :aria-label="fields[editingField]?.label"
        @didPresent="focusEditorField"
        @didDismiss="clearEditor"
      >
        <div v-if="editingField && fields[editingField]" ref="editorContent" class="alto-editor">
          <slot name="editor" :field="editingField" :confirm="confirmEditorInput" />
          <ion-button fill="clear" size="small" @click="editorOpen = false">{{ localize('@closeLabel') }}</ion-button>
        </div>
      </ion-popover>
    </teleport>
  </section>
</template>

<script setup lang="ts">
import { IonButton, IonPopover, IonToggle } from '@ionic/vue';
import { computed, ref, shallowRef, watch } from 'vue';
import { altoVisualLayout, altoVisualModes, type AltoVisualMode } from '@/utils/altoVisualLayout';
import AltoLevelDiagram from './AltoLevelDiagram.vue';
import ConfigurationFieldHelp from './ConfigurationFieldHelp.vue';

type Range = { min: number; max: number };
type Field = {
  label: string;
  value: string;
  disabled: boolean;
  invalid: boolean;
  metres?: number;
  bounds?: Range;
  checked?: boolean;
  description?: string;
};

const props = withDefaults(defineProps<{
  activeMode: AltoVisualMode | null;
  fields: Record<string, Field>;
  range?: Range;
  speedRange?: Range;
  locale?: string;
  localize: (key: string) => string;
}>(), { locale: 'en-US' });
const emit = defineEmits<{
  'update:mode': [mode: AltoVisualMode | null];
  'update:threshold': [field: string, value: string];
  'update:toggle': [field: string, checked: boolean];
  reset: [];
}>();

const layout = computed(() => props.activeMode ? altoVisualLayout[props.activeMode] : undefined);
const panels = computed(() => layout.value?.panels.map(([title, keys]) => {
  const visible = keys.filter(key => props.fields[key]);
  const toggle = visible.find(key => props.fields[key].checked !== undefined);
  return { title, toggle, keys: visible.filter(key => key !== toggle) };
}) ?? []);

const onPanelToggle = (field: string | undefined, event: Event) => {
  if (field && props.fields[field]?.checked === false && (event.currentTarget as HTMLDetailsElement).open) {
    emit('update:toggle', field, true);
  }
};

const fieldLabel = (field: Field) => `${field.label}, ${field.value}`;
const editingField = ref('');
const editorOpen = ref(false);
const editorContent = ref<HTMLElement>();
const triggerEvent = shallowRef<MouseEvent>();

const getEditorInput = () => editorContent.value?.querySelector<HTMLIonInputElement>('ion-input[data-autofocus]');

const focusEditorField = () => {
  if (!editorOpen.value) return;
  void getEditorInput()?.setFocus();
};

const confirmEditorInput = (event: KeyboardEvent) => {
  if (event.isComposing) return;
  event.preventDefault();
  if (props.fields[editingField.value]?.invalid === false) editorOpen.value = false;
};

const openEditor = (field: string, event: MouseEvent) => {
  editingField.value = field;
  triggerEvent.value = window.matchMedia?.('(max-width: 600px)').matches ? undefined : event;
  editorOpen.value = true;
};

const clearEditor = () => {
  editorOpen.value = false;
  editingField.value = '';
  triggerEvent.value = undefined;
};

watch(() => props.activeMode, () => { editorOpen.value = false; });
</script>

<style scoped>
.alto-visual {
  padding: clamp(12px, 3vw, 26px);
  color: var(--app-text);
}

.alto-header,
.alto-setting {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.alto-header h2 {
  margin: 0;
  font-size: 1.15rem;
  font-weight: 700;
}

.alto-modes {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  margin: 14px 0 18px;
}

.alto-modes button {
  min-height: 44px;
  border: 1px solid var(--app-border-strong);
  border-radius: 10px;
  background: var(--app-surface);
  color: var(--app-text);
  font-size: 0.88rem;
  cursor: pointer;
}

.alto-modes button[aria-pressed='true'] {
  border-color: var(--ion-color-primary);
  background: rgba(var(--ion-color-primary-rgb), 0.13);
  font-weight: 700;
}

.alto-content {
  display: grid;
  grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr);
  align-items: start;
  gap: 16px;
}

.alto-diagram {
  overflow: hidden;
  border: 1px solid var(--app-border);
  border-radius: 14px;
  background: var(--app-surface-subtle);
}

.alto-empty {
  margin: 8px 12px;
  color: var(--app-text-secondary);
  text-align: center;
  font-size: 0.8rem;
}

.alto-panels { display: grid; gap: 8px; }
.alto-panel { position: relative; border: 1px solid var(--app-border-strong); border-radius: 10px; }
.alto-panel summary { min-height: 44px; padding: 13px; font-weight: 650; cursor: pointer; }
.alto-panel-with-tools summary { padding-inline-end: 105px; }
.alto-panel-tools {
  position: absolute;
  inset-block-start: 0;
  inset-inline-end: 9px;
  display: flex;
  align-items: center;
  height: 44px;
  gap: 7px;
}
.alto-panel-tools ion-toggle::part(label) {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
.alto-panel-tools :deep(.field-help) { align-self: center; }
.alto-panel-fields { padding: 0 10px 8px; }
.alto-speed-diagram { border-top: 1px solid var(--app-border); }

.alto-setting {
  width: 100%;
  min-height: 44px;
  padding: 6px 4px;
  border-top: 1px solid var(--app-border);
  background: transparent;
  color: var(--app-text);
  text-align: start;
  cursor: pointer;
}

.alto-setting strong { white-space: nowrap; }
.alto-visual button:focus-visible { outline: 2px solid var(--ion-color-primary); outline-offset: 2px; }
.alto-editor-popover { --width: min(340px, calc(100vw - 24px)); }
.alto-editor { padding: 14px; }
.alto-editor > ion-button { display: block; width: fit-content; margin: 6px 0 0 auto; }

@media (max-width: 720px) {
  .alto-content { grid-template-columns: 1fr; }
}
</style>
