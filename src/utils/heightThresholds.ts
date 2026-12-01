export function heightReferenceToCentimetres(input: string): string {
  const value = input.trim().replace(',', '.');
  if (!/^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(value)) return '';
  return String(Math.round(Number(value) * 100));
}

export function heightThresholdRange(referenceCm: string | undefined, maxDistance: number) {
  const height = Number(referenceCm);
  if (!Number.isInteger(height) || height < 1 || height > 65535) return undefined;
  return { min: Math.max(0, height - Math.round(maxDistance * 100)) / 100, max: height / 100 };
}

export function heightThresholdSliderRange(
  range: { min: number; max: number },
  isLower: boolean,
  otherValue: string | undefined,
  margin: number,
) {
  const other = otherValue?.trim() ? Number(otherValue) : NaN;
  const min = isLower ? range.min : Number((range.min + margin).toFixed(2));
  const max = isLower ? Number((range.max - margin).toFixed(2)) : range.max;
  const limit = Number((other + (isLower ? -margin : margin)).toFixed(2));

  if (other >= range.min && other <= range.max && limit >= min && limit <= max) {
    return isLower ? { min, max: limit } : { min: limit, max };
  }
  return { min, max };
}
