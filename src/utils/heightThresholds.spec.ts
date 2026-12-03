import { describe, expect, it } from 'vitest';
import { encodeHexFrameValue } from './configurationFrameValue';
import { adaptHeightThresholds, heightReferenceToCentimetres, heightThresholdRange, heightThresholdSliderRange } from './heightThresholds';

describe('Alt’O height thresholds', () => {
  it('accepts a decimal comma or point and encodes Ht in centimetres', () => {
    expect(heightReferenceToCentimetres('5,25')).toBe('525');
    expect(heightReferenceToCentimetres('5.25')).toBe('525');
    expect(encodeHexFrameValue(heightReferenceToCentimetres('5,25'), 'hex2')).toBe('020d');
    expect(heightReferenceToCentimetres('5,251')).toBe('');
  });

  it('limits the range to nonnegative water levels reachable within eight metres', () => {
    expect(heightThresholdRange('', 8)).toBeUndefined();
    expect(heightThresholdRange('800', 8)).toEqual({ min: 0, max: 8 });
    expect(heightThresholdRange('525', 8)).toEqual({ min: 0, max: 5.25 });
    expect(heightThresholdRange('925', 8)).toEqual({ min: 1.25, max: 9.25 });
  });

  it('leaves a centimetre between the paired sliders', () => {
    const range = { min: 1.25, max: 9.25 };
    expect(heightThresholdSliderRange(range, true, '4.01', 0.01)).toEqual({ min: 1.25, max: 4 });
    expect(heightThresholdSliderRange(range, false, '3.99', 0.01)).toEqual({ min: 4, max: 9.25 });
    expect(heightThresholdSliderRange(range, true, '', 0.01)).toEqual({ min: 1.25, max: 9.24 });
    expect(heightThresholdSliderRange(range, false, '10', 0.01)).toEqual({ min: 1.26, max: 9.25 });
  });

  it('preserves radar distances through a height change across the measuring range', () => {
    const values = { H1: '2.15', H2: '4.03', AH1: '1.87', AH2: '3.55' };
    const pairs = [{ low: 'H1', high: 'H2', margin: 0.01 }, { low: 'AH1', high: 'AH2', margin: 0.01 }];
    expect(adaptHeightThresholds('525', '925', 8, values, pairs)).toEqual({
      H1: '6.15', H2: '8.03', AH1: '5.87', AH2: '7.55',
    });
  });

  it('keeps a pair together when one translated threshold would fall below the bottom', () => {
    const values = { H1: '1.1', H2: '4', AH1: '3.01', AH2: '4.8' };
    const pairs = [{ low: 'H1', high: 'H2', margin: 0.01 }, { low: 'AH1', high: 'AH2', margin: 0.01 }];
    expect(adaptHeightThresholds('500', '200', 8, values, pairs)).toEqual({ AH1: '0.01', AH2: '1.8' });
  });

  it('ignores unset and previously invalid thresholds and requires a previous valid Ht', () => {
    const values = { H1: '3', H2: '', AH1: '1', AH2: 'invalid' };
    const pairs = [{ low: 'H1', high: 'H2', margin: 0.01 }, { low: 'AH1', high: 'AH2', margin: 0.01 }];
    expect(adaptHeightThresholds('', '800', 8, values, pairs)).toEqual({});
    expect(adaptHeightThresholds('1000', '1200', 8, values, pairs)).toEqual({ H1: '5' });
  });
});
