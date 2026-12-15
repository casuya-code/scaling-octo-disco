/* ============================================================
   Multi-Ratio Video & Thumbnail Studio — application logic
   Presets live in presets.js; pure layout math in geometry.js.
   ============================================================ */
(function () {
  'use strict';

  const G = window.RatioStudioGeometry;
  const $ = function (sel, root) { return (root || document).querySelector(sel); };
  const $$ = function (sel, root) { return Array.from((root || document).querySelectorAll(sel)); };

  /* ----------------------------- constants ---------------------- */
  const RATIOS = [
    { ratio: '9:16', w: 1080, h: 1920, platform: 'reels', label: 'IG Reels / YT Shorts (9:16)' },
    { ratio: '4:5', w: 1080, h: 1350, platform: 'portrait', label: 'IG & FB Portrait (4:5)' },
    { ratio: '16:9', w: 1920, h: 1080, platform: 'landscape', label: 'YT / FB Landscape (16:9)' },
    { ratio: '1:1', w: 1080, h: 1080, platform: 'square', label: 'Square Feed (1:1)' }
  ];

  const SAFE_ZONES = {
    reels: [
      { top: '0%', left: '0%', width: '100%', height: '12%', text: 'Top Status / Search Bar' },
      { top: '73%', left: '0%', width: '80%', height: '27%', text: 'Caption, Audio & Handle Zone' },
      { top: '45%', left: '82%', width: '18%', height: '55%', text: 'Like / Share Icons' }
    ],
    portrait: [
      { top: '0%', left: '0%', width: '100%', height: '7%', text: 'Feed Header Margin' },
      { top: '90%', left: '0%', width: '100%', height: '10%', text: 'Feed Action Bar Margin' }
    ],
    landscape: [
      { top: '84%', left: '0%', width: '100%', height: '16%', text: 'Player Scrubber & Controls' },
      { top: '76%', left: '78%', width: '22%', height: '10%', text: 'Duration Badge' }
    ],
    square: [
      { top: '0%', left: '0%', width: '100%', height: '6%', text: 'Top Crop Margin' },
      { top: '92%', left: '0%', width: '100%', height: '8%', text: 'Bottom Crop Margin' }
    ]
  };

  const STORAGE_KEY = 'ratio-studio-project-v1';
  const MAX_HISTORY = 40;
  const MAX_RECORD_SECONDS = 60; // safety cap for memory/CPU

  /* ----------------------------- state -------------------------- */
  let currentRatio = Object.assign({}, RATIOS[0]);
  let savedThumbs = [];
  let isRecording = false;
  let frameReady = false;
  let recorderRef = null;
  let recordTimerId = null;
  let recordAudio = { ctx: null, src: null, dest: null };
  let recordDisplay = null;
  let recordVideoEl = null;
  let focusMode = false;
  let recordCancelled = false;
  let recordStartedAt = 0;
  let history = [];
  let historyIndex = -1;
  let inputTimer = null;
  const domSnapshots = new Map();

  /* --------------------------- helpers -------------------------- */
  function frameCanvas() {
    try {
      const win = $('#previewFrame').contentWindow;
      if (win && win.__studioFrame && win.__studioFrame.width > 0) {
        // The in-page hook snapshots canvases right after each animation frame.
        // This keeps WebGL drawing buffers valid (they clear after compositing).
        if (!win.__studioCaptureHot && win.__studioCapture && (!win.__studioFrameAt || Date.now() - win.__studioFrameAt > 200)) {
          try { win.__studioCapture(); } catch (err) {}
        }
        if (win.__studioFrame && win.__studioFrame.width > 0) return win.__studioFrame;
      }
      const doc = $('#previewFrame').contentDocument;
      return (doc && doc.querySelector('canvas')) || null;
    } catch (err) { return null; }
  }
  function setCaptureHot(on) {
    try {
      const win = $('#previewFrame').contentWindow;
      if (win) win.__studioCaptureHot = !!on;
    } catch (err) {}
  }
  function pageSize() {
    const c = frameCanvas();
    return c && c.width > 0 && c.height > 0 ? { w: c.width, h: c.height } : null;
  }
  function pageFlags() {
    try {
      const win = $('#previewFrame').contentWindow;
      return {
        gl: !!(win && win.__studioHasGL),
        gpu: !!(win && win.__studioHasWebGPU),
        frame: !!(win && win.__studioFrame),
        tainted: !!(win && win.__studioTainted)
      };
    } catch (err) { return { gl: false, gpu: false, frame: false, tainted: false }; }
  }
  let dom3dCache = { key: '', value: false };
  function detectDom3d() {
    let doc = null;
    try { doc = $('#previewFrame').contentDocument; } catch (err) { return false; }
    if (!doc || !doc.body) return false;
    // Key on the *rendered* document, not the editor text: renderPreview() updates
    // the summary before the new iframe finishes loading, so the editor value can
    // already have changed while the old DOM is still on screen.
    const key = currentRatio.ratio + ':' + G.fingerprint(doc.body.innerHTML || '');
    if (dom3dCache.key === key) return dom3dCache.value;
    let found = false;
    const win = doc.defaultView;
    const els = doc.body.querySelectorAll('*');
    const n = Math.min(els.length, 600);
    for (let i = 0; i < n && !found; i++) {
      try {
        const cs = win.getComputedStyle(els[i]);
        if (cs.transformStyle === 'preserve-3d' ||
          (cs.transform && cs.transform.indexOf('matrix3d') === 0) ||
          (cs.perspective && cs.perspective !== 'none')) found = true;
      } catch (err) {}
    }
    dom3dCache = { key: key, value: found };
    return found;
  }
  function postResize() {
    try {
      const win = $('#previewFrame').contentWindow;
      if (win && win.postMessage) {
        win.postMessage({ type: 'studio:resize', width: currentRatio.w, height: currentRatio.h, ratio: currentRatio.ratio }, '*');
      }
    } catch (err) {}
  }
  function bannerInput() {
    return { title: ($('#thumbTitle').value || '').trim(), sub: ($('#thumbSubtitle').value || '').trim() };
  }
  function watermarkInput() {
    return ($('#watermarkText').value || '').trim();
  }
  function fraction() {
    const b = bannerInput();
    return G.bannerFraction(b.title, b.sub);
  }
  function computeLayoutFor(target) {
    return G.computeLayout(target, pageSize(), fitMode(), fraction());
  }
  function fitMode() { return $('#fitMode').value === 'cover' ? 'cover' : 'contain'; }
  function snapshotKey(area) {
    // Content-based key: dimensions + fingerprint of pasted HTML/banner/fit.
    const content = ($('#htmlInput').value || '') + '|' + $('#thumbTitle').value + '|' +
      $('#thumbSubtitle').value + '|' + watermarkInput() + '|' + fitMode();
    return area.w + 'x' + area.h + ':' + G.fingerprint(content);
  }

  /* --------------------------- status --------------------------- */
  function setStatus(msg) {
    const el = $('#statusMsg');
    if (el) el.textContent = msg; // safe: no HTML parsing of user content
  }
  function setRenderStatus(prefix) {
    const warn = cropWarning(currentRatio);
    setStatus(warn ? prefix + ' — ' + warn + '.' : prefix);
    updateExportSummary();
  }

  /** Live, at-a-glance readout of exactly what a video export will produce. */
  function updateExportSummary() {
    const put = function (id, text, cls) {
      const el = $('#' + id);
      if (!el) { return; }
      el.textContent = text;
      el.className = 'es-val' + (cls ? ' ' + cls : '');
    };
    const canMp4 = typeof MediaRecorder !== 'undefined' && typeof MediaRecorder.isTypeSupported === 'function' &&
      ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=h264', 'video/mp4'].some(function (m) { return MediaRecorder.isTypeSupported(m); });
    const flags = pageFlags();
    const kinds = (flags.gl ? ' \u00b7 WebGL' : '') + (flags.gpu ? ' \u00b7 WebGPU' : '');
    put('esOutput', currentRatio.w + 'x' + currentRatio.h + ' ' + (canMp4 ? 'MP4' : 'WebM') + kinds);

    const source = resolvedRecordSource();
    put('esSource', source === 'tab' ? 'Tab capture (DOM/3D)' : 'Canvas readback', source === 'tab' ? 'warn-text' : 'good-text');
    const recBtn = $('#recBtn');
    if (recBtn) {
      recBtn.title = source === 'tab'
        ? 'Records the shared tab (browser asks for permission) - use for DOM/CSS-3D animation'
        : 'Records the page canvas directly (2D, WebGL or WebGPU)';
    }

    const fit = fitMode();
    put('esFit', fit === 'cover' ? 'Fill Frame' : 'Fit Inside', fit === 'cover' ? 'warn-text' : 'good-text');

    const inner = pageSize();
    if (!inner) {
      put('esCrop', source === 'tab' ? 'whole page - no canvas needed' : 'no canvas - PNG only', source === 'tab' ? 'good-text' : 'warn-text');
    } else if (fit === 'cover') {
      const c = G.cropPercent(currentRatio, inner, fraction());
      const parts = [];
      if (c.h > 0) parts.push(c.h + '% height');
      if (c.w > 0) parts.push(c.w + '% width');
      put('esCrop', parts.length ? 'crops ' + parts.join(' + ') : 'no crop', parts.length ? 'warn-text' : 'good-text');
    } else {
      put('esCrop', 'full - nothing cut', 'good-text');
    }

    if (!inner && detectDom3d()) {
      put('esCrop', source === 'tab' ? 'CSS 3D - tab capture keeps depth' : 'CSS 3D - switch Source to Tab capture', source === 'tab' ? 'good-text' : 'warn-text');
    }

    const fps = Math.max(1, Math.min(60, parseInt($('#recordFps').value, 10) || 60));
    put('esFps', fps + ' fps' + (source === 'tab' ? ' (screen speed)' : ''));

    const secs = Math.max(2, Math.min(60, parseInt($('#recordSeconds').value, 10) || 18));
    const audioEl = $('#audioFile');
    const hasAudio = !!(audioEl && audioEl.files && audioEl.files[0]);
    put('esSave', (currentUser
      ? 'local library \u00b7 ' + secs + 's \u00b7 ' + ttlHours + 'h expiry'
      : 'download only \u00b7 ' + secs + 's') + (hasAudio ? ' + audio' : ''));
  }

  function cropWarning(target) {
    if (fitMode() !== 'cover') return ''; // Fit Inside never crops
    const c = G.cropPercent(target, pageSize(), fraction());
    const parts = [];
    if (c.h > 0) parts.push(c.h + '% of the height');
    if (c.w > 0) parts.push(c.w + '% of the width');
    return parts.length ? 'Fill Frame crops ' + parts.join(' and ') : '';
  }

  /* --------------------- in-page capture hook ------------------- */
  // Injected into the preview document. It does four jobs:
  //  1. Forces preserveDrawingBuffer:true on WebGL contexts, so the drawing
  //     buffer stays readable when the studio composes frames outside the
  //     page's own render loop (otherwise async reads return transparent).
  //  2. Reads WebGPU canvases back through copyTextureToBuffer/mapAsync, because
  //     drawImage() on a WebGPU canvas returns transparent pixels.
  //  3. Snapshots the largest visible canvas right after each animation frame,
  //     while the page's drawing buffer is guaranteed valid.
  //  4. Relays resize requests as a "studio:resize" CustomEvent so pasted pages
  //     can size their renderer to the export resolution.
  const CAPTURE_HOOK = '<script id="studio-capture-hook">' + [
    '(function(){',
    '  if (window.__studioHook) return; window.__studioHook = true;',
    '  var raf = window.requestAnimationFrame ? window.requestAnimationFrame.bind(window) : null;',
    '  var lastAt = 0;',
    '  try {',
    '    var proto = window.HTMLCanvasElement && HTMLCanvasElement.prototype;',
    '    var origCtx = proto && proto.getContext;',
    '    if (origCtx) {',
    '      proto.getContext = function (type, attrs) {',
    '        if (type === "webgl" || type === "experimental-webgl" || type === "webgl2") {',
    '          window.__studioHasGL = true;',
    '          var a = {}; if (attrs) for (var k in attrs) a[k] = attrs[k];',
    '          a.preserveDrawingBuffer = true;',
    '          try { return origCtx.call(this, type, a); } catch (e) { return null; }',
    '        }',
    '        if (type === "webgpu") window.__studioHasWebGPU = true;',
    '        return origCtx.apply(this, arguments);',
    '      };',
    '    }',
    '  } catch (e) {}',
    // --- WebGPU texture readback -------------------------------------------
    '  var gpuStates = [], gpuSeq = 0, gpuPublished = 0, gpuLastCopy = 0;',
    '  var gpuCanvases = new WeakSet();',
    '  var GPU_CU = window.GPUTextureUsage || { COPY_SRC: 1, RENDER_ATTACHMENT: 16 };',
    '  var GPU_BU = window.GPUBufferUsage || { COPY_DST: 8, MAP_READ: 1 };',
    '  var GPU_MM = window.GPUMapMode || { READ: 1 };',
    '  function gpuStateFor(ctx) {',
    '    for (var i = 0; i < gpuStates.length; i++) if (gpuStates[i].ctx === ctx) return gpuStates[i];',
    '    var st = { ctx: ctx, pool: [] };',
    '    gpuStates.push(st);',
    '    return st;',
    '  }',
    '  function gpuPlan(st) {',
    '    var tex = st.texture, w = tex.width, h = tex.height;',
    '    if (!w || !h) return null;',
    '    var fmt = String(st.format);',
    '    var bgra = fmt.indexOf("bgra") === 0, rgba = fmt.indexOf("rgba") === 0;',
    '    if (!bgra && !rgba) return null;',
    '    var bpr = Math.ceil(w * 4 / 256) * 256, size = bpr * h;',
    '    var buffer = st.pool.pop();',
    '    if (!buffer || buffer.size !== size) {',
    '      if (buffer) { try { buffer.destroy(); } catch (e) {} }',
    '      buffer = st.device.createBuffer({ size: size, usage: GPU_BU.COPY_DST | GPU_BU.MAP_READ });',
    '    }',
    '    var enc = st.device.createCommandEncoder();',
    '    enc.copyTextureToBuffer({ texture: tex }, { buffer: buffer, bytesPerRow: bpr, rowsPerImage: h }, { width: w, height: h, depthOrArrayLayers: 1 });',
    '    return { cmd: enc.finish(), buffer: buffer, w: w, h: h, bpr: bpr, bgra: bgra, alphaMode: st.alphaMode };',
    '  }',
    '  function gpuFinish(st, info) {',
    '    info.buffer.mapAsync(GPU_MM.READ).then(function () {',
    '      try {',
    '        var src = new Uint8Array(info.buffer.getMappedRange());',
    '        var out = new Uint8ClampedArray(info.w * info.h * 4);',
    '        for (var y = 0; y < info.h; y++) {',
    '          var s0 = y * info.bpr, d0 = y * info.w * 4;',
    '          for (var x = 0; x < info.w; x++) {',
    '            var i = s0 + x * 4, j = d0 + x * 4;',
    '            var r = info.bgra ? src[i + 2] : src[i];',
    '            var g = src[i + 1];',
    '            var b = info.bgra ? src[i] : src[i + 2];',
    '            var a = src[i + 3];',
    '            if (info.alphaMode === "premultiplied" && a > 0 && a < 255) {',
    '              r = Math.min(255, Math.round(r * 255 / a));',
    '              g = Math.min(255, Math.round(g * 255 / a));',
    '              b = Math.min(255, Math.round(b * 255 / a));',
    '            }',
    '            out[j] = r; out[j + 1] = g; out[j + 2] = b; out[j + 3] = a;',
    '          }',
    '        }',
    '        info.buffer.unmap();',
    '        st.pool.push(info.buffer);',
    '        if (info.seq > gpuPublished) {',
    '          gpuPublished = info.seq;',
    '          var cv = st.image || (st.image = document.createElement("canvas"));',
    '          if (cv.width !== info.w || cv.height !== info.h) { cv.width = info.w; cv.height = info.h; }',
    '          cv.getContext("2d").putImageData(new ImageData(out, info.w, info.h), 0, 0);',
    '          window.__studioFrame = cv;',
    '          window.__studioFrameAt = Date.now();',
    '          window.__studioImageSource = "webgpu";',
    '          window.__studioTainted = false;',
    '        }',
    '        window.__studioGPURead = (window.__studioGPURead || 0) + 1;',
    '      } catch (e) {',
    '        window.__studioFrameError = String(e && e.message || e);',
    '        try { info.buffer.unmap(); } catch (e2) {}',
    '        try { st.pool.push(info.buffer); } catch (e3) {}',
    '      }',
    '    }).catch(function (e) {',
    '      window.__studioFrameError = String(e && e.message || e);',
    '      try { st.pool.push(info.buffer); } catch (e2) {}',
    '    });',
    '  }',
    '  try {',
    '    if (window.GPUCanvasContext && window.GPUQueue) {',
    '      var origCfg = GPUCanvasContext.prototype.configure;',
    '      GPUCanvasContext.prototype.configure = function (cfg) {',
    '        window.__studioHasWebGPU = true;',
    '        var c = {}; if (cfg) for (var k in cfg) c[k] = cfg[k];',
    '        c.usage = (c.usage || GPU_CU.RENDER_ATTACHMENT) | GPU_CU.COPY_SRC;',
    '        var st = gpuStateFor(this);',
    '        st.device = c.device; st.format = c.format || "bgra8unorm"; st.alphaMode = c.alphaMode || "opaque";',
    '        try { gpuCanvases.add(this.canvas); } catch (e) {}',
    '        return origCfg.call(this, c);',
    '      };',
    '      var origTex = GPUCanvasContext.prototype.getCurrentTexture;',
    '      GPUCanvasContext.prototype.getCurrentTexture = function () {',
    '        var tex = origTex.apply(this, arguments);',
    '        try { var st = gpuStateFor(this); st.texture = tex; st.pending = true; } catch (e) {}',
    '        return tex;',
    '      };',
    '      var origSub = GPUQueue.prototype.submit;',
    '      GPUQueue.prototype.submit = function (bufs) {',
    '        var st = null, info = null;',
    '        try {',
    '          var now = Date.now();',
    '          if (window.__studioCaptureHot || now - gpuLastCopy > 250) {',
    '            for (var s = 0; s < gpuStates.length; s++) {',
    '              var cand = gpuStates[s];',
    '              if (cand.device && cand.device.queue === this && cand.pending && cand.texture && cand.pool.length < 4) { st = cand; break; }',
    '            }',
    '          }',
    '          if (st) info = gpuPlan(st);',
    '        } catch (e) { st = null; info = null; }',
    '        if (!info) return origSub.apply(this, arguments);',
    '        var list = Array.prototype.slice.call(bufs);',
    '        list.push(info.cmd);',
    '        st.pending = false;',
    '        gpuLastCopy = Date.now();',
    '        var res = origSub.call(this, list);',
    '        info.seq = ++gpuSeq;',
    '        gpuFinish(st, info);',
    '        return res;',
    '      };',
    '    }',
    '  } catch (e) {}',
    '  function eachCanvas(root, out) {',
    '    var list; try { list = root.querySelectorAll("canvas"); } catch (e) { return; }',
    '    for (var i = 0; i < list.length; i++) out.push(list[i]);',
    '    var els; try { els = root.querySelectorAll("*"); } catch (e) { return; }',
    '    for (var j = 0; j < els.length; j++) { var sr = els[j].shadowRoot; if (sr) eachCanvas(sr, out); }',
    '  }',
    '  function pick() {',
    '    var all = [], best = null, bestScore = -1;',
    '    eachCanvas(document, all);',
    '    for (var i = 0; i < all.length; i++) {',
    '      var c = all[i], w = c.width || 0, h = c.height || 0;',
    '      if (!w || !h) continue;',
    '      if (gpuCanvases.has(c)) continue;',
    '      var r = null; try { r = c.getBoundingClientRect(); } catch (e) {}',
    '      var visible = r && r.width > 0 && r.height > 0;',
    '      var score = (visible ? 1e12 : 0) + w * h;',
    '      if (score > bestScore) { bestScore = score; best = c; }',
    '    }',
    '    return best;',
    '  }',
    '  function capture() {',
    '    var best = pick();',
    '    if (!best) {',
    '      if (window.__studioImageSource !== "webgpu") window.__studioFrame = null;',
    '      return;',
    '    }',
    '    var sample = window.__studioSample;',
    '    if (!sample) { sample = window.__studioSample = document.createElement("canvas"); }',
    '    if (sample.width !== 8 || sample.height !== 8) { sample.width = 8; sample.height = 8; }',
    '    var sctx = sample.getContext("2d", { willReadFrequently: true });',
    '    sctx.clearRect(0, 0, 8, 8);',
    '    try { sctx.drawImage(best, 0, 0, 8, 8); } catch (e) {',
    '      window.__studioTainted = true;',
    '      window.__studioFrameError = String(e && e.message || e);',
    '      return;',
    '    }',
    '    var any = false;',
    '    try {',
    '      var d = sctx.getImageData(0, 0, 8, 8).data;',
    '      for (var i = 3; i < d.length; i += 4) { if (d[i] > 8) { any = true; break; } }',
    '    } catch (e) {',
    '      window.__studioTainted = true;',
    '      window.__studioFrameError = String(e && e.message || e);',
    '      return;',
    '    }',
    '    window.__studioTainted = false;',
    '    window.__studioBlank = !any;',
    '    if (!any) { window.__studioFrameAt = Date.now(); return; }',
    '    var out = window.__studioFrame;',
    '    if (!out) { out = document.createElement("canvas"); window.__studioFrame = out; }',
    '    if (out.width !== best.width || out.height !== best.height) { out.width = best.width; out.height = best.height; }',
    '    var ctx = out.getContext("2d");',
    '    ctx.clearRect(0, 0, out.width, out.height);',
    '    try { ctx.drawImage(best, 0, 0); } catch (e) {',
    '      window.__studioFrame = null;',
    '      window.__studioTainted = true;',
    '      window.__studioFrameError = String(e && e.message || e);',
    '      return;',
    '    }',
    '    window.__studioFrameAt = Date.now();',
    '  }',
    '  window.__studioCapture = capture;',
    '  function schedule() {',
    '    setTimeout(function () {',
    '      try { capture(); } catch (e) {}',
    '      schedule();',
    '    }, window.__studioCaptureHot ? 16 : 250);',
    '  }',
    '  if (raf) {',
    '    window.requestAnimationFrame = function (cb) {',
    '      return raf(function (ts) {',
    '        try { if (typeof cb === "function") cb.call(window, ts); } finally {',
    '          var now = Date.now();',
    '          var gap = window.__studioCaptureHot ? 0 : 120;',
    '          if (now - lastAt > gap) { lastAt = now; try { capture(); } catch (e) {} }',
    '        }',
    '      });',
    '    };',
    '  }',
    '  window.addEventListener("message", function (ev) {',
    '    var d = ev.data;',
    '    if (!d || d.type !== "studio:resize") return;',
    '    window.__studioSize = d;',
    '    try {',
    '      window.dispatchEvent(new CustomEvent("studio:resize", { detail: d }));',
    '      document.dispatchEvent(new CustomEvent("studio:resize", { detail: d }));',
    '    } catch (e) {}',
    '  });',
    '  setTimeout(function () { try { capture(); } catch (e) {} schedule(); }, 0);',
    '})();'
  ].join('\n') + '</script>';

  /* --------------------------- adaptation ----------------------- */
  function buildAdaptedDocument(rawHtml) {
    const fit = fitMode();
    const clean = rawHtml.trim() ||
      '<!DOCTYPE html><html><body style="background:transparent;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;font-family:sans-serif;">Paste HTML on the right to preview.</body></html>';
    const commonCss = 'html,body{width:100%!important;height:100%!important;margin:0!important;padding:0!important;overflow:hidden!important;background:transparent!important;}canvas,video{display:block!important;}';
    const containCss = 'body{position:relative!important;}canvas,video,svg{position:absolute!important;top:50%!important;left:50%!important;transform:translate(-50%,-50%)!important;width:auto!important;height:auto!important;margin:0!important;max-width:100%!important;max-height:100%!important;object-fit:contain!important;}';
    const coverCss = 'canvas,video,svg{width:100%!important;height:100%!important;max-width:none!important;max-height:none!important;object-fit:cover!important;}';
    const style = '<style id="studio-ratio-adapter">' + commonCss + (fit === 'cover' ? coverCss : containCss) + '</style>';
    let doc = clean;
    if (/<\/head>/i.test(doc)) doc = doc.replace(/<\/head>/i, style + '</head>');
    else doc = style + doc;
    if (/<head[^>]*>/i.test(doc)) doc = doc.replace(/<head[^>]*>/i, function (m) { return m + CAPTURE_HOOK; });
    else if (/<html[^>]*>/i.test(doc)) doc = doc.replace(/<html[^>]*>/i, function (m) { return m + '<head>' + CAPTURE_HOOK + '</head>'; });
    else doc = CAPTURE_HOOK + doc;
    return doc;
  }

  /* --------------------------- painting ------------------------- */
  function paintPaper(ctx, w, h, layout) {
    const P = G.PAPER;
    ctx.save();
    ctx.fillStyle = P.color;
    ctx.fillRect(0, 0, w, h);
    const step = P.ruleStep * layout.scale;
    if (step > 1) {
      ctx.strokeStyle = P.rule;
      ctx.lineWidth = Math.max(0.75, P.ruleWidth * layout.scale);
      let y = layout.dy + P.ruleStart * layout.scale;
      y -= Math.ceil(y / step) * step;
      for (; y <= h + step; y += step) {
        if (y < -step) continue;
        const py = Math.round(y) + 0.5;
        ctx.beginPath(); ctx.moveTo(0, py); ctx.lineTo(w, py); ctx.stroke();
      }
    }
    const mx = layout.dx + P.marginX * layout.scale;
    if (mx >= 0 && mx <= w) {
      ctx.strokeStyle = P.margin;
      ctx.lineWidth = Math.max(0.75, P.marginWidth * layout.scale);
      const px = Math.round(mx) + 0.5;
      ctx.beginPath(); ctx.moveTo(px, 0); ctx.lineTo(px, h); ctx.stroke();
    }
    ctx.restore();
  }

  function fitFont(ctx, text, maxW, desired, weight, floor) {
    let size = Math.max(floor, Math.round(desired));
    for (;;) {
      ctx.font = weight + ' ' + size + 'px sans-serif';
      if (ctx.measureText(text).width <= maxW || size <= floor) return size;
      size = Math.max(floor, size - Math.max(1, Math.round(size * 0.05)));
    }
  }

  function drawBanner(ctx, target) {
    const frac = fraction();
    if (!frac) return;
    const b = bannerInput();
    const single = b.title || b.sub;
    if (!single) return;
    const bannerH = Math.round(target.h * frac);
    const maxW = target.w - Math.round(target.w * 0.08);
    ctx.save();
    ctx.fillStyle = 'rgba(15,23,42,0.88)';
    ctx.fillRect(0, 0, target.w, bannerH);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (b.title && b.sub) {
      const ts = fitFont(ctx, b.title, maxW, bannerH * 0.34, 'bold', 10);
      ctx.fillStyle = '#fff'; ctx.font = 'bold ' + ts + 'px sans-serif';
      ctx.fillText(b.title, target.w / 2, bannerH * 0.36);
      const ss = fitFont(ctx, b.sub, maxW, bannerH * 0.22, '600', 8);
      ctx.fillStyle = '#93c5fd'; ctx.font = '600 ' + ss + 'px sans-serif';
      ctx.fillText(b.sub, target.w / 2, bannerH * 0.74);
    } else {
      const s = fitFont(ctx, single, maxW, bannerH * 0.42, 'bold', 10);
      ctx.fillStyle = '#fff'; ctx.font = 'bold ' + s + 'px sans-serif';
      ctx.fillText(single, target.w / 2, bannerH / 2);
    }
    ctx.restore();
  }

  function drawWatermark(ctx, target) {
    const text = watermarkInput();
    if (!text) return;
    const padX = Math.round(target.w * 0.018);
    const padY = Math.round(target.h * 0.012);
    const fontSize = Math.max(14, Math.round(target.w * 0.022));
    ctx.save();
    ctx.font = '700 ' + fontSize + 'px sans-serif';
    ctx.textBaseline = 'bottom';
    ctx.textAlign = 'right';
    const maxW = Math.round(target.w * 0.7);
    let label = text;
    while (ctx.measureText(label).width > maxW && label.length > 4) {
      label = label.slice(0, -2) + '…';
    }
    const metricsW = Math.min(maxW, ctx.measureText(label).width);
    const boxW = metricsW + padX * 2;
    const boxH = fontSize + padY * 2;
    const x = target.w - Math.round(target.w * 0.02);
    const y = target.h - Math.round(target.h * 0.018);
    ctx.fillStyle = 'rgba(15,23,42,0.35)';
    ctx.fillRect(x - boxW, y - boxH, boxW, boxH);
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.fillText(label, x - padX, y - padY + 1);
    ctx.restore();
  }

  function drawPlaceholder(ctx, area) {
    const boxH = Math.round(area.h * 0.14);
    const pad = Math.round(area.w * 0.06);
    const top = area.y + Math.round((area.h - boxH) / 2);
    ctx.save();
    ctx.fillStyle = 'rgba(15,23,42,0.85)';
    ctx.fillRect(area.x + pad, top, area.w - pad * 2, boxH);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold ' + Math.max(20, Math.round(area.w * 0.030)) + 'px sans-serif';
    ctx.fillText('No <canvas> in this page', area.x + area.w / 2, top + boxH * 0.34);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = Math.max(16, Math.round(area.w * 0.019)) + 'px sans-serif';
    ctx.fillText('Paste a canvas animation to export frames', area.x + area.w / 2, top + boxH * 0.68);
    ctx.restore();
  }

  function composeFrame(ctx, target, domImage, source, inner) {
    const layout = inner
      ? G.computeLayout(target, inner, fitMode(), fraction())
      : computeLayoutFor(target);
    const area = layout.area;
    paintPaper(ctx, target.w, target.h, layout);
    const canvas = source ? null : frameCanvas();
    if (source) {
      source(ctx, layout.dx, layout.dy, layout.dw, layout.dh, layout);
    } else if (canvas && layout.hasCanvas) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(canvas, layout.dx, layout.dy, layout.dw, layout.dh);
    } else if (domImage) {
      ctx.drawImage(domImage, area.x, area.y, area.w, area.h);
    } else {
      drawPlaceholder(ctx, area);
    }
    drawBanner(ctx, target);
    drawWatermark(ctx, target);
  }

  function drawFrameToExportCanvas(canvas, target) {
    if (canvas.width !== target.w || canvas.height !== target.h) {
      canvas.width = target.w; canvas.height = target.h;
    }
    composeFrame(canvas.getContext('2d'), target, null);
    return canvas;
  }

  /* --------------------- DOM/SVG snapshot ----------------------- */
  function snapshotDom(area) {
    const key = snapshotKey(area);
    if (domSnapshots.has(key)) return Promise.resolve(domSnapshots.get(key));
    return new Promise(function (resolve) {
      let doc = null;
      try { doc = $('#previewFrame').contentDocument; } catch (err) { doc = null; }
      if (!doc || !doc.body) return resolve(null);
      const hasContent = doc.body.textContent.trim().length > 0 ||
        doc.body.querySelector('img,svg,canvas,video,picture,iframe,object,embed');
      if (!hasContent) return resolve(null);
      try {
        const clone = doc.body.cloneNode(true);
        clone.setAttribute('xmlns', 'http://www.w3.org/1999/xhtml');
        clone.style.width = area.w + 'px'; clone.style.height = area.h + 'px';
        clone.style.margin = '0'; clone.style.overflow = 'hidden';
        const styles = [];
        $$('style', doc).forEach(function (s) {
          styles.push('<style type="text/css"><![CDATA[' + s.textContent + ']]></style>');
        });
        const markup = new XMLSerializer().serializeToString(clone);
        const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + area.w + '" height="' + area.h + '">' +
          '<foreignObject width="' + area.w + '" height="' + area.h + '">' + styles.join('') + markup + '</foreignObject></svg>';
        const img = new Image();
        img.onload = function () { domSnapshots.set(key, img); resolve(img); };
        img.onerror = function () { resolve(null); };
        img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
      } catch (err) { resolve(null); }
    });
  }

  async function renderExportCanvas(canvas, target) {
    if (canvas.width !== target.w || canvas.height !== target.h) {
      canvas.width = target.w; canvas.height = target.h;
    }
    const area = G.contentRect(target, fraction());
    const domImage = (!$('#htmlInput').value.trim() || frameCanvas()) ? null : await snapshotDom(area);
    composeFrame(canvas.getContext('2d'), target, domImage);
    return canvas;
  }

  /* --------------------------- thumbs --------------------------- */
  async function captureThumbnailForRatio(r) {
    const snap = document.createElement('canvas');
    snap.width = r.w; snap.height = r.h;
    await waitForFrameReady();
    await renderExportCanvas(snap, r);
    let dataUrl;
    try { dataUrl = snap.toDataURL('image/png'); }
    catch (err) {
      setStatus('Capture blocked: pasted page taints canvas with cross-origin images. Host assets locally.');
      return false;
    }
    savedThumbs.unshift({
      id: Date.now() + Math.random(), dataUrl: dataUrl,
      label: r.ratio + ' (' + r.w + '×' + r.h + ')', ratioTag: r.ratio.replace(':', 'x')
    });
    renderThumbnails();
    return true;
  }
  async function captureThumbnail() {
    const hadCanvas = !!frameCanvas();
    setStatus('Capturing ' + currentRatio.ratio + ' thumbnail…');
    const ok = await captureThumbnailForRatio(currentRatio);
    if (!ok) return;
    setStatus(hadCanvas
      ? 'Captured thumbnail at ' + currentRatio.ratio + ' (' + currentRatio.w + '×' + currentRatio.h + ')'
      : 'Captured ' + currentRatio.ratio + ' PNG as a static snapshot — this page has no <canvas>.');
  }
  async function captureAllRatioThumbnails() {
    setStatus('Capturing thumbnails for all ' + RATIOS.length + ' ratios…');
    let captured = 0;
    for (const r of RATIOS.slice().reverse()) {
      if (await captureThumbnailForRatio(r)) captured++;
    }
    setStatus(captured === RATIOS.length
      ? 'Captured thumbnails for all ' + RATIOS.length + ' ratios.'
      : 'Captured ' + captured + ' of ' + RATIOS.length + ' thumbnails; the rest were blocked by cross-origin images.');
  }
  function renderThumbnails() {
    const count = $('#thumbCount');
    if (count) count.textContent = savedThumbs.length + ' saved';
    const strip = $('#thumbStrip');
    if (!strip) return;
    strip.textContent = '';
    savedThumbs.forEach(function (item, i) {
      const card = document.createElement('div'); card.className = 'thumb-card';
      const img = document.createElement('img'); img.src = item.dataUrl; img.alt = 'Thumbnail ' + (i + 1) + ' ' + item.label;
      const meta = document.createElement('div'); meta.className = 'meta';
      const span = document.createElement('span'); span.textContent = item.label; meta.appendChild(span);
      const btn = document.createElement('button'); btn.type = 'button'; btn.textContent = 'Download .PNG';
      btn.addEventListener('click', function () { downloadThumb(item.dataUrl, 'thumbnail-' + item.ratioTag + '-' + (i + 1) + '.png'); });
      card.appendChild(img); card.appendChild(meta); card.appendChild(btn); strip.appendChild(card);
    });
  }
  function downloadThumb(dataUrl, filename) { downloadBlob(dataUrl, filename); }
  function downloadBlob(href, filename) {
    const a = document.createElement('a'); a.href = href; a.download = filename; a.click();
  }

  /* --------------------------- video ---------------------------- */
  function bannerOverlapsSafeZone(target) {
    const b = bannerInput();
    if (!b.title && !b.sub) return false;
    const zs = SAFE_ZONES[target.platform] || [];
    const bannerH = target.h * G.bannerFraction(b.title, b.sub);
    return zs.some(function (z) {
      const top = parseFloat(z.top) / 100 * target.h, height = parseFloat(z.height) / 100 * target.h;
      const left = parseFloat(z.left) / 100 * target.w, width = parseFloat(z.width) / 100 * target.w;
      return top + height > 0 && top < bannerH && left < target.w && left + width > 0;
    });
  }

  const VIDEO_MIMES = [
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/mp4;codecs=avc1.4D401E,mp4a.40.2',
    'video/mp4;codecs=h264',
    'video/mp4',
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm'
  ];
  // Mimes that can carry the audio track we add to the canvas stream.
  const AUDIO_MIMES = [
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/mp4;codecs=avc1.4D401E,mp4a.40.2',
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus'
  ];

  function recordSecondsSetting() {
    let secs = parseInt($('#recordSeconds').value, 10) || 18;
    if (secs > MAX_RECORD_SECONDS) {
      secs = MAX_RECORD_SECONDS;
      $('#recordSeconds').value = String(secs);
    }
    return Math.max(2, secs);
  }
  function recordFpsSetting() {
    return Math.max(1, Math.min(60, parseInt($('#recordFps').value, 10) || 60));
  }
  function recordSourceSetting() {
    const el = $('#recordSource');
    const v = el ? el.value : 'auto';
    return v === 'canvas' || v === 'tab' ? v : 'auto';
  }
  /** What a Record click will actually use right now. */
  function resolvedRecordSource() {
    const pref = recordSourceSetting();
    if (pref === 'canvas') return 'canvas';
    if (pref === 'tab') return 'tab';
    return frameCanvas() ? 'canvas' : 'tab';
  }
  function startRecording() {
    return resolvedRecordSource() === 'tab' ? recordTabVideo() : recordStageVideo();
  }

  function chooseMime(hasAudio) {
    const ok = function (m) {
      return typeof MediaRecorder.isTypeSupported !== 'function' || MediaRecorder.isTypeSupported(m);
    };
    if (hasAudio) {
      const withAudio = AUDIO_MIMES.find(ok);
      if (withAudio) return withAudio;
    }
    return VIDEO_MIMES.find(ok) || 'video/webm';
  }
  function makeRecorder(stream, mime, target, fps) {
    const bps = Math.round(Math.min(16000000, Math.max(5000000, target.w * target.h * 0.006 * (fps / 30))));
    try { return new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: bps }); }
    catch (err) {
      try { return new MediaRecorder(stream, { mimeType: mime }); }
      catch (err2) { return new MediaRecorder(stream); }
    }
  }
  async function prepareAudioTrack() {
    const input = $('#audioFile');
    const file = input && input.files && input.files[0];
    if (!file) return null;
    try {
      const arr = await file.arrayBuffer();
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) throw new Error('Web Audio is not supported in this browser.');
      const actx = new AC();
      if (actx.state === 'suspended') { try { await actx.resume(); } catch (err) {} }
      const buffer = await actx.decodeAudioData(arr);
      const src = actx.createBufferSource();
      src.buffer = buffer;
      const dest = actx.createMediaStreamDestination();
      src.connect(dest);
      recordAudio = { ctx: actx, src: src, dest: dest };
      return dest.stream.getAudioTracks()[0] || null;
    } catch (err) {
      stopRecordAudio();
      setStatus('Audio could not be prepared (' + err.message + '). Recording video without audio.');
      return null;
    }
  }
  function deliverRecording(chunks, mime, target, secs) {
    if (recordCancelled) { setStatus('Recording cancelled.'); return; }
    const total = chunks.reduce(function (n, c) { return n + (c && c.size ? c.size : 0); }, 0);
    if (!total) {
      setStatus('Recording produced no frames, so nothing was exported. Keep this window visible while recording, then try again.');
      return;
    }
    const ext = mime.indexOf('mp4') !== -1 ? 'mp4' : 'webm';
    const blob = new Blob(chunks, { type: mime || 'video/webm' });
    // Use the real take length: recordings can stop early via "Finish & save" or
    // when the user stops sharing the tab.
    const taken = recordStartedAt ? Math.max(1, Math.round((Date.now() - recordStartedAt) / 1000)) : secs;
    recordStartedAt = 0;
    const name = 'video-' + target.ratio.replace(':', 'x') + '-' + taken + 's.' + ext;
    const fmt = ext.toUpperCase();
    const crop = cropWarning(target);
    const ui = bannerOverlapsSafeZone(target) ? ' the title banner sits over the platform UI band.' : '';
    const notes = [crop ? crop + '.' : '', ui.trim()].filter(Boolean).join(' Note: ');
    if (currentUser) {
      // Logged in: save to the local database library and keep a local download too.
      setStatus('Saving ' + name + ' to your local library...');
      uploadVideo(blob, name).then(function (ok) {
        const extra = ok ? ' Saved to your local library (expires in ' + ttlHours + 'h).' : '';
        setStatus('Exported ' + target.label + ' video (' + taken + 's ' + fmt + ').' + (notes ? ' Note: ' + notes : '') + extra);
        const url = URL.createObjectURL(blob);
        downloadBlob(url, name);
        setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      });
    } else {
      const url = URL.createObjectURL(blob);
      downloadBlob(url, name);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      setStatus('Exported ' + target.label + ' video (' + taken + 's ' + fmt + ').' + (notes ? ' Note: ' + notes : '') + ' Log in to save it to the local library.');
    }
  }
  function attachRecorder(recorder, chunks, mime, target, secs) {
    recorderRef = recorder;
    recorder.ondataavailable = function (ev) { if (ev.data && ev.data.size > 0) chunks.push(ev.data); };
    recorder.onstop = function () {
      recorderRef = null;
      resetRecordingUI();
      deliverRecording(chunks, mime, target, secs);
    };
  }
  /**
   * Shared stopwatch + draw loop for both recorders. `drawFrame` composes one
   * export frame; drawing errors never abort the recording.
   */
  function runRecordingLoop(secs, fps, drawFrame) {
    const startMs = performance.now(), totalMs = secs * 1000;
    let warnedHidden = false;
    function stopNow() {
      if (recordTimerId) { clearInterval(recordTimerId); recordTimerId = null; }
      stopRecordAudio();
      if (recorderRef && recorderRef.state !== 'inactive') {
        try { recorderRef.stop(); } catch (err) { resetRecordingUI(); }
      }
    }
    function tick() {
      if (!isRecording) { if (recordTimerId) { clearInterval(recordTimerId); recordTimerId = null; } return; }
      const elapsed = performance.now() - startMs;
      const timer = $('#recTimer');
      if (timer) timer.textContent = 'Recording: ' + Math.max(0, Math.ceil((totalMs - elapsed) / 1000)) + 's left';
      if (document.hidden && !warnedHidden) {
        warnedHidden = true;
        setStatus('Keep this window visible while recording - hidden tabs are throttled and frames will drop.');
      }
      try { drawFrame(); } catch (err) { /* keep recording */ }
      if (elapsed >= totalMs) stopNow();
    }
    tick();
    recordTimerId = setInterval(tick, Math.max(8, Math.floor(1000 / Math.max(1, fps))));
  }
  function recordingNotes(target, extra) {
    const crop = cropWarning(target);
    return [
      crop ? crop + '.' : '',
      bannerOverlapsSafeZone(target) ? 'the title banner will sit over the platform UI band.' : '',
      extra || ''
    ].filter(Boolean).join(' Note: ');
  }

  /** Fast path: the pasted page's own canvas (2D, WebGL or WebGPU readback). */
  async function recordStageVideo() {
    if (isRecording) return;
    const target = Object.assign({}, currentRatio);
    const secs = recordSecondsSetting();
    const fps = recordFpsSetting();
    const canvas = document.createElement('canvas');
    canvas.width = target.w; canvas.height = target.h;
    if (!canvas.captureStream || typeof MediaRecorder === 'undefined') {
      setStatus('Browser MediaRecorder/captureStream not supported here.'); return;
    }
    isRecording = true; recordCancelled = false;
    $('#recBtn').disabled = true; $('#recCancelBtn').disabled = false;
    setStatus('Preparing stage...');
    renderPreview();
    await waitForFrameReady();
    if (!frameCanvas()) {
      resetRecordingUI();
      setStatus('This page has no <canvas>. Switch Source to "Tab capture" to record DOM/3D animation as video.');
      return;
    }
    const flags = pageFlags();
    if (flags.tainted) {
      resetRecordingUI();
      setStatus('Recording blocked: the page uses cross-origin images/textures (tainted canvas). Host assets locally or add CORS headers.');
      return;
    }
    // Tell the page the export resolution, then capture every animation frame.
    postResize();
    setCaptureHot(true);

    const audioTrack = await prepareAudioTrack();
    // The user may have cancelled while the audio was decoding / permission prompt.
    if (!isRecording || recordCancelled) { resetRecordingUI(); return; }
    let stream = null, chosenMime = 'video/webm', recorder = null, audioNote = '';
    try {
      stream = canvas.captureStream(fps);
      if (audioTrack) stream.addTrack(audioTrack);
      chosenMime = chooseMime(!!audioTrack);
      if (audioTrack && AUDIO_MIMES.indexOf(chosenMime) === -1) {
        try { stream.removeTrack(audioTrack); } catch (err) {}
        stopRecordAudio();
        audioNote = 'This browser cannot encode audio in this format, so the video has no audio.';
      }
      recorder = makeRecorder(stream, chosenMime, target, fps);
      if (recorder.mimeType) chosenMime = recorder.mimeType;
    } catch (err) {
      stopRecordAudio();
      resetRecordingUI();
      setStatus('Could not start recording: ' + err.message);
      return;
    }
    const chunks = [];
    attachRecorder(recorder, chunks, chosenMime, target, secs);
    try {
      drawFrameToExportCanvas(canvas, target);
      if (recordAudio.src) { try { recordAudio.src.start(0); } catch (err) {} }
      recordStartedAt = Date.now();
      recorder.start(500);
    } catch (err) {
      resetRecordingUI();
      if (err && err.name === 'SecurityError') {
        setStatus('Export blocked: the page uses cross-origin images/textures (tainted canvas). Host assets locally or add CORS headers.');
      } else {
        setStatus('Could not record: ' + err.message);
      }
      return;
    }
    const gpuNote = flags.gpu ? 'WebGPU frames are copied from the GPU each frame, so the frame rate may be lower than 60 fps.' : '';
    const notes = recordingNotes(target, [gpuNote, audioNote].filter(Boolean).join(' '));
    setStatus(notes ? 'Recording ' + target.label + ' - ' + notes : 'Recording ' + target.label + '...');
    runRecordingLoop(secs, fps, function () { drawFrameToExportCanvas(canvas, target); });
  }

  /**
   * DOM / CSS-3D path: capture the browser tab, crop it to the stage and compose
   * the banner/watermark on top. Compositing is the only way to record CSS 3D
   * transforms, which no canvas rasterizer can reproduce.
   */
  async function recordTabVideo() {
    if (isRecording) return;
    const target = Object.assign({}, currentRatio);
    const secs = recordSecondsSetting();
    const fps = recordFpsSetting();
    const canvas = document.createElement('canvas');
    canvas.width = target.w; canvas.height = target.h;
    if (!canvas.captureStream || typeof MediaRecorder === 'undefined') {
      setStatus('Browser MediaRecorder/captureStream not supported here.'); return;
    }
    if (!(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia)) {
      setStatus('Tab capture is not available in this browser. Use a canvas animation or export a PNG still.');
      return;
    }
    isRecording = true; recordCancelled = false;
    $('#recBtn').disabled = true; $('#recCancelBtn').disabled = false;
    setStatus('Maximising the stage for DOM/3D tab capture...');
    enterFocusMode();
    if ($('#focusStopBtn')) $('#focusStopBtn').disabled = true;
    renderPreview();
    await waitForFrameReady();
    await new Promise(function (resolve) { requestAnimationFrame(function () { requestAnimationFrame(resolve); }); });
    if (!isRecording || recordCancelled) { resetRecordingUI(); return; }
    // Re-apply the stage size after the preview has rendered, then let layout settle.
    sizeFocusStage();
    await new Promise(function (resolve) { requestAnimationFrame(function () { requestAnimationFrame(resolve); }); });
    if (!isRecording || recordCancelled) { resetRecordingUI(); return; }
    const stageRect = $('#previewFrame').getBoundingClientRect();
    const stageAspect = stageRect.height > 0 ? stageRect.width / stageRect.height : 0;
    const aspectOff = Math.abs(stageAspect - (target.w / target.h)) > 0.02;

    let display = null;
    try {
      setStatus('Share this tab: pick "This Tab" in the picker, then press Share.');
      display = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: fps, width: { ideal: target.w }, height: { ideal: target.h } },
        audio: false,
        preferCurrentTab: true,
        selfBrowserSurface: 'include',
        surfaceSwitching: 'exclude',
        systemAudio: 'exclude'
      });
    } catch (err) {
      resetRecordingUI();
      setStatus(err && err.name === 'NotAllowedError'
        ? 'Tab capture was cancelled. Allow sharing "This Tab" to record DOM/3D animation.'
        : 'Tab capture failed (' + (err && err.message ? err.message : err) + ').');
      return;
    }
    if (!isRecording || recordCancelled) {
      try { display.getTracks().forEach(function (t) { t.stop(); }); } catch (err) {}
      resetRecordingUI();
      return;
    }
    recordDisplay = display;
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.srcObject = display;
    recordVideoEl = video;
    try {
      await video.play();
      if (!video.videoWidth) {
        await new Promise(function (resolve) {
          video.addEventListener('loadedmetadata', resolve, { once: true });
          setTimeout(resolve, 2500);
        });
      }
    } catch (err) {
      // Autoplay can be refused; keep going and let the crop fall back to paper.
      setStatus('Tab stream is not playing yet (' + err.message + ').');
    }
    if (!video.videoWidth) {
      resetRecordingUI();
      setStatus('The shared tab produced no video frames. Share "This Tab" and keep it visible, then try again.');
      return;
    }
    const track = display.getVideoTracks()[0];
    if (track) {
      track.addEventListener('ended', function () {
        if (isRecording) {
          setStatus('Sharing stopped - saving what was recorded so far.');
          finishRecording();
        }
      });
    }

    const audioTrack = await prepareAudioTrack();
    // The user may have cancelled while the audio was decoding / permission prompt.
    if (!isRecording || recordCancelled) { resetRecordingUI(); return; }
    let stream = null, chosenMime = 'video/webm', recorder = null, audioNote = '';
    try {
      stream = canvas.captureStream(fps);
      if (audioTrack) stream.addTrack(audioTrack);
      chosenMime = chooseMime(!!audioTrack);
      if (audioTrack && AUDIO_MIMES.indexOf(chosenMime) === -1) {
        try { stream.removeTrack(audioTrack); } catch (err) {}
        stopRecordAudio();
        audioNote = 'This browser cannot encode audio in this format, so the video has no audio.';
      }
      recorder = makeRecorder(stream, chosenMime, target, fps);
      if (recorder.mimeType) chosenMime = recorder.mimeType;
    } catch (err) {
      stopRecordAudio();
      resetRecordingUI();
      setStatus('Could not start recording: ' + err.message);
      return;
    }

    function drawTabFrame() {
      const ctx = canvas.getContext('2d');
      const rect = $('#previewFrame').getBoundingClientRect();
      // Crop the shared tab to the stage, then match the export aspect ratio so
      // the captured pixels fill the frame without letterboxing or stretching.
      const crop = G.viewportCrop(
        rect,
        { w: window.innerWidth, h: window.innerHeight },
        { w: video.videoWidth, h: video.videoHeight },
        target.w / target.h
      );
      const inner = crop ? { w: crop.sw, h: crop.sh } : { w: target.w, h: target.h };
      composeFrame(ctx, target, null, function (context, dx, dy, dw, dh) {
        if (crop && video.readyState >= 2) {
          try { context.drawImage(video, crop.sx, crop.sy, crop.sw, crop.sh, dx, dy, dw, dh); } catch (err) {}
        }
      }, inner);
    }

    const chunks = [];
    attachRecorder(recorder, chunks, chosenMime, target, secs);
    try {
      drawTabFrame();
      if (recordAudio.src) { try { recordAudio.src.start(0); } catch (err) {} }
      recordStartedAt = Date.now();
      recorder.start(500);
      if ($('#focusStopBtn')) $('#focusStopBtn').disabled = false;
    } catch (err) {
      resetRecordingUI();
      setStatus('Could not record the tab: ' + err.message);
      return;
    }
    const stageNote = aspectOff
      ? 'the stage did not match ' + target.ratio + ', so the capture is centre-cropped to fit.'
      : 'Tab capture records at screen resolution, so maximise this window for a sharper export.';
    const notes = recordingNotes(target, [stageNote, audioNote].filter(Boolean).join(' '));
    setStatus(notes ? 'Recording ' + target.label + ' (tab) - ' + notes : 'Recording ' + target.label + ' (tab capture)...');
    runRecordingLoop(secs, fps, drawTabFrame);
  }

  /* ------------------------- focus stage ------------------------ */
  /**
   * Size the stage to the exact export aspect ratio. Tab capture crops the live
   * iframe rect, so the stage must match the target ratio or the recording would
   * have to letterbox (or cut) the page.
   */
  function sizeFocusStage() {
    const aspect = currentRatio.w / currentRatio.h;
    const availW = Math.max(240, window.innerWidth - 24);
    const availH = Math.max(240, window.innerHeight - 68);
    let boxW = availW, boxH = boxW / aspect;
    if (boxH > availH) { boxH = availH; boxW = boxH * aspect; }
    const box = $('#frameBox');
    if (!box) return null;
    const w = Math.round(boxW), h = Math.round(boxH);
    box.style.flex = '0 0 auto';
    box.style.width = w + 'px';
    box.style.height = h + 'px';
    layoutPreviewFrame();
    paintPreviewBackdrop();
    return { w: w, h: h };
  }
  function enterFocusMode() {
    if (focusMode) return;
    focusMode = true;
    document.body.classList.add('recording-focus');
    // Force a reflow so the focus CSS is applied before we measure.
    void document.body.offsetWidth;
    sizeFocusStage();
  }
  function exitFocusMode() {
    if (!focusMode) return;
    focusMode = false;
    document.body.classList.remove('recording-focus');
    fitFrameBox();
    layoutPreviewFrame();
    paintPreviewBackdrop();
  }

  function stopRecordAudio() {
    const a = recordAudio;
    if (a && a.src) { try { a.src.stop(); } catch (err) {} }
    if (a && a.ctx) { try { a.ctx.close(); } catch (err) {} }
    recordAudio = { ctx: null, src: null, dest: null };
  }
  function stopRecordDisplay() {
    if (recordVideoEl) {
      try { recordVideoEl.pause(); } catch (err) {}
      try { recordVideoEl.srcObject = null; } catch (err) {}
      recordVideoEl = null;
    }
    if (recordDisplay) {
      try { recordDisplay.getTracks().forEach(function (t) { t.stop(); }); } catch (err) {}
      recordDisplay = null;
    }
    exitFocusMode();
  }
  function resetRecordingUI() {
    isRecording = false;
    recordStartedAt = 0;
    if (recordTimerId) { clearInterval(recordTimerId); recordTimerId = null; }
    stopRecordAudio();
    stopRecordDisplay();
    setCaptureHot(false);
    if ($('#recBtn')) $('#recBtn').disabled = false;
    if ($('#recCancelBtn')) $('#recCancelBtn').disabled = true;
    if ($('#focusStopBtn')) $('#focusStopBtn').disabled = true;
    if ($('#recTimer')) $('#recTimer').textContent = '';
  }
  /** Stop now and keep what was recorded (used by the focus-mode button and by
   *  the browser's "Stop sharing" bar). */
  function finishRecording() {
    if (!isRecording) return;
    if (!recorderRef || recorderRef.state === 'inactive') {
      // Still setting up (permission prompt, first frame): drop the take.
      recordCancelled = true;
      resetRecordingUI();
      return;
    }
    if (recordTimerId) { clearInterval(recordTimerId); recordTimerId = null; }
    stopRecordAudio();
    try { recorderRef.stop(); } catch (err) { resetRecordingUI(); }
  }
  /** Stop now and throw the take away. */
  function cancelRecording() {
    if (!isRecording) return;
    recordCancelled = true;
    finishRecording();
  }

  /* ------------------------ frame ready ------------------------- */
  function waitForFrameReady(timeout) {
    timeout = timeout || 2500;
    return new Promise(function (resolve) {
      if (frameReady) return resolve(true);
      let settled = false;
      const done = function (ok) { if (!settled) { settled = true; resolve(ok); } };
      $('#previewFrame').addEventListener('load', function () {
        requestAnimationFrame(function () { requestAnimationFrame(function () { done(true); }); });
      }, { once: true });
      setTimeout(function () { done(!!frameCanvas()); }, timeout);
    });
  }

  /* ---------------------- preview / banner ---------------------- */
  function layoutPreviewFrame() {
    const h = parseFloat($('#frameBox').style.height) || $('#frameBox').clientHeight || 440;
    const bannerH = Math.round(h * fraction());
    $('#previewFrame').style.top = bannerH + 'px';
    $('#previewFrame').style.height = Math.max(1, h - bannerH) + 'px';
  }
  function updateWatermarkOverlay() {
    const el = $('#watermarkOverlay');
    if (!el) return;
    const text = watermarkInput();
    if (!text) { el.style.display = 'none'; el.textContent = ''; return; }
    el.style.display = 'block';
    el.textContent = text;
  }
  function updateOverlayBadge() {
    const b = bannerInput();
    const h = Math.round(parseFloat($('#frameBox').style.height) || $('#frameBox').clientHeight || 440);
    const badge = $('#overlayBadge');
    if (!b.title && !b.sub) {
      badge.style.display = 'none'; badge.style.height = '0px';
    } else {
      const bannerH = Math.round(h * fraction());
      badge.style.display = 'flex'; badge.style.height = bannerH + 'px';
      $('#overlayTitle').textContent = b.title; // safe
      $('#overlaySub').textContent = b.sub;     // safe
      $('#overlayTitle').style.display = b.title ? 'block' : 'none';
      $('#overlaySub').style.display = b.sub ? 'block' : 'none';
      if (b.title && b.sub) {
        $('#overlayTitle').style.fontSize = Math.max(9, Math.round(bannerH * 0.34)) + 'px';
        $('#overlaySub').style.fontSize = Math.max(8, Math.round(bannerH * 0.22)) + 'px';
      } else {
        $('#overlayTitle').style.fontSize = Math.max(10, Math.round(bannerH * 0.42)) + 'px';
      }
    }
    layoutPreviewFrame();
    paintPreviewBackdrop();
    updateWatermarkOverlay();
  }
  function paintPreviewBackdrop() {
    const box = $('#frameBox'), canvas = $('#frameBackdrop');
    if (!box || !canvas) return;
    const w = Math.round(parseFloat(box.style.width) || box.clientWidth);
    const h = Math.round(parseFloat(box.style.height) || box.clientHeight);
    if (!w || !h) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const bw = Math.round(w * dpr), bh = Math.round(h * dpr);
    if (canvas.width !== bw || canvas.height !== bh) { canvas.width = bw; canvas.height = bh; }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    paintPaper(ctx, w, h, computeLayoutFor({ w: w, h: h }));
  }
  function renderSafeZones() {
    const layer = $('#safeZoneLayer');
    if (!layer) return;
    layer.textContent = '';
    if (!$('#safeZoneToggle').checked) return;
    (SAFE_ZONES[currentRatio.platform] || []).forEach(function (z) {
      const div = document.createElement('div');
      div.className = 'sz-box';
      div.style.top = z.top; div.style.left = z.left;
      div.style.width = z.width; div.style.height = z.height;
      div.textContent = z.text; // safe
      layer.appendChild(div);
    });
    if (currentRatio.platform === 'reels') {
      const safe = document.createElement('div'); safe.className = 'sz-safe-outline';
      safe.style.top = '12%'; safe.style.left = '4%'; safe.style.width = '76%'; safe.style.height = '60%';
      layer.appendChild(safe);
    }
  }

  /* --------------------------- presets -------------------------- */
  /** A pending debounce must not re-add an older value after Undo/Redo/Load. */
  function cancelPendingHistory() {
    if (inputTimer) { clearTimeout(inputTimer); inputTimer = null; }
  }
  function pushHistory(value) {
    if (history[historyIndex] === value) return;
    history = history.slice(0, historyIndex + 1);
    history.push(value);
    if (history.length > MAX_HISTORY) history.shift();
    historyIndex = history.length - 1;
    updateUndoButtons();
  }
  function updateUndoButtons() {
    if ($('#undoBtn')) $('#undoBtn').disabled = historyIndex <= 0;
    if ($('#redoBtn')) $('#redoBtn').disabled = historyIndex >= history.length - 1;
  }
  function undo() {
    if (historyIndex <= 0) return;
    cancelPendingHistory();
    historyIndex--;
    $('#htmlInput').value = history[historyIndex];
    refreshCharCount(); updateUndoButtons(); renderPreview();
    setStatus('Undo');
  }
  function redo() {
    if (historyIndex >= history.length - 1) return;
    cancelPendingHistory();
    historyIndex++;
    $('#htmlInput').value = history[historyIndex];
    refreshCharCount(); updateUndoButtons(); renderPreview();
    setStatus('Redo');
  }
  function loadPreset() {
    cancelPendingHistory();
    const choice = $('#presetSelect').value;
    const value = choice === 'all8' ? ALL8_THEOREMS_HTML
      : choice === 'demo' ? SAMPLE_HTML
      : '<!DOCTYPE html><html><head><meta charset="UTF-8" /><style>body{margin:0;background:#fff;display:grid;place-items:center;height:100vh;font-family:sans-serif;}</style></head><body><h2>Your Custom Animation</h2><script>// Add your animation logic here<\/script></body></html>';
    $('#htmlInput').value = value;
    pushHistory(value);
    refreshCharCount();
    renderPreview();
  }
  function clearEditor() {
    cancelPendingHistory();
    $('#htmlInput').value = '';
    refreshCharCount();
    pushHistory('');
    frameReady = false; domSnapshots.clear();
    $('#previewFrame').srcdoc = buildAdaptedDocument('');
    paintPreviewBackdrop();
    setStatus('Editor cleared.');
  }
  function refreshCharCount() {
    const el = $('#charCount');
    if (el) el.textContent = ($('#htmlInput').value || '').length.toLocaleString() + ' chars';
  }

  /* --------------------------- ratios --------------------------- */
  function makeRatio(ratio, w, h, platform, label) {
    return { ratio: ratio, w: w, h: h, platform: platform || 'custom', label: label || ('Custom ' + ratio + ' (' + w + '×' + h + ')') };
  }
  function selectRatio(btn) {
    $$('.ratio-tab').forEach(function (el) { el.classList.remove('active'); el.setAttribute('aria-pressed', 'false'); });
    btn.classList.add('active'); btn.setAttribute('aria-pressed', 'true');
    currentRatio = makeRatio(btn.dataset.ratio, parseInt(btn.dataset.w, 10), parseInt(btn.dataset.h, 10), btn.dataset.platform, btn.dataset.label);
    $('#activeSpec').textContent = currentRatio.label + ' • ' + currentRatio.w + '×' + currentRatio.h;
    fitFrameBox(); renderSafeZones(); postResize(); setRenderStatus('Switched stage to ' + currentRatio.label);
  }
  function applyCustomRatio(silent) {
    const w = parseInt($('#customW').value, 10);
    const h = parseInt($('#customH').value, 10);
    if (!w || !h || w < 16 || h < 16 || w > 4096 || h > 4096) {
      setStatus('Custom ratio needs width and height between 16 and 4096.'); return null;
    }
    const gcd = function (a, b) { return b ? gcd(b, a % b) : a; };
    const d = gcd(w, h);
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'ratio-item ratio-tab';
    btn.dataset.ratio = (w / d) + ':' + (h / d);
    btn.dataset.w = String(w); btn.dataset.h = String(h);
    btn.dataset.platform = 'custom';
    btn.dataset.label = 'Custom ' + (w / d) + ':' + (h / d);
    const span = document.createElement('span'); span.textContent = btn.dataset.label;
    const small = document.createElement('small'); small.textContent = btn.dataset.ratio;
    btn.appendChild(span); btn.appendChild(small);
    btn.addEventListener('click', function () { selectRatio(btn); });
    $('#ratioTabs').appendChild(btn);
    selectRatio(btn);
    if (silent !== true) setStatus('Custom ratio ' + w + '×' + h + ' added and selected.');
    return btn;
  }
  function fitFrameBox() {
    const focus = document.body.classList.contains('recording-focus');
    const maxW = focus ? Math.max(240, window.innerWidth - 24) : Math.max(240, $('#stageContainer').clientWidth - 36);
    const maxH = focus ? Math.max(240, window.innerHeight - 68) : 440;
    const aspect = currentRatio.w / currentRatio.h;
    let boxW = maxW, boxH = boxW / aspect;
    if (boxH > maxH) { boxH = maxH; boxW = boxH * aspect; }
    $('#frameBox').style.width = Math.round(boxW) + 'px';
    $('#frameBox').style.height = Math.round(boxH) + 'px';
    updateOverlayBadge();
  }
  function renderPreview() {
    fitFrameBox(); renderSafeZones();
    frameReady = false; domSnapshots.clear();
    $('#previewFrame').srcdoc = buildAdaptedDocument($('#htmlInput').value);
    requestAnimationFrame(function () { postResize(); paintPreviewBackdrop(); });
    // Do not clobber the recording status while a capture is running.
    if (!isRecording) setRenderStatus('Rendered in ' + currentRatio.label);
  }

  /* -------------------------- project --------------------------- */
  function saveProject() {
    try {
      const data = {
        html: $('#htmlInput').value,
        title: $('#thumbTitle').value,
        subtitle: $('#thumbSubtitle').value,
        watermark: $('#watermarkText').value,
        fit: fitMode(), duration: $('#recordSeconds').value, fps: $('#recordFps').value,
        source: recordSourceSetting(),
        ratio: {
          ratio: currentRatio.ratio,
          w: currentRatio.w,
          h: currentRatio.h,
          platform: currentRatio.platform,
          label: currentRatio.label
        },
        preset: $('#presetSelect').value, savedAt: new Date().toISOString()
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      setStatus('Project saved in this browser.');
    } catch (err) { setStatus('Could not save project: ' + err.message); }
  }
  function loadProject() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) { setStatus('No saved project found.'); return; }
      const data = JSON.parse(raw);
      cancelPendingHistory();
      if (typeof data.html === 'string') $('#htmlInput').value = data.html;
      if (typeof data.title === 'string') $('#thumbTitle').value = data.title;
      if (typeof data.subtitle === 'string') $('#thumbSubtitle').value = data.subtitle;
      if (typeof data.watermark === 'string') $('#watermarkText').value = data.watermark;
      if (data.fit === 'cover' || data.fit === 'contain') $('#fitMode').value = data.fit;
      if (data.duration) $('#recordSeconds').value = data.duration;
      if (data.fps) $('#recordFps').value = data.fps;
      if (data.source === 'auto' || data.source === 'canvas' || data.source === 'tab') {
        $('#recordSource').value = data.source;
      }
      if (data.preset) $('#presetSelect').value = data.preset;
      if (data.ratio && data.ratio.w && data.ratio.h) {
        let ratioBtn = $$('.ratio-tab').find(function (el) {
          return parseInt(el.dataset.w, 10) === data.ratio.w &&
            parseInt(el.dataset.h, 10) === data.ratio.h;
        });
        if (!ratioBtn && data.ratio.platform === 'custom') {
          $('#customW').value = String(data.ratio.w);
          $('#customH').value = String(data.ratio.h);
          ratioBtn = applyCustomRatio(true);
        }
        if (ratioBtn) selectRatio(ratioBtn);
      }
      pushHistory($('#htmlInput').value);
      refreshCharCount(); renderPreview(); updateOverlayBadge(); updateExportSummary();
      setStatus('Project loaded.');
    } catch (err) { setStatus('Could not load project: ' + err.message); }
  }

  /* -------------------------- clipboard ------------------------- */
  function copyAdaptedHtml() {
    const adapted = buildAdaptedDocument($('#htmlInput').value);
    if (!navigator.clipboard) { setStatus('Clipboard not available; use Download .HTML instead.'); return; }
    navigator.clipboard.writeText(adapted).then(
      function () { setStatus('Copied adapted HTML to clipboard.'); },
      function () { setStatus('Could not copy automatically; use Download .HTML instead.'); }
    );
  }
  function downloadAdaptedHtml() {
    const adapted = buildAdaptedDocument($('#htmlInput').value);
    const blob = new Blob([adapted], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    downloadBlob(url, 'adapted-' + currentRatio.ratio.replace(':', 'x') + '.html');
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    setStatus('Downloaded adapted-' + currentRatio.ratio.replace(':', 'x') + '.html');
  }

  /* --------------------- account & library ---------------------- */
  let currentUser = null;
  let ttlHours = 24;
  let backendAvailable = false;

  async function api(path, options) {
    const res = await fetch(path, Object.assign({ credentials: 'same-origin' }, options || {}));
    let data = {};
    try { data = await res.json(); } catch (err) { data = {}; }
    if (!res.ok) throw new Error(data.error || ('Request failed (' + res.status + ')'));
    return data;
  }
  function authNote(msg, kind) {
    const el = $('#authNote');
    if (!el) return;
    el.textContent = msg;
    el.className = 'auth-note' + (kind ? ' ' + kind : '');
  }
  function showAccount() {
    const forms = $('#authForms'), info = $('#authInfo');
    if (!forms || !info) return;
    if (currentUser) {
      forms.style.display = 'none';
      info.style.display = 'block';
      $('#authName').textContent = currentUser.username;
      $('#libraryNote').textContent = 'Videos saved to the local database expire in ' + ttlHours + ' hours.';
      loadVideos();
    } else {
      forms.style.display = 'block';
      info.style.display = 'none';
      $('#libraryNote').textContent = 'Log in to save recorded videos to this local database.';
      renderVideos([]);
    }
  }
  async function checkAuth() {
    try {
      const data = await api('/api/health');
      backendAvailable = !!data.ok;
      if (!backendAvailable) throw new Error('Backend unavailable');
      const me = await api('/api/me');
      currentUser = me.user;
      ttlHours = me.ttlHours || 24;
      const pill = $('#ttlPill');
      if (pill) pill.textContent = 'expires in ' + ttlHours + 'h';
    } catch (err) {
      backendAvailable = false;
      currentUser = null;
      // Static mode (file:// or a static host): disable account/library UI.
      authNote('Accounts & video library require the local server (python server.py 900).', 'error');
      const acct = $('#accountBox');
      if (acct) acct.style.opacity = '0.5';
      ['signupBtn', 'loginBtn', 'logoutBtn', 'refreshVideosBtn', 'clearVideosBtn'].forEach(function (id) {
        const el = $('#' + id); if (el) el.disabled = true;
      });
      const lib = $('#libraryNote');
      if (lib) lib.textContent = 'Unavailable in static mode — run the local server to save videos.';
    }
    showAccount();
    updateExportSummary();
  }
  async function doAuth(kind) {
    const username = $('#authUser').value.trim();
    const password = $('#authPass').value;
    if (!username || !password) { authNote('Enter a username and password.', 'error'); return; }
    try {
      const data = await api('/api/' + kind, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username, password: password })
      });
      currentUser = data.user;
      $('#authPass').value = '';
      authNote(kind === 'signup' ? 'Account created.' : 'Logged in.', 'success');
      showAccount();
      updateExportSummary();
      setStatus('Signed in as ' + currentUser.username);
    } catch (err) {
      authNote(err.message, 'error');
    }
  }
  async function doLogout() {
    try { await api('/api/logout', { method: 'POST' }); } catch (err) { /* ignore */ }
    currentUser = null;
    authNote('Logged out.', 'success');
    showAccount();
    updateExportSummary();
    setStatus('Signed out.');
  }
  async function loadVideos() {
    if (!currentUser) return;
    try {
      const data = await api('/api/videos');
      renderVideos(data.videos || []);
    } catch (err) {
      authNote(err.message, 'error');
    }
  }
  function fmtSize(bytes) {
    if (bytes > 1024 * 1024) return (bytes / 1048576).toFixed(1) + ' MB';
    return Math.round(bytes / 1024) + ' KB';
  }
  function renderVideos(videos) {
    const list = $('#videoList');
    if (!list) return;
    list.textContent = '';
    if (!videos.length) {
      const p = document.createElement('p');
      p.className = 'note tiny';
      p.textContent = currentUser ? 'No saved videos yet. Record one to see it here.' : 'Log in to see your saved videos.';
      list.appendChild(p);
      return;
    }
    videos.forEach(function (v) {
      const item = document.createElement('div');
      item.className = 'video-item';
      const video = document.createElement('video');
      video.controls = true;
      video.preload = 'metadata';
      video.src = '/api/video/' + v.id;
      const meta = document.createElement('div');
      meta.className = 'video-meta';
      const name = document.createElement('span');
      name.textContent = v.name + ' • ' + fmtSize(v.size);
      const exp = document.createElement('span');
      exp.textContent = 'expires ' + String(v.expires_at).replace('T', ' ').slice(0, 16);
      meta.appendChild(name); meta.appendChild(exp);
      const actions = document.createElement('div');
      actions.className = 'video-actions';
      const dl = document.createElement('button');
      dl.type = 'button'; dl.className = 'btn small'; dl.textContent = 'Download';
      dl.addEventListener('click', function () {
        const a = document.createElement('a'); a.href = '/api/video/' + v.id; a.download = v.name; a.click();
      });
      const del = document.createElement('button');
      del.type = 'button'; del.className = 'btn small'; del.textContent = 'Delete';
      del.addEventListener('click', async function () {
        try { await api('/api/video/' + v.id, { method: 'DELETE' }); loadVideos(); }
        catch (err) { setStatus(err.message); }
      });
      actions.appendChild(dl); actions.appendChild(del);
      item.appendChild(video); item.appendChild(meta); item.appendChild(actions);
      list.appendChild(item);
    });
  }
  async function uploadVideo(blob, name) {
    if (!currentUser) return false;
    return new Promise(function (resolve) {
      const reader = new FileReader();
      reader.onload = async function () {
        try {
          await api('/api/videos', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: name, dataUrl: reader.result })
          });
          loadVideos();
          resolve(true);
        } catch (err) { setStatus('Upload failed: ' + err.message); resolve(false); }
      };
      reader.onerror = function () { resolve(false); };
      reader.readAsDataURL(blob);
    });
  }

  /* ------------------------ mobile sidebar ---------------------- */
  function toggleSidebar(force) {
    const sb = $('#sidebar');
    if (!sb) return;
    const wasOpen = sb.classList.contains('open');
    const open = typeof force === 'boolean' ? force : !sb.classList.contains('open');
    sb.classList.toggle('open', open);
    const scrim = $('#sidebarScrim');
    if (scrim) {
      scrim.classList.toggle('show', open);
      scrim.setAttribute('aria-hidden', String(!open));
    }
    const btn = $('#menuToggle');
    if (btn) btn.setAttribute('aria-expanded', String(open));
    if (open && window.matchMedia('(max-width: 900px)').matches) {
      const closeBtn = $('#sidebarCloseBtn');
      if (closeBtn) closeBtn.focus();
    } else if (!open && wasOpen && window.matchMedia('(max-width: 900px)').matches) {
      if (btn) btn.focus();
    }
  }

  /* ------------------------- listeners ------------------------- */
  function bind() {
    $('#presetSelect').addEventListener('change', loadPreset);
    $('#runBtn').addEventListener('click', renderPreview);
    $('#copyBtn').addEventListener('click', copyAdaptedHtml);
    $('#downloadHtmlBtn').addEventListener('click', downloadAdaptedHtml);
    $('#clearBtn').addEventListener('click', clearEditor);
    $('#thumbBtn').addEventListener('click', captureThumbnail);
    $('#batchThumbBtn').addEventListener('click', captureAllRatioThumbnails);
    $('#recBtn').addEventListener('click', startRecording);
    $('#recCancelBtn').addEventListener('click', cancelRecording);
    if ($('#focusStopBtn')) $('#focusStopBtn').addEventListener('click', finishRecording);
    if ($('#recordSource')) {
      $('#recordSource').addEventListener('change', function () {
        updateExportSummary();
        const src = resolvedRecordSource();
        setStatus(src === 'tab'
          ? 'Video source: tab capture. Recording will ask you to share "This Tab".'
          : 'Video source: canvas readback. Records the page canvas directly.');
      });
    }
    $('#clearThumbsBtn').addEventListener('click', function () { savedThumbs = []; renderThumbnails(); setStatus('Cleared saved thumbnails.'); });

    $('#signupBtn').addEventListener('click', function () { doAuth('signup'); });
    $('#loginBtn').addEventListener('click', function () { doAuth('login'); });
    $('#logoutBtn').addEventListener('click', doLogout);
    $('#refreshVideosBtn').addEventListener('click', loadVideos);
    $('#clearVideosBtn').addEventListener('click', async function () {
      if (!currentUser) { setStatus('Log in first.'); return; }
      try {
        await api('/api/videos', { method: 'DELETE' });
        loadVideos();
        setStatus('Local library cleared.');
      } catch (err) { setStatus(err.message); }
    });
    $('#authPass').addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter') doAuth('login');
    });

    $('#undoBtn').addEventListener('click', undo);
    $('#redoBtn').addEventListener('click', redo);
    $('#saveBtn').addEventListener('click', saveProject);
    $('#loadBtn').addEventListener('click', loadProject);
    $('#customRatioBtn').addEventListener('click', applyCustomRatio);
    $('#menuToggle').addEventListener('click', function () { toggleSidebar(); });
    $('#sidebarScrim').addEventListener('click', function () { toggleSidebar(false); });
    $('#sidebarCloseBtn').addEventListener('click', function () { toggleSidebar(false); });
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') toggleSidebar(false);
      if (ev.key !== 'Tab' || !$('#sidebar').classList.contains('open') ||
        !window.matchMedia('(max-width: 900px)').matches) return;
      const focusable = $$('#sidebar button:not([disabled]), #sidebar input:not([disabled]), #sidebar select:not([disabled]), #sidebar textarea:not([disabled])')
        .filter(function (el) { return el.offsetParent !== null; });
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (ev.shiftKey && document.activeElement === first) {
        ev.preventDefault(); last.focus();
      } else if (!ev.shiftKey && document.activeElement === last) {
        ev.preventDefault(); first.focus();
      }
    });

    $$('.ratio-tab').forEach(function (el) { el.addEventListener('click', function () { selectRatio(el); }); });
    $('#frameBox').addEventListener('transitionend', paintPreviewBackdrop);
    window.addEventListener('resize', function () { fitFrameBox(); paintPreviewBackdrop(); });

    $('#previewFrame').addEventListener('load', function () {
      frameReady = true;
      postResize();
      paintPreviewBackdrop();
      // Canvas type/size is only known once the page has run its scripts.
      setTimeout(updateExportSummary, 300);
    });

    $('#htmlInput').addEventListener('input', function () {
      refreshCharCount();
      cancelPendingHistory();
      inputTimer = setTimeout(function () {
        inputTimer = null;
        pushHistory($('#htmlInput').value);
      }, 400);
    });
    $('#htmlInput').addEventListener('keydown', function (ev) {
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'z') {
        ev.preventDefault();
        if (ev.shiftKey) redo(); else undo();
      }
    });
    $('#thumbTitle').addEventListener('input', updateOverlayBadge);
    $('#thumbSubtitle').addEventListener('input', updateOverlayBadge);
    $('#watermarkText').addEventListener('input', updateWatermarkOverlay);
    $('#fitMode').addEventListener('change', renderPreview);
    $('#safeZoneToggle').addEventListener('change', renderSafeZones);
    $('#recordFps').addEventListener('change', updateExportSummary);
    $('#recordSeconds').addEventListener('input', updateExportSummary);
    $('#recordSeconds').addEventListener('change', updateExportSummary);
    $('#audioFile').addEventListener('change', updateExportSummary);
    $('#thumbTitle').addEventListener('input', updateExportSummary);
    $('#thumbSubtitle').addEventListener('input', updateExportSummary);
    $('#recordSeconds').addEventListener('change', function () {
      const v = parseInt($('#recordSeconds').value, 10);
      if (v > MAX_RECORD_SECONDS) {
        $('#recordSeconds').value = String(MAX_RECORD_SECONDS);
        setStatus('Duration capped at ' + MAX_RECORD_SECONDS + 's to protect browser memory.');
      }
    });
  }

  /* --------------------------- init ----------------------------- */
  function init() {
    bind();
    history = [$('#htmlInput').value || ''];
    historyIndex = 0;
    updateUndoButtons();
    loadPreset();
    renderThumbnails();
    updateOverlayBadge();
    updateExportSummary();
    checkAuth();
    setStatus('Ready — ' + currentRatio.label);
  }
  init();
})();
