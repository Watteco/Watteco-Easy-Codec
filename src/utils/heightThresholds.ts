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

export function adaptHeightThresholds(
  previousCm: string | undefined,
  nextCm: string | undefined,
  maxDistance: number,
  values: Record<string, string | undefined>,
  pairs: readonly { low: string; high: string; margin: number }[],
): Record<string, string> {
  const previous = heightThresholdRange(previousCm, maxDistance);
  const next = heightThresholdRange(nextCm, maxDistance);
  const delta = Number(nextCm) - Number(previousCm);
  if (!previous || !next || !delta) return {};

  const adjusted: Record<string, string> = {};
  for (const [field, raw] of Object.entries(values)) {
    if (!raw?.trim()) continue;
    const height = Number(raw);
    const scaled = height * 100;
    const centimetres = Math.round(scaled);
    if (!Number.isFinite(scaled) || height < previous.min || height > previous.max ||
        Math.abs(scaled - centimetres) > 1e-8) continue;
    const value = (centimetres + delta) / 100;
    if (value >= next.min && value <= next.max) adjusted[field] = String(value);
  }

  for (const { low, high, margin } of pairs) {
    if (!values[low]?.trim() || !values[high]?.trim()) continue;
    if (adjusted[low] === undefined || adjusted[high] === undefined ||
        Number(adjusted[high]) - Number(adjusted[low]) + 1e-9 < margin) {
      delete adjusted[low];
      delete adjusted[high];
    }
  }
  return adjusted;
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
