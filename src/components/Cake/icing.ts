// The icing on the top tier is 250 x 100 px, with its middle at (CX, CY).
// Candles and toppings stand on it.
export const CX = 125;
export const CY = 47;

// Evenly spaced points on an ellipse around the icing's middle, rotated by
// `offset` of a step from the back of the cake.
export const ring = (count: number, rx: number, ry: number, offset: number) =>
  Array.from({ length: count }, (_, i) => {
    const angle = (2 * Math.PI * (i + offset)) / count - Math.PI / 2;
    return { x: CX + rx * Math.cos(angle), y: CY + ry * Math.sin(angle) };
  });
