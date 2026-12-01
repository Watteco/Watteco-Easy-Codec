import { describe, expect, it } from 'vitest';
import { encodeHexFrameValue } from './configurationFrameValue';
import { heightReferenceToCentimetres, heightThresholdRange, heightThresholdSliderRange } from './heightThresholds';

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
});
