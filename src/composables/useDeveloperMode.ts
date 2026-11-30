import { computed, readonly, ref } from 'vue';

const developerModeState = ref(false);
const developerModeEnabled = readonly(developerModeState);
const internalToolsEnabled = computed(() => __INTERNAL_TOOLS_BUILD__ && developerModeState.value);

function setDeveloperMode(enabled: boolean): boolean {
  developerModeState.value = enabled;
  return developerModeState.value;
}

function toggleDeveloperMode(): boolean {
  return setDeveloperMode(!developerModeState.value);
}

export function useDeveloperMode() {
  return {
    developerModeEnabled,
    internalToolsEnabled,
    setDeveloperMode,
    toggleDeveloperMode,
  };
}
