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

test('viewportCrop maps CSS pixels to captured pixels', function () {
  const c = G.viewportCrop(
    { left: 100, top: 50, width: 300, height: 400 },
    { w: 1000, h: 800 },
    { w: 2000, h: 1600 }
  );
  assert.deepStrictEqual(c, { sx: 200, sy: 100, sw: 600, sh: 800 });
});
test('viewportCrop clamps to the captured frame', function () {
  const c = G.viewportCrop(
    { left: -20, top: 780, width: 400, height: 100 },
    { w: 1000, h: 800 },
    { w: 1000, h: 800 }
  );
  assert.strictEqual(c.sx, 0);
  assert.strictEqual(c.sy, 780);
  assert.strictEqual(c.sh, 20);
  assert.ok(c.sw <= 1000 && c.sh <= 800);
});
test('viewportCrop rejects empty input', function () {
  assert.strictEqual(G.viewportCrop(null, { w: 1, h: 1 }, { w: 1, h: 1 }), null);
  assert.strictEqual(G.viewportCrop({ left: 0, top: 0, width: 10, height: 10 }, { w: 0, h: 0 }, { w: 10, h: 10 }), null);
});
test('viewportCrop centre-crops a region wider than the export ratio', function () {
  const c = G.viewportCrop(
    { left: 0, top: 0, width: 1000, height: 500 },
    { w: 1000, h: 500 },
    { w: 1000, h: 500 },
    9 / 16
  );
  assert.strictEqual(c.sh, 500);
  assert.strictEqual(c.sw, Math.round(500 * (9 / 16)));
  assert.strictEqual(c.sx, Math.round((1000 - c.sw) / 2));
  assert.ok(Math.abs(c.sw / c.sh - 9 / 16) < 0.01, 'matches the export ratio');
});
test('viewportCrop trims height for a region taller than the export ratio', function () {
  const c = G.viewportCrop(
    { left: 40, top: 0, width: 400, height: 1200 },
    { w: 1000, h: 1200 },
    { w: 1000, h: 1200 },
    1
  );
  assert.strictEqual(c.sw, 400);
  assert.strictEqual(c.sh, 400);
  assert.strictEqual(c.sy, 400);
  assert.ok(c.sy >= 0 && c.sy + c.sh <= 1200);
});
test('viewportCrop leaves an exactly matching region alone', function () {
  const base = G.viewportCrop(
    { left: 100, top: 100, width: 900, height: 1600 },
    { w: 1000, h: 1800 },
    { w: 1000, h: 1800 }
  );
  const withAspect = G.viewportCrop(
    { left: 100, top: 100, width: 900, height: 1600 },
    { w: 1000, h: 1800 },
    { w: 1000, h: 1800 },
    9 / 16
  );
  assert.deepStrictEqual(withAspect, base);
});

console.log('\n' + passed + ' tests passed.');
