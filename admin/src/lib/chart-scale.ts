/** Round top of the scale at or above the best day, in cents: 1, 2 or 5 times a power of ten, at least 10 €. */
export function scaleTop(maxCents: number): number {
  const euros = Math.max(maxCents / 100, 10);
  const power = 10 ** Math.floor(Math.log10(euros));
  const step = [1, 2, 5, 10].find((candidate) => candidate * power >= euros) ?? 10;
  return step * power * 100;
}
