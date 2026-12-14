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
