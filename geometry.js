/* ============================================================
   geometry.js — pure layout math shared by preview & export.
   No DOM access, so it can be unit-tested in Node.
   Exposes window.RatioStudioGeometry in the browser and
   module.exports in Node.
   ============================================================ */
(function (root) {
  'use strict';

  const PAPER = {
    color: '#d9d4c7',
    rule: 'rgba(85,92,105,0.28)',
    ruleWidth: 3,
    ruleStart: 140,
    ruleStep: 68,
    margin: 'rgba(185,55,65,0.45)',
    marginWidth: 4,
    marginX: 115
  };

  const BANNER = { tall: 0.125, short: 0.085 };

  function bannerFraction(title, subtitle) {
    if (!title && !subtitle) return 0;
    return subtitle ? BANNER.tall : BANNER.short;
  }

  function contentRect(target, fraction) {
    const bannerH = Math.round(target.h * fraction);
    return { x: 0, y: bannerH, w: target.w, h: Math.max(1, target.h - bannerH), bannerH };
  }

  /** Map an inner canvas onto a target frame (contain = full content, cover = crop). */
  function computeLayout(target, inner, fit, fraction) {
    const area = contentRect(target, fraction);
    if (!inner || inner.w <= 0 || inner.h <= 0) {
      return { scale: 1, dx: area.x, dy: area.y, dw: area.w, dh: area.h, fit, hasCanvas: false, area };
    }
    const scale = fit === 'cover'
      ? Math.max(area.w / inner.w, area.h / inner.h)
      : Math.min(area.w / inner.w, area.h / inner.h);
    const dw = inner.w * scale;
    const dh = inner.h * scale;
    return {
      scale, dw, dh,
      dx: area.x + (area.w - dw) / 2,
      dy: area.y + (area.h - dh) / 2,
      fit, hasCanvas: true, area
    };
  }

  /** Percentage of source hidden when `cover` is selected. */
  function cropPercent(target, inner, fraction) {
    if (!inner || inner.w <= 0 || inner.h <= 0) return { w: 0, h: 0 };
    const area = contentRect(target, fraction);
    const scale = Math.max(area.w / inner.w, area.h / inner.h);
    const shownW = Math.min(inner.w, area.w / scale);
    const shownH = Math.min(inner.h, area.h / scale);
    return {
      w: Math.max(0, Math.round((1 - shownW / inner.w) * 100)),
      h: Math.max(0, Math.round((1 - shownH / inner.h) * 100))
    };
  }

  /** Stable, cheap content fingerprint for snapshot-cache invalidation. */
  function fingerprint(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(36);
  }

  /**
   * Map a DOM rect (CSS pixels, viewport coordinates) onto a tab-capture video
   * frame. Used by the DOM/3D recorder to crop the shared tab down to the stage.
   * `view` is the viewport size in CSS pixels, `video` the captured frame size.
   * Pass `aspect` (width / height) to centre-crop the region to the export ratio,
   * so captured pixels fill the frame without letterboxing or stretching.
   */
  function viewportCrop(rect, view, video, aspect) {
    if (!rect || !view || !video) return null;
    const vw = view.w || 0, vh = view.h || 0;
    const tw = video.w || 0, th = video.h || 0;
    if (vw <= 0 || vh <= 0 || tw <= 0 || th <= 0) return null;
    const kx = tw / vw, ky = th / vh;
    let sx = Math.round((rect.left || 0) * kx);
    let sy = Math.round((rect.top || 0) * ky);
    let sw = Math.round((rect.width || 0) * kx);
    let sh = Math.round((rect.height || 0) * ky);
    sx = Math.max(0, Math.min(tw - 1, sx));
    sy = Math.max(0, Math.min(th - 1, sy));
    sw = Math.max(1, Math.min(tw - sx, sw));
    sh = Math.max(1, Math.min(th - sy, sh));
    if (aspect > 0) {
      const current = sw / sh;
      if (current > aspect) {
        const nw = Math.max(1, Math.min(tw, Math.round(sh * aspect)));
        sx += Math.round((sw - nw) / 2);
        sw = nw;
      } else if (current < aspect) {
        const nh = Math.max(1, Math.min(th, Math.round(sw / aspect)));
        sy += Math.round((sh - nh) / 2);
        sh = nh;
      }
      sx = Math.max(0, Math.min(tw - sw, sx));
      sy = Math.max(0, Math.min(th - sh, sy));
    }
    return { sx: sx, sy: sy, sw: sw, sh: sh };
  }

  const api = { PAPER, BANNER, bannerFraction, contentRect, computeLayout, cropPercent, fingerprint, viewportCrop };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.RatioStudioGeometry = api;
})(typeof window !== 'undefined' ? window : null);
