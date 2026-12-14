/* Minimal Node tests — run with: node tests/geometry.test.js */
const assert = require('assert');
const G = require('../geometry.js');

let passed = 0;
function test(name, fn) { fn(); passed++; console.log('ok - ' + name); }

test('bannerFraction returns 0 without title/subtitle', function () {
  assert.strictEqual(G.bannerFraction('', ''), 0);
});
test('bannerFraction uses tall when subtitle present', function () {
  assert.strictEqual(G.bannerFraction('Title', ''), G.BANNER.short);
  assert.strictEqual(G.bannerFraction('Title', 'Sub'), G.BANNER.tall);
});
test('contentRect reserves banner at top', function () {
  const r = G.contentRect({ w: 1080, h: 1920 }, 0.125);
  assert.strictEqual(r.y, 240);
  assert.strictEqual(r.h, 1680);
});
test('contain shows all content (no crop)', function () {
  const target = { w: 1920, h: 1080 };
  const inner = { w: 1080, h: 1920 };
  const L = G.computeLayout(target, inner, 'contain', 0);
  assert.ok(L.dw <= target.w + 0.01 && L.dh <= target.h + 0.01, 'fits inside');
  assert.ok(L.hasCanvas);
});
test('cover fills frame and reports crop', function () {
  const target = { w: 1920, h: 1080 };
  const inner = { w: 1080, h: 1920 };
  const c = G.cropPercent(target, inner, 0);
  assert.ok(c.h > 0, 'height is cropped');
  assert.strictEqual(c.w, 0, 'width is not cropped');
});
test('no-canvas layout fills area', function () {
  const L = G.computeLayout({ w: 800, h: 600 }, null, 'contain', 0);
  assert.strictEqual(L.hasCanvas, false);
  assert.strictEqual(L.dw, 800);
  assert.strictEqual(L.dh, 600);
});
test('fingerprint is stable and content-sensitive', function () {
  assert.strictEqual(G.fingerprint('abc'), G.fingerprint('abc'));
  assert.notStrictEqual(G.fingerprint('abc'), G.fingerprint('abd'));
});
test('paper seam offset is continuous across canvas edge (contain)', function () {
  const target = { w: 1920, h: 1080 }, inner = { w: 1080, h: 1920 };
  const L = G.computeLayout(target, inner, 'contain', 0);
  const step = G.PAPER.ruleStep * L.scale;
  let y = L.dy + G.PAPER.ruleStart * L.scale;
  y -= Math.ceil(y / step) * step;
  assert.ok(Math.abs(y - (L.dy % step)) < step);
});

console.log('\n' + passed + ' tests passed.');
