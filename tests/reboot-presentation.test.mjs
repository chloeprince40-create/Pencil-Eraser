import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const characters = await readFile(new URL('../characters.js', import.meta.url), 'utf8');
const board = await readFile(new URL('../board-renderer.js', import.meta.url), 'utf8');
const styles = await readFile(new URL('../styles.css', import.meta.url), 'utf8');

test('signature pencil barrel uses a tapered authored silhouette', () => {
  assert.match(characters, /gently tapered six-sided lacquer barrel/);
  assert.match(characters, /quadraticCurveTo\\(half, top \\+ 5/);
});

test('Mo default rubber block has an irregular soft shoulder', () => {
  assert.match(characters, /Mo's signature soft, slightly lopsided rubber block/);
  assert.match(characters, /quadraticCurveTo\\(half - 7, top \\+ 4, half, top \\+ 25\\)/);
});

test('desk surface includes a layered cutting mat treatment', () => {
  assert.match(board, /A layered cutting mat/);
  assert.match(board, /registration marks/);
  assert.match(board, /desk-lamp pool/);
});

test('TV and phone interfaces receive reboot tactile styling', () => {
  assert.match(styles, /The Long Desk reboot: tactile studio HUD and phone controls/);
  assert.match(styles, /\\.joinPanel\\{[^}]*border-radius:26px/s);
  assert.match(styles, /\\.ctrlBtn\\{[^}]*box-shadow:/s);
});
