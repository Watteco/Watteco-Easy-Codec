import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import AltoLevelDiagram from './AltoLevelDiagram.vue';

const field = (label: string, value: string, metres?: number, bounds?: { min: number; max: number }) =>
  ({ label, value, metres, bounds, invalid: false, disabled: false });

function mountDiagram() {
  return mount(AltoLevelDiagram, {
    props: {
      mode: 'height_config',
      range: { min: 292, max: 300 },
      locale: 'en-US',
      localize: (key: string) => key,
      fields: {
        TotalHeightCm: field('Ht', '300 m', 300),
        HeightH1: field('H1', '294 m', 294, { min: 292, max: 297.99 }),
        HeightH2: field('H2', '298 m', 298, { min: 294.01, max: 300 }),
        HeightLowerAlarm: field('AH1', '293 m', 293),
        HeightUpperAlarm: field('AH2', '296 m', 296),
        HeightLowInterval: field('PH1', '30 min'),
        HeightMedInterval: field('PH2', '20 min'),
        HeightHighInterval: field('PH3', '10 min'),
      },
    },
  });
}

describe('Alt’O height diagram', () => {
  it('plots alarm and cadence thresholds independently and marks the cropped scale', () => {
    const wrapper = mountDiagram();
    expect(wrapper.get('[aria-label="H2, 298 m"]').attributes('style')).toContain('top: 25%');
    expect(wrapper.get('[aria-label="AH2, 296 m"]').attributes('style')).toContain('top: 50%');
    expect(wrapper.findAll('.height-tick').map(tick => tick.text())).toEqual(['300 m', '298 m', '296 m', '294 m', '292 m']);
    expect(wrapper.get('.height-break').text()).toBe('@altoHeightScaleBreak');
    expect(wrapper.get('.height-bottom').text()).toContain('0 m');
    expect(wrapper.findAll('.height-band').map(band => band.text())).toEqual(['PH310 min', 'PH220 min', 'PH130 min']);
  });

  it('previews a drag and commits once within the existing paired bounds', async () => {
    const wrapper = mountDiagram();
    const plot = wrapper.get('.height-plot').element;
    plot.getBoundingClientRect = () => ({ top: 100, height: 320 } as DOMRect);
    const handle = wrapper.get('[aria-label="H1, 294 m"]');
    await handle.trigger('pointerdown', { pointerId: 1, button: 0, clientY: 340 });
    await handle.trigger('pointermove', { pointerId: 1, clientY: 110 });
    expect(handle.text()).toContain('297.99 m');
    expect(wrapper.emitted('update:threshold')).toBeUndefined();
    expect(wrapper.get('.height-detached').text()).toContain('PH2');
    await handle.trigger('pointerup', { pointerId: 1, clientY: 110 });
    expect(wrapper.emitted('update:threshold')).toEqual([['HeightH1', '297.99']]);
    handle.element.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
    expect(wrapper.emitted('edit')).toBeUndefined();
    handle.element.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(wrapper.emitted('edit')?.[0][0]).toBe('HeightH1');
  });

  it('starts unset thresholds at the bottom and records the first drag on release', async () => {
    const wrapper = mountDiagram();
    const unset = { ...field('H1', '—', undefined, { min: 292, max: 297.99 }), invalid: true };
    await wrapper.setProps({ fields: { ...wrapper.props('fields'), HeightH1: unset } });
    wrapper.get('.height-plot').element.getBoundingClientRect = () => ({ top: 100, height: 320 } as DOMRect);
    const handle = wrapper.get('[aria-label="H1, —"]');
    expect(handle.classes()).toContain('height-handle-unset');
    expect(handle.attributes('style')).toContain('top: 100%');
    expect(wrapper.emitted('update:threshold')).toBeUndefined();
    await handle.trigger('click');
    expect(wrapper.emitted('edit')?.[0][0]).toBe('HeightH1');
    expect(wrapper.emitted('update:threshold')).toBeUndefined();

    await handle.trigger('pointerdown', { pointerId: 1, button: 0, clientY: 420 });
    await handle.trigger('pointermove', { pointerId: 1, clientY: 260 });
    expect(handle.text()).toContain('296 m');
    expect(handle.attributes('style')).toContain('top: 50%');
    expect(wrapper.emitted('update:threshold')).toBeUndefined();
    await handle.trigger('pointerup', { pointerId: 1, clientY: 260 });
    expect(wrapper.emitted('update:threshold')).toEqual([['HeightH1', '296']]);
  });

  it('places an unset threshold from a tap on its rail, within its paired bounds', async () => {
    const wrapper = mountDiagram();
    const unset = { ...field('AH2', '—', undefined, { min: 293.01, max: 300 }), invalid: true };
    await wrapper.setProps({ fields: { ...wrapper.props('fields'), HeightUpperAlarm: unset } });
    wrapper.get('.height-plot').element.getBoundingClientRect = () => ({ top: 100, height: 320 } as DOMRect);
    wrapper.get('.height-lane-unset').element.dispatchEvent(new MouseEvent('click', { bubbles: true, clientY: 400 }));
    expect(wrapper.emitted('update:threshold')).toEqual([['HeightUpperAlarm', '293.01']]);
  });

  it('keeps duration editors accessible before Ht is set', async () => {
    const wrapper = mountDiagram();
    await wrapper.setProps({ range: undefined });
    expect(wrapper.find('.height-plot').exists()).toBe(false);
    expect(wrapper.get('.height-reference').text()).toContain('@altoHeightReference');
    await wrapper.get('[aria-label="PH3, 10 min"]').trigger('click');
    expect(wrapper.emitted('edit')?.[0][0]).toBe('HeightHighInterval');
  });
});

describe('Alt’O distance diagram', () => {
  it('starts at zero at the radar, positions both alarm thresholds and orders the period bands', async () => {
    const wrapper = mountDiagram();
    await wrapper.setProps({
      mode: 'alto_config',
      range: { min: 0, max: 8 },
      fields: {
        Distance1: field('D1', '2 m', 2, { min: 0, max: 5.99 }),
        Distance2: field('D2', '6 m', 6, { min: 2.01, max: 8 }),
        AlarmLow: field('AD1', '1 m', 1),
        AlarmHigh: field('AD2', '5 m', 5),
        PeriodLow: field('PD1', '10 min'),
        PeriodMed: field('PD2', '20 min'),
        PeriodHigh: field('PD3', '30 min'),
      },
    });
    expect(wrapper.find('.height-reference').exists()).toBe(false);
    expect(wrapper.findAll('.height-tick').map(tick => tick.text())).toEqual(['0 m', '2 m', '4 m', '6 m', '8 m']);
    expect(wrapper.get('[aria-label="D1, 2 m"]').attributes('style')).toContain('top: 25%');
    expect(wrapper.get('[aria-label="AD2, 5 m"]').attributes('style')).toContain('top: 62.5%');
    expect(wrapper.findAll('.height-band').map(band => band.text())).toEqual(['PD110 min', 'PD220 min', 'PD330 min']);

    wrapper.get('.height-plot').element.getBoundingClientRect = () => ({ top: 100, height: 320 } as DOMRect);
    const handle = wrapper.get('[aria-label="D1, 2 m"]');
    await handle.trigger('pointerdown', { pointerId: 1, button: 0, clientY: 180 });
    await handle.trigger('pointermove', { pointerId: 1, clientY: 390 });
    expect(handle.text()).toContain('5.99 m');
    await handle.trigger('pointerup', { pointerId: 1, clientY: 390 });
    expect(wrapper.emitted('update:threshold')).toEqual([['Distance1', '5.99']]);
  });

  it('allows initial placement from the bottom of a distance rail', async () => {
    const wrapper = mountDiagram();
    await wrapper.setProps({
      mode: 'alto_config',
      range: { min: 0, max: 8 },
      fields: { AlarmHigh: field('AD2', '—', undefined, { min: 1.01, max: 8 }) },
    });
    const handle = wrapper.get('[aria-label="AD2, —"]');
    expect(handle.attributes('style')).toContain('top: 100%');
    wrapper.get('.height-plot').element.getBoundingClientRect = () => ({ top: 100, height: 320 } as DOMRect);
    wrapper.get('.height-lane-unset').element.dispatchEvent(new MouseEvent('click', { bubbles: true, clientY: 110 }));
    expect(wrapper.emitted('update:threshold')).toEqual([['AlarmHigh', '1.01']]);
  });
});
