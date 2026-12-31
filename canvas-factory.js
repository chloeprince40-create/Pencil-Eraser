// canvas-factory.js — one way to make an offscreen canvas, in a browser or in a headless proof.
//
// The renderers cache their layers into offscreen canvases. In the browser that is
// document.createElement('canvas'); in a node proof script there is no document, so the script
// installs @napi-rs/canvas here first. Nothing else in the game touches this module.
let factory = null;

export function setCanvasFactory(fn) {
  factory = typeof fn === 'function' ? fn : null;
}

export function makeCanvas(w, h) {
  const width = Math.max(1, Math.round(w));
  const height = Math.max(1, Math.round(h));
  if (factory) return factory(width, height);
  if (typeof document !== 'undefined' && document.createElement) {
    const cv = document.createElement('canvas');
    cv.width = width;
    cv.height = height;
    return cv;
  }
  /* global OffscreenCanvas */
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(width, height);
  return null;
}
