import { hatPlacement, placePhoto } from "./faceGeometry";

/**
 * "Santa Me" photo styles, drawn with canvas on the device.
 *
 * A photo becomes a "subject": the person cut out of their background (MediaPipe mask),
 * resized to a working resolution. Each style then grades the subject, drops it into a
 * scene and adds a shaded Santa hat on the forehead.
 *
 * Effects avoid ctx.filter (missing in Safari on iPhone): grading is a pixel loop and
 * blur comes from scaling down and back up.
 */
export const CARD = { W: 1080, H: 1350 };
const WORK_EYE_DIST = 175; // subjects are stored at about the biggest size any style draws them

// ---------- helpers ----------

export function makeCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

function copyCanvas(src) {
  const c = makeCanvas(src.width, src.height);
  c.getContext("2d").drawImage(src, 0, 0);
  return c;
}

function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (v) => (v < 0 ? 0 : v > 255 ? 255 : v);
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

function editPixels(canvas, fn) {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  fn(img.data);
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/** Cheap blur: shrink, then let the browser smooth it back up. */
function blurred(src, factor) {
  const small = makeCanvas(src.width / factor, src.height / factor);
  const s = small.getContext("2d");
  s.imageSmoothingQuality = "high";
  s.drawImage(src, 0, 0, small.width, small.height);
  return small;
}

/** The subject's shape filled with one colour (for glows and shadows). */
function silhouette(subject, color, factor = 12) {
  const small = blurred(subject, factor);
  const ctx = small.getContext("2d");
  ctx.globalCompositeOperation = "source-in";
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, small.width, small.height);
  return small;
}

let grainTile = null;
function grain(ctx, amount, w = CARD.W, h = CARD.H) {
  if (!grainTile) {
    grainTile = makeCanvas(256, 256);
    editPixels(grainTile, (d) => {
      const r = rng(99);
      for (let i = 0; i < d.length; i += 4) {
        const v = 128 + (r() - 0.5) * 255;
        d[i] = d[i + 1] = d[i + 2] = v;
        d[i + 3] = 255;
      }
    });
  }
  ctx.save();
  ctx.globalAlpha = amount;
  ctx.globalCompositeOperation = "overlay";
  ctx.fillStyle = ctx.createPattern(grainTile, "repeat");
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

function vignette(ctx, strength = 0.5, w = CARD.W, h = CARD.H) {
  const g = ctx.createRadialGradient(w / 2, h * 0.45, Math.min(w, h) * 0.35, w / 2, h * 0.45, Math.max(w, h) * 0.8);
  g.addColorStop(0, "rgba(0,0,0,0)");
  g.addColorStop(1, `rgba(0,0,0,${strength})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

function bokeh(ctx, seed, { colors, count = 30, minR = 14, maxR = 80, area = [0, 0, CARD.W, CARD.H], alpha = 0.4 }) {
  const r = rng(seed);
  for (let i = 0; i < count; i++) {
    const rad = minR + r() * (maxR - minR);
    const x = area[0] + r() * (area[2] - area[0]);
    const y = area[1] + r() * (area[3] - area[1]);
    const [cr, cg, cb] = hex(colors[i % colors.length]);
    const a = alpha * (0.4 + r() * 0.6);
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, `rgba(${cr},${cg},${cb},${a})`);
    g.addColorStop(0.7, `rgba(${cr},${cg},${cb},${a * 0.8})`);
    g.addColorStop(1, `rgba(${cr},${cg},${cb},0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }
}

function snowfall(ctx, seed, { count = 120, minR = 1.5, maxR = 7, alpha = 0.9, area = [0, 0, CARD.W, CARD.H] }) {
  const r = rng(seed);
  for (let i = 0; i < count; i++) {
    const rad = minR + r() ** 2 * (maxR - minR);
    const x = area[0] + r() * (area[2] - area[0]);
    const y = area[1] + r() * (area[3] - area[1]);
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, `rgba(255,255,255,${alpha})`);
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Text with even letter spacing (canvas letterSpacing isn't everywhere yet). */
function spaced(ctx, text, x, y, spacing, align = "center") {
  const chars = [...text];
  const widths = chars.map((c) => ctx.measureText(c).width);
  const total = widths.reduce((a, b) => a + b, 0) + spacing * (chars.length - 1);
  let cx = align === "center" ? x - total / 2 : align === "right" ? x - total : x;
  const prev = ctx.textAlign;
  ctx.textAlign = "left";
  chars.forEach((c, i) => {
    ctx.fillText(c, cx, y);
    cx += widths[i] + spacing;
  });
  ctx.textAlign = prev;
}

function christmasYear() {
  const d = new Date();
  return d.getMonth() === 0 ? d.getFullYear() - 1 : d.getFullYear();
}

const SERIF = "Fraunces, Georgia, serif";
const SANS = '"Plus Jakarta Sans", system-ui, sans-serif';
const SCRIPT = '"Great Vibes", "Snell Roundhand", cursive';

// ---------- grading ----------

function tone(canvas, { exposure = 1, contrast = 1, saturation = 1, balance = [1, 1, 1], lift = 0 }) {
  return editPixels(canvas, (d) => {
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] === 0) continue;
      let r = d[i] * exposure + lift, g = d[i + 1] * exposure + lift, b = d[i + 2] * exposure + lift;
      r = (r - 128) * contrast + 128;
      g = (g - 128) * contrast + 128;
      b = (b - 128) * contrast + 128;
      const l = 0.299 * r + 0.587 * g + 0.114 * b;
      d[i] = clamp((l + (r - l) * saturation) * balance[0]);
      d[i + 1] = clamp((l + (g - l) * saturation) * balance[1]);
      d[i + 2] = clamp((l + (b - l) * saturation) * balance[2]);
    }
  });
}

/** Maps brightness onto a two-colour ramp (vintage print). */
function duotone(canvas, dark, light, contrast = 1.1) {
  const [dr, dg, db] = hex(dark);
  const [lr, lg, lb] = hex(light);
  return editPixels(canvas, (d) => {
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] === 0) continue;
      let t = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
      t = Math.min(1, Math.max(0, (t - 0.5) * contrast + 0.5));
      d[i] = dr + (lr - dr) * t;
      d[i + 1] = dg + (lg - dg) * t;
      d[i + 2] = db + (lb - db) * t;
    }
  });
}

/** Three flat tones, screen-print style (pop art). */
function posterize3(canvas, [c0, c1, c2]) {
  const cols = [hex(c0), hex(c1), hex(c2)];
  return editPixels(canvas, (d) => {
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] === 0) continue;
      const l = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      const c = cols[l < 85 ? 0 : l < 165 ? 1 : 2];
      d[i] = c[0];
      d[i + 1] = c[1];
      d[i + 2] = c[2];
    }
  });
}

// ---------- subject ----------

/**
 * Cuts the person out once per photo, at a working size.
 * Without a mask the photo is softened into an oval portrait instead.
 */
/**
 * Where a person can plausibly be, given their face: a head oval plus shoulders widening
 * downwards. Multiplying the cut-out by this drops stray background the model mistook
 * for the person (door frames, lamps) without touching the person.
 */
function personZone(w, h, f) {
  const k = 8;
  const zone = makeCanvas(w / k, h / k);
  const z = zone.getContext("2d");
  const d = f.dist / k;
  const x = f.mid.x / k;
  const y = f.mid.y / k;
  z.fillStyle = "#000";
  z.save();
  z.translate(x, y);
  z.rotate(f.angle);
  z.beginPath();
  z.ellipse(0, -0.3 * d, 1.8 * d, 2.3 * d, 0, 0, Math.PI * 2);
  z.fill();
  z.restore();
  z.beginPath();
  z.moveTo(x - 1.5 * d, y + 1.2 * d);
  z.lineTo(x + 1.5 * d, y + 1.2 * d);
  z.lineTo(x + 4.4 * d, y + 4.2 * d);
  z.lineTo(x + 5.5 * d, h / k + 1);
  z.lineTo(x - 5.5 * d, h / k + 1);
  z.lineTo(x - 4.4 * d, y + 4.2 * d);
  z.closePath();
  z.fill();
  return blurred(zone, 1.5);
}

export function prepareSubject(photo, mask, frame, { faceFound = true } = {}) {
  const k = Math.min(1, WORK_EYE_DIST / frame.dist);
  const w = Math.round(photo.width * k);
  const h = Math.round(photo.height * k);
  const c = makeCanvas(w, h);
  const ctx = c.getContext("2d");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(photo, 0, 0, w, h);
  const f = { mid: { x: frame.mid.x * k, y: frame.mid.y * k }, dist: frame.dist * k, angle: frame.angle };

  ctx.globalCompositeOperation = "destination-in";
  if (mask) {
    ctx.drawImage(mask, 0, 0, w, h);
    if (faceFound) ctx.drawImage(personZone(w, h, f), 0, 0, w, h);
  } else {
    const g = ctx.createRadialGradient(f.mid.x, f.mid.y + f.dist * 0.8, f.dist * 1.6, f.mid.x, f.mid.y + f.dist * 0.8, f.dist * 3.4);
    g.addColorStop(0, "#000");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
  // Soften where the photo itself ends, so a cropped shoulder doesn't leave a hard line.
  ctx.globalCompositeOperation = "destination-out";
  const edges = [
    [0, h, 0, h * 0.9],
    [0, 0, w * 0.05, 0],
    [w, 0, w * 0.95, 0],
  ];
  for (const [x0, y0, x1, y1] of edges) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, "rgba(0,0,0,1)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
  return { canvas: c, frame: f, hasMask: Boolean(mask) };
}

/** Draws a graded copy of the subject; returns its placement for hats etc. */
function drawSubject(ctx, subject, grade, at) {
  const img = grade ? grade(copyCanvas(subject.canvas)) : subject.canvas;
  const p = placePhoto(subject.frame, img.width, img.height, at);
  if (at.glow) {
    const glow = silhouette(img, at.glow, 14);
    ctx.save();
    ctx.globalAlpha = at.glowAlpha ?? 0.55;
    const grow = 1.06;
    ctx.drawImage(glow, p.dx - (p.dw * (grow - 1)) / 2, p.dy - (p.dh * (grow - 1)) / 2, p.dw * grow, p.dh * grow);
    ctx.restore();
  }
  if (at.shadow) {
    ctx.save();
    ctx.globalAlpha = at.shadow;
    ctx.drawImage(silhouette(img, "#000", 10), p.dx + 18, p.dy + 26, p.dw, p.dh);
    ctx.restore();
  }
  ctx.drawImage(img, p.dx, p.dy, p.dw, p.dh);
  return p;
}

/** Where the hat goes on the card for a subject drawn at placement p. */
function hatFor(subject, p) {
  const h = hatPlacement(subject.frame);
  return { x: p.dx + h.x * p.scale, y: p.dy + h.y * p.scale, width: h.width * p.scale, angle: h.angle };
}

// ---------- the Santa hat ----------

const RED = ["#e8414d", "#b51422", "#5e0710"];
const IVORY = ["#ffffff", "#ece6dc", "#cbc1b3"];

export function drawSantaHat(ctx, { x, y, width: w, angle }, { red = RED, fur = IVORY, side = 1, seed = 4, castShadow = true } = {}) {
  const r = rng(seed);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(side, 1);
  ctx.lineCap = "round";

  // Soft shadow the brim casts on the forehead (drawn off-canvas, only the shadow lands).
  if (castShadow) {
    ctx.save();
    ctx.shadowColor = "rgba(20,0,0,0.45)";
    ctx.shadowBlur = w * 0.06;
    ctx.shadowOffsetY = 10000 + w * 0.05;
    ctx.fillStyle = "#000";
    ctx.beginPath();
    ctx.ellipse(0, -10000 + w * 0.03, w * 0.5, w * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Cone, flopping over to one side.
  const cone = new Path2D();
  cone.moveTo(-0.46 * w, -0.02 * w);
  cone.bezierCurveTo(-0.45 * w, -0.5 * w, -0.04 * w, -0.88 * w, 0.38 * w, -0.78 * w);
  cone.bezierCurveTo(0.6 * w, -0.72 * w, 0.75 * w, -0.5 * w, 0.73 * w, -0.3 * w);
  cone.bezierCurveTo(0.64 * w, -0.43 * w, 0.5 * w, -0.52 * w, 0.31 * w, -0.53 * w);
  cone.bezierCurveTo(0.41 * w, -0.36 * w, 0.46 * w, -0.2 * w, 0.46 * w, -0.02 * w);
  cone.closePath();
  const body = ctx.createLinearGradient(-0.45 * w, -0.75 * w, 0.5 * w, 0);
  body.addColorStop(0, red[0]);
  body.addColorStop(0.55, red[1]);
  body.addColorStop(1, red[2]);
  ctx.fillStyle = body;
  ctx.fill(cone);

  ctx.save();
  ctx.clip(cone);
  const hi = ctx.createRadialGradient(-0.2 * w, -0.45 * w, 0, -0.2 * w, -0.45 * w, 0.45 * w);
  hi.addColorStop(0, "rgba(255,190,190,0.32)");
  hi.addColorStop(1, "rgba(255,190,190,0)");
  ctx.fillStyle = hi;
  ctx.fillRect(-w, -w, 2 * w, 2 * w);
  // fabric folds: soft dark creases built from a few widening strokes
  for (const [x0, y0, cx1, cy1, x1, y1] of [
    [0.02, -0.04, 0.0, -0.3, 0.22, -0.62],
    [-0.22, -0.04, -0.24, -0.32, -0.05, -0.66],
    [0.3, -0.06, 0.36, -0.3, 0.5, -0.62],
  ]) {
    for (let k = 4; k >= 1; k--) {
      ctx.strokeStyle = `rgba(45,0,6,${0.07})`;
      ctx.lineWidth = w * 0.022 * k;
      ctx.beginPath();
      ctx.moveTo(x0 * w, y0 * w);
      ctx.quadraticCurveTo(cx1 * w, cy1 * w, x1 * w, y1 * w);
      ctx.stroke();
    }
  }
  const rim = ctx.createLinearGradient(0.15 * w, 0, 0.5 * w, 0);
  rim.addColorStop(0, "rgba(0,0,0,0)");
  rim.addColorStop(1, "rgba(0,0,0,0.28)");
  ctx.fillStyle = rim;
  ctx.fillRect(-w, -w, 2 * w, 2 * w);
  ctx.restore();

  // Fur: a base, then many short strokes so the edge reads as fluffy, not flat.
  const furPatch = (cx, cy, rx, ry, count, radial) => {
    const base = ctx.createLinearGradient(0, cy - ry, 0, cy + ry);
    base.addColorStop(0, fur[0]);
    base.addColorStop(0.6, fur[1]);
    base.addColorStop(1, fur[2]);
    ctx.fillStyle = base;
    ctx.beginPath();
    if (radial) ctx.arc(cx, cy, rx, 0, Math.PI * 2);
    else ctx.roundRect(cx - rx, cy - ry, rx * 2, ry * 2, ry);
    ctx.fill();
    for (let i = 0; i < count; i++) {
      let px, py, dir;
      if (radial) {
        const a = r() * Math.PI * 2;
        const d = Math.sqrt(r()) * rx * 1.02;
        px = cx + Math.cos(a) * d;
        py = cy + Math.sin(a) * d;
        dir = a + (r() - 0.5) * 0.9;
      } else {
        px = cx + (r() * 2 - 1) * (rx + ry * 0.15);
        py = cy + (r() * 2 - 1) * ry * 1.05;
        const edge = Math.abs(px - cx) - (rx - ry);
        if (edge > 0 && edge ** 2 + (py - cy) ** 2 > (ry * 1.08) ** 2) continue;
        dir = -Math.PI / 2 + (r() - 0.5) * 1.8 + (py > cy ? Math.PI : 0) * (r() < 0.35 ? 1 : 0);
      }
      const depth = radial ? (py - (cy - rx)) / (2 * rx) : (py - (cy - ry)) / (2 * ry);
      const c = Math.round(255 - depth * 55 - r() * 35);
      const len = w * (0.012 + r() * 0.022);
      ctx.strokeStyle = `rgba(${c},${c - 3},${c - 9},${0.55 + r() * 0.4})`;
      ctx.lineWidth = w * (0.004 + r() * 0.004);
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + Math.cos(dir) * len, py + Math.sin(dir) * len);
      ctx.stroke();
    }
  };
  ctx.save();
  ctx.shadowColor = "rgba(40,10,10,0.35)";
  ctx.shadowBlur = w * 0.03;
  ctx.shadowOffsetY = w * 0.012;
  furPatch(0.73 * w, -0.28 * w, 0.105 * w, 0.105 * w, Math.round(w * 1.4), true);
  ctx.restore();
  furPatch(0, 0, 0.52 * w, 0.115 * w, Math.round(w * 3.6), false);
  ctx.restore();
}

// ---------- the styles ----------

function bottomFade(ctx, from, alpha, color = "0,0,0") {
  const g = ctx.createLinearGradient(0, from, 0, CARD.H);
  g.addColorStop(0, `rgba(${color},0)`);
  g.addColorStop(1, `rgba(${color},${alpha})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, from, CARD.W, CARD.H - from);
}

export const STYLES = [
  {
    id: "studio",
    name: "Santa Studio",
    swatch: ["#7a1420", "#d9ae62"],
    draw(ctx, s) {
      const bg = ctx.createRadialGradient(540, 480, 40, 540, 560, 900);
      bg.addColorStop(0, "#8a1b27");
      bg.addColorStop(0.55, "#43080f");
      bg.addColorStop(1, "#160307");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, CARD.W, CARD.H);
      bokeh(ctx, 3, { colors: ["#f6d38b", "#ffb36b", "#fff1d0"], count: 34, minR: 18, maxR: 85, area: [0, 0, CARD.W, 900], alpha: 0.38 });
      const p = drawSubject(ctx, s, (c) => tone(c, { exposure: 1.05, contrast: 1.08, saturation: 1.06, balance: [1.05, 1, 0.94] }), {
        x: 540, y: 600, eyeDist: 150, minBottom: CARD.H, glow: "#f3c776", glowAlpha: 0.45,
      });
      drawSantaHat(ctx, hatFor(s, p));
      bottomFade(ctx, 930, 0.8);
      ctx.textAlign = "center";
      ctx.fillStyle = "#fff8ec";
      ctx.font = `italic 600 96px ${SERIF}`;
      ctx.fillText("Merry Christmas", 540, 1210);
      ctx.fillStyle = "#e6c27a";
      ctx.font = `700 26px ${SANS}`;
      spaced(ctx, `SECRET SANTA · ${christmasYear()}`, 540, 1262, 9);
      grain(ctx, 0.07);
      vignette(ctx, 0.35);
    },
  },
  {
    id: "cover",
    name: "Magazine Cover",
    swatch: ["#c3172e", "#fff8ec"],
    draw(ctx, s) {
      const bg = ctx.createRadialGradient(540, 620, 50, 540, 680, 950);
      bg.addColorStop(0, "#d8243a");
      bg.addColorStop(1, "#8e0b1d");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, CARD.W, CARD.H);
      ctx.fillStyle = "#fff8ec";
      ctx.font = `800 64px ${SANS}`;
      ctx.textAlign = "center";
      ctx.font = `700 24px ${SANS}`;
      spaced(ctx, "THE SECRET SANTA ISSUE", 540, 78, 8);
      ctx.font = `800 330px ${SERIF}`;
      ctx.fillText("NOËL", 540, 380);
      const p = drawSubject(ctx, s, (c) => tone(c, { exposure: 1.05, contrast: 1.16, saturation: 1.12, balance: [1.03, 1, 0.97] }), {
        x: 540, y: 650, eyeDist: 165, minBottom: CARD.H, shadow: 0.35,
      });
      drawSantaHat(ctx, hatFor(s, p));
      ctx.save();
      ctx.shadowColor = "rgba(0,0,0,0.45)";
      ctx.shadowBlur = 14;
      ctx.textAlign = "left";
      const line = (y, head, sub) => {
        ctx.fillStyle = "#ffd37a";
        ctx.font = `800 30px ${SANS}`;
        ctx.fillText(head, 60, y);
        ctx.fillStyle = "#fff8ec";
        ctx.font = `500 24px ${SANS}`;
        sub.forEach((t, i) => ctx.fillText(t, 60, y + 34 + i * 30));
      };
      line(560, "GIFTS THAT WOW", ["under ₹500, really"]);
      line(720, "KEEP THE SECRET", ["(yes, even from", "your work bestie)"]);
      ctx.fillStyle = "#fff8ec";
      ctx.font = `700 92px ${SERIF}`;
      ctx.fillText("Secret Santa", 60, 1190);
      ctx.fillStyle = "#ffd37a";
      ctx.font = `italic 500 62px ${SERIF}`;
      ctx.fillText("of the year", 64, 1262);
      ctx.restore();
      // barcode
      ctx.fillStyle = "#fff8ec";
      ctx.fillRect(850, 1180, 170, 110);
      const r = rng(8);
      ctx.fillStyle = "#111";
      for (let x = 862; x < 1008; x += 3 + Math.floor(r() * 4)) ctx.fillRect(x, 1192, 1 + Math.floor(r() * 3), 70);
      ctx.font = `700 15px ${SANS}`;
      ctx.textAlign = "center";
      ctx.fillText(`DEC ${christmasYear()}`, 935, 1280);
      grain(ctx, 0.06);
    },
  },
  {
    id: "night",
    name: "Snowy Night",
    swatch: ["#13264a", "#ffffff"],
    draw(ctx, s) {
      const bg = ctx.createLinearGradient(0, 0, 0, CARD.H);
      bg.addColorStop(0, "#081227");
      bg.addColorStop(1, "#1d3a63");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, CARD.W, CARD.H);
      const moon = ctx.createRadialGradient(880, 180, 10, 880, 180, 260);
      moon.addColorStop(0, "rgba(255,246,220,0.9)");
      moon.addColorStop(0.18, "rgba(255,246,220,0.55)");
      moon.addColorStop(1, "rgba(255,246,220,0)");
      ctx.fillStyle = moon;
      ctx.fillRect(0, 0, CARD.W, 600);
      bokeh(ctx, 12, { colors: ["#ffd27a", "#ffeab8"], count: 40, minR: 8, maxR: 28, area: [0, 760, CARD.W, 1150], alpha: 0.5 });
      snowfall(ctx, 4, { count: 140, maxR: 4, alpha: 0.65 });
      const p = drawSubject(ctx, s, (c) => tone(c, { exposure: 1.04, contrast: 1.07, saturation: 0.98, balance: [0.98, 1, 1.06] }), {
        x: 540, y: 610, eyeDist: 148, minBottom: CARD.H, glow: "#ffd9a0", glowAlpha: 0.4,
      });
      drawSantaHat(ctx, hatFor(s, p), { seed: 9 });
      snowfall(ctx, 21, { count: 26, minR: 8, maxR: 22, alpha: 0.75 });
      bottomFade(ctx, 980, 0.75, "6,14,32");
      ctx.textAlign = "center";
      ctx.fillStyle = "#ffffff";
      ctx.font = `italic 600 90px ${SERIF}`;
      ctx.fillText("Let it snow", 540, 1210);
      ctx.fillStyle = "#bcd2f0";
      ctx.font = `700 26px ${SANS}`;
      spaced(ctx, `SECRET SANTA · ${christmasYear()}`, 540, 1262, 9);
      grain(ctx, 0.06);
      vignette(ctx, 0.4);
    },
  },
  {
    id: "vintage",
    name: "Vintage Card",
    swatch: ["#f2e7d2", "#1d3a2b"],
    draw(ctx, s) {
      ctx.fillStyle = "#f2e7d2";
      ctx.fillRect(0, 0, CARD.W, CARD.H);
      // double gold rule
      ctx.strokeStyle = "#b08a3e";
      ctx.lineWidth = 3;
      ctx.strokeRect(42, 42, CARD.W - 84, CARD.H - 84);
      ctx.lineWidth = 1.5;
      ctx.strokeRect(56, 56, CARD.W - 112, CARD.H - 112);
      // arched window
      const arch = new Path2D();
      arch.moveTo(180, 1000);
      arch.lineTo(180, 520);
      arch.arc(540, 520, 360, Math.PI, 0);
      arch.lineTo(900, 1000);
      arch.closePath();
      ctx.fillStyle = "#1d3a2b";
      ctx.fill(arch);
      ctx.save();
      ctx.clip(arch);
      const glow = ctx.createRadialGradient(540, 480, 20, 540, 560, 520);
      glow.addColorStop(0, "rgba(242,231,210,0.28)");
      glow.addColorStop(1, "rgba(242,231,210,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, CARD.W, CARD.H);
      const p = drawSubject(ctx, s, (c) => duotone(c, "#10231a", "#f6ead2", 1.15), { x: 540, y: 600, eyeDist: 132, minBottom: 1010 });
      ctx.restore();
      ctx.strokeStyle = "#b08a3e";
      ctx.lineWidth = 6;
      ctx.stroke(arch);
      drawSantaHat(ctx, hatFor(s, p), { red: ["#c13a3a", "#93212a", "#4e0d12"], fur: ["#fbf3e3", "#e8dcc4", "#c9b896"], seed: 12 });
      // holly at the arch's feet
      const holly = (x, y, flip) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(flip, 1);
        for (const [a, len] of [[-0.5, 70], [-1.3, 62], [0.25, 58]]) {
          ctx.save();
          ctx.rotate(a);
          ctx.fillStyle = "#2d5a3e";
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.quadraticCurveTo(len * 0.5, -22, len, 0);
          ctx.quadraticCurveTo(len * 0.5, 22, 0, 0);
          ctx.fill();
          ctx.restore();
        }
        for (const [bx, by] of [[0, 0], [14, 8], [-6, 14]]) {
          ctx.fillStyle = "#b3262e";
          ctx.beginPath();
          ctx.arc(bx, by, 11, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      };
      holly(200, 1000, 1);
      holly(880, 1000, -1);
      ctx.textAlign = "center";
      ctx.fillStyle = "#a07c34";
      ctx.font = `110px ${SCRIPT}`;
      ctx.fillText("Season's Greetings", 540, 1150);
      ctx.fillStyle = "#1d3a2b";
      ctx.font = `700 24px ${SANS}`;
      spaced(ctx, `FROM THE NORTH POLE · ${christmasYear()}`, 540, 1225, 8);
      grain(ctx, 0.1);
    },
  },
  {
    id: "glam",
    name: "Black & Gold",
    swatch: ["#0b0b0b", "#d9ae62"],
    draw(ctx, s) {
      const bg = ctx.createRadialGradient(540, 560, 30, 540, 620, 900);
      bg.addColorStop(0, "#2a2216");
      bg.addColorStop(1, "#050505");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, CARD.W, CARD.H);
      const gold = ctx.createLinearGradient(0, 300, 0, 900);
      gold.addColorStop(0, "#f7dc95");
      gold.addColorStop(0.5, "#c59a45");
      gold.addColorStop(1, "#8b6420");
      ctx.strokeStyle = gold;
      ctx.lineWidth = 3;
      ctx.textAlign = "center";
      ctx.font = `800 400px ${SERIF}`;
      ctx.strokeText(String(christmasYear()), 540, 820);
      const p = drawSubject(ctx, s, (c) => tone(c, { exposure: 1.06, contrast: 1.22, saturation: 0.08, balance: [1.05, 1.01, 0.92] }), {
        x: 540, y: 620, eyeDist: 150, minBottom: CARD.H, glow: "#e8c06a", glowAlpha: 0.5,
      });
      drawSantaHat(ctx, hatFor(s, p), { red: ["#d23140", "#94101d", "#45040b"], fur: ["#fffaf0", "#efe3c8", "#cdb98e"], seed: 17 });
      // gold confetti
      const r = rng(31);
      for (let i = 0; i < 70; i++) {
        const x = r() * CARD.W;
        const y = r() * CARD.H * 0.75;
        if (Math.abs(x - 540) < 230 && y > 300) continue; // keep it off the face
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(r() * Math.PI);
        ctx.fillStyle = gold;
        ctx.globalAlpha = 0.5 + r() * 0.5;
        if (r() < 0.5) ctx.fillRect(-6, -2.5, 12 + r() * 10, 5);
        else {
          ctx.beginPath();
          ctx.arc(0, 0, 3 + r() * 4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      bottomFade(ctx, 980, 0.85);
      ctx.fillStyle = gold;
      ctx.font = `600 30px ${SANS}`;
      spaced(ctx, "MERRY & BRIGHT", 540, 110, 16);
      ctx.font = `110px ${SCRIPT}`;
      ctx.fillText("Secret Santa", 540, 1230);
      grain(ctx, 0.08);
    },
  },
  {
    id: "globe",
    name: "Snow Globe",
    swatch: ["#1b1030", "#9cc3ff"],
    draw(ctx, s) {
      const bg = ctx.createLinearGradient(0, 0, 0, CARD.H);
      bg.addColorStop(0, "#1e1236");
      bg.addColorStop(1, "#06040d");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, CARD.W, CARD.H);
      bokeh(ctx, 40, { colors: ["#f6d38b", "#ff9fb2", "#9cc3ff"], count: 26, minR: 10, maxR: 50, alpha: 0.3 });
      const cx = 540, cy = 545, R = 395;
      // base (behind the glass's lower edge)
      const base = new Path2D();
      base.moveTo(cx - 330, cy + R - 70);
      base.lineTo(cx + 330, cy + R - 70);
      base.lineTo(cx + 380, cy + R + 170);
      base.quadraticCurveTo(cx, cy + R + 215, cx - 380, cy + R + 170);
      base.closePath();
      const wood = ctx.createLinearGradient(cx - 380, 0, cx + 380, 0);
      wood.addColorStop(0, "#3b2212");
      wood.addColorStop(0.45, "#7a4a28");
      wood.addColorStop(1, "#2e190c");
      ctx.fillStyle = wood;
      ctx.fill(base);
      // inside the globe
      const globe = new Path2D();
      globe.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.save();
      ctx.clip(globe);
      const inside = ctx.createRadialGradient(cx, cy - 80, 40, cx, cy, R);
      inside.addColorStop(0, "#3a5a8c");
      inside.addColorStop(1, "#141f3a");
      ctx.fillStyle = inside;
      ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
      const p = drawSubject(ctx, s, (c) => tone(c, { exposure: 1.06, contrast: 1.05, saturation: 1.05, balance: [1.04, 1, 0.96] }), {
        x: cx, y: cy - 10, eyeDist: 118, minBottom: cy + R,
      });
      drawSantaHat(ctx, hatFor(s, p), { seed: 6 });
      const mound = ctx.createLinearGradient(0, cy + R - 140, 0, cy + R);
      mound.addColorStop(0, "#ffffff");
      mound.addColorStop(1, "#c9d6ea");
      ctx.fillStyle = mound;
      ctx.beginPath();
      ctx.ellipse(cx, cy + R - 20, R * 1.05, 120, 0, Math.PI, 0);
      ctx.fill();
      snowfall(ctx, 77, { count: 160, minR: 2, maxR: 9, alpha: 0.95, area: [cx - R, cy - R, cx + R, cy + R] });
      // glass: darker rim, bright reflection
      const rim = ctx.createRadialGradient(cx, cy, R * 0.75, cx, cy, R);
      rim.addColorStop(0, "rgba(255,255,255,0)");
      rim.addColorStop(1, "rgba(190,215,255,0.35)");
      ctx.fillStyle = rim;
      ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
      ctx.restore();
      ctx.strokeStyle = "rgba(220,235,255,0.55)";
      ctx.lineWidth = 4;
      ctx.stroke(globe);
      ctx.strokeStyle = "rgba(255,255,255,0.55)";
      ctx.lineWidth = 16;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(cx, cy, R - 40, Math.PI * 1.08, Math.PI * 1.38);
      ctx.stroke();
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(cx, cy, R - 40, Math.PI * 1.44, Math.PI * 1.5);
      ctx.stroke();
      // brass plaque
      const plate = ctx.createLinearGradient(0, cy + R + 50, 0, cy + R + 140);
      plate.addColorStop(0, "#f2d488");
      plate.addColorStop(1, "#a9792a");
      ctx.fillStyle = plate;
      ctx.beginPath();
      ctx.roundRect(cx - 190, cy + R + 55, 380, 82, 14);
      ctx.fill();
      ctx.fillStyle = "#3b2610";
      ctx.textAlign = "center";
      ctx.font = `700 30px ${SANS}`;
      spaced(ctx, "SECRET SANTA", cx, cy + R + 98, 6);
      ctx.font = `600 18px ${SANS}`;
      spaced(ctx, String(christmasYear()), cx, cy + R + 124, 6);
      grain(ctx, 0.06);
    },
  },
  {
    id: "pop",
    name: "Pop Art",
    swatch: ["#e63946", "#ffd166"],
    draw(ctx, s) {
      const panels = [
        { bg: "#e63946", tones: ["#1b1b1b", "#f4a261", "#ffd166"] },
        { bg: "#2a9d8f", tones: ["#0b2e2a", "#e76f51", "#f1faee"] },
        { bg: "#ffd166", tones: ["#3a0ca3", "#f72585", "#ffe5ec"] },
        { bg: "#264653", tones: ["#111111", "#e9c46a", "#fefae0"] },
      ];
      ctx.fillStyle = "#fffdf7";
      ctx.fillRect(0, 0, CARD.W, CARD.H);
      const gap = 14, pw = (CARD.W - gap * 3) / 2, ph = (CARD.H - gap * 3) / 2;
      panels.forEach((panel, i) => {
        const x0 = gap + (i % 2) * (pw + gap);
        const y0 = gap + Math.floor(i / 2) * (ph + gap);
        ctx.save();
        ctx.beginPath();
        ctx.rect(x0, y0, pw, ph);
        ctx.clip();
        ctx.fillStyle = panel.bg;
        ctx.fillRect(x0, y0, pw, ph);
        ctx.fillStyle = "rgba(255,255,255,0.16)";
        for (let y = y0; y < y0 + ph; y += 18) for (let x = x0 + ((y - y0) / 18) % 2 * 9; x < x0 + pw; x += 18) {
          ctx.beginPath();
          ctx.arc(x, y, 4, 0, Math.PI * 2);
          ctx.fill();
        }
        const p = drawSubject(ctx, s, (c) => posterize3(tone(c, { contrast: 1.2 }), panel.tones), {
          x: x0 + pw / 2, y: y0 + ph * 0.47, eyeDist: 78, minBottom: y0 + ph,
        });
        drawSantaHat(ctx, hatFor(s, p), { castShadow: false, seed: 20 + i });
        ctx.restore();
      });
      // centre sticker
      ctx.save();
      ctx.translate(540, 675);
      ctx.rotate(-0.12);
      ctx.fillStyle = "#fffdf7";
      ctx.beginPath();
      ctx.arc(0, 0, 112, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#e63946";
      ctx.beginPath();
      ctx.arc(0, 0, 98, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fffdf7";
      ctx.textAlign = "center";
      ctx.font = `800 44px ${SANS}`;
      ctx.fillText("HO HO", 0, -4);
      ctx.fillText("HO!", 0, 42);
      ctx.restore();
    },
  },
];

/** Renders one style to a new card-sized canvas. */
export function renderStyle(style, subject) {
  const canvas = makeCanvas(CARD.W, CARD.H);
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingQuality = "high";
  style.draw(ctx, subject);
  return canvas;
}
