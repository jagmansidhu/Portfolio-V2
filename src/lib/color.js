/**
 * Reads a CSS colour as red, green, blue and opacity from 0 to 1.
 * The build rewrites colours in their shortest form, so every length of hex has to work.
 */
export function readColor(text) {
  const value = text.trim();
  if (value[0] === '#') {
    const digits = value.slice(1);
    const pairs = digits.length < 6 ? [...digits].map((d) => d + d) : digits.match(/../g);
    const [r, g, b, a = 1] = pairs.map((pair) => parseInt(pair, 16) / 255);
    return [r, g, b, a];
  }
  const [r, g, b, a = 1] = value.match(/[\d.]+/g).map(Number);
  return [r / 255, g / 255, b / 255, a];
}
