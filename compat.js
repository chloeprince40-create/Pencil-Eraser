// compat.js — small fixes for older TV browsers (Chromium below 87 / 99).
// Loaded as a plain script before app.js so every module sees the filled-in API.
(function () {
  // 1. canvas roundRect (missing before Chromium 99): used by every character drawing.
  function roundRect(x, y, w, h, r) {
    var a = Array.isArray(r) ? r.slice() : [r];
    if (a.length === 1) a = [a[0], a[0], a[0], a[0]];
    else if (a.length === 2) a = [a[0], a[1], a[0], a[1]];
    else if (a.length === 3) a = [a[0], a[1], a[2], a[1]];
    var m = Math.min(Math.abs(w) / 2, Math.abs(h) / 2);
    var t = a.map(function (v) { v = Number(v) || 0; return Math.max(0, Math.min(v, m)); });
    this.moveTo(x + t[0], y);
    this.lineTo(x + w - t[1], y);
    this.arcTo(x + w, y, x + w, y + h, t[1]);
    this.lineTo(x + w, y + h - t[2]);
    this.arcTo(x + w, y + h, x, y + h, t[2]);
    this.lineTo(x + t[3], y + h);
    this.arcTo(x, y + h, x, y, t[3]);
    this.lineTo(x, y + t[0]);
    this.arcTo(x, y, x + w, y, t[0]);
  }
  try {
    if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect) {
      CanvasRenderingContext2D.prototype.roundRect = roundRect;
    }
    if (typeof Path2D !== 'undefined' && !Path2D.prototype.roundRect) {
      Path2D.prototype.roundRect = roundRect;
    }
  } catch (e) { /* nothing to patch */ }

  // 2. CSS `inset` (missing before Chromium 87): the loader and the TV stage were squeezed
  //    into the top-left corner. Longhand offsets work everywhere.
  try {
    var st = document.createElement('style');
    st.textContent = '#tv,#tvMain,#tvOverlay,#confetti,#phone,.loadPage{top:0;right:0;bottom:0;left:0}';
    (document.head || document.documentElement).appendChild(st);
  } catch (e) { /* no DOM */ }

  // 3. If the game ever fails while the loading page is still up, show its Reload button.
  try {
    var reveal = function () {
      var lp = document.getElementById('tvLoad');
      var rb = document.getElementById('loadReload');
      if (lp && rb && !lp.hidden && lp.className.indexOf('gone') < 0) {
        rb.hidden = false;
        rb.onclick = function () { location.reload(); };
      }
    };
    window.addEventListener('error', reveal, true);
  } catch (e) { /* no window */ }
})();
