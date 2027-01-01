// character-wardrobe.js — stickers, toppers and face extras for the cast.
import { COLORS } from './theme.js';
import { TAU, INK, facet, highlight, fillPts } from './character-kit.js';

export function sticker(c, id, x, y, detail, tint) {
  if (!id || id === 'none' || detail < 3) return;
  const edge = tint || '#2F5BEA';
  c.save();
  c.translate(x, y);
  c.scale(1.0, 1.0);
  const flat = (pts, colour) => fillPts(c, pts, colour);
  const under = (pts) => {
    c.save();
    c.translate(0, 2.2);
    flat(pts, edge);
    c.restore();
  };
  if (id === 'star') {
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * TAU) / 10;
      const r = i % 2 ? 4.6 : 10.4;
      pts.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    under(pts);
    flat(pts, COLORS.lamp);
  } else if (id === 'leaf') {
    const pts = [[-9, 2], [-3, -8], [6, -7], [10, 1], [2, 8], [-6, 7]];
    under(pts);
    flat(pts, '#3C9A5F');
    c.strokeStyle = 'rgba(255,255,255,.65)';
    c.lineWidth = 1.6;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(-6, 6);
    c.lineTo(7, -5);
    c.stroke();
  } else if (id === 'comet') {
    under([[-2, -2], [12, -9], [7, 6]]);
    flat([[-2, -2], [12, -9], [7, 6]], '#FFC62E');
    c.fillStyle = '#2F5BEA';
    c.beginPath();
    c.arc(-3, 2, 6.4, 0, TAU);
    c.fill();
  } else if (id === 'cloud') {
    under([[-11, 4], [-8, -4], [-1, -6], [4, -3], [10, -1], [11, 5], [-11, 5]]);
    flat([[-11, 4], [-8, -4], [-1, -6], [4, -3], [10, -1], [11, 5], [-11, 5]], '#CFE0F7');
  } else if (id === 'fish') {
    under([[-11, 0], [-3, -6], [7, -6], [12, 0], [7, 6], [-3, 6]]);
    flat([[-11, 0], [-3, -6], [7, -6], [12, 0], [7, 6], [-3, 6]], '#19A7A0');
    flat([[-11, 0], [-17, -6], [-17, 6]], '#107F7A');
    c.fillStyle = '#FFFFFF';
    c.beginPath();
    c.arc(4, -1, 1.6, 0, TAU);
    c.fill();
  }
  c.restore();
}

export function topper(c, role, id, x, y, detail, time = 0) {
  if (!id || id === 'none' || detail < 2) return;
  c.save();
  c.translate(x, y + 4);
  // §5's hats are worn, not balanced: they sit on the crown and are drawn large enough to read at
  // gameplay size. Mo is shorter, so his hat sits a little higher to stay clear of his brows.
  const worn = id === 'bowler' || id === 'aviator' || id === 'chef' || id === 'pirate' || id === 'crown';
  if (worn) {
    c.translate(0, role === 'eraser' ? -5 : 2);
    const s = role === 'eraser' ? 1.45 : 1.55;
    c.scale(s, s);
  } else {
    c.translate(0, role === 'eraser' ? -3 : 1);
    c.scale(1.2, 1.2);
  }
  const flat = (pts, colour) => fillPts(c, pts, colour);
  const under = (pts, colour) => {
    c.save();
    c.translate(0, 3);
    flat(pts, colour);
    c.restore();
  };
  if (id === 'boat') {
    // A paper boat hat: one hull, one sail, both folded card.
    under([[-19, 0], [19, 0], [11, 10], [-11, 10]], '#B9C8E4');
    flat([[-19, 0], [19, 0], [11, 10], [-11, 10]], '#FFFFFF');
    under([[0, -20], [14, -2], [-6, -2]], '#B9C8E4');
    flat([[0, -20], [14, -2], [-6, -2]], '#EAF2FF');
    c.fillStyle = '#2F5BEA';
    c.fillRect(-17, 1.4, 34, 2.6);
    c.fillStyle = 'rgba(47,91,234,.5)';
    flat([[-6, -2], [14, -2], [11, 10]], 'rgba(47,91,234,.32)');
  } else if (id === 'tipcap') {
    // A clip-on tip cap over the point, with a little brass collar.
    under([[-9, -2], [9, -2], [7, 12], [-7, 12]], '#1F3FB0');
    flat([[-9, -2], [9, -2], [7, 12], [-7, 12]], COLORS.action);
    flat([[-6, 8], [6, 8], [5.4, 12], [-5.4, 12]], '#D8AC57');
    c.fillStyle = '#FFFFFF';
    c.fillRect(-7, 2, 14, 2);
  } else if (id === 'bow') {
    // A washi bow: two loops and a knot.
    under([[-16, -2], [-4, -9], [-3, 3], [-14, 6]], '#C94E66');
    flat([[-16, -2], [-4, -9], [-3, 3], [-14, 6]], COLORS.eraser);
    flat([[16, -2], [4, -11], [3, 2], [14, 6]], COLORS.eraserHi);
    under([[-7, 7], [7, 7], [6, 13], [-6, 13]], '#C94E66');
    flat([[-7, 7], [7, 7], [6, 13], [-6, 13]], '#E8677F');
  } else if (id === 'crest') {
    // A binder-clip crest: two black tabs and the silver wire handle.
    under([[-9, -2], [9, -2], [9, 14], [-9, 14]], '#1D2338');
    flat([[-9, -2], [9, -2], [9, 14], [-9, 14]], COLORS.graphite);
    c.strokeStyle = '#C9D4E2';
    c.lineWidth = 2.4;
    c.beginPath();
    c.arc(0, -1, 7.4, Math.PI, TAU);
    c.stroke();
  } else if (id === 'thimble') {
    // A silvery thimble with punched dimples.
    under([[-11, 10], [-8, -6], [0, -14], [8, -6], [11, 10]], '#8C99AD');
    flat([[-11, 10], [-8, -6], [0, -14], [8, -6], [11, 10]], '#C9D4E2');
    c.fillStyle = 'rgba(140,153,173,.85)';
    for (let r = 0; r < 2; r++) {
      for (let i = 0; i < 3 - r; i++) {
        c.beginPath();
        c.arc(-4 + i * 4 + r * 2, -1 + r * 4.4, 1.15, 0, TAU);
        c.fill();
      }
    }
  } else if (id === 'button') {
    // A button pin: one disc with two holes and a stitched thread.
    under([[-10, 4], [-6, -6], [6, -6], [10, 4]], '#1F3FB0');
    flat([[-10, 4], [-6, -6], [6, -6], [10, 4]], COLORS.action);
    c.fillStyle = '#FFFFFF';
    for (const dx of [-2.6, 2.6]) {
      c.beginPath();
      c.arc(dx, -0.6, 1.5, 0, TAU);
      c.fill();
    }
    c.strokeStyle = '#FFDA6B';
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(-2.6, -0.6);
    c.lineTo(2.6, -0.6);
    c.stroke();
  } else if (id === 'tab') {
    // A leaf-shaped page tab tucked behind the crown.
    under([[2, 8], [13, -2], [15, -13], [7, -10], [2, 8]], '#267345');
    flat([[2, 8], [13, -2], [15, -13], [7, -10], [2, 8]], '#3C9A5F');
  } else if (id === 'bowler') {
    // §5: a bowler — a dome, a wide brim, and a quiet band.
    under([[-21, 3], [21, 3], [18, 8], [-18, 8]], '#2A2430');
    flat([[-21, 3], [21, 3], [18, 8], [-18, 8]], '#4A4356');
    under([[-13, 4], [-12, -12], [0, -17], [12, -12], [13, 4]], '#3B3543');
    flat([[-13, 4], [-12, -12], [0, -17], [12, -12], [13, 4]], '#575060');
    facet(c, (q) => q.rect(-13, -1, 26, 4.5), '#221C26');
    highlight(c, -7, -10, 5, 7, 0.35);
  } else if (id === 'aviator') {
    // A leather cap with goggles and a scarf that flaps with the frame clock.
    under([[-13, 2], [-12, -10], [0, -15], [12, -10], [13, 2]], '#5B3B26');
    flat([[-13, 2], [-12, -10], [0, -15], [12, -10], [13, 2]], '#7A5134');
    c.fillStyle = '#2F5BEA';
    c.beginPath(); c.arc(-7, -2, 5, 0, TAU); c.fill();
    c.beginPath(); c.arc(6, -2, 5, 0, TAU); c.fill();
    c.fillStyle = '#BFD4FF';
    c.beginPath(); c.arc(-7, -2, 2.6, 0, TAU); c.fill();
    c.beginPath(); c.arc(6, -2, 2.6, 0, TAU); c.fill();
    const flap = Math.sin(time * 6) * 3;   // the scarf flaps on its own clock
    if (detail >= 2) {
      // The scarf trails behind the crown, in three folded lengths.
      c.fillStyle = '#E9B84A';
      for (let i = 0; i < 3; i++) {
        c.beginPath();
        c.moveTo(-12 + i * 1.5, 2 + i * 2);
        c.quadraticCurveTo(-22 - i * 5 + flap, 1 + i * 3, -30 - i * 4, 6 + i * 4);
        c.quadraticCurveTo(-22 - i * 5, 6 + i * 4, -12 + i * 1.5, 6 + i * 2);
        c.closePath();
        c.fill();
      }
    }
  } else if (id === 'chef') {
    // A toque: one tall crown of cloth over a band, drawn as a single silhouette so it reads at
    // gameplay size instead of three loose bubbles.
    c.fillStyle = '#FBF8F1';
    c.strokeStyle = '#2A2430';
    c.lineWidth = 2.2;
    c.beginPath();
    c.moveTo(-13, 3);
    c.quadraticCurveTo(-20, -6, -14, -14);
    c.quadraticCurveTo(-10, -24, 0, -23);
    c.quadraticCurveTo(10, -24, 14, -14);
    c.quadraticCurveTo(20, -6, 13, 3);
    c.closePath();
    c.fill(); c.stroke();
    c.fillStyle = '#E7E2D6';
    c.fillRect(-14, 0, 28, 5);
    c.strokeStyle = '#2A2430'; c.lineWidth = 2;
    c.strokeRect(-14, 0, 28, 5);
  } else if (id === 'pirate') {
    // A tricorn with a skull tick and a feather.
    under([[-17, 4], [-6, -12], [6, -12], [17, 4], [0, 0]], '#1F2430');
    flat([[-17, 4], [-6, -12], [6, -12], [17, 4], [0, 0]], '#2C3446');
    c.fillStyle = '#F7F4EC';
    c.beginPath(); c.arc(0, -4.5, 3.2, 0, TAU); c.fill();
    c.fillStyle = '#2C3446';
    c.beginPath(); c.arc(-1.1, -5.2, 0.9, 0, TAU); c.fill();
    c.beginPath(); c.arc(1.1, -5.2, 0.9, 0, TAU); c.fill();
    c.fillStyle = '#C8453E';
    c.beginPath();
    c.moveTo(12, -6); c.quadraticCurveTo(20, -12, 18, -20); c.quadraticCurveTo(13, -12, 9, -7);
    c.closePath(); c.fill();
  } else if (id === 'crown') {
    // A gold crown: five points, a jewelled band.
    under([[-14, 3], [-11, -9], [-6, -3], [0, -13], [6, -3], [11, -9], [14, 3]], '#B4862A');
    flat([[-14, 3], [-11, -9], [-6, -3], [0, -13], [6, -3], [11, -9], [14, 3]], '#E9B84A');
    c.fillStyle = '#C8453E';
    for (const dx of [-8, 0, 8]) { c.beginPath(); c.arc(dx, 0, 2.4, 0, TAU); c.fill(); }
    highlight(c, -8, -6, 4, 5, 0.55);
  }
  c.restore();
}

export function faceExtras(c, face, mode, detail) {
  if (detail < 2) return;
  if (face === 'freckles') {
    c.fillStyle = 'rgba(37,48,74,.55)';
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        c.beginPath();
        c.arc(face.x + side * (14 + i * 4.6), face.y + 7 + (i % 2) * 3.6, 1.5, 0, TAU);
        c.fill();
      }
    }
  }
  if (face === 'glasses') {
    c.strokeStyle = INK;
    c.lineWidth = 2.2;
    c.lineCap = 'round';
    for (const side of [-1, 1]) {
      c.beginPath();
      c.arc(face.x + side * 8.4, face.y, 9.4, 0, TAU);
      c.stroke();
    }
    c.beginPath();
    c.moveTo(face.x - 1.5, face.y);
    c.lineTo(face.x + 1.5, face.y);
    c.moveTo(face.x - 17.6, face.y - 2);
    c.lineTo(face.x - 22, face.y - 4);
    c.moveTo(face.x + 17.6, face.y - 2);
    c.lineTo(face.x + 22, face.y - 4);
    c.stroke();
  }
}