/**
 * Live 60fps DPR-scaled HTML5 <canvas> preview renderers for the 3 challenge cards.
 * - Smooth idle motion + lively hover/focus energy boost
 * - ResizeObserver responsive sizing
 * - IntersectionObserver auto-pause when offscreen
 * - prefers-reduced-motion aware (renders crisp static hero frame)
 */

const TAU = Math.PI * 2;

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function hexToRgb(hex) {
  const clean = hex.replace("#", "");
  const n = parseInt(clean, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function lerpColor(hexA, hexB, t) {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  const r = Math.round(lerp(a.r, b.r, t));
  const g = Math.round(lerp(a.g, b.g, t));
  const bl = Math.round(lerp(a.b, b.b, t));
  return `rgb(${r}, ${g}, ${bl})`;
}

function rgba(hex, alpha) {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawFourPointStar(ctx, cx, cy, outerR, innerR) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4 - Math.PI / 2;
    const rad = i % 2 === 0 ? outerR : innerR;
    const x = cx + Math.cos(angle) * rad;
    const y = cy + Math.sin(angle) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

/* ============================================================================
   Card 2 (Middle): Spark to Screen: AI Short Film Challenge Canvas
   - Dark obsidian cinema stage
   - Glowing light-trail morphing 4 -> 3 -> 2 -> 1 -> 0 countdown frames
   - Animated 6-axis hexagon radar chart
   - Glowing UR rarity crest pulse
   ============================================================================ */

const DIGIT_STROKES = {
  4: [
    [0.65, 0.95],
    [0.65, 0.08],
    [0.12, 0.65],
    [0.88, 0.65],
  ],
  3: [
    [0.2, 0.14],
    [0.72, 0.1],
    [0.84, 0.28],
    [0.68, 0.48],
    [0.36, 0.5],
    [0.72, 0.54],
    [0.86, 0.74],
    [0.68, 0.92],
    [0.18, 0.88],
  ],
  2: [
    [0.18, 0.26],
    [0.42, 0.08],
    [0.76, 0.14],
    [0.84, 0.34],
    [0.6, 0.56],
    [0.16, 0.9],
    [0.86, 0.9],
  ],
  1: [
    [0.28, 0.24],
    [0.54, 0.08],
    [0.54, 0.9],
    [0.28, 0.9],
    [0.8, 0.9],
  ],
  0: [
    [0.5, 0.08],
    [0.8, 0.18],
    [0.86, 0.5],
    [0.78, 0.84],
    [0.5, 0.92],
    [0.22, 0.84],
    [0.14, 0.5],
    [0.2, 0.18],
    [0.5, 0.08],
  ],
};

function samplePolyline(points, count) {
  const segLengths = [];
  let total = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const dx = points[i + 1][0] - points[i][0];
    const dy = points[i + 1][1] - points[i][1];
    const len = Math.hypot(dx, dy);
    segLengths.push(len);
    total += len;
  }
  const out = [];
  for (let i = 0; i < count; i++) {
    const target = (i / (count - 1)) * total;
    let acc = 0;
    let segIdx = 0;
    while (
      segIdx < segLengths.length - 1 &&
      acc + segLengths[segIdx] < target
    ) {
      acc += segLengths[segIdx];
      segIdx++;
    }
    const segLen = segLengths[segIdx] || 1;
    const localT = clamp((target - acc) / segLen, 0, 1);
    const p0 = points[segIdx];
    const p1 = points[segIdx + 1];
    out.push([lerp(p0[0], p1[0], localT), lerp(p0[1], p1[1], localT)]);
  }
  return out;
}

const DIGIT_ORDER = [4, 3, 2, 1, 0];
const DIGIT_SAMPLES = Object.fromEntries(
  DIGIT_ORDER.map((d) => [d, samplePolyline(DIGIT_STROKES[d], 56)])
);

function createVideoRenderer() {
  let time = 1.6; // Start near crisp "3" / "4" hero view for reduced motion
  const trails = [];
  const radarProfiles = [
    [0.92, 0.88, 0.96, 0.9, 0.94, 0.91],
    [0.96, 0.93, 0.88, 0.95, 0.89, 0.96],
    [0.89, 0.96, 0.94, 0.91, 0.97, 0.92],
  ];

  return {
    update(dt, hoverEnergy) {
      const speed = lerp(1.0, 1.85, hoverEnergy);
      time += dt * speed;
    },
    draw(ctx, w, h, hoverEnergy, labels) {
      // Obsidian cinema background
      const bgGrad = ctx.createRadialGradient(
        w * 0.32,
        h * 0.46,
        w * 0.04,
        w * 0.36,
        h * 0.5,
        w * 0.8
      );
      bgGrad.addColorStop(0, "#151923");
      bgGrad.addColorStop(0.55, "#0a0d14");
      bgGrad.addColorStop(1, "#06080c");
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      // Subtle cinema stage warm glow
      const glowAlpha = lerp(0.14, 0.24, hoverEnergy);
      const stageGlow = ctx.createRadialGradient(
        w * 0.31,
        h * 0.45,
        2,
        w * 0.31,
        h * 0.45,
        w * 0.36
      );
      stageGlow.addColorStop(0, `rgba(229, 184, 75, ${glowAlpha})`);
      stageGlow.addColorStop(0.55, `rgba(184, 59, 40, ${glowAlpha * 0.55})`);
      stageGlow.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = stageGlow;
      ctx.fillRect(0, 0, w, h);

      // Cinema frame corner brackets (left viewport zone)
      const pad = Math.max(10, w * 0.032);
      const stageW = w * 0.56;
      const stageH = h - pad * 2 - 18;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
      ctx.lineWidth = 1;
      const cornerLen = 10;
      const fx = pad;
      const fy = pad;
      // Top-left
      ctx.beginPath();
      ctx.moveTo(fx, fy + cornerLen);
      ctx.lineTo(fx, fy);
      ctx.lineTo(fx + cornerLen, fy);
      // Top-right
      ctx.moveTo(fx + stageW - cornerLen, fy);
      ctx.lineTo(fx + stageW, fy);
      ctx.lineTo(fx + stageW, fy + cornerLen);
      // Bottom-left
      ctx.moveTo(fx, fy + stageH - cornerLen);
      ctx.lineTo(fx, fy + stageH);
      ctx.lineTo(fx + cornerLen, fy + stageH);
      // Bottom-right
      ctx.moveTo(fx + stageW - cornerLen, fy + stageH);
      ctx.lineTo(fx + stageW, fy + stageH);
      ctx.lineTo(fx + stageW, fy + stageH - cornerLen);
      ctx.stroke();

      // Countdown cycle: 4 -> 3 -> 2 -> 1 -> 0
      const beatDuration = 1.45;
      const cyclePos = (time / beatDuration) % DIGIT_ORDER.length;
      const idxA = Math.floor(cyclePos);
      const idxB = (idxA + 1) % DIGIT_ORDER.length;
      const localPhase = cyclePos - idxA;
      const morphT =
        localPhase > 0.62 ? easeInOutCubic((localPhase - 0.62) / 0.38) : 0;

      const cx = fx + stageW * 0.5;
      const cy = fy + stageH * 0.5;
      const ringR = Math.min(stageW, stageH) * 0.37;

      // Rotating aperture rings
      ctx.save();
      ctx.translate(cx, cy);
      ctx.strokeStyle = "rgba(247, 210, 115, 0.16)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, 0, ringR, 0, TAU);
      ctx.stroke();

      // Progress sweep arc
      ctx.strokeStyle = morphT > 0 ? "#e0523c" : "#f7d273";
      ctx.lineWidth = 2;
      ctx.beginPath();
      const startAng = -Math.PI / 2 + time * 0.45;
      ctx.arc(0, 0, ringR + 5, startAng, startAng + TAU * (1 - localPhase * 0.85));
      ctx.stroke();

      // Subtle dashed inner ring
      ctx.setLineDash([3, 6]);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.13)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, 0, ringR * 0.78, -time * 0.3, TAU - time * 0.3);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Morphing light-trail digit
      const ptsA = DIGIT_SAMPLES[DIGIT_ORDER[idxA]];
      const ptsB = DIGIT_SAMPLES[DIGIT_ORDER[idxB]];
      const digitW = ringR * 0.82;
      const digitH = ringR * 1.12;
      const dx0 = cx - digitW / 2;
      const dy0 = cy - digitH / 2;

      const morphed = ptsA.map((pA, i) => {
        const pB = ptsB[i];
        const swirl =
          Math.sin(morphT * Math.PI) *
          Math.sin(i * 0.35 + time * 5) *
          (ringR * 0.08);
        return [
          dx0 + lerp(pA[0], pB[0], morphT) * digitW + swirl,
          dy0 + lerp(pA[1], pB[1], morphT) * digitH,
        ];
      });

      // Record trail ghosts for luminous light-trail feel
      trails.unshift(morphed);
      if (trails.length > 7) trails.pop();

      for (let tIdx = trails.length - 1; tIdx >= 1; tIdx--) {
        const alpha = ((trails.length - tIdx) / trails.length) * 0.24;
        const pts = trails[tIdx];
        ctx.beginPath();
        for (let i = 0; i < pts.length; i++) {
          if (i === 0) ctx.moveTo(pts[i][0], pts[i][1]);
          else ctx.lineTo(pts[i][0], pts[i][1]);
        }
        ctx.strokeStyle = rgba(tIdx % 2 === 0 ? "#e0523c" : "#f7d273", alpha);
        ctx.lineWidth = 4.5 - tIdx * 0.4;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.stroke();
      }

      // Main glowing numeral stroke
      ctx.save();
      ctx.shadowColor = morphT > 0 ? "#e0523c" : "#f7d273";
      ctx.shadowBlur = lerp(14, 24, hoverEnergy);
      ctx.beginPath();
      for (let i = 0; i < morphed.length; i++) {
        if (i === 0) ctx.moveTo(morphed[i][0], morphed[i][1]);
        else ctx.lineTo(morphed[i][0], morphed[i][1]);
      }
      const strokeGrad = ctx.createLinearGradient(dx0, dy0, dx0 + digitW, dy0 + digitH);
      strokeGrad.addColorStop(0, "#fff4d2");
      strokeGrad.addColorStop(0.55, "#f7d273");
      strokeGrad.addColorStop(1, "#e0523c");
      ctx.strokeStyle = strokeGrad;
      ctx.lineWidth = 3.2;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.stroke();

      // Traveling comet spark along the numeral light trail
      const sparkIdx = Math.floor(((time * 32) % morphed.length + morphed.length) % morphed.length);
      const sparkPt = morphed[sparkIdx];
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(sparkPt[0], sparkPt[1], 3.1, 0, TAU);
      ctx.fill();
      ctx.restore();

      // Film timeline bar under countdown stage
      const barY = fy + stageH + 9;
      const barX = fx + 2;
      const barW = stageW - 4;
      const progress = clamp(cyclePos / DIGIT_ORDER.length, 0, 1);
      ctx.fillStyle = "rgba(255, 255, 255, 0.1)";
      drawRoundedRect(ctx, barX, barY, barW, 3.5, 2);
      ctx.fill();
      ctx.fillStyle = "#f7d273";
      drawRoundedRect(ctx, barX, barY, Math.max(6, barW * progress), 3.5, 2);
      ctx.fill();

      // Small timecode readout top-left of cinema stage
      const currentDigit = DIGIT_ORDER[idxA];
      const dec = Math.floor((1 - localPhase) * 9);
      ctx.font = '600 10px "JetBrains Mono", monospace';
      ctx.fillStyle = "rgba(244, 245, 247, 0.65)";
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(`00:0${currentDigit}.${dec}`, fx + 8, fy + 7);

      // Right HUD: Divider hairline
      const hudX = fx + stageW + 12;
      const hudW = w - hudX - pad;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(hudX - 6, pad);
      ctx.lineTo(hudX - 6, h - pad);
      ctx.stroke();

      // Right Top: Animated 6-axis Hexagon Radar Chart
      const radarCx = hudX + hudW * 0.5;
      const radarCy = pad + (h - pad * 2) * 0.34;
      const radarR = Math.min(hudW * 0.35, h * 0.22);

      // Concentric hex rings
      for (let ring = 1; ring <= 3; ring++) {
        const rr = (radarR * ring) / 3;
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const ang = (i * TAU) / 6 - Math.PI / 2;
          const rx = radarCx + Math.cos(ang) * rr;
          const ry = radarCy + Math.sin(ang) * rr;
          if (i === 0) ctx.moveTo(rx, ry);
          else ctx.lineTo(rx, ry);
        }
        ctx.closePath();
        ctx.strokeStyle =
          ring === 3
            ? "rgba(255, 255, 255, 0.16)"
            : "rgba(255, 255, 255, 0.07)";
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      // Axis spokes + localized labels
      const axisNames =
        Array.isArray(labels?.radarAxes) && labels.radarAxes.length === 6
          ? labels.radarAxes
          : ["Story", "Pace", "Light", "Craft", "Morph", "Unity"];

      ctx.font = '500 9px "Inter", "Noto Sans SC", sans-serif';
      ctx.fillStyle = "rgba(203, 213, 225, 0.72)";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      for (let i = 0; i < 6; i++) {
        const ang = (i * TAU) / 6 - Math.PI / 2;
        ctx.beginPath();
        ctx.moveTo(radarCx, radarCy);
        ctx.lineTo(
          radarCx + Math.cos(ang) * radarR,
          radarCy + Math.sin(ang) * radarR
        );
        ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
        ctx.stroke();

        const lx = radarCx + Math.cos(ang) * (radarR + 13);
        const ly = radarCy + Math.sin(ang) * (radarR + 11);
        ctx.fillText(axisNames[i], lx, ly);
      }

      // Animated data polygon
      const profPos = (time * 0.35) % radarProfiles.length;
      const pA = radarProfiles[Math.floor(profPos)];
      const pB = radarProfiles[(Math.floor(profPos) + 1) % radarProfiles.length];
      const pT = easeInOutCubic(profPos - Math.floor(profPos));

      ctx.beginPath();
      const polyPts = [];
      for (let i = 0; i < 6; i++) {
        const ang = (i * TAU) / 6 - Math.PI / 2;
        const breath = Math.sin(time * 2.2 + i * 1.1) * 0.035;
        const val = clamp(lerp(pA[i], pB[i], pT) + breath, 0.55, 0.99);
        const px = radarCx + Math.cos(ang) * radarR * val;
        const py = radarCy + Math.sin(ang) * radarR * val;
        polyPts.push([px, py]);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = rgba("#f7d273", lerp(0.2, 0.32, hoverEnergy));
      ctx.fill();
      ctx.strokeStyle = "#f7d273";
      ctx.lineWidth = 1.6;
      ctx.stroke();

      for (const [px, py] of polyPts) {
        ctx.fillStyle = "#fff7d6";
        ctx.beginPath();
        ctx.arc(px, py, 2.2, 0, TAU);
        ctx.fill();
      }

      // Right Bottom: Glowing UR Rarity Crest Pulse
      const crestCx = radarCx;
      const crestCy = h - pad - Math.max(26, h * 0.15);
      const crestR = Math.min(20, hudW * 0.16, h * 0.1);
      const pulse = (time * 0.85) % 1;

      // Radiating golden pulse ring
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const ang = (i * TAU) / 6 - Math.PI / 6;
        const pr = crestR * (1 + pulse * 0.65);
        const rx = crestCx + Math.cos(ang) * pr;
        const ry = crestCy + Math.sin(ang) * pr;
        if (i === 0) ctx.moveTo(rx, ry);
        else ctx.lineTo(rx, ry);
      }
      ctx.closePath();
      ctx.strokeStyle = rgba("#f7d273", (1 - pulse) * lerp(0.45, 0.72, hoverEnergy));
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Solid hexagonal UR crest
      ctx.save();
      ctx.shadowColor = "#e5b84b";
      ctx.shadowBlur = lerp(12, 22, hoverEnergy);
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const ang = (i * TAU) / 6 - Math.PI / 6;
        const rx = crestCx + Math.cos(ang) * crestR;
        const ry = crestCy + Math.sin(ang) * crestR;
        if (i === 0) ctx.moveTo(rx, ry);
        else ctx.lineTo(rx, ry);
      }
      ctx.closePath();
      const crestGrad = ctx.createLinearGradient(
        crestCx - crestR,
        crestCy - crestR,
        crestCx + crestR,
        crestCy + crestR
      );
      crestGrad.addColorStop(0, "#fff3c4");
      crestGrad.addColorStop(0.5, "#e5b84b");
      crestGrad.addColorStop(1, "#b83b28");
      ctx.fillStyle = "#141822";
      ctx.fill();
      ctx.strokeStyle = crestGrad;
      ctx.lineWidth = 2.2;
      ctx.stroke();

      ctx.font = '700 12px "JetBrains Mono", monospace';
      ctx.fillStyle = "#f7d273";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("UR", crestCx, crestCy + 0.5);
      ctx.restore();

      // Tiny UR label beneath crest
      const rarityCaption = labels?.rarityLabel || "UR";
      ctx.font = '600 9px "Inter", "Noto Sans SC", sans-serif';
      ctx.fillStyle = "rgba(247, 210, 115, 0.78)";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText(rarityCaption, crestCx, crestCy + crestR + 5);
    },
  };
}

/* ============================================================================
   Card 3 (Right): Dino Treasure Hunt: AI Grid Arena Canvas
   - Dark carbon mini grid with stone walls
   - Radiant Gold Player Dino & 4-tier colored NPCs (white/green/blue/red boss)
   - Coins (+1), gems (+5), glowing +15 meteor drop & floating score pops
   ============================================================================ */

function createDinoRenderer() {
  const COLS = 11;
  const ROWS = 7;

  // Symmetric arena walls (1 = wall, 0 = floor)
  const WALLS = new Set([
    "2,1",
    "2,2",
    "2,5",
    "5,2",
    "5,4",
    "8,1",
    "8,4",
    "8,5",
  ]);

  // Radiant Gold Player closed path (zero walls)
  const PLAYER_PATH = [
    [1, 3],
    [1, 4],
    [1, 5],
    [1, 6],
    [2, 6],
    [3, 6],
    [3, 5],
    [4, 5],
    [4, 4],
    [4, 3],
    [5, 3], // Meteor center tile!
    [6, 3],
    [6, 2],
    [6, 1],
    [7, 1],
    [7, 2],
    [7, 3],
    [7, 4],
    [7, 5],
    [6, 5],
    [6, 4],
    [5, 3],
    [4, 3],
    [4, 2],
    [4, 1],
    [3, 1],
    [3, 2],
    [3, 3],
    [2, 3],
  ];

  // 4-tier NPC rivals (white, green, blue, red boss)
  const NPCS = [
    {
      tier: "white",
      color: "#f1f5f9",
      speed: 1.55,
      offset: 0.2,
      path: [
        [0, 0],
        [1, 0],
        [2, 0],
        [3, 0],
        [3, 1],
        [3, 2],
        [3, 3],
        [2, 3],
        [1, 3],
        [0, 3],
        [0, 2],
        [0, 1],
      ],
    },
    {
      tier: "green",
      color: "#22c55e",
      speed: 1.85,
      offset: 2.1,
      path: [
        [9, 0],
        [10, 0],
        [10, 1],
        [10, 2],
        [10, 3],
        [9, 3],
        [9, 2],
        [9, 1],
      ],
    },
    {
      tier: "blue",
      color: "#3b82f6",
      speed: 2.05,
      offset: 4.5,
      path: [
        [4, 6],
        [5, 6],
        [6, 6],
        [7, 6],
        [8, 6],
        [9, 6],
        [9, 5],
        [9, 4],
        [9, 3],
        [7, 3],
        [7, 4],
        [7, 5],
        [6, 5],
        [5, 5],
        [4, 5],
      ],
    },
    {
      tier: "boss",
      color: "#ef4444",
      speed: 2.25,
      offset: 1.3,
      boss: true,
      path: [
        [5, 0],
        [6, 0],
        [7, 0],
        [7, 1],
        [7, 2],
        [6, 2],
        [6, 1],
        [5, 1],
        [4, 1],
        [4, 0],
      ],
    },
  ];

  const COINS = [
    { x: 1, y: 5, cooldown: 0 },
    { x: 3, y: 5, cooldown: 0 },
    { x: 6, y: 1, cooldown: 0 },
    { x: 7, y: 4, cooldown: 0 },
    { x: 3, y: 2, cooldown: 0 },
    { x: 9, y: 2, cooldown: 0 },
  ];

  const GEMS = [
    { x: 4, y: 4, cooldown: 0 },
    { x: 7, y: 2, cooldown: 0 },
    { x: 3, y: 6, cooldown: 0 },
  ];

  let time = 3.2;
  let playerPos = 9.3; // Close to meteor center for crisp static hero frame
  let score = 48;
  let meteorState = {
    x: 5,
    y: 3,
    phase: "landed", // falling | landed | cooldown
    timer: 0.9,
  };
  const popups = [
    { x: 5.0, y: 2.8, text: "+15", color: "#fb7185", life: 0.72, maxLife: 1.2 },
    { x: 4.1, y: 3.9, text: "+5", color: "#22d3ee", life: 0.45, maxLife: 1.0 },
  ];

  function samplePath(path, progress) {
    const len = path.length;
    const wrapped = ((progress % len) + len) % len;
    const i0 = Math.floor(wrapped);
    const i1 = (i0 + 1) % len;
    const t = easeInOutCubic(wrapped - i0);
    return {
      x: lerp(path[i0][0], path[i1][0], t),
      y: lerp(path[i0][1], path[i1][1], t),
      dx: path[i1][0] - path[i0][0],
    };
  }

  function spawnPopup(gx, gy, text, color) {
    popups.push({ x: gx, y: gy, text, color, life: 1.05, maxLife: 1.05 });
    if (popups.length > 8) popups.shift();
  }

  function drawDinoSprite(ctx, cx, cy, size, fill, isGold, isBoss, facingLeft) {
    ctx.save();
    ctx.translate(cx, cy);
    if (facingLeft) ctx.scale(-1, 1);

    if (isGold) {
      ctx.shadowColor = "#f6c324";
      ctx.shadowBlur = 12;
    } else if (isBoss) {
      ctx.shadowColor = "#ef4444";
      ctx.shadowBlur = 10;
    }

    const s = size * 0.44;
    ctx.fillStyle = fill;
    // Geometric pixel-crisp Dino silhouette
    ctx.beginPath();
    // Tail -> back -> head -> snout -> jaw -> belly -> legs
    ctx.moveTo(-s * 1.05, s * 0.35);
    ctx.lineTo(-s * 0.45, -s * 0.1);
    ctx.lineTo(-s * 0.15, -s * 0.85);
    ctx.lineTo(s * 0.72, -s * 0.85);
    ctx.lineTo(s * 0.92, -s * 0.42);
    ctx.lineTo(s * 0.45, -s * 0.25);
    ctx.lineTo(s * 0.55, s * 0.35);
    ctx.lineTo(s * 0.3, s * 0.9);
    ctx.lineTo(s * 0.05, s * 0.9);
    ctx.lineTo(s * 0.05, s * 0.5);
    ctx.lineTo(-s * 0.22, s * 0.5);
    ctx.lineTo(-s * 0.22, s * 0.9);
    ctx.lineTo(-s * 0.52, s * 0.9);
    ctx.lineTo(-s * 0.52, s * 0.42);
    ctx.closePath();
    ctx.fill();

    // Eye
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#090c10";
    ctx.beginPath();
    ctx.arc(s * 0.35, -s * 0.58, Math.max(1.3, s * 0.15), 0, TAU);
    ctx.fill();

    // Boss crown tick
    if (isBoss) {
      ctx.fillStyle = "#fbbf24";
      ctx.beginPath();
      ctx.moveTo(-s * 0.05, -s * 0.9);
      ctx.lineTo(s * 0.1, -s * 1.25);
      ctx.lineTo(s * 0.25, -s * 0.98);
      ctx.lineTo(s * 0.42, -s * 1.25);
      ctx.lineTo(s * 0.52, -s * 0.9);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }

  return {
    update(dt, hoverEnergy) {
      const speed = lerp(1.0, 1.8, hoverEnergy);
      const stepDt = dt * speed;
      time += stepDt;
      playerPos += stepDt * 2.45;

      const p = samplePath(PLAYER_PATH, playerPos);

      // Update collectible cooldowns & pickups
      for (const c of COINS) {
        if (c.cooldown > 0) {
          c.cooldown = Math.max(0, c.cooldown - stepDt);
        } else if (Math.hypot(p.x - c.x, p.y - c.y) < 0.45) {
          c.cooldown = 5.5;
          score += 1;
          spawnPopup(c.x, c.y, "+1", "#fbbf24");
        }
      }

      for (const g of GEMS) {
        if (g.cooldown > 0) {
          g.cooldown = Math.max(0, g.cooldown - stepDt);
        } else if (Math.hypot(p.x - g.x, p.y - g.y) < 0.45) {
          g.cooldown = 7.5;
          score += 5;
          spawnPopup(g.x, g.y, "+5", "#22d3ee");
        }
      }

      // Meteor cycle
      if (meteorState.phase === "cooldown") {
        meteorState.timer -= stepDt;
        if (meteorState.timer <= 0) {
          meteorState.phase = "falling";
          meteorState.timer = 0.75;
        }
      } else if (meteorState.phase === "falling") {
        meteorState.timer -= stepDt;
        if (meteorState.timer <= 0) {
          meteorState.phase = "landed";
          meteorState.timer = 0;
        }
      } else if (meteorState.phase === "landed") {
        meteorState.timer += stepDt;
        if (Math.hypot(p.x - meteorState.x, p.y - meteorState.y) < 0.46) {
          meteorState.phase = "cooldown";
          meteorState.timer = 2.8;
          score += 15;
          if (score > 999) score = 48;
          spawnPopup(meteorState.x, meteorState.y, "+15", "#fb7185");
        }
      }

      // Floating popups
      for (let i = popups.length - 1; i >= 0; i--) {
        popups[i].life -= stepDt;
        if (popups[i].life <= 0) popups.splice(i, 1);
      }
    },
    draw(ctx, w, h, hoverEnergy, labels) {
      // Deep carbon background
      ctx.fillStyle = "#090c10";
      ctx.fillRect(0, 0, w, h);

      const padX = Math.max(12, w * 0.045);
      const padTop = Math.max(24, h * 0.13);
      const padBottom = Math.max(10, h * 0.05);
      const availW = w - padX * 2;
      const availH = h - padTop - padBottom;
      const cell = Math.floor(Math.min(availW / COLS, availH / ROWS));
      const gridW = cell * COLS;
      const gridH = cell * ROWS;
      const ox = Math.floor((w - gridW) / 2);
      const oy = Math.floor(padTop + (availH - gridH) / 2);

      // Minimal top-bar telemetry inside arena
      const scoreLabel = labels?.scoreLabel || "PTS";
      ctx.font = '600 10px "JetBrains Mono", monospace';
      ctx.fillStyle = "#f6c324";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(`${scoreLabel} ${String(score).padStart(3, "0")}`, ox, padTop * 0.52);

      // Tiny 4-tier NPC legend dots top-right
      const tierColors = ["#f1f5f9", "#22c55e", "#3b82f6", "#ef4444"];
      for (let i = 0; i < tierColors.length; i++) {
        ctx.fillStyle = tierColors[i];
        ctx.beginPath();
        ctx.arc(ox + gridW - (3 - i) * 11 - 4, padTop * 0.52, 3, 0, TAU);
        ctx.fill();
      }

      // Grid floor & walls
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const x = ox + c * cell;
          const y = oy + r * cell;
          const isWall = WALLS.has(`${c},${r}`);
          if (isWall) {
            ctx.fillStyle = "#1d2738";
            drawRoundedRect(ctx, x + 1.5, y + 1.5, cell - 3, cell - 3, 4);
            ctx.fill();
            ctx.fillStyle = "#2d3c54";
            drawRoundedRect(ctx, x + 2.5, y + 2.5, cell - 5, Math.max(3, cell * 0.24), 2);
            ctx.fill();
          } else {
            ctx.fillStyle = (r + c) % 2 === 0 ? "#0f141d" : "#111722";
            drawRoundedRect(ctx, x + 1, y + 1, cell - 2, cell - 2, 3);
            ctx.fill();
          }
        }
      }

      // Coins (+1)
      for (const coin of COINS) {
        if (coin.cooldown > 0) continue;
        const cx = ox + (coin.x + 0.5) * cell;
        const cy = oy + (coin.y + 0.5) * cell;
        const spin = 0.65 + 0.35 * Math.abs(Math.cos(time * 3 + coin.x));
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(spin, 1);
        ctx.fillStyle = "#fbbf24";
        ctx.beginPath();
        ctx.arc(0, 0, cell * 0.2, 0, TAU);
        ctx.fill();
        ctx.fillStyle = "#fef3c7";
        ctx.beginPath();
        ctx.arc(-cell * 0.05, -cell * 0.05, cell * 0.07, 0, TAU);
        ctx.fill();
        ctx.restore();
      }

      // Gems (+5)
      for (const gem of GEMS) {
        if (gem.cooldown > 0) continue;
        const gx = ox + (gem.x + 0.5) * cell;
        const gy = oy + (gem.y + 0.5) * cell + Math.sin(time * 3.5 + gem.x) * 1.6;
        const r = cell * 0.25;
        ctx.save();
        ctx.shadowColor = "#22d3ee";
        ctx.shadowBlur = 8;
        ctx.fillStyle = "#22d3ee";
        ctx.beginPath();
        ctx.moveTo(gx, gy - r);
        ctx.lineTo(gx + r * 0.85, gy);
        ctx.lineTo(gx, gy + r);
        ctx.lineTo(gx - r * 0.85, gy);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#cffafe";
        ctx.beginPath();
        ctx.moveTo(gx, gy - r * 0.55);
        ctx.lineTo(gx + r * 0.35, gy - r * 0.1);
        ctx.lineTo(gx, gy + r * 0.15);
        ctx.lineTo(gx - r * 0.35, gy - r * 0.1);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Glowing +15 Meteor Drop
      const mx = ox + (meteorState.x + 0.5) * cell;
      const my = oy + (meteorState.y + 0.5) * cell;
      if (meteorState.phase === "falling") {
        const dropT = 1 - clamp(meteorState.timer / 0.75, 0, 1);
        const curX = lerp(mx + cell * 2.4, mx, easeOutCubic(dropT));
        const curY = lerp(my - cell * 3.2, my, easeOutCubic(dropT));

        // Target reticle on landing tile
        ctx.strokeStyle = rgba("#fb7185", 0.75);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(mx, my, cell * (0.45 - dropT * 0.15), 0, TAU);
        ctx.stroke();

        // Fireball trail
        const trailGrad = ctx.createLinearGradient(curX, curY, curX + 26, curY - 34);
        trailGrad.addColorStop(0, "rgba(251, 113, 133, 0.95)");
        trailGrad.addColorStop(0.5, "rgba(251, 191, 36, 0.5)");
        trailGrad.addColorStop(1, "rgba(251, 191, 36, 0)");
        ctx.strokeStyle = trailGrad;
        ctx.lineWidth = 4;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(curX, curY);
        ctx.lineTo(curX + 26, curY - 34);
        ctx.stroke();

        ctx.fillStyle = "#fff1f2";
        ctx.beginPath();
        ctx.arc(curX, curY, 4.2, 0, TAU);
        ctx.fill();
      } else if (meteorState.phase === "landed") {
        const pulse = (time * 1.4) % 1;
        // Shockwave ring
        ctx.strokeStyle = rgba("#fb7185", (1 - pulse) * 0.75);
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(mx, my, cell * (0.28 + pulse * 0.52), 0, TAU);
        ctx.stroke();

        // Glowing meteor crystal core
        ctx.save();
        ctx.shadowColor = "#f43f5e";
        ctx.shadowBlur = lerp(12, 20, hoverEnergy);
        ctx.fillStyle = "#fb7185";
        drawFourPointStar(ctx, mx, my, cell * 0.34, cell * 0.16);
        ctx.fill();
        ctx.fillStyle = "#ffe4e6";
        ctx.beginPath();
        ctx.arc(mx, my, cell * 0.11, 0, TAU);
        ctx.fill();
        ctx.restore();

        // Micro +15 tag
        ctx.font = '700 8px "JetBrains Mono", monospace';
        ctx.fillStyle = "#fda4af";
        ctx.textAlign = "center";
        ctx.textBaseline = "bottom";
        ctx.fillText("+15", mx, my - cell * 0.34);
      }

      // 4-tier colored NPCs
      for (const npc of NPCS) {
        const np = samplePath(npc.path, time * npc.speed + npc.offset);
        const nx = ox + (np.x + 0.5) * cell;
        const ny = oy + (np.y + 0.5) * cell;
        if (npc.boss) {
          ctx.strokeStyle = rgba("#ef4444", 0.4 + 0.25 * Math.sin(time * 5));
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(nx, ny, cell * 0.44, 0, TAU);
          ctx.stroke();
        }
        drawDinoSprite(ctx, nx, ny, cell * 0.88, npc.color, false, Boolean(npc.boss), np.dx < 0);
      }

      // Radiant Gold Player Dino
      const pl = samplePath(PLAYER_PATH, playerPos);
      const px = ox + (pl.x + 0.5) * cell;
      const py = oy + (pl.y + 0.5) * cell;

      // Golden aura ring
      const auraGrad = ctx.createRadialGradient(px, py, 2, px, py, cell * 0.72);
      auraGrad.addColorStop(0, rgba("#f6c324", lerp(0.32, 0.5, hoverEnergy)));
      auraGrad.addColorStop(1, "rgba(246, 195, 36, 0)");
      ctx.fillStyle = auraGrad;
      ctx.beginPath();
      ctx.arc(px, py, cell * 0.72, 0, TAU);
      ctx.fill();

      drawDinoSprite(ctx, px, py, cell * 0.96, "#f6c324", true, false, pl.dx < 0);

      // Floating score pops
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (const pop of popups) {
        const ratio = clamp(pop.life / pop.maxLife, 0, 1);
        const lift = (1 - ratio) * cell * 0.95;
        const fx = ox + (pop.x + 0.5) * cell;
        const fy = oy + (pop.y + 0.25) * cell - lift;
        ctx.fillStyle = rgba(pop.color, Math.min(1, ratio * 1.4));
        ctx.fillText(pop.text, fx, fy);
      }
    },
  };
}

/* ============================================================================
   Card 1 (Left): Precision Dispatch: AI Smart Routing Canvas
   - 4 colored ticket queues (VIP magenta, TECH cyan, BILL amber, GEN slate)
   - Center Gemini Dispatcher Core Hub flashing & morphing beam color on
     misclassified tickets
   - 6 workers (A1-A6) with floating +440 score popups
   ============================================================================ */

function createTicketRenderer() {
  const QUEUES = [
    { id: "VIP", color: "#ec4899", workers: [0, 1] },
    { id: "TECH", color: "#22d3ee", workers: [1, 2, 3] },
    { id: "BILL", color: "#f59e0b", workers: [3, 4] },
    { id: "GEN", color: "#94a3b8", workers: [4, 5] },
  ];

  const WORKER_COLORS = [
    "#ec4899",
    "#22d3ee",
    "#22d3ee",
    "#f59e0b",
    "#f59e0b",
    "#94a3b8",
  ];

  // Deterministic lively dispatch schedule (includes misclassified catches!)
  const SCRIPT = [
    { from: 0, trueCat: 0, worker: 0, misclassified: false, pts: "+380" },
    { from: 3, trueCat: 0, worker: 0, misclassified: true, pts: "+440" }, // GEN -> VIP caught!
    { from: 1, trueCat: 1, worker: 2, misclassified: false, pts: "+340" },
    { from: 2, trueCat: 1, worker: 1, misclassified: true, pts: "+440" }, // BILL -> TECH caught!
    { from: 2, trueCat: 2, worker: 4, misclassified: false, pts: "+320" },
    { from: 3, trueCat: 3, worker: 5, misclassified: false, pts: "+290" },
    { from: 1, trueCat: 0, worker: 0, misclassified: true, pts: "+440" }, // TECH -> VIP caught!
    { from: 2, trueCat: 2, worker: 3, misclassified: false, pts: "+360" },
  ];

  let time = 2.4;
  let spawnAcc = 0;
  let scriptIdx = 3;
  let hubFlash = 0.65;
  let hubFlashColor = "#ec4899";
  let reclassifyBanner = 0.7;

  const workerPulse = [0.6, 0, 0.3, 0, 0, 0];
  const packets = [
    // Pre-seeded packets so reduced-motion / initial frame already looks rich
    {
      from: 3,
      trueCat: 0,
      worker: 0,
      misclassified: true,
      pts: "+440",
      t: 0.68, // Mid-flight after color morph!
      triggeredHub: true,
    },
    {
      from: 1,
      trueCat: 1,
      worker: 2,
      misclassified: false,
      pts: "+340",
      t: 0.28,
      triggeredHub: false,
    },
  ];
  const scorePops = [
    { worker: 0, text: "+440", color: "#ec4899", life: 0.85, maxLife: 1.2 },
    { worker: 2, text: "+340", color: "#22d3ee", life: 0.55, maxLife: 1.2 },
  ];

  function quadPoint(x0, y0, cx, cy, x1, y1, t) {
    const u = 1 - t;
    return {
      x: u * u * x0 + 2 * u * t * cx + t * t * x1,
      y: u * u * y0 + 2 * u * t * cy + t * t * y1,
    };
  }

  return {
    update(dt, hoverEnergy) {
      const speed = lerp(1.0, 1.85, hoverEnergy);
      const stepDt = dt * speed;
      time += stepDt;
      spawnAcc += stepDt;

      hubFlash = Math.max(0, hubFlash - stepDt * 1.4);
      reclassifyBanner = Math.max(0, reclassifyBanner - stepDt * 0.72);
      for (let i = 0; i < workerPulse.length; i++) {
        workerPulse[i] = Math.max(0, workerPulse[i] - stepDt * 1.8);
      }

      if (spawnAcc >= 0.72) {
        spawnAcc = 0;
        const spec = SCRIPT[scriptIdx % SCRIPT.length];
        scriptIdx++;
        packets.push({
          ...spec,
          t: 0,
          triggeredHub: false,
        });
      }

      for (let i = packets.length - 1; i >= 0; i--) {
        const pk = packets[i];
        pk.t += stepDt * 0.56;

        if (!pk.triggeredHub && pk.t >= 0.48) {
          pk.triggeredHub = true;
          if (pk.misclassified) {
            hubFlash = 1.0;
            hubFlashColor = QUEUES[pk.trueCat].color;
            reclassifyBanner = 1.0;
          } else {
            hubFlash = Math.max(hubFlash, 0.35);
            hubFlashColor = QUEUES[pk.trueCat].color;
          }
        }

        if (pk.t >= 1) {
          workerPulse[pk.worker] = 1.0;
          scorePops.push({
            worker: pk.worker,
            text: pk.pts,
            color: pk.misclassified ? "#f7d273" : QUEUES[pk.trueCat].color,
            life: 1.15,
            maxLife: 1.15,
          });
          if (scorePops.length > 6) scorePops.shift();
          packets.splice(i, 1);
        }
      }

      for (let i = scorePops.length - 1; i >= 0; i--) {
        scorePops[i].life -= stepDt;
        if (scorePops[i].life <= 0) scorePops.splice(i, 1);
      }
    },
    draw(ctx, w, h, hoverEnergy, labels) {
      // Dark theater backdrop
      const bg = ctx.createRadialGradient(
        w * 0.48,
        h * 0.5,
        8,
        w * 0.48,
        h * 0.5,
        w * 0.75
      );
      bg.addColorStop(0, "#121b2c");
      bg.addColorStop(0.6, "#0a0f18");
      bg.addColorStop(1, "#070a10");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const leftX = w * 0.165;
      const hubX = w * 0.49;
      const hubY = h * 0.51;
      const rightX = w * 0.84;

      const queueYs = [0.22, 0.41, 0.6, 0.79].map((r) => h * r);
      const workerYs = [0.15, 0.29, 0.43, 0.57, 0.71, 0.85].map((r) => h * r);

      // Base routing guide curves (queues -> hub -> workers)
      ctx.lineWidth = 1;
      for (let q = 0; q < QUEUES.length; q++) {
        ctx.strokeStyle = rgba(QUEUES[q].color, 0.18);
        ctx.beginPath();
        ctx.moveTo(leftX + 18, queueYs[q]);
        ctx.quadraticCurveTo(
          lerp(leftX + 18, hubX, 0.55),
          queueYs[q],
          hubX,
          hubY
        );
        ctx.stroke();
      }
      for (let wi = 0; wi < 6; wi++) {
        ctx.strokeStyle = rgba(WORKER_COLORS[wi], 0.15);
        ctx.beginPath();
        ctx.moveTo(hubX, hubY);
        ctx.quadraticCurveTo(
          lerp(hubX, rightX - 18, 0.45),
          workerYs[wi],
          rightX - 18,
          workerYs[wi]
        );
        ctx.stroke();
      }

      // Active beam trails & moving ticket packets
      for (const pk of packets) {
        const fromColor = QUEUES[pk.from].color;
        const trueColor = QUEUES[pk.trueCat].color;

        if (pk.t < 0.5) {
          // Inbound: Queue -> Hub
          const segT = pk.t / 0.5;
          const x0 = leftX + 18;
          const y0 = queueYs[pk.from];
          const cpx = lerp(x0, hubX, 0.55);
          const pt = quadPoint(x0, y0, cpx, y0, hubX, hubY, segT);
          const tailT = Math.max(0, segT - 0.24);
          const tail = quadPoint(x0, y0, cpx, y0, hubX, hubY, tailT);

          const grad = ctx.createLinearGradient(tail.x, tail.y, pt.x, pt.y);
          grad.addColorStop(0, rgba(fromColor, 0));
          grad.addColorStop(1, fromColor);
          ctx.strokeStyle = grad;
          ctx.lineWidth = 2.6;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(tail.x, tail.y);
          ctx.lineTo(pt.x, pt.y);
          ctx.stroke();

          ctx.save();
          ctx.shadowColor = fromColor;
          ctx.shadowBlur = 10;
          ctx.fillStyle = fromColor;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pk.misclassified ? 4 : 3.2, 0, TAU);
          ctx.fill();
          // Subtle inner tell for misclassified ticket approaching hub
          if (pk.misclassified) {
            ctx.fillStyle = "#ffffff";
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, 1.5, 0, TAU);
            ctx.fill();
          }
          ctx.restore();
        } else {
          // Outbound: Hub -> Worker (morphing color if misclassified!)
          const segT = (pk.t - 0.5) / 0.5;
          const x1 = rightX - 18;
          const y1 = workerYs[pk.worker];
          const cpx = lerp(hubX, x1, 0.45);
          const pt = quadPoint(hubX, hubY, cpx, y1, x1, y1, segT);
          const tailT = Math.max(0, segT - 0.28);
          const tail = quadPoint(hubX, hubY, cpx, y1, x1, y1, tailT);

          const morphT = pk.misclassified ? clamp(segT * 2.2, 0, 1) : 1;
          const liveColor = pk.misclassified
            ? lerpColor(fromColor, trueColor, morphT)
            : trueColor;

          // Brighter morphed beam
          const grad = ctx.createLinearGradient(tail.x, tail.y, pt.x, pt.y);
          grad.addColorStop(0, rgba(pk.misclassified ? fromColor : trueColor, 0.05));
          grad.addColorStop(0.5, rgba(trueColor, 0.7));
          grad.addColorStop(1, liveColor);
          ctx.strokeStyle = grad;
          ctx.lineWidth = pk.misclassified ? 3.4 : 2.5;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(tail.x, tail.y);
          ctx.lineTo(pt.x, pt.y);
          ctx.stroke();

          ctx.save();
          ctx.shadowColor = trueColor;
          ctx.shadowBlur = pk.misclassified ? 14 : 9;
          ctx.fillStyle = liveColor;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pk.misclassified ? 4.3 : 3.3, 0, TAU);
          ctx.fill();
          ctx.restore();
        }
      }

      // Left Column: 4 Colored Ticket Queues
      for (let q = 0; q < QUEUES.length; q++) {
        const qInfo = QUEUES[q];
        const qy = queueYs[q];
        const boxW = Math.min(54, w * 0.16);
        const boxH = 22;
        const bx = leftX - boxW * 0.65;
        const by = qy - boxH / 2;

        ctx.fillStyle = "#111827";
        ctx.strokeStyle = rgba(qInfo.color, 0.55);
        ctx.lineWidth = 1.2;
        drawRoundedRect(ctx, bx, by, boxW, boxH, 5);
        ctx.fill();
        ctx.stroke();

        // Left category color bar
        ctx.fillStyle = qInfo.color;
        drawRoundedRect(ctx, bx + 3, by + 4, 3, boxH - 8, 1.5);
        ctx.fill();

        ctx.font = '700 9px "JetBrains Mono", monospace';
        ctx.fillStyle = "#e2e8f0";
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(qInfo.id, bx + 10, qy + 0.5);

        // Pulsing queue depth dot on right edge
        const dotPulse = 0.5 + 0.5 * Math.sin(time * 4 + q * 1.4);
        ctx.fillStyle = rgba(qInfo.color, 0.45 + dotPulse * 0.55);
        ctx.beginPath();
        ctx.arc(bx + boxW - 6, qy, 2.2, 0, TAU);
        ctx.fill();
      }

      // Center: Gemini Dispatcher Core Hub
      const hubR = Math.min(24, w * 0.072, h * 0.13);

      // Reclassification flash halo
      if (hubFlash > 0.02) {
        const flashR = hubR * (1.2 + (1 - hubFlash) * 1.15);
        ctx.strokeStyle = rgba(hubFlashColor, hubFlash * 0.85);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(hubX, hubY, flashR, 0, TAU);
        ctx.stroke();

        const radial = ctx.createRadialGradient(
          hubX,
          hubY,
          hubR * 0.3,
          hubX,
          hubY,
          hubR * 2.1
        );
        radial.addColorStop(0, rgba(hubFlashColor, hubFlash * 0.38));
        radial.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = radial;
        ctx.beginPath();
        ctx.arc(hubX, hubY, hubR * 2.1, 0, TAU);
        ctx.fill();
      }

      // Counter-rotating telemetry arcs
      ctx.save();
      ctx.translate(hubX, hubY);
      ctx.strokeStyle = rgba("#22d3ee", lerp(0.35, 0.62, hoverEnergy));
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, hubR + 5, time * 1.1, time * 1.1 + Math.PI * 1.3);
      ctx.stroke();

      ctx.strokeStyle = rgba(hubFlashColor, 0.5);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, hubR + 9, -time * 0.8, -time * 0.8 + Math.PI * 0.85);
      ctx.stroke();
      ctx.restore();

      // Core disc + Gemini 4-point star
      ctx.save();
      ctx.shadowColor = hubFlash > 0.25 ? hubFlashColor : "#22d3ee";
      ctx.shadowBlur = lerp(12, 24, Math.max(hoverEnergy, hubFlash));
      ctx.fillStyle = "#0e1523";
      ctx.strokeStyle = hubFlash > 0.35 ? "#ffffff" : "#22d3ee";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(hubX, hubY, hubR, 0, TAU);
      ctx.fill();
      ctx.stroke();

      const starGrad = ctx.createLinearGradient(
        hubX - 10,
        hubY - 10,
        hubX + 10,
        hubY + 10
      );
      starGrad.addColorStop(0, "#ffffff");
      starGrad.addColorStop(0.5, "#38bdf8");
      starGrad.addColorStop(1, hubFlashColor);
      ctx.fillStyle = starGrad;
      drawFourPointStar(ctx, hubX, hubY, hubR * 0.52, hubR * 0.18);
      ctx.fill();
      ctx.restore();

      // Core label below hub
      const hubCaption = labels?.hubLabel || "CORE";
      ctx.font = '600 9px "JetBrains Mono", monospace';
      ctx.fillStyle = "rgba(173, 184, 201, 0.78)";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText(hubCaption, hubX, hubY + hubR + 12);

      // Reclassification catch pill above hub
      if (reclassifyBanner > 0.05) {
        const badgeText = labels?.reclassifyLabel || "RECLASSIFIED";
        ctx.font = '600 9px "Inter", "Noto Sans SC", sans-serif';
        const tw = ctx.measureText(badgeText).width + 14;
        const bx = hubX - tw / 2;
        const by = hubY - hubR - 28;
        ctx.fillStyle = rgba(hubFlashColor, 0.2 * reclassifyBanner);
        ctx.strokeStyle = rgba(hubFlashColor, 0.75 * reclassifyBanner);
        ctx.lineWidth = 1;
        drawRoundedRect(ctx, bx, by, tw, 17, 8);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = rgba("#ffffff", Math.min(1, reclassifyBanner * 1.2));
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(badgeText, hubX, by + 8.5);
      }

      // Right Column: 6 Workers (A1-A6)
      for (let wi = 0; wi < 6; wi++) {
        const wy = workerYs[wi];
        const wColor = WORKER_COLORS[wi];
        const pulse = workerPulse[wi];
        const nodeW = 36;
        const nodeH = 18;
        const nx = rightX - nodeW / 2;
        const ny = wy - nodeH / 2;

        ctx.save();
        if (pulse > 0.05) {
          ctx.shadowColor = wColor;
          ctx.shadowBlur = 12 * pulse;
        }
        ctx.fillStyle = pulse > 0.1 ? rgba(wColor, 0.24 * pulse) : "#111827";
        ctx.strokeStyle = rgba(wColor, 0.45 + pulse * 0.55);
        ctx.lineWidth = 1.2;
        drawRoundedRect(ctx, nx, ny, nodeW, nodeH, 5);
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        ctx.font = '700 9.5px "JetBrains Mono", monospace';
        ctx.fillStyle = pulse > 0.3 ? "#ffffff" : "#cbd5e1";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(`A${wi + 1}`, rightX, wy + 0.5);
      }

      // Floating +440 score popups
      ctx.font = '700 10.5px "JetBrains Mono", monospace';
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      for (const pop of scorePops) {
        const ratio = clamp(pop.life / pop.maxLife, 0, 1);
        const lift = (1 - ratio) * 18;
        const wy = workerYs[pop.worker];
        ctx.fillStyle = rgba(pop.color, Math.min(1, ratio * 1.5));
        ctx.fillText(pop.text, rightX - 24, wy - lift - 2);
      }
    },
  };
}

/* ============================================================================
   Canvas Controller — DPR scaling, ResizeObserver, IntersectionObserver,
   hover boost, and prefers-reduced-motion compliance
   ============================================================================ */

export class CanvasStageManager {
  constructor() {
    this.stages = new Map();
    this.rafId = null;
    this.lastTs = 0;
    this.reducedMotionQuery = window.matchMedia
      ? window.matchMedia("(prefers-reduced-motion: reduce)")
      : null;
    this.reducedMotion = Boolean(this.reducedMotionQuery?.matches);

    if (this.reducedMotionQuery?.addEventListener) {
      this.reducedMotionQuery.addEventListener("change", (ev) => {
        this.reducedMotion = ev.matches;
        if (this.reducedMotion) {
          this.stop();
          this.renderStaticAll();
        } else {
          this.start();
        }
      });
    }

    this.resizeObserver =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver((entries) => {
            for (const entry of entries) {
              const stage = this.stages.get(entry.target);
              if (stage) {
                this._resizeStage(stage);
                if (this.reducedMotion) {
                  this._drawStage(stage);
                }
              }
            }
          })
        : null;

    this.intersectionObserver =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            (entries) => {
              for (const entry of entries) {
                const stage = this.stages.get(entry.target);
                if (stage) {
                  stage.visible = entry.isIntersecting;
                }
              }
            },
            { threshold: 0.05 }
          )
        : null;
  }

  mount(key, canvas, cardEl) {
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const renderer =
      key === "video"
        ? createVideoRenderer()
        : key === "dino"
        ? createDinoRenderer()
        : createTicketRenderer();

    const stage = {
      key,
      canvas,
      ctx,
      renderer,
      width: 320,
      height: 200,
      hovered: false,
      hoverEnergy: 0,
      visible: true,
      labels: {},
    };

    this.stages.set(canvas, stage);
    this._resizeStage(stage);

    if (this.resizeObserver) this.resizeObserver.observe(canvas);
    if (this.intersectionObserver) this.intersectionObserver.observe(canvas);

    if (cardEl) {
      const setHover = (state) => {
        stage.hovered = state;
        if (this.reducedMotion) {
          stage.hoverEnergy = state ? 0.5 : 0;
          this._drawStage(stage);
        }
      };
      cardEl.addEventListener("mouseenter", () => setHover(true));
      cardEl.addEventListener("mouseleave", () => setHover(false));
      cardEl.addEventListener("focusin", () => setHover(true));
      cardEl.addEventListener("focusout", () => setHover(false));
    }

    this._drawStage(stage);
  }

  setLabels(labelsByChallenge) {
    for (const stage of this.stages.values()) {
      stage.labels = labelsByChallenge?.[stage.key] || {};
      if (this.reducedMotion) {
        this._drawStage(stage);
      }
    }
  }

  _resizeStage(stage) {
    const rect = stage.canvas.getBoundingClientRect();
    const cssW = Math.max(220, Math.round(rect.width || 360));
    const cssH = Math.max(140, Math.round(rect.height || 225));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    stage.width = cssW;
    stage.height = cssH;
    stage.canvas.width = Math.round(cssW * dpr);
    stage.canvas.height = Math.round(cssH * dpr);
    stage.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  _drawStage(stage) {
    stage.renderer.draw(
      stage.ctx,
      stage.width,
      stage.height,
      stage.hoverEnergy,
      stage.labels
    );
  }

  renderStaticAll() {
    for (const stage of this.stages.values()) {
      this._drawStage(stage);
    }
  }

  start() {
    if (this.reducedMotion) {
      this.renderStaticAll();
      return;
    }
    if (this.rafId !== null) return;
    this.lastTs = performance.now();

    const tick = (now) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTs) / 1000));
      this.lastTs = now;

      for (const stage of this.stages.values()) {
        if (!stage.visible) continue;
        const targetEnergy = stage.hovered ? 1 : 0;
        stage.hoverEnergy += (targetEnergy - stage.hoverEnergy) * Math.min(1, dt * 6);
        stage.renderer.update(dt, stage.hoverEnergy);
        this._drawStage(stage);
      }

      this.rafId = window.requestAnimationFrame(tick);
    };

    this.rafId = window.requestAnimationFrame(tick);
  }

  stop() {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }
}
