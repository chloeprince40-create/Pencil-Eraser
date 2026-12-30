// Client smoke test: no browser here, so this stubs just enough DOM to import app.js, run the
// frame loop by hand and catch runtime errors that only show up once frames are drawn.
//
//   node scripts/smoke-client.mjs          # TV mode (default)
//   MODE=phone node scripts/smoke-client.mjs
//
// It is coarse: it proves the client loads and draws without throwing, not that it looks right.
import { installDom, pumpFrames } from './dom-shim.mjs';

const { win, document } = installDom({ mode: process.env.MODE });
const errors = [];
process.on('uncaughtException', (e) => { errors.push(e); console.error('UNCAUGHT', e.stack); });
process.on('unhandledRejection', (e) => { errors.push(e); console.error('REJECTION', e && e.message); });
const onFrameError = (e, i) => { console.error('FRAME ' + i, e.stack); errors.push(e); };
setTimeout(() => { console.log('still running; exiting'); process.exit(errors.length ? 1 : 0); }, 4000).unref();

await import('../app.js');
const menu = pumpFrames(win, 60, onFrameError);
console.log('frames run:', menu);

if (win.__pe && win.__pe.start) {
  win.__pe.start(0);
  console.log('level started:', JSON.stringify({ level: win.__pe.level, started: win.__pe.levelStarted }));
  const play = pumpFrames(win, 90, onFrameError);
  console.log('gameplay frames run:', play, 'audio:', JSON.stringify(win.__pe.volumes), 'locked:', win.__pe.audioLocked);
} else {
  console.log('no debug start hook (phone mode has none)');
}

const ok = errors.length === 0;
console.log(ok ? 'smoke ok' : `smoke failed: ${errors.length} error(s)`);
process.exit(ok ? 0 : 1);
