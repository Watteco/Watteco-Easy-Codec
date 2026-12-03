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
      localize: (key: string) => key === '@altoHeightScaleBreak' ? 'Maximum radar range of {distance}.' : key,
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
    expect(wrapper.findAll('.height-alarm-guide').map(guide => guide.attributes('style')))
      .toEqual(['grid-column: 4 / 5; --alarm-position: 87.5%;', 'grid-column: 4 / 6; --alarm-position: 50%;']);
    expect(wrapper.findAll('.height-tick').map(tick => tick.text())).toEqual(['300 m', '298 m', '296 m', '294 m', '292 m']);
    expect(wrapper.get('.height-break').text()).toBe('Maximum radar range of 8 m.');
    expect(wrapper.get('.height-bottom').text()).toContain('0 m');
    expect(wrapper.findAll('.height-period-rail .height-period').map(period => period.text()))
      .toEqual(['PH310 min', 'PH220 min', 'PH130 min']);
  });

  it('pins values outside the scale to the rail ends and lets the user drag them back', async () => {
    const wrapper = mountDiagram();
    await wrapper.setProps({
      fields: {
        ...wrapper.props('fields'),
        HeightH1: { ...field('H1', '285 m', 285, { min: 292, max: 299.99 }), invalid: true },
        HeightH2: { ...field('H2', '310 m', 310, { min: 292.01, max: 300 }), invalid: true },
      },
    });
    const low = wrapper.get('[aria-label="H1, 285 m"]');
    const high = wrapper.get('[aria-label="H2, 310 m"]');
    expect(low.attributes('style')).toContain('top: 100%');
    expect(high.attributes('style')).toContain('top: 0%');
    expect(low.classes()).toContain('height-invalid');
    expect(high.classes()).toContain('height-invalid');
    expect(wrapper.emitted('update:threshold')).toBeUndefined();

    wrapper.get('.height-plot').element.getBoundingClientRect = () => ({ top: 100, height: 320 } as DOMRect);
    await low.trigger('pointerdown', { pointerId: 1, button: 0, clientY: 420 });
    await low.trigger('pointermove', { pointerId: 1, clientY: 380 });
    expect(low.text()).toContain('293 m');
    await low.trigger('pointerup', { pointerId: 1, clientY: 380 });
    expect(wrapper.emitted('update:threshold')).toEqual([['HeightH1', '293']]);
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
    const period = wrapper.get('.height-period-rail [aria-label="PH2, 20 min"]');
    expect(period.classes()).toContain('height-period-linked');
    expect(period.element.nextElementSibling?.classList.contains('height-period-link')).toBe(true);
    expect(wrapper.find('.height-detached').exists()).toBe(false);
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
    expect(wrapper.findAll('.height-alarm-guide')[1].attributes('style')).toContain('--alarm-position: 62.5%');
    expect(wrapper.findAll('.height-period-rail .height-period').map(period => period.text()))
      .toEqual(['PD110 min', 'PD220 min', 'PD330 min']);

    wrapper.get('.height-plot').element.getBoundingClientRect = () => ({ top: 100, height: 320 } as DOMRect);
    const handle = wrapper.get('[aria-label="D1, 2 m"]');
    await handle.trigger('pointerdown', { pointerId: 1, button: 0, clientY: 180 });
    await handle.trigger('pointermove', { pointerId: 1, clientY: 390 });
    expect(handle.text()).toContain('5.99 m');
    await handle.trigger('pointerup', { pointerId: 1, clientY: 390 });
    expect(wrapper.emitted('update:threshold')).toEqual([['Distance1', '5.99']]);
  });

  it('keeps a compact, editable period inside a narrow distance band', async () => {
    const wrapper = mountDiagram();
    await wrapper.setProps({
      mode: 'alto_config',
      range: { min: 0, max: 8 },
      fields: {
        Distance1: field('D1', '1.45 m', 1.45),
        Distance2: field('D2', '2.24 m', 2.24),
        PeriodLow: field('PD1', '10 min'),
        PeriodMed: field('PD2', '20 min'),
        PeriodHigh: field('PD3', '30 min'),
      },
    });
    const period = wrapper.get('.height-period-rail [aria-label="PD2, 20 min"]');
    expect(period.classes()).toContain('height-period-compact');
    expect(period.classes()).not.toContain('height-period-linked');
    expect(wrapper.find('.height-detached').exists()).toBe(false);
    await period.trigger('click');
    expect(wrapper.emitted('edit')?.[0][0]).toBe('PeriodMed');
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
    expect(wrapper.find('.height-alarm-guide').exists()).toBe(false);
    wrapper.get('.height-plot').element.getBoundingClientRect = () => ({ top: 100, height: 320 } as DOMRect);
    wrapper.get('.height-lane-unset').element.dispatchEvent(new MouseEvent('click', { bubbles: true, clientY: 110 }));
    expect(wrapper.emitted('update:threshold')).toEqual([['AlarmHigh', '1.01']]);
  });
});

describe('Alt’O speed diagram', () => {
  it.each([
    ['alto_config', 'Speed1', 'Speed2', 'AlarmSpeedLow', 'AlarmSpeedHigh', 'SpeedPeriodLow', 'SpeedPeriodMed', 'SpeedPeriodHigh'],
    ['height_config', 'WetVelocityV1', 'WetVelocityV2', 'WetVelocityLowerAlarm', 'WetVelocityUpperAlarm',
      'WetVelocityLowerInterval', 'WetVelocityMiddleInterval', 'WetVelocityUpperInterval'],
  ] as const)('shows a signed axis and lets a threshold cross zero in %s', async (mode, v1, v2, alarmLow, alarmHigh, pv1, pv2, pv3) => {
    const wrapper = mountDiagram();
    await wrapper.setProps({
      mode,
      speed: true,
      range: { min: -10, max: 10 },
      fields: {
        [v1]: field('V1', '-4 m/h', -4, { min: -10, max: 3.99 }),
        [v2]: field('V2', '+4 m/h', 4),
        [alarmLow]: field('AlVL', '-2 m/h', -2),
        [alarmHigh]: field('AlVH', '+2 m/h', 2),
        [pv1]: field('PV1', '30 min'),
        [pv2]: field('PV2', '20 min'),
        [pv3]: field('PV3', '10 min'),
      },
    });
    expect(wrapper.findAll('.height-tick').map(tick => tick.text()))
      .toEqual(['+10 m/h', '+5 m/h', '0 m/h', '-5 m/h', '-10 m/h']);
    expect(wrapper.get('.speed-zero').attributes('style')).toContain('top: 50%');
    expect(wrapper.get('.speed-directions').attributes('style')).toContain('top: 50%');
    expect(wrapper.findAll('.speed-directions span').map(arrow => arrow.text())).toEqual(['↑', '↓']);
    expect(wrapper.find('.height-header').exists()).toBe(false);
    expect(wrapper.find('.height-bottom').exists()).toBe(false);
    const upperAlarm = wrapper.findAll('.height-alarm .height-handle')
      .find(handle => handle.attributes('aria-label') === 'AlVH, +2 m/h');
    expect(upperAlarm?.attributes('style')).toContain('top: 40%');
    expect(wrapper.findAll('.height-alarm-guide')[1].attributes('style')).toContain('--alarm-position: 40%');
    expect(wrapper.findAll('.height-period-rail .height-period').map(period => period.text()))
      .toEqual(['PV310 min', 'PV220 min', 'PV130 min']);

    wrapper.get('.height-plot').element.getBoundingClientRect = () => ({ top: 100, height: 320 } as DOMRect);
    const handle = wrapper.get('[aria-label="V1, -4 m/h"]');
    await handle.trigger('pointerdown', { pointerId: 1, button: 0, clientY: 324 });
    await handle.trigger('pointermove', { pointerId: 1, clientY: 244 });
    expect(handle.text()).toContain('+1 m/h');
    await handle.trigger('pointerup', { pointerId: 1, clientY: 244 });
    expect(wrapper.emitted('update:threshold')).toEqual([[v1, '1']]);
  });
});
