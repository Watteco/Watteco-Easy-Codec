import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import SensorImage from './SensorImage.vue';

const point = {
  field: 'Distance1', label: 'D1', value: '1,5 m',
  x: 43.5, y: 22, disabled: false, invalid: false,
};

const mountImage = () => mount(SensorImage, {
  props: { image: 'img/altoDist.png', points: [point], closeLabel: 'Fermer' },
  slots: { editor: '<span class="editor">{{ params.field }}</span>' },
  global: { stubs: {
    Teleport: true,
    IonButton: true,
    IonPopover: {
      name: 'IonPopover',
      props: ['isOpen'],
      template: '<div><slot /></div>',
    },
  } },
});

describe('SensorImage', () => {
  it('opens the editor for a selected field and reflects new values', async () => {
    const wrapper = mountImage();
    const badge = wrapper.get('button');
    expect(badge.text()).toBe('1,5 m');
    await badge.trigger('click');
    expect(wrapper.get('.editor').text()).toBe('Distance1');
    expect(badge.attributes('aria-expanded')).toBe('true');

    await wrapper.setProps({ points: [{ ...point, value: '2 m' }] });
    expect(badge.text()).toBe('2 m');
    expect(wrapper.get('.editor').text()).toBe('Distance1');
  });

  it('closes the editor when the diagram changes', async () => {
    const wrapper = mountImage();
    await wrapper.get('button').trigger('click');
    await wrapper.setProps({ image: 'img/altoNone.png', points: [] });
    const popover = wrapper.getComponent({ name: 'IonPopover' });
    expect(popover.props('isOpen')).toBe(false);
    popover.vm.$emit('didDismiss');
    await wrapper.vm.$nextTick();
    expect(wrapper.find('.editor').exists()).toBe(false);
  });
});
