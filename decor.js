// Desk props: small stationery pieces on the desk around the paper sheet. The board paints them
// behind everything else. Their positions are kept outside the level grid, so they never change play.
// Manuscript furniture only: editorial marks that sit in the blotter around the page, never toys.
export const PROP_KINDS = ['caret', 'stet', 'folio', 'seal', 'fold', 'query'];
export const PROP_SIDE = 0.5;

// Where the board sits on the TV: full-bleed canvas, 97% of the width and 92% of the height,
// nudged just below the floating HUD. The sheet is the screen: the desk margin around it is only
// as wide as the stationery props that sit on it.
export function boardFit(L, w, h) {
  const t = Math.min((w * 0.97) / L.width, (h * 0.92) / L.height);
  const ox = (w - L.width * t) / 2;
  const oy = (h - L.height * t) / 2 + Math.min(10, h * 0.015);
  return { t, ox, oy };
}

// Two props per level, placed at two of eight desk spots (four sheet corners and four side
// midpoints). Each prop is sized to the actual clearance available at its spot, so it never
// touches the grid or leaves the canvas even when the sheet fills the screen.
export function deskProps(levelId, L, t, ox, oy, W, H) {
  const gw = L.width * t, gh = L.height * t;
  const left = ox, right = W - (ox + gw), top = oy, bottom = H - (oy + gh);
  const mx = ox + gw / 2, my = oy + gh / 2;
  const spots = [
    [ox - Math.min(left * 0.45, 0.3 * t), oy - Math.min(top * 0.45, 0.3 * t)],
    [ox + gw + Math.min(right * 0.45, 0.3 * t), oy - Math.min(top * 0.45, 0.3 * t)],
    [ox - Math.min(left * 0.45, 0.3 * t), oy + gh + Math.min(bottom * 0.45, 0.3 * t)],
    [ox + gw + Math.min(right * 0.45, 0.3 * t), oy + gh + Math.min(bottom * 0.45, 0.3 * t)],
    [ox + gw + right * 0.45, my],
    [ox - left * 0.45, my],
    [mx, oy + gh + bottom * 0.45],
    [mx, oy - top * 0.45],
  ];
  // Deduplicate spots that collapse to the same place on narrow screens.
  const usable = [];
  for (const [x, y] of spots) {
    if (!usable.some(([u, v]) => Math.hypot(u - x, v - y) < t * 0.4)) usable.push([x, y]);
  }
  let s = ((levelId * 7919 + 17) % 2147483647) || 1;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const first = Math.floor(rnd() * usable.length);
  const second = (first + 1 + Math.floor(rnd() * (usable.length - 1))) % usable.length;
  return [first, second].map((ci) => {
    const [x, y] = usable[ci];
    const dx = Math.max(ox - x, 0, x - (ox + gw));
    const dy = Math.max(oy - y, 0, y - (oy + gh));
    const gridDist = Math.hypot(dx, dy);
    const edgeDist = Math.max(0, Math.min(x, W - x, y, H - y));
    const clear = Math.max(0, Math.min(gridDist, edgeDist));
    // The drawn prop is rotated, so its reach is side * SQRT1_2: keep that inside the clearance
    // measured above, with a hair of margin so a prop never clips the sheet or the canvas edge.
    const side = Math.min(PROP_SIDE * t, (clear * 0.9) / Math.SQRT1_2);
    return {
      kind: PROP_KINDS[Math.floor(rnd() * PROP_KINDS.length)],
      x, y, side, rot: (rnd() - 0.5) * 0.9,
    };
  });
}

// Tutorial keys: each element a level brings in has a short card (the text is in the I18N table in app.js).
export const TIP_FOR = { '^': 'tipScissors', b: 'tipBand', u: 'tipRuler', g: 'tipClipGate', t: 'tipBinderClip', f: 'tipNote', '=': 'tipButton', o: 'tipButton', n: 'tipHole', m: 'tipHole', p: 'tipPaper', s: 'tipStamp' };
export function levelTipKeys(L) {
  const keys = new Set();
  for (const row of L.tiles) for (const ch of row) if (TIP_FOR[ch]) keys.add(TIP_FOR[ch]);
  if (L.switches && L.switches.length) keys.add('tipButton');
  if (L.switches && L.switches.some((s) => s.both)) keys.add('tipTwinStamp');
  return [...keys];
}
