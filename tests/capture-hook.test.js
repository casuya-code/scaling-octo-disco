'use strict';
// Guards the injected preview hook: it must stay syntactically valid and keep the
// WebGL-safe capture behaviour the export relies on.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const appSource = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');

function extractHookSource() {
  const start = appSource.indexOf("const CAPTURE_HOOK = '<script id=\"studio-capture-hook\">' + [");
  assert.notStrictEqual(start, -1, 'CAPTURE_HOOK declaration not found');
  const open = appSource.indexOf('[', start);
  const close = appSource.indexOf('].join(', open);
  assert.notStrictEqual(close, -1, 'CAPTURE_HOOK array end not found');
  const arrayLiteral = appSource.slice(open, close + 1);
  const lines = vm.runInNewContext(arrayLiteral, {});
  assert.ok(Array.isArray(lines) && lines.length > 10, 'hook should have many lines');
  return lines.join('\n');
}

const hook = extractHookSource();

test('capture hook is valid JavaScript', function () {
  assert.doesNotThrow(function () { new Function(hook); }, 'hook must parse');
});

test('capture hook keeps WebGL drawing buffers readable', function () {
  assert.match(hook, /preserveDrawingBuffer = true/, 'must force preserveDrawingBuffer');
  assert.match(hook, /webgl2?/, 'must cover webgl and webgl2 contexts');
});

test('capture hook snaps frames and skips blank ones', function () {
  assert.match(hook, /requestAnimationFrame = function/, 'must wrap animation frames');
  assert.match(hook, /__studioCapture/);
  assert.match(hook, /__studioBlank/);
  assert.match(hook, /getContext\("2d"\)/);
});

test('capture hook reads WebGPU canvases back', function () {
  assert.match(hook, /GPUCanvasContext/, 'must patch the canvas context');
  assert.match(hook, /copyTextureToBuffer/, 'must copy the swap-chain texture');
  assert.match(hook, /mapAsync/, 'must map the readback buffer');
  assert.match(hook, /COPY_SRC/, 'must force COPY_SRC usage');
});

test('capture hook relays resize requests', function () {
  assert.match(hook, /studio:resize/);
  assert.match(hook, /dispatchEvent/, 'must dispatch a resize CustomEvent');
});

test('hook is injected before pasted page scripts', function () {
  const build = appSource.indexOf('function buildAdaptedDocument');
  assert.notStrictEqual(build, -1);
  const body = appSource.slice(build, build + 2000);
  const headIndex = body.indexOf('CAPTURE_HOOK');
  assert.notStrictEqual(headIndex, -1, 'buildAdaptedDocument must inject the hook');
  assert.match(body, /<head\[\^>\]\*>/, 'hook should be injected right after <head>');
});

test('user-facing text has no mojibake', function () {
  // UTF-8 bytes that were once decoded as Windows-1252 and saved back as UTF-8.
  const badSequences = ['\u00e2\u20ac\u201d', '\u00c3\u2014', '\u00e2\u20ac\u00a6', '\u00e2\u20ac\u00a2'];
  badSequences.forEach(function (bad) {
    assert.ok(!appSource.includes(bad), 'found mojibake ' + JSON.stringify(bad));
  });
  assert.match(appSource, /Ready \u2014 /);
  assert.match(appSource, /thumbnail\u2026/);
});
