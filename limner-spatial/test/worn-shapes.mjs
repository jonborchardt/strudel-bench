// What worn.theme.mjs is made with: a file the theme only imports, so a mesh cache that read the theme's module alone would miss a change here.
export const ball = ([x, y, z], r) => (X, Y, Z) => Math.hypot(X - x, Y - y, Z - z) - r, round = ([x, y, z], r) => [x - r, y - r, z - r, x + r, y + r, z + r];
/** Where the smock ends, in centimetres over the floor, whoever wears it. */
export const HEM = 60;
