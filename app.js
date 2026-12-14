const ALL8_THEOREMS_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <style>
    body { margin: 0; background: #d9d4c7; overflow: hidden; font-family: Georgia, serif; }
    canvas { width: 100vw; height: 100vh; display: block; }
  </style>
</head>
<body>
  <canvas id="stage" width="1080" height="1920"></canvas>
  <script>
    const canvas = document.getElementById("stage");
    const ctx = canvas.getContext("2d");
    const CX = 540, CY = 1140, R = 245;

    function pt(angle, radius = R, cx = CX, cy = CY) {
      return { x: cx + radius * Math.cos(angle), y: cy + radius * Math.sin(angle) };
    }

    function angleBetween(vertex, p1, p2) {
      let a1 = Math.atan2(p1.y - vertex.y, p1.x - vertex.x);
      let a2 = Math.atan2(p2.y - vertex.y, p2.x - vertex.x);
      let diff = a2 - a1;
      while (diff <= -Math.PI) diff += Math.PI * 2;
      while (diff > Math.PI) diff -= Math.PI * 2;
      return diff >= 0
        ? { start: a1, end: a1 + diff, mid: a1 + diff / 2 }
        : { start: a2, end: a2 - diff, mid: a2 - diff / 2 };
    }

    const A = pt(Math.PI * 0.80), B = pt(Math.PI * 0.20);
    const TOP = pt(-Math.PI * 0.50), TOP_LEFT = pt(-Math.PI * 0.62), TOP_RIGHT = pt(-Math.PI * 0.34);
    const BOTTOM = pt(Math.PI * 0.50), LEFT_DIA = pt(Math.PI), RIGHT_DIA = pt(0);

    const T1_CENTRE = angleBetween({ x: CX, y: CY }, A, B);
    const T1_TOP = angleBetween(TOP, A, B);
    const T3_LEFT = angleBetween(TOP_LEFT, A, B);
    const T3_RIGHT = angleBetween(TOP_RIGHT, A, B);
    const T4_TOP = angleBetween(TOP, A, B);
    const T4_BOT = angleBetween(BOTTOM, A, B);

    const T_TOP = pt(-Math.PI * 0.50);
    const CX6 = CX - 65, R6 = R - 15;
    const EXT = { x: CX6 + R6 / Math.cos(Math.PI * 0.28), y: CY };
    const T6_TOP = pt(-Math.PI * 0.28, R6, CX6, CY);
    const T6_BOT = pt(Math.PI * 0.28, R6, CX6, CY);
    const T6_EXT_TOP = angleBetween(EXT, { x: CX6, y: CY }, T6_TOP);
    const T6_EXT_BOT = angleBetween(EXT, { x: CX6, y: CY }, T6_BOT);

    const AST_BOTTOM = pt(Math.PI * 0.50), AST_TOP = pt(-Math.PI * 0.52), AST_RIGHT = pt(-Math.PI * 0.08);
    const T7_ANGLE_R = angleBetween(AST_BOTTOM, AST_RIGHT, { x: 850, y: AST_BOTTOM.y });
    const T7_OPP_TOP = angleBetween(AST_TOP, AST_BOTTOM, AST_RIGHT);

    const CHORD_L = pt(Math.PI - Math.PI * 0.26), CHORD_R = pt(Math.PI * 0.26);
    const CHORD_MID = { x: CX, y: CHORD_L.y };

    const theorems = [
      {
        badge: "Take an arc", stepTitle: "1   Angle at the centre", holdMs: 900,
        strokes: [
          { type: "arc", cx: CX, cy: CY, r: R, startAngle: -Math.PI * 0.65, endAngle: -Math.PI * 0.12, color: "#141e61", width: 11, duration: 700 },
          { type: "arc", cx: CX, cy: CY, r: R, startAngle: -Math.PI * 0.12, endAngle: Math.PI * 1.35, color: "#141e61", width: 8, duration: 750 },
          { type: "line", x1: A.x, y1: A.y, x2: CX, y2: CY, color: "#8f1d24", width: 7, duration: 400 },
          { type: "line", x1: CX, y1: CY, x2: B.x, y2: B.y, color: "#8f1d24", width: 7, duration: 400 },
          { type: "line", x1: A.x, y1: A.y, x2: TOP.x, y2: TOP.y, color: "#141e61", width: 7, duration: 400 },
          { type: "line", x1: TOP.x, y1: TOP.y, x2: B.x, y2: B.y, color: "#141e61", width: 7, duration: 400 }
        ],
        angles: [
          { type: "wedge", cx: CX, cy: CY, r: 58, startAngle: T1_CENTRE.start, endAngle: T1_CENTRE.end, stroke: "#8f1d24", fill: "rgba(143,29,36,0.18)", label: "2x", labelR: 96, midAngle: T1_CENTRE.mid },
          { type: "wedge", cx: TOP.x, cy: TOP.y, r: 62, startAngle: T1_TOP.start, endAngle: T1_TOP.end, stroke: "#141e61", fill: "rgba(20,30,97,0.16)", label: "x", labelR: 98, midAngle: T1_TOP.mid }
        ],
        rule: "Centre angle = 2 × circumference"
      },
      {
        badge: "Take a diameter", stepTitle: "2   Angle in a semicircle", holdMs: 900,
        strokes: [
          { type: "arc", cx: CX, cy: CY, r: R, startAngle: 0, endAngle: Math.PI * 2, color: "#141e61", width: 8, duration: 800 },
          { type: "line", x1: LEFT_DIA.x, y1: LEFT_DIA.y, x2: RIGHT_DIA.x, y2: RIGHT_DIA.y, color: "#8f1d24", width: 8, duration: 450 },
          { type: "line", x1: LEFT_DIA.x, y1: LEFT_DIA.y, x2: TOP.x, y2: TOP.y, color: "#141e61", width: 7, duration: 400 },
          { type: "line", x1: TOP.x, y1: TOP.y, x2: RIGHT_DIA.x, y2: RIGHT_DIA.y, color: "#141e61", width: 7, duration: 400 }
        ],
        angles: [
          { type: "right", vertex: TOP, p1: LEFT_DIA, p2: RIGHT_DIA, size: 34, stroke: "#8f1d24", fill: "rgba(143,29,36,0.18)", label: "90°", labelOffset: { x: 0, y: 92 } }
        ],
        rule: "Angle in a semicircle is always 90°"
      },
      {
        badge: "Same arc, same side", stepTitle: "3   Angles in same segment", holdMs: 900,
        strokes: [
          { type: "arc", cx: CX, cy: CY, r: R, startAngle: 0, endAngle: Math.PI * 2, color: "#141e61", width: 8, duration: 800 },
          { type: "line", x1: A.x, y1: A.y, x2: TOP_LEFT.x, y2: TOP_LEFT.y, color: "#141e61", width: 7, duration: 380 },
          { type: "line", x1: TOP_LEFT.x, y1: TOP_LEFT.y, x2: B.x, y2: B.y, color: "#141e61", width: 7, duration: 380 },
          { type: "line", x1: A.x, y1: A.y, x2: TOP_RIGHT.x, y2: TOP_RIGHT.y, color: "#8f1d24", width: 7, duration: 380 },
          { type: "line", x1: TOP_RIGHT.x, y1: TOP_RIGHT.y, x2: B.x, y2: B.y, color: "#8f1d24", width: 7, duration: 380 }
        ],
        angles: [
          { type: "wedge", cx: TOP_LEFT.x, cy: TOP_LEFT.y, r: 58, startAngle: T3_LEFT.start, endAngle: T3_LEFT.end, stroke: "#141e61", fill: "rgba(20,30,97,0.16)", label: "x", labelR: 92, midAngle: T3_LEFT.mid },
          { type: "wedge", cx: TOP_RIGHT.x, cy: TOP_RIGHT.y, r: 58, startAngle: T3_RIGHT.start, endAngle: T3_RIGHT.end, stroke: "#8f1d24", fill: "rgba(143,29,36,0.18)", label: "x", labelR: 92, midAngle: T3_RIGHT.mid }
        ],
        rule: "Angles from the same arc are equal"
      },
      {
        badge: "4 vertices on circle", stepTitle: "4   Cyclic quadrilateral", holdMs: 900,
        strokes: [
          { type: "arc", cx: CX, cy: CY, r: R, startAngle: 0, endAngle: Math.PI * 2, color: "#141e61", width: 8, duration: 800 },
          { type: "line", x1: A.x, y1: A.y, x2: TOP.x, y2: TOP.y, color: "#141e61", width: 7, duration: 380 },
          { type: "line", x1: TOP.x, y1: TOP.y, x2: B.x, y2: B.y, color: "#141e61", width: 7, duration: 380 },
          { type: "line", x1: B.x, y1: B.y, x2: BOTTOM.x, y2: BOTTOM.y, color: "#8f1d24", width: 7, duration: 380 },
          { type: "line", x1: BOTTOM.x, y1: BOTTOM.y, x2: A.x, y2: A.y, color: "#8f1d24", width: 7, duration: 380 }
        ],
        angles: [
          { type: "wedge", cx: TOP.x, cy: TOP.y, r: 54, startAngle: T4_TOP.start, endAngle: T4_TOP.end, stroke: "#141e61", fill: "rgba(20,30,97,0.16)", label: "a", labelR: 88, midAngle: T4_TOP.mid },
          { type: "wedge", cx: BOTTOM.x, cy: BOTTOM.y, r: 54, startAngle: T4_BOT.start, endAngle: T4_BOT.end, stroke: "#8f1d24", fill: "rgba(143,29,36,0.18)", label: "b", labelR: 88, midAngle: T4_BOT.mid }
        ],
        rule: "Opposite angles: a + b = 180°"
      },
      {
        badge: "Touch at 1 point", stepTitle: "5   Tangent ⊥ Radius", holdMs: 900,
        strokes: [
          { type: "arc", cx: CX, cy: CY, r: R, startAngle: 0, endAngle: Math.PI * 2, color: "#141e61", width: 8, duration: 800 },
          { type: "line", x1: 230, y1: T_TOP.y, x2: 850, y2: T_TOP.y, color: "#8f1d24", width: 8, duration: 480 },
          { type: "line", x1: CX, y1: CY, x2: T_TOP.x, y2: T_TOP.y, color: "#141e61", width: 7, duration: 420 }
        ],
        angles: [
          { type: "right", vertex: T_TOP, p1: { x: 850, y: T_TOP.y }, p2: { x: CX, y: CY }, size: 36, stroke: "#8f1d24", fill: "rgba(143,29,36,0.2)", label: "90°", labelOffset: { x: 76, y: 45 } }
        ],
        rule: "Tangent meets radius at 90°"
      },
      {
        badge: "Meet outside circle", stepTitle: "6   Two tangents are equal", holdMs: 900,
        strokes: [
          { type: "arc", cx: CX6, cy: CY, r: R6, startAngle: 0, endAngle: Math.PI * 2, color: "#141e61", width: 8, duration: 800 },
          { type: "line", x1: EXT.x, y1: EXT.y, x2: T6_TOP.x, y2: T6_TOP.y, color: "#8f1d24", width: 8, duration: 450 },
          { type: "line", x1: EXT.x, y1: EXT.y, x2: T6_BOT.x, y2: T6_BOT.y, color: "#8f1d24", width: 8, duration: 450 },
          { type: "line", x1: CX6, y1: CY, x2: EXT.x, y2: EXT.y, color: "rgba(20,30,97,0.45)", width: 4, duration: 350 }
        ],
        angles: [
          { type: "wedge", cx: EXT.x, cy: EXT.y, r: 62, startAngle: T6_EXT_TOP.start, endAngle: T6_EXT_TOP.end, stroke: "#8f1d24", fill: "rgba(143,29,36,0.18)", label: "θ", labelR: 92, midAngle: T6_EXT_TOP.mid },
          { type: "wedge", cx: EXT.x, cy: EXT.y, r: 62, startAngle: T6_EXT_BOT.start, endAngle: T6_EXT_BOT.end, stroke: "#8f1d24", fill: "rgba(143,29,36,0.18)", label: "θ", labelR: 92, midAngle: T6_EXT_BOT.mid }
        ],
        rule: "Tangents from a point are equal"
      },
      {
        badge: "Chord + tangent", stepTitle: "7   Alternate segment theorem", holdMs: 900,
        strokes: [
          { type: "arc", cx: CX, cy: CY, r: R, startAngle: 0, endAngle: Math.PI * 2, color: "#141e61", width: 8, duration: 800 },
          { type: "line", x1: 230, y1: AST_BOTTOM.y, x2: 850, y2: AST_BOTTOM.y, color: "#8f1d24", width: 8, duration: 450 },
          { type: "line", x1: AST_BOTTOM.x, y1: AST_BOTTOM.y, x2: AST_RIGHT.x, y2: AST_RIGHT.y, color: "#141e61", width: 7, duration: 380 },
          { type: "line", x1: AST_RIGHT.x, y1: AST_RIGHT.y, x2: AST_TOP.x, y2: AST_TOP.y, color: "#141e61", width: 7, duration: 380 },
          { type: "line", x1: AST_TOP.x, y1: AST_TOP.y, x2: AST_BOTTOM.x, y2: AST_BOTTOM.y, color: "#141e61", width: 7, duration: 380 }
        ],
        angles: [
          { type: "wedge", cx: AST_BOTTOM.x, cy: AST_BOTTOM.y, r: 64, startAngle: T7_ANGLE_R.start, endAngle: T7_ANGLE_R.end, stroke: "#8f1d24", fill: "rgba(143,29,36,0.22)", label: "x", labelR: 98, midAngle: T7_ANGLE_R.mid },
          { type: "wedge", cx: AST_TOP.x, cy: AST_TOP.y, r: 64, startAngle: T7_OPP_TOP.start, endAngle: T7_OPP_TOP.end, stroke: "#8f1d24", fill: "rgba(143,29,36,0.22)", label: "x", labelR: 98, midAngle: T7_OPP_TOP.mid }
        ],
        rule: "Tangent-chord angle = opposite angle"
      },
      {
        badge: "Split a chord at 90°", stepTitle: "8   Chord bisector", holdMs: 1000,
        strokes: [
          { type: "arc", cx: CX, cy: CY, r: R, startAngle: 0, endAngle: Math.PI * 2, color: "#141e61", width: 8, duration: 800 },
          { type: "line", x1: CHORD_L.x, y1: CHORD_L.y, x2: CHORD_R.x, y2: CHORD_R.y, color: "#141e61", width: 8, duration: 450 },
          { type: "line", x1: CX, y1: CY, x2: CHORD_MID.x, y2: CHORD_MID.y, color: "#8f1d24", width: 7, duration: 420 }
        ],
        angles: [
          { type: "right", vertex: CHORD_MID, p1: CHORD_R, p2: { x: CX, y: CY }, size: 32, stroke: "#8f1d24", fill: "rgba(143,29,36,0.2)", label: "90°", labelOffset: { x: 64, y: -22 } }
        ],
        rule: "Perpendicular from centre bisects chord"
      }
    ];

    function sceneDur(t) { return t.strokes.reduce((s, x) => s + x.duration, 0) + t.holdMs; }
    const totalCycle = theorems.reduce((s, t) => s + sceneDur(t), 0);
    let t0 = null;

    function drawBg() {
      ctx.fillStyle = "#d9d4c7";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.strokeStyle = "rgba(85,92,105,0.28)";
      ctx.lineWidth = 3;
      for (let y = 140; y < canvas.height; y += 68) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(canvas.width, y); ctx.stroke();
      }
      ctx.strokeStyle = "rgba(185,55,65,0.45)";
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(115, 0); ctx.lineTo(115, canvas.height); ctx.stroke();
    }

    function drawAngle(ang) {
      ctx.save();
      if (ang.type === "wedge") {
        ctx.beginPath(); ctx.moveTo(ang.cx, ang.cy);
        ctx.arc(ang.cx, ang.cy, ang.r, ang.startAngle, ang.endAngle);
        ctx.closePath(); ctx.fillStyle = ang.fill; ctx.fill();
        ctx.beginPath(); ctx.arc(ang.cx, ang.cy, ang.r, ang.startAngle, ang.endAngle);
        ctx.strokeStyle = ang.stroke; ctx.lineWidth = 5; ctx.stroke();
        const lx = ang.cx + ang.labelR * Math.cos(ang.midAngle);
        const ly = ang.cy + ang.labelR * Math.sin(ang.midAngle) + 12;
        ctx.font = "bold 40px Georgia, serif"; ctx.textAlign = "center";
        ctx.fillStyle = ang.stroke; ctx.fillText(ang.label, lx, ly);
      } else {
        const v = ang.vertex;
        const l1 = Math.hypot(ang.p1.x - v.x, ang.p1.y - v.y);
        const l2 = Math.hypot(ang.p2.x - v.x, ang.p2.y - v.y);
        const u1x = ((ang.p1.x - v.x) / l1) * ang.size, u1y = ((ang.p1.y - v.y) / l1) * ang.size;
        const u2x = ((ang.p2.x - v.x) / l2) * ang.size, u2y = ((ang.p2.y - v.y) / l2) * ang.size;
        ctx.beginPath(); ctx.moveTo(v.x, v.y);
        ctx.lineTo(v.x + u1x, v.y + u1y); ctx.lineTo(v.x + u1x + u2x, v.y + u1y + u2y);
        ctx.lineTo(v.x + u2x, v.y + u2y); ctx.closePath();
        ctx.fillStyle = ang.fill; ctx.fill();
        ctx.strokeStyle = ang.stroke; ctx.lineWidth = 5; ctx.stroke();
        ctx.font = "bold 36px Georgia, serif"; ctx.textAlign = "center";
        ctx.fillStyle = ang.stroke; ctx.fillText(ang.label, v.x + ang.labelOffset.x, v.y + ang.labelOffset.y);
      }
      ctx.restore();
    }

    function animate(ts) {
      if (!t0) t0 = ts;
      const elapsed = (ts - t0) % totalCycle;
      let acc = 0, idx = 0, local = 0;
      for (let i = 0; i < theorems.length; i++) {
        const d = sceneDur(theorems[i]);
        if (elapsed < acc + d) { idx = i; local = elapsed - acc; break; }
        acc += d;
      }
      const t = theorems[idx];
      drawBg();

      ctx.textAlign = "center";
      ctx.fillStyle = "#18226b"; ctx.font = "italic bold 68px Georgia, serif";
      ctx.fillText("Circle Theorems", 540, 250);
      ctx.strokeStyle = "#9e1c24"; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(115, 290); ctx.lineTo(965, 290); ctx.stroke();
      ctx.fillStyle = "#8f1d24"; ctx.font = "italic bold 44px 'Comic Sans MS', sans-serif";
      ctx.fillText("8 you must know", 540, 365);

      ctx.font = "900 64px 'Comic Sans MS', sans-serif";
      ctx.lineWidth = 14; ctx.strokeStyle = "#1a1a1a"; ctx.strokeText(t.badge, 540, 455);
      ctx.fillStyle = "#ffffff"; ctx.fillText(t.badge, 540, 455);

      ctx.fillStyle = "#9e1c24"; ctx.font = "italic bold 50px 'Comic Sans MS', sans-serif";
      ctx.fillText(t.stepTitle, 540, 670);

      const dotStart = 540 - (7 * 36) / 2;
      for (let i = 0; i < 8; i++) {
        ctx.beginPath(); ctx.arc(dotStart + i * 36, 735, i === idx ? 9 : 6, 0, Math.PI * 2);
        ctx.fillStyle = i <= idx ? "#8f1d24" : "rgba(143,29,36,0.25)"; ctx.fill();
      }

      const strokeSum = t.strokes.reduce((s, x) => s + x.duration, 0);
      if (local >= strokeSum) t.angles.forEach(drawAngle);

      let cursor = 0, pen = null;
      for (const s of t.strokes) {
        ctx.strokeStyle = s.color; ctx.lineWidth = s.width; ctx.lineCap = "round";
        if (local >= cursor + s.duration) {
          if (s.type === "arc") {
            ctx.beginPath(); ctx.arc(s.cx, s.cy, s.r, s.startAngle, s.endAngle); ctx.stroke();
            pen = { x: s.cx + s.r * Math.cos(s.endAngle), y: s.cy + s.r * Math.sin(s.endAngle) };
          } else {
            ctx.beginPath(); ctx.moveTo(s.x1, s.y1); ctx.lineTo(s.x2, s.y2); ctx.stroke();
            pen = { x: s.x2, y: s.y2 };
          }
        } else if (local > cursor) {
          const p = (local - cursor) / s.duration;
          if (s.type === "arc") {
            const a = s.startAngle + (s.endAngle - s.startAngle) * p;
            ctx.beginPath(); ctx.arc(s.cx, s.cy, s.r, s.startAngle, a); ctx.stroke();
            pen = { x: s.cx + s.r * Math.cos(a), y: s.cy + s.r * Math.sin(a) };
          } else {
            const x = s.x1 + (s.x2 - s.x1) * p, y = s.y1 + (s.y2 - s.y1) * p;
            ctx.beginPath(); ctx.moveTo(s.x1, s.y1); ctx.lineTo(x, y); ctx.stroke();
            pen = { x, y };
          }
          break;
        } else break;
        cursor += s.duration;
      }

      if (local >= strokeSum) {
        ctx.fillStyle = "#1e293b"; ctx.font = "bold 38px Georgia, serif";
        ctx.fillText(t.rule, 540, 1510);
      }

      if (pen) {
        ctx.save(); ctx.translate(pen.x, pen.y); ctx.rotate(-0.42);
        ctx.fillStyle = "#cbd5e1"; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(36, -13); ctx.lineTo(36, 13); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#111827"; ctx.fillRect(36, -15, 250, 30);
        ctx.fillStyle = "#e0a988"; ctx.beginPath(); ctx.roundRect(75, -32, 125, 24, 12); ctx.fill();
        ctx.beginPath(); ctx.roundRect(85, 8, 110, 26, 13); ctx.fill();
        ctx.restore();
      }

      requestAnimationFrame(animate);
    }
    requestAnimationFrame(animate);
  </script>
</body>
</html>`;

const SAMPLE_HTML = `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8" />
  <style>
    body { margin: 0; background: #d9d4c7; overflow: hidden; font-family: Georgia, serif; }
    canvas { width: 100vw; height: 100vh; display: block; }
  </style>
</head>
<body>
  <canvas id="c" width="1080" height="1920"></canvas>
  <script>
    const canvas = document.getElementById("c");
    const ctx = canvas.getContext("2d");
    let t0 = null;

    function drawPaper() {
      ctx.fillStyle = "#d9d4c7";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.strokeStyle = "rgba(85,92,105,0.25)";
      ctx.lineWidth = 3;
      for (let y = 140; y < canvas.height; y += 68) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(canvas.width, y); ctx.stroke();
      }
      ctx.strokeStyle = "rgba(185,55,65,0.45)";
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(115, 0); ctx.lineTo(115, canvas.height); ctx.stroke();
    }

    function frame(ts) {
      if (!t0) t0 = ts;
      const p = Math.min(((ts - t0) % 3200) / 2200, 1);
      drawPaper();

      ctx.textAlign = "center";
      ctx.fillStyle = "#18226b";
      ctx.font = "italic bold 66px Georgia, serif";
      ctx.fillText("Circle Theorems", 540, 250);

      ctx.strokeStyle = "#9e1c24";
      ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(115, 290); ctx.lineTo(965, 290); ctx.stroke();

      ctx.fillStyle = "#8f1d24";
      ctx.font = "italic bold 48px 'Comic Sans MS', sans-serif";
      ctx.fillText("1   Angle at the centre", 540, 560);

      const cx = 540, cy = 1120, r = 240;
      ctx.strokeStyle = "#141e61";
      ctx.lineWidth = 10;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(cx, cy, r, -Math.PI * 0.65, -Math.PI * 0.65 + Math.PI * 0.55 * p);
      ctx.stroke();

      const ang = -Math.PI * 0.65 + Math.PI * 0.55 * p;
      const px = cx + r * Math.cos(ang);
      const py = cy + r * Math.sin(ang);

      ctx.fillStyle = "#111827";
      ctx.beginPath(); ctx.arc(px, py, 10, 0, Math.PI * 2); ctx.fill();

      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  </script>
</body>
</html>`;

const RATIOS = [
  { ratio: "9:16", w: 1080, h: 1920, platform: "reels", label: "IG Reels / YT Shorts (9:16)" },
  { ratio: "4:5", w: 1080, h: 1350, platform: "portrait", label: "IG & FB Portrait (4:5)" },
  { ratio: "16:9", w: 1920, h: 1080, platform: "landscape", label: "YouTube & FB Landscape (16:9)" },
  { ratio: "1:1", w: 1080, h: 1080, platform: "square", label: "Square Feed (1:1)" }
];

const SAFE_ZONES = {
  reels: [
    { top: '0%',  left: '0%',  width: '100%', height: '12%', text: 'Top Status / Search Bar' },
    { top: '73%', left: '0%',  width: '80%',  height: '27%', text: 'Caption, Audio & Handle Zone' },
    { top: '45%', left: '82%', width: '18%',  height: '55%', text: 'Like / Share Icons' }
  ],
  portrait: [
    { top: '0%',  left: '0%', width: '100%', height: '7%',  text: 'Feed Header Margin' },
    { top: '90%', left: '0%', width: '100%', height: '10%', text: 'Feed Action Bar Margin' }
  ],
  landscape: [
    { top: '84%', left: '0%',  width: '100%', height: '16%', text: 'Player Scrubber & Controls' },
    { top: '76%', left: '78%', width: '22%',  height: '10%', text: 'Duration Badge' }
  ],
  square: [
    { top: '0%',  left: '0%', width: '100%', height: '6%', text: 'Top Crop Margin' },
    { top: '92%', left: '0%', width: '100%', height: '8%', text: 'Bottom Crop Margin' }
  ]
};

/* ==================== Helpers ==================== */
function $(sel) { return document.querySelector(sel); }
const $$ = function(sel) { return document.querySelectorAll(sel); };

/* ==================== State ==================== */
let currentRatio = { ratio: RATIOS[0].ratio, w: RATIOS[0].w, h: RATIOS[0].h, platform: RATIOS[0].platform, label: RATIOS[0].label };
let savedThumbs = [];
let isRecording = false;
let frameReady = false;
const domSnapshots = new Map();
/* ==================== Layout & Paper ==================== */
function frameCanvas() {
  try {
    const doc = $('#previewFrame').contentDocument;
    return (doc && doc.querySelector('canvas')) || null;
  } catch (err) { return null; }
}

function pageSize() {
  const c = frameCanvas();
  if (c && c.width > 0 && c.height > 0) return { w: c.width, h: c.height };
  return null;
}

/* Shared paper & layout — drives preview, PNG capture, and WEBM recording */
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

function bannerFraction() {
  const title = $('#thumbTitle').value.trim();
  const sub = $('#thumbSubtitle').value.trim();
  if (!title && !sub) return 0;
  return sub ? 0.125 : 0.085;
}

function contentRect(target) {
  const bannerH = Math.round(target.h * bannerFraction());
  return { x: 0, y: bannerH, w: target.w, h: Math.max(1, target.h - bannerH), bannerH };
}

function computeLayout(target) {
  const inner = pageSize();
  const fit = $('#fitMode').value === 'cover' ? 'cover' : 'contain';
  const area = contentRect(target);
  if (!inner) {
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

function paintPaper(ctx, w, h, layout) {
  ctx.save();
  ctx.fillStyle = PAPER.color;
  ctx.fillRect(0, 0, w, h);

  const step = PAPER.ruleStep * layout.scale;
  if (step > 1) {
    ctx.strokeStyle = PAPER.rule;
    ctx.lineWidth = Math.max(0.75, PAPER.ruleWidth * layout.scale);
    let y = layout.dy + PAPER.ruleStart * layout.scale;
    y -= Math.ceil(y / step) * step;
    for (; y <= h + step; y += step) {
      if (y < -step) continue;
      const py = Math.round(y) + 0.5;
      ctx.beginPath();
      ctx.moveTo(0, py);
      ctx.lineTo(w, py);
      ctx.stroke();
    }
  }

  const mx = layout.dx + PAPER.marginX * layout.scale;
  if (mx >= 0 && mx <= w) {
    ctx.strokeStyle = PAPER.margin;
    ctx.lineWidth = Math.max(0.75, PAPER.marginWidth * layout.scale);
    const px = Math.round(mx) + 0.5;
    ctx.beginPath();
    ctx.moveTo(px, 0);
    ctx.lineTo(px, h);
    ctx.stroke();
  }
  ctx.restore();
}

/* ==================== Adaptation ==================== */
function buildAdaptedDocument(rawHtml) {
  const fit = $('#fitMode').value === 'cover' ? 'cover' : 'contain';
  const clean = rawHtml.trim() || '<!DOCTYPE html><html><body style="background:transparent;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;font-family:sans-serif;">Paste HTML on the right to preview.</body></html>';

  const commonCss = 'html, body { width: 100% !important; height: 100% !important; margin: 0 !important; padding: 0 !important; overflow: hidden !important; background: transparent !important; } canvas, video { display: block !important; }';
  const containCss = 'body { position: relative !important; } canvas, video, svg { position: absolute !important; top: 50% !important; left: 50% !important; transform: translate(-50%, -50%) !important; width: auto !important; height: auto !important; margin: 0 !important; max-width: 100% !important; max-height: 100% !important; object-fit: contain !important; }';
  const coverCss = 'canvas, video, svg { width: 100% !important; height: 100% !important; max-width: none !important; max-height: none !important; object-fit: cover !important; }';

  const ratioStyle = '<style id="studio-ratio-adapter">' + commonCss + (fit === 'cover' ? coverCss : containCss) + '</style>';

  if (/<\/head>/i.test(clean)) {
    return clean.replace(/<\/head>/i, ratioStyle + '</head>');
  }
  return ratioStyle + clean;
}

/* ==================== Rendering ==================== */
function drawBanner(ctx, target) {
  const frac = bannerFraction();
  if (!frac) return;

  const titleText = $('#thumbTitle').value.trim();
  const subText = $('#thumbSubtitle').value.trim();
  const bannerH = Math.round(target.h * frac);
  const maxW = target.w - Math.round(target.w * 0.08);
  ctx.save();
  ctx.fillStyle = 'rgba(15,23,42,0.88)';
  ctx.fillRect(0, 0, target.w, bannerH);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (titleText && subText) {
    ctx.fillStyle = '#fff';
    let size = Math.max(10, Math.round(bannerH * 0.34));
    ctx.font = 'bold ' + size + 'px sans-serif';
    while (ctx.measureText(titleText).width > maxW && size > 10) size--;
    ctx.font = 'bold ' + size + 'px sans-serif';
    ctx.fillText(titleText, target.w / 2, bannerH * 0.36);

    ctx.fillStyle = '#93c5fd';
    size = Math.max(8, Math.round(bannerH * 0.22));
    ctx.font = '600 ' + size + 'px sans-serif';
    while (ctx.measureText(subText).width > maxW && size > 8) size--;
    ctx.font = '600 ' + size + 'px sans-serif';
    ctx.fillText(subText, target.w / 2, bannerH * 0.74);
  } else {
    const single = titleText || subText;
    ctx.fillStyle = '#fff';
    let size = Math.max(10, Math.round(bannerH * 0.42));
    ctx.font = 'bold ' + size + 'px sans-serif';
    while (ctx.measureText(single).width > maxW && size > 10) size--;
    ctx.font = 'bold ' + size + 'px sans-serif';
    ctx.fillText(single, target.w / 2, bannerH / 2);
  }
  ctx.restore();
}

function composeFrame(ctx, target, domImage) {
  const layout = computeLayout(target);
  const area = layout.area;
  paintPaper(ctx, target.w, target.h, layout);

  const canvas = frameCanvas();
  if (canvas && layout.hasCanvas) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(canvas, layout.dx, layout.dy, layout.dw, layout.dh);
  } else if (domImage) {
    ctx.drawImage(domImage, area.x, area.y, area.w, area.h);
  } else {
    ctx.save();
    ctx.fillStyle = 'rgba(15,23,42,0.85)';
    ctx.fillRect(area.x + Math.round(area.w * 0.06), area.y + Math.round((area.h - area.w * 0.14) / 2), area.w - Math.round(area.w * 0.12), Math.round(area.h * 0.14));
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold ' + Math.max(20, Math.round(area.w * 0.03)) + 'px sans-serif';
    ctx.fillText('No <canvas> in this page', area.x + area.w / 2, area.y + Math.round((area.h - area.w * 0.14) / 2) + Math.round(area.h * 0.14) * 0.34);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = Math.max(16, Math.round(area.w * 0.019)) + 'px sans-serif';
    ctx.fillText('Paste a canvas animation to export frames', area.x + area.w / 2, area.y + Math.round((area.h - area.w * 0.14) / 2) + Math.round(area.h * 0.14) * 0.68);
    ctx.restore();
  }
  drawBanner(ctx, target);
}

/* Synchronous canvas path for recording */
function drawFrameToExportCanvas(exportCanvas, target) {
  if (exportCanvas.width !== target.w || exportCanvas.height !== target.h) {
    exportCanvas.width = target.w; exportCanvas.height = target.h;
  }
  const ctx = exportCanvas.getContext('2d');
  composeFrame(ctx, target, null);
  return exportCanvas;
}

/* ==================== Export Canvas (async, with DOM snapshot) ==================== */
async function renderExportCanvas(exportCanvas, target) {
  if (exportCanvas.width !== target.w || exportCanvas.height !== target.h) {
    exportCanvas.width = target.w;
    exportCanvas.height = target.h;
  }
  const area = contentRect(target);
  const domImage = (!$('#htmlInput').value.trim() || frameCanvas()) ? null : await snapshotDom(area);
  const ctx = exportCanvas.getContext('2d');
  composeFrame(ctx, target, domImage);
  return exportCanvas;
}

function snapshotDom(area) {
  const key = area.w + 'x' + area.h;
  if (domSnapshots.has(key)) return Promise.resolve(domSnapshots.get(key));

  return new Promise(resolve => {
    let doc = null;
    try { doc = $('#previewFrame').contentDocument; } catch (err) { doc = null; }
    if (!doc || !doc.body) return resolve(null);

    const hasContent = doc.body.textContent.trim().length > 0
      || doc.body.querySelector('img, svg, canvas, video, picture, iframe, object, embed');
    if (!hasContent) return resolve(null);

    try {
      const clone = doc.body.cloneNode(true);
      clone.setAttribute('xmlns', 'http://www.w3.org/1999/xhtml');
      clone.style.width = area.w + 'px';
      clone.style.height = area.h + 'px';
      clone.style.margin = '0';
      clone.style.overflow = 'hidden';

      const styles = [];
      [...doc.querySelectorAll('style')].forEach(st => styles.push('<style type="text/css"><![CDATA[' + st.textContent + ']]></style>'));
      const markup = new XMLSerializer().serializeToString(clone);
      const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + area.w + '" height="' + area.h + '">' +
        '<foreignObject width="' + area.w + '" height="' + area.h + '">' + styles.join('') + markup + '</foreignObject></svg>';

      const img = new Image();
      img.onload = function() { domSnapshots.set(key, img); resolve(img); };
      img.onerror = function() { resolve(null); };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    } catch (err) { resolve(null); }
  });
}

/* ==================== Thumbnails ==================== */

async function captureThumbnailForRatio(ratioObj) {
  const snap = document.createElement('canvas');
  snap.width = ratioObj.w;
  snap.height = ratioObj.h;

  await waitForFrameReady();
  await renderExportCanvas(snap, ratioObj);

  let dataUrl;
  try {
    dataUrl = snap.toDataURL('image/png');
  } catch (err) {
    setStatus('Capture blocked: pasted page taints canvas with cross-origin images. Host assets locally.');
    return;
  }

  savedThumbs.unshift({
    id: Date.now() + Math.random(),
    dataUrl: dataUrl,
    label: ratioObj.ratio + ' (' + ratioObj.w + '×' + ratioObj.h + ')',
    ratioTag: ratioObj.ratio.replace(':', 'x')
  });
  renderThumbnails();
}

async function captureThumbnail() {
  const hadCanvas = !!frameCanvas();
  setStatus('Capturing ' + currentRatio.ratio + ' thumbnail…');
  await captureThumbnailForRatio(currentRatio);
  const base = hadCanvas
    ? 'Captured thumbnail at ' + currentRatio.ratio + ' (' + currentRatio.w + '×' + currentRatio.h + ')'
    : 'Captured ' + currentRatio.ratio + ' PNG as a static snapshot — this page has no <canvas>.';
  setStatus(base);
}

async function captureAllRatioThumbnails() {
  setStatus('Capturing thumbnails for all 4 ratios…');
  for (const r of [...RATIOS].reverse()) {
    await captureThumbnailForRatio(r);
  }
  setStatus('Captured thumbnails for all 4 ratios (9:16, 4:5, 16:9, 1:1).');
}

function renderThumbnails() {
  $('#thumbCount').innerHTML = savedThumbs.length + ' saved';
  $('#thumbStrip').innerHTML = '';
  for (let i = 0; i < savedThumbs.length; i++) {
    const item = savedThumbs[i];
    const card = document.createElement('div');
    card.className = 'thumb-card';
    const img = document.createElement('img');
    img.src = item.dataUrl;
    img.alt = 'Thumbnail ' + (i + 1);
    const meta = document.createElement('div');
    meta.className = 'meta';
    meta.innerHTML = '<span>' + item.label + '</span>';
    const btn = document.createElement('button');
    btn.innerHTML = 'Download .PNG';
    btn.addEventListener('click', function() {
      downloadThumb(item.dataUrl, 'thumbnail-' + item.ratioTag + '-' + (i + 1) + '.png');
    });
    card.appendChild(img);
    card.appendChild(meta);
    card.appendChild(btn);
    $('#thumbStrip').appendChild(card);
  }
}

function downloadThumb(dataUrl, filename) {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  a.click();
}

/* ==================== Video ==================== */
function bannerOverlapsSafeZone(target) {
  if (!$('#thumbTitle').value.trim() && !$('#thumbSubtitle').value.trim()) return false;
  const bannerH = target.h * (($('#thumbSubtitle').value.trim() ? 0.125 : 0.085));
  return (SAFE_ZONES[target.platform] || []).some(function(z) {
    const zTop = (parseFloat(z.top) / 100) * target.h;
    const zH = (parseFloat(z.height) / 100) * target.h;
    const zLeft = (parseFloat(z.left) / 100) * target.w;
    const zW = (parseFloat(z.width) / 100) * target.w;
    return zTop + zH > 0 && zTop < bannerH && zLeft < target.w && zLeft + zW > 0;
  });
}

async function recordStageVideo() {
  if (isRecording) return;

  const target = { ...currentRatio };
  const secs = Math.max(2, Math.min(180, parseInt($('#recordSeconds').value, 10) || 18));
  const exportCanvas = document.createElement('canvas');
  exportCanvas.width = target.w; exportCanvas.height = target.h;

  if (!exportCanvas.captureStream || typeof MediaRecorder === 'undefined') {
    setStatus('Browser MediaRecorder/captureStream not supported here.');
    return;
  }

  isRecording = true;
  $('#recBtn').disabled = true;
  setStatus('Preparing stage…');

  renderPreview();
  await waitForFrameReady();

  if (!frameCanvas()) {
    isRecording = false; $('#recBtn').disabled = false;
    setStatus('Video export needs a <canvas> in the pasted HTML. Use Capture Thumbnail (.PNG) for DOM/SVG pages.');
    return;
  }

  let recorder = null; let chunks = [];
  try {
    const stream = exportCanvas.captureStream(30);
    const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm';
    try { recorder = new MediaRecorder(stream, { mimeType: mime }); }
    catch (err) { recorder = new MediaRecorder(stream); }
  } catch (err) {
    isRecording = false; $('#recBtn').disabled = false;
    setStatus('Could not start recording: ' + err.message); return;
  }

  recorder.ondataavailable = function(ev) {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };
  recorder.onstop = function() {
    isRecording = false; $('#recBtn').disabled = false; $('#recTimer').textContent = '';
    const blob = new Blob(chunks, { type: 'video/webm' });
    const url = URL.createObjectURL(blob);
    var a = document.createElement('a'); a.href = url; a.download = 'video-' + target.ratio.replace(':','x') + '-' + secs + 's.webm'; a.click();
    setTimeout(function() { URL.revokeObjectURL(url); }, 1000);
    var crop = cropWarning(target);
    var ui = bannerOverlapsSafeZone(target) ? ' the title banner sits over the platform UI band.' : '';
    var notes = [crop ? crop + '.' : '', ui.trim()].filter(function(x) { return x; }).join(' Note: ');
    setStatus('Exported ' + target.label + ' video (' + secs + 's .webm).' + (notes ? ' Note: ' + notes : ''));
  };

  var startMs = performance.now(); var totalMs = secs * 1000;

  try { drawFrameToExportCanvas(exportCanvas, target); recorder.start(); }
  catch (err) { isRecording = false; $('#recBtn').disabled = false; setStatus('Could not record: ' + err.message); return; }

  function tick(now) {
    if (!isRecording) return;
    var elapsed = now - startMs;
    $('#recTimer').textContent = 'Recording: ' + Math.max(0, Math.ceil((totalMs - elapsed) / 1000)) + 's left';
    try { drawFrameToExportCanvas(exportCanvas, target); }
    catch (err) { recorder.stop(); return; }
    if (elapsed < totalMs) requestAnimationFrame(tick);
    else recorder.stop();
  }

  var startNote = cropWarning(target);
  var startUi = bannerOverlapsSafeZone(target) ? ' the title banner will sit over the platform UI band.' : '';
  var startNotes = [startNote ? startNote + '.' : '', startUi].filter(function(x) { return x; }).join(' Note: ');
  setStatus('Recording ' + target.label + '— ' + startNotes);
  requestAnimationFrame(tick);
}

/* ==================== Cropping Warning ==================== */
function cropWarning(target) {
  var inner = pageSize();
  if (!inner || $('#fitMode').value !== 'cover') return '';
  var area = contentRect(target);
  var scale = Math.max(area.w / inner.w, area.h / inner.h);
  var shownW = Math.min(inner.w, area.w / scale);
  var shownH = Math.min(inner.h, area.h / scale);
  var pctW = Math.round((1 - shownW / inner.w) * 100);
  var pctH = Math.round((1 - shownH / inner.h) * 100);
  var parts = [];
  if (pctH > 0) parts.push(pctH + '% of the height');
  if (pctW > 0) parts.push(pctW + '% of the width');
  return parts.length ? 'Fill Frame crops ' + parts.join(' and ') : '';
}

/* ==================== Frame Ready ==================== */
function waitForFrameReady(timeout) {
  timeout = timeout || 2500;
  return new Promise(function(resolve) {
    if (frameReady) return resolve(true);
    var settled = false;
    var done = function(ok) {
      if (settled) return;
      settled = true;
      resolve(ok);
    };
    $('#previewFrame').addEventListener('load', function() {
      requestAnimationFrame(function() { requestAnimationFrame(function() { done(true); }); });
    }, { once: true });
    setTimeout(function() { done(!!frameCanvas()); }, timeout);
  });
}

function layoutPreviewFrame() {
  var h = parseFloat($('#frameBox').style.height) || $('#frameBox').clientHeight || 440;
  var bannerH = Math.round(h * bannerFraction());
  $('#previewFrame').style.top = bannerH + 'px';
  $('#previewFrame').style.height = Math.max(1, h - bannerH) + 'px';
}

/* ==================== Overlay Banner ==================== */
function updateOverlayBadge() {
  var title = $('#thumbTitle').value.trim();
  var sub = $('#thumbSubtitle').value.trim();
  var h = Math.round(parseFloat($('#frameBox').style.height) || $('#frameBox').clientHeight || 440);

  if (!title && !sub) {
    $('#overlayBadge').style.display = 'none';
    $('#overlayBadge').style.height = '0px';
  } else {
    var bannerH = Math.round(h * (sub ? 0.125 : 0.085));
    $('#overlayBadge').style.display = 'flex';
    $('#overlayBadge').style.height = bannerH + 'px';
    $('#overlayTitle').innerHTML = title;
    $('#overlaySub').innerHTML = sub;
    $('#overlayTitle').style.display = title ? 'block' : 'none';
    $('#overlaySub').style.display = sub ? 'block' : 'none';

    if (title && sub) {
      $('#overlayTitle').style.fontSize = Math.max(9, Math.round(bannerH * 0.34)) + 'px';
      $('#overlaySub').style.fontSize = Math.max(8, Math.round(bannerH * 0.22)) + 'px';
    } else {
      $('#overlayTitle').style.fontSize = Math.max(10, Math.round(bannerH * 0.42)) + 'px';
    }
  }
  layoutPreviewFrame();
  paintPreviewBackdrop();
}


function paintPreviewBackdrop() {
  var box = document.getElementById('frameBox');
  var canvas = document.getElementById('frameBackdrop');
  if (!box || !canvas) return;
  var w = Math.round(parseFloat(box.style.width) || box.clientWidth);
  var h = Math.round(parseFloat(box.style.height) || box.clientHeight);
  if (!w || !h) return;
  var dpr = Math.min(window.devicePixelRatio || 1, 2);
  var bw = Math.round(w * dpr);
  var bh = Math.round(h * dpr);
  if (canvas.width !== bw || canvas.height !== bh) { canvas.width = bw; canvas.height = bh; }
  var ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  var layout = computeLayout({ w: w, h: h });
  paintPaper(ctx, w, h, layout);
}
/* ==================== Safe Zones ==================== */
function renderSafeZones() {
  $('#safeZoneLayer').innerHTML = '';
  if (!$('#safeZoneToggle').checked) return;

  var zones = SAFE_ZONES[currentRatio.platform] || [];
  for (var i = 0; i < zones.length; i++) {
    var z = zones[i];
    var div = document.createElement('div');
    div.className = 'sz-box';
    div.style.top = z.top; div.style.left = z.left;
    div.style.width = z.width; div.style.height = z.height;
    div.innerHTML = z.text;
    $('#safeZoneLayer').appendChild(div);
  }

  if (currentRatio.platform === 'reels') {
    var safeBox = document.createElement('div');
    safeBox.className = 'sz-safe-outline';
    safeBox.style.top = '12%'; safeBox.style.left = '4%';
    safeBox.style.width = '76%'; safeBox.style.height = '60%';
    $('#safeZoneLayer').appendChild(safeBox);
  }
}

/* ==================== Presets ==================== */
function loadPreset() {
  var choice = $('#presetSelect').value;
  if (choice === 'all8') { $('#htmlInput').value = ALL8_THEOREMS_HTML; }
  else if (choice === 'demo') { $('#htmlInput').value = SAMPLE_HTML; }
  else {
    $('#htmlInput').value = '<!DOCTYPE html><html><head><meta charset="UTF-8" /><style>body { margin: 0; background: #fff; display: grid; place-items: center; height: 100vh; font-family: sans-serif; }</style></head><body><h2>Your Custom Animation</h2><script>// Add your animation logic here</script></body></html>';
  }
  $('#charCount').innerHTML = $('#htmlInput').value.length + ' chars';
  renderPreview();
}

function clearEditor() {
  $('#htmlInput').value = '';
  $('#charCount').innerHTML = '0 chars';
  frameReady = false; domSnapshots.clear();
  $('#previewFrame').srcdoc = buildAdaptedDocument('');
  paintPreviewBackdrop();
  setStatus('Editor cleared.');
}

/* ==================== Ratio Selection ==================== */
function selectRatio(btn) {
  $$('.ratio-tab').forEach(function(el) { el.classList.remove('active'); });
  btn.classList.add('active');

  currentRatio = {
    ratio: btn.dataset.ratio,
    w: parseInt(btn.dataset.w, 10),
    h: parseInt(btn.dataset.h, 10),
    platform: btn.dataset.platform,
    label: btn.dataset.label
  };
  $('#activeSpec').innerHTML = currentRatio.label + ' • ' + currentRatio.w + '×' + currentRatio.h;
  fitFrameBox();
  renderSafeZones();
  setRenderStatus('Switched stage to ' + currentRatio.label);
}

function fitFrameBox() {
  var maxW = Math.max(240, $('#stageContainer').clientWidth - 36);
  var maxH = 440;
  var aspect = currentRatio.w / currentRatio.h;

  var boxW = maxW; var boxH = boxW / aspect;
  if (boxH > maxH) { boxH = maxH; boxW = boxH * aspect; }

  $('#frameBox').style.width = Math.round(boxW) + 'px';
  $('#frameBox').style.height = Math.round(boxH) + 'px';
  updateOverlayBadge();
}

function renderPreview() {
  fitFrameBox();
  renderSafeZones();
  frameReady = false; domSnapshots.clear();
  $('#previewFrame').srcdoc = buildAdaptedDocument($('#htmlInput').value);
  requestAnimationFrame(paintPreviewBackdrop);
  setRenderStatus('Rendered in ' + currentRatio.label);
}

/* ==================== Status ==================== */
function setStatus(msg) { $('#statusMsg').innerHTML = msg; }
function setRenderStatus(prefix) {
  var warn = cropWarning(currentRatio);
  $('#statusMsg').innerHTML = warn ? prefix + ' — ' + warn + '.' : prefix;
}

/* ==================== Clipboard / Adapted HTML ==================== */
function copyAdaptedHtml() {
  var adapted = buildAdaptedDocument($('#htmlInput').value);
  navigator.clipboard.writeText(adapted).then(
    function() { setStatus('Copied adapted HTML to clipboard.'); },
    function() { setStatus('Could not copy automatically; use Download Adapted .HTML instead.'); }
  );
}

function downloadAdaptedHtml() {
  var adapted = buildAdaptedDocument($('#htmlInput').value);
  var blob = new Blob([adapted], { type: 'text/html;charset=utf-8' });
  var url = URL.createObjectURL(blob);
  var a = document.createElement('a'); a.href = url; a.download = 'adapted-' + currentRatio.ratio.replace(':','x') + '.html'; a.click();
  setTimeout(function() { URL.revokeObjectURL(url); }, 1000);
  setStatus('Downloaded adapted-' + currentRatio.ratio.replace(':','x') + '.html');
}

/* ==================== Event Listeners ==================== */
$('#presetSelect').addEventListener('change', loadPreset);
$('#runBtn').addEventListener('click', renderPreview);
$('#copyBtn').addEventListener('click', copyAdaptedHtml);
$('#downloadHtmlBtn').addEventListener('click', downloadAdaptedHtml);
$('#clearBtn').addEventListener('click', clearEditor);
$('#thumbBtn').addEventListener('click', captureThumbnail);
$('#batchThumbBtn').addEventListener('click', captureAllRatioThumbnails);
$('#recBtn').addEventListener('click', recordStageVideo);
$('#clearThumbsBtn').addEventListener('click', function() {
  savedThumbs = []; renderThumbnails(); setStatus('Cleared saved thumbnails.');
});

$$('.ratio-tab').forEach(function(el) { el.addEventListener('click', function() { selectRatio(el); }); });

$('#frameBox').addEventListener('transitionend', paintPreviewBackdrop);

window.addEventListener('resize', function() {
  fitFrameBox();
  paintPreviewBackdrop();
});

/* (Landing toggle removed — mockup layout is the main view) */

/* ==================== 4. Frame ready & input listeners ==================== */
$('#previewFrame').addEventListener('load', function() {
  frameReady = true;
  paintPreviewBackdrop();
});

$('#htmlInput').addEventListener('input', function() {
  $('#charCount').innerHTML = $('#htmlInput').value.length + ' chars';
});

$('#thumbTitle').addEventListener('input', updateOverlayBadge);
$('#thumbSubtitle').addEventListener('input', updateOverlayBadge);
$('#fitMode').addEventListener('change', renderPreview);
$('#safeZoneToggle').addEventListener('change', renderSafeZones);

/* ==================== Init ==================== */
loadPreset();