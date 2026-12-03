import { mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { h } from 'vue';
import AltoVisualConfiguration from './AltoVisualConfiguration.vue';

function mountDiagram() {
  const field = (label: string, value: string) => ({ label, value, disabled: false, invalid: false });
  return mount(AltoVisualConfiguration, {
    props: {
      activeMode: 'alto_config',
      range: { min: 0, max: 8 },
      speedRange: { min: -10, max: 10 },
      fields: {
        Distance1: field('Distance threshold', '1.5 m'),
        PeriodLow: field('Low period', '0h10'),
          DistanceSpeedEnabled: { ...field('Enable speed', '—'), checked: false, description: 'Rate of change' },
          BatchDistanceResolution: field('Distance resolution', '0.001 m'),
      },
      localize: (key: string) => key,
    },
    slots: {
      editor: ({ field, confirm }) => field === 'TotalHeightCm'
        ? h('ion-input', { 'data-autofocus': '', onKeydown: (event: KeyboardEvent) => {
          if (event.key === 'Enter') confirm(event);
        } })
        : h('span', { class: 'editor' }, field),
    },
    global: { stubs: {
      Teleport: true,
      IonButton: true,
      IonPopover: { name: 'IonPopover', props: ['isOpen'], template: '<div><slot /></div>' },
      IonToggle: { name: 'IonToggle', props: ['checked'], template: '<button><slot /></button>' },
      ConfigurationFieldHelp: true,
    } },
  });
}

describe('Alt’O visual configuration', () => {
  it('lets the user switch modes or deselect the active mode', async () => {
    const wrapper = mountDiagram();
    const [distance, height] = wrapper.findAll('.alto-modes button');
    expect(distance.attributes('aria-pressed')).toBe('true');
    await height.trigger('click');
    await distance.trigger('click');
    expect(wrapper.emitted('update:mode')).toEqual([['height_config'], [null]]);
    await wrapper.setProps({ activeMode: null });
    expect(wrapper.find('.alto-diagram').exists()).toBe(false);
    expect(wrapper.text()).toContain('@selectAtLeastOneMode');
  });

  it('opens the same editor slot from a diagram point or an advanced panel', async () => {
    const wrapper = mountDiagram();
    await wrapper.get('button[aria-label="Distance threshold, 1.5 m"]').trigger('click');
    expect(wrapper.get('.editor').text()).toBe('Distance1');
    wrapper.getComponent({ name: 'IonPopover' }).vm.$emit('didDismiss');
    await wrapper.vm.$nextTick();
    const resolution = wrapper.get('button[aria-label="Distance resolution, 0.001 m"]');
    resolution.element.closest('details')?.setAttribute('open', '');
    await resolution.trigger('click');
    expect(wrapper.get('.editor').text()).toBe('BatchDistanceResolution');
  });

  it.each([
    ['alto_config', 'DistanceSpeedEnabled'],
    ['height_config', 'HeightSpeedEnabled'],
  ] as const)('updates the speed switch from the closed panel in %s', async (activeMode, field) => {
    const wrapper = mountDiagram();
    await wrapper.setProps({
      activeMode,
      fields: { [field]: wrapper.props('fields').DistanceSpeedEnabled },
    });
    const row = wrapper.get('.alto-panel-tools');
    const details = wrapper.get('.alto-panel-with-tools details');
    const toggle = row.getComponent({ name: 'IonToggle' });
    expect(details.attributes('open')).toBeUndefined();
    expect(details.findComponent({ name: 'IonToggle' }).exists()).toBe(false);
    expect(toggle.props('checked')).toBe(false);
    expect(row.getComponent({ name: 'ConfigurationFieldHelp' }).props('descriptions')).toEqual(['Rate of change']);
    await toggle.trigger('click');
    toggle.vm.$emit('ionChange', { detail: { checked: true } });
    await wrapper.vm.$nextTick();
    expect(wrapper.emitted('update:toggle')).toEqual([[field, true]]);
    expect(details.attributes('open')).toBeUndefined();
    expect(wrapper.getComponent({ name: 'IonPopover' }).props('isOpen')).toBe(false);
  });

  it('enables speed on expansion while leaving the switch and collapse independent', async () => {
    const wrapper = mountDiagram();
    const details = wrapper.get<HTMLDetailsElement>('.alto-panel-with-tools details');
    const clickTitle = async () => {
      const toggled = new Promise(resolve => details.element.addEventListener('toggle', resolve, { once: true }));
      await details.get('summary').trigger('click');
      await toggled;
    };

    await clickTitle();
    expect(details.element.open).toBe(true);
    expect(wrapper.emitted('update:toggle')).toEqual([['DistanceSpeedEnabled', true]]);

    const toggle = wrapper.getComponent({ name: 'IonToggle' });
    toggle.vm.$emit('ionChange', { detail: { checked: false } });
    expect(details.element.open).toBe(true);
    await clickTitle();
    expect(details.element.open).toBe(false);
    expect(wrapper.emitted('update:toggle')).toEqual([['DistanceSpeedEnabled', true], ['DistanceSpeedEnabled', false]]);
  });

  it('shows the signed diagram in the speed panel when enabled', async () => {
    const wrapper = mountDiagram();
    expect(wrapper.find('.speed-diagram').exists()).toBe(false);
    await wrapper.setProps({
      fields: {
        ...wrapper.props('fields'),
        DistanceSpeedEnabled: { ...wrapper.props('fields').DistanceSpeedEnabled, checked: true },
      },
    });
    expect(wrapper.find('.alto-panel-with-tools .speed-diagram .speed-zero').exists()).toBe(true);
  });

  it('focuses Ht once its popover is presented', async () => {
    const wrapper = mountDiagram();
    await wrapper.setProps({
      activeMode: 'height_config',
      fields: { TotalHeightCm: { label: 'Ht', value: '—', disabled: false, invalid: true } },
    });
    await wrapper.get('.height-reference').trigger('click');
    const setFocus = vi.fn();
    Object.assign(wrapper.get('ion-input').element, { setFocus });
    expect(setFocus).not.toHaveBeenCalled();
    wrapper.getComponent({ name: 'IonPopover' }).vm.$emit('didPresent');
    expect(setFocus).toHaveBeenCalledOnce();
  });

  it('only closes the Ht editor with Enter after the value is valid', async () => {
    const wrapper = mountDiagram();
    const ht = { label: 'Ht', value: '—', disabled: false, invalid: true };
    await wrapper.setProps({ activeMode: 'height_config', fields: { TotalHeightCm: ht } });
    await wrapper.get('.height-reference').trigger('click');
    const isOpen = () => wrapper.getComponent({ name: 'IonPopover' }).props('isOpen');
    const pressEnter = async () => {
      const event = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
      wrapper.get('ion-input').element.dispatchEvent(event);
      expect(event.defaultPrevented).toBe(true);
      await wrapper.vm.$nextTick();
    };

    await pressEnter();
    expect(isOpen()).toBe(true);

    await wrapper.setProps({ fields: { TotalHeightCm: { ...ht, value: '5 m', invalid: false } } });
    expect(wrapper.get('.height-reference').text()).toContain('5 m');
    await pressEnter();
    expect(isOpen()).toBe(false);
  });
});
