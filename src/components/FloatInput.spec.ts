import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import FloatInput from './FloatInput.vue';

const mountSlider = (disabled = false) => mount(FloatInput, {
  props: {
    value: '',
    min: 0,
    max: 5,
    preserveValue: true,
    disabled,
    localize: (key: string) => key,
  },
  global: {
    stubs: { IonLabel: true, IonRange: true, IonChip: true, IonInput: true },
    renderStubDefaultSlot: true,
  },
});

describe('FloatInput', () => {
  it('preserves empty and out-of-range values when the bounds change', async () => {
    const wrapper = mountSlider();

    expect(wrapper.get('ion-chip-stub').text()).toBe('—');
    expect(wrapper.get('ion-chip-stub').classes()).toContain('float-chip-invalid');
    expect(wrapper.get('ion-chip-stub').attributes('title')).toBe('@thresholdNotSet');
    await wrapper.setProps({ value: '4.25' });
    expect(wrapper.get('ion-chip-stub').classes()).not.toContain('float-chip-invalid');
    await wrapper.setProps({ max: 3 });
    expect(wrapper.get('ion-chip-stub').text()).toBe('4.25');
    expect(wrapper.get('ion-chip-stub').attributes('aria-invalid')).toBe('true');
    expect(wrapper.get('ion-chip-stub').attributes('title')).toBe('@thresholdOutOfRange');
    expect(wrapper.find('[role="status"]').exists()).toBe(false);
    expect(wrapper.emitted('update:value')).toBeUndefined();

    wrapper.getComponent({ name: 'IonRange' }).vm.$emit('ionChange', { detail: { value: 3 } });
    expect(wrapper.emitted('update:value')?.[0][0]).toMatchObject({ newValue: '3' });
  });

  it('keeps the slider mounted while disabling range and manual input', async () => {
    const wrapper = mountSlider(true);
    const range = wrapper.getComponent({ name: 'IonRange' });
    const chip = wrapper.get('ion-chip-stub');

    expect(range.attributes('disabled')).toBeDefined();
    expect(chip.attributes('disabled')).toBeDefined();
    expect(chip.classes()).not.toContain('float-chip-invalid');
    await chip.trigger('click');
    expect(wrapper.find('ion-input-stub').exists()).toBe(false);
    range.vm.$emit('ionChange', { detail: { value: 3 } });
    expect(wrapper.emitted('update:value')).toBeUndefined();

    await wrapper.setProps({ disabled: false, min: 1, max: 4 });
    expect(chip.classes()).toContain('float-chip-invalid');
    expect(wrapper.getComponent({ name: 'IonRange' }).element).toBe(range.element);
    range.vm.$emit('ionChange', { detail: { value: 3 } });
    expect(wrapper.emitted('update:value')?.[0][0]).toMatchObject({ newValue: '3' });
  });
});
