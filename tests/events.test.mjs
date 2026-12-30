// tests/events.test.mjs — the semantic event bus (§71–72).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createBus, EV, ALL_EVENTS } from '../events.js';

test('every semantic event is a unique non-empty name', () => {
  assert.ok(ALL_EVENTS.length >= 25);
  assert.equal(new Set(ALL_EVENTS).size, ALL_EVENTS.length);
  for (const name of ALL_EVENTS) assert.match(name, /^[A-Z][A-Z0-9_]+$/);
});

test('a listener hears the event it subscribed to, and the wildcard hears everything', () => {
  const bus = createBus();
  const heard = [];
  const all = [];
  bus.on(EV.PENCIL_DRAW, (e) => heard.push(e));
  bus.on('*', (e) => all.push(e));
  bus.emit(EV.PENCIL_DRAW, { kind: 'pencil', x: 3, y: 4 }, 1000);
  bus.emit(EV.ERASER_ERASE, { kind: 'eraser', x: 5, y: 6 }, 1010);
  assert.equal(heard.length, 1);
  assert.equal(heard[0].x, 3);
  assert.equal(all.length, 2);
  assert.equal(all[1].type, EV.ERASER_ERASE);
});

test('one fact is announced once and every subscriber sees the same record', () => {
  const bus = createBus();
  const a = [];
  const b = [];
  bus.on(EV.PLAYER_LAND, (e) => a.push(e));
  bus.on(EV.PLAYER_LAND, (e) => b.push(e));
  const ev = bus.emit(EV.PLAYER_LAND, { kind: 'pencil', x: 2, y: 1, power: 0.8 });
  assert.equal(a[0], ev);
  assert.equal(b[0], ev);
  assert.equal(bus.count(EV.PLAYER_LAND), 1);
});

test('a listener that throws cannot stop the others or the frame', () => {
  const bus = createBus();
  let ran = 0;
  bus.on(EV.PAPER_TEAR, () => { throw new Error('boom'); });
  bus.on(EV.PAPER_TEAR, () => { ran++; });
  assert.doesNotThrow(() => bus.emit(EV.PAPER_TEAR, { x: 1, y: 1 }));
  assert.equal(ran, 1);
});

test('unsubscribing stops delivery, and the log stays bounded', () => {
  const bus = createBus();
  let n = 0;
  const off = bus.on(EV.GATE_OPEN, () => { n++; });
  bus.emit(EV.GATE_OPEN, null);
  off();
  bus.emit(EV.GATE_OPEN, null);
  assert.equal(n, 1);
  for (let i = 0; i < 400; i++) bus.emit(EV.PLAYER_WALK, { kind: 'pencil' });
  assert.ok(bus.size <= 120);
  assert.equal(bus.recent(3).length, 3);
});

test('payload fields are copied, never referenced, and unknown keys are dropped', () => {
  const bus = createBus();
  const src = { kind: 'eraser', x: 1.5, y: 2.5, junk: 9 };
  const ev = bus.emit(EV.ERASER_ERASE, src, 5);
  assert.equal(ev.x, 1.5);
  assert.equal('junk' in ev, false);
  src.x = 99;
  assert.equal(ev.x, 1.5);
});

test('emitAll folds a simulation frame into one batch in order', () => {
  const bus = createBus();
  const order = [];
  bus.on('*', (e) => order.push(e.type));
  bus.emitAll(['pop', { type: 'gate' }], 42);
  assert.deepEqual(order, ['pop', 'gate']);
});
