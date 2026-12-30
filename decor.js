// Desk props: small stationery pieces on the desk around the paper sheet. The board paints them
// behind everything else. Their positions are kept outside the level grid, so they never change play.
export const PROP_KINDS = ['clip', 'stub', 'note', 'ring', 'band', 'tape'];

// Size of each prop as a fraction of a tile. A prop is drawn in a square of this side, centred on a
// point 0.2 tile outside a grid corner. Half the diagonal is 0.184 tile, so even a rotated prop stays
// clear of the grid (the test checks this for every level).
export const PROP_SIDE = 0.26;

// Two props per level, on two different sheet corners. The level id picks the corners and the kinds,
// so the same level always looks the same.
export function deskProps(levelId, L, t, ox, oy) {
  const gw = L.width * t, gh = L.height * t;
  let s = ((levelId * 7919 + 17) % 2147483647) || 1;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const off = 0.2 * t;
  const corners = [
    [ox - off, oy - off], [ox + gw + off, oy - off],
    [ox - off, oy + gh + off], [ox + gw + off, oy + gh + off],
  ];
  const first = Math.floor(rnd() * 4);
  const second = (first + 1 + Math.floor(rnd() * 3)) % 4;
  return [first, second].map((ci) => ({
    kind: PROP_KINDS[Math.floor(rnd() * PROP_KINDS.length)],
    x: corners[ci][0], y: corners[ci][1],
    side: PROP_SIDE * t,
    rot: (rnd() - 0.5) * 0.9,
  }));
}
