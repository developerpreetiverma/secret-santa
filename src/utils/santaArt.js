import { FACE } from "./faceGeometry";

/**
 * Canvas artwork for "Santa Me". Each look paints a background, the costume behind the
 * face, the face itself (aligned into FACE space, filtered and feathered into an oval),
 * then the costume pieces that sit on top (hats, beards, glasses).
 *
 * Filters are plain pixel loops rather than ctx.filter, which Safari on iPhone lacks.
 */
export const CARD = { W: 1080, H: 1350 };
export const SLOT = { cx: 540, cy: 575, rx: 205 };

// ---------- small canvas helpers ----------

export function makeCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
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

function editPixels(canvas, fn) {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  fn(img.data, canvas.width, canvas.height);
  ctx.putImageData(img, 0, 0);
  return canvas;
}

// ---------- face preparation ----------

/** Draws the photo into face space using a transform from faceGeometry.faceTransform. */
export function alignFace(source, t) {
  const c = makeCanvas(FACE.W, FACE.H);
  const ctx = c.getContext("2d");
  ctx.imageSmoothingQuality = "high";
  ctx.translate(t.tx, t.ty);
  ctx.rotate(t.angle);
  ctx.scale(t.scale, t.scale);
  ctx.translate(-t.origin.x, -t.origin.y);
  ctx.drawImage(source, 0, 0);
  return c;
}

/** Average colour of both cheeks, used for elf ears. */
export function skinTone(face) {
  const ctx = face.getContext("2d", { willReadFrequently: true });
  let r = 0, g = 0, b = 0, n = 0;
  for (const x of [FACE.CX - 75, FACE.CX + 55]) {
    const { data } = ctx.getImageData(x, FACE.EYES_Y + 70, 20, 30);
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 200) continue;
      r += data[i];
      g += data[i + 1];
      b += data[i + 2];
      n++;
    }
  }
  return n ? `rgb(${Math.round(r / n)},${Math.round(g / n)},${Math.round(b / n)})` : "#e0ac8a";
}

/** Exposure, contrast, saturation and colour balance in one pass. */
function tone(canvas, { exposure = 1, contrast = 1, saturation = 1, balance = [1, 1, 1], sepia = 0 }) {
  return editPixels(canvas, (d) => {
    for (let i = 0; i < d.length; i += 4) {
      let r = d[i] * exposure, g = d[i + 1] * exposure, b = d[i + 2] * exposure;
      r = (r - 128) * contrast + 128;
      g = (g - 128) * contrast + 128;
      b = (b - 128) * contrast + 128;
      const l = 0.299 * r + 0.587 * g + 0.114 * b;
      r = l + (r - l) * saturation;
      g = l + (g - l) * saturation;
      b = l + (b - l) * saturation;
      if (sepia) {
        const sr = l * 1.07 + 30, sg = l * 0.9 + 12, sb = l * 0.68;
        r += (sr - r) * sepia;
        g += (sg - g) * sepia;
        b += (sb - b) * sepia;
      }
      d[i] = clamp(r * balance[0]);
      d[i + 1] = clamp(g * balance[1]);
      d[i + 2] = clamp(b * balance[2]);
    }
  });
}

/** Comic look: smoothed colours, fewer tones, dark ink lines on strong edges. */
function cartoon(canvas, { levels = 6, ink = 0.3, threshold = 70, smooth = 3 } = {}) {
  const { width: w, height: h } = canvas;
  const small = makeCanvas(Math.round(w / smooth), Math.round(h / smooth));
  const sctx = small.getContext("2d");
  sctx.imageSmoothingQuality = "high";
  sctx.drawImage(canvas, 0, 0, small.width, small.height);
  const soft = makeCanvas(w, h);
  const ctx = soft.getContext("2d");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(small, 0, 0, w, h);

  const lum = new Float32Array(w * h);
  editPixels(soft, (d) => {
    for (let i = 0, p = 0; i < d.length; i += 4, p++) lum[p] = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
  });
  const step = 255 / (levels - 1);
  return editPixels(soft, (d) => {
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const p = y * w + x;
        const gx = lum[p - w + 1] + 2 * lum[p + 1] + lum[p + w + 1] - lum[p - w - 1] - 2 * lum[p - 1] - lum[p + w - 1];
        const gy = lum[p + w - 1] + 2 * lum[p + w] + lum[p + w + 1] - lum[p - w - 1] - 2 * lum[p - w] - lum[p - w + 1];
        const edge = Math.hypot(gx, gy) > threshold;
        const i = p * 4;
        for (let c = 0; c < 3; c++) {
          const v = Math.round(d[i + c] / step) * step;
          d[i + c] = edge ? v * ink : v;
        }
      }
    }
  });
}

const FILTERS = {
  photo: (c) => tone(c, { exposure: 1.06, contrast: 1.04, saturation: 1.08, balance: [1.03, 1, 0.96] }),
  agent: (c) => tone(c, { exposure: 1.02, contrast: 1.12, saturation: 0.95, balance: [1.02, 1, 1] }),
  cartoon: (c) => cartoon(tone(c, { exposure: 1.08, contrast: 1.1, saturation: 1.35, balance: [1.04, 1, 0.95] }), { levels: 6 }),
  elf: (c) => cartoon(tone(c, { exposure: 1.1, contrast: 1.05, saturation: 1.2, balance: [1.04, 1.01, 0.95] }), { levels: 9, ink: 0.55, threshold: 95, smooth: 2 }),
  ginger: (c) => cartoon(tone(c, { exposure: 1.08, contrast: 1.08, saturation: 1, sepia: 0.55 }), { levels: 7, ink: 0.4, threshold: 80 }),
};

/** Paints the face oval with a soft edge so it melts into the costume. */
function drawFace(ctx, face, slot, feather = 0.16) {
  const f = slot.rx / FACE.OVAL.rx;
  const tmp = copyCanvas(face);
  const t = tmp.getContext("2d");
  t.globalCompositeOperation = "destination-in";
  t.translate(FACE.OVAL.cx, FACE.OVAL.cy);
  t.scale(1, FACE.OVAL.ry / FACE.OVAL.rx);
  const g = t.createRadialGradient(0, 0, FACE.OVAL.rx * (1 - feather), 0, 0, FACE.OVAL.rx);
  g.addColorStop(0, "#000");
  g.addColorStop(1, "rgba(0,0,0,0)");
  t.fillStyle = g;
  t.fillRect(-FACE.W, -FACE.H, FACE.W * 2, FACE.H * 2);
  ctx.drawImage(tmp, slot.cx - FACE.OVAL.cx * f, slot.cy - FACE.OVAL.cy * f, FACE.W * f, FACE.H * f);
}

/** Face-space point to card point. */
function toCard(slot, p) {
  const f = slot.rx / FACE.OVAL.rx;
  return { x: slot.cx + (p.x - FACE.OVAL.cx) * f, y: slot.cy + (p.y - FACE.OVAL.cy) * f };
}

function oval(slot) {
  const ry = slot.rx * (FACE.OVAL.ry / FACE.OVAL.rx);
  return { cx: slot.cx, cy: slot.cy, rx: slot.rx, ry, top: slot.cy - ry, bottom: slot.cy + ry };
}

// ---------- drawing pieces ----------

function ellipse(ctx, x, y, rx, ry, rot = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
}

/** A cloud of circles (fur, beards). With an outline, the outline hugs the whole union. */
function fluff(ctx, circles, fill, outline) {
  if (outline) {
    ctx.fillStyle = outline;
    for (const [x, y, r] of circles) {
      ellipse(ctx, x, y, r + 7, r + 7);
      ctx.fill();
    }
  }
  ctx.fillStyle = fill;
  for (const [x, y, r] of circles) {
    ellipse(ctx, x, y, r, r);
    ctx.fill();
  }
}

function furBand(ctx, x0, x1, y, h, { color = "#fbf7f0", shade = "#ddd5ca", outline, bulge = 0 } = {}) {
  const circles = [];
  const n = Math.max(6, Math.round((x1 - x0) / (h * 0.42)));
  for (let k = 0; k <= n; k++) {
    const x = x0 + ((x1 - x0) * k) / n;
    const lift = Math.sin((k / n) * Math.PI) * bulge;
    const yy = y - lift;
    circles.push([x, yy - h * 0.18, h * 0.36], [x, yy + h * 0.18, h * 0.36]);
  }
  if (!outline) fluff(ctx, circles.map(([x, y2, r]) => [x, y2 + 5, r]), shade);
  fluff(ctx, circles, color, outline);
}

function snow(ctx, seed, count, { maxY = CARD.H, alpha = 0.85 } = {}) {
  const r = rng(seed);
  ctx.fillStyle = `rgba(255,255,255,${alpha})`;
  for (let i = 0; i < count; i++) {
    ellipse(ctx, r() * CARD.W, r() * maxY, 2 + r() * 5, 2 + r() * 5);
    ctx.fill();
  }
}

function strokeIf(ctx, outline, width = 8) {
  if (!outline) return;
  ctx.lineWidth = width;
  ctx.lineJoin = "round";
  ctx.strokeStyle = outline;
  ctx.stroke();
}

function santaHat(ctx, slot, { red = "#c8202b", dark = "#8f1119", fur, outline, side = 1 } = {}) {
  const o = oval(slot);
  const { cx, rx } = o;
  const brimY = o.top + 44;
  const s = side;
  const g = ctx.createLinearGradient(cx - rx, brimY - 320, cx + rx, brimY);
  g.addColorStop(0, red);
  g.addColorStop(1, dark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(cx - s * 1.18 * rx, brimY);
  ctx.bezierCurveTo(cx - s * 1.05 * rx, brimY - 250, cx + s * 0.2 * rx, brimY - 370, cx + s * 1.0 * rx, brimY - 270);
  ctx.quadraticCurveTo(cx + s * 1.5 * rx, brimY - 205, cx + s * 1.5 * rx, brimY - 95);
  ctx.quadraticCurveTo(cx + s * 1.28 * rx, brimY - 205, cx + s * 0.78 * rx, brimY - 220);
  ctx.bezierCurveTo(cx + s * 0.98 * rx, brimY - 130, cx + s * 1.12 * rx, brimY - 50, cx + s * 1.18 * rx, brimY);
  ctx.closePath();
  ctx.fill();
  strokeIf(ctx, outline);
  // pom-pom
  const px = cx + s * 1.5 * rx;
  const py = brimY - 85;
  const r = rng(7);
  const pom = Array.from({ length: 9 }, (_, i) => {
    const a = (i / 9) * Math.PI * 2;
    return [px + Math.cos(a) * 26, py + Math.sin(a) * 26, 30 + r() * 6];
  });
  pom.push([px, py, 36]);
  if (!outline) fluff(ctx, pom.map(([x, y, rr]) => [x + 3, y + 5, rr]), "#ddd5ca");
  fluff(ctx, pom, fur ?? "#fbf7f0", outline);
  furBand(ctx, cx - 1.25 * rx, cx + 1.25 * rx, brimY, 96, { outline, bulge: 16, color: fur ?? "#fbf7f0" });
}

function suit(ctx, slot, { color = "#c8202b", dark = "#7d0f17", trim = "#fbf7f0", outline, belt = true } = {}) {
  const o = oval(slot);
  const neckY = o.bottom - 30;
  const { cx } = o;
  const g = ctx.createLinearGradient(0, neckY, 0, CARD.H);
  g.addColorStop(0, color);
  g.addColorStop(1, dark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(cx - 500, CARD.H + 10);
  ctx.bezierCurveTo(cx - 490, neckY + 120, cx - 380, neckY + 50, cx - 200, neckY + 20);
  ctx.quadraticCurveTo(cx, neckY - 10, cx + 200, neckY + 20);
  ctx.bezierCurveTo(cx + 380, neckY + 50, cx + 490, neckY + 120, cx + 500, CARD.H + 10);
  ctx.closePath();
  ctx.fill();
  strokeIf(ctx, outline);
  if (belt) {
    ctx.fillStyle = "#1d1a18";
    ctx.fillRect(cx - 470, neckY + 320, 940, 70);
    ctx.fillStyle = "#e3b65c";
    ctx.fillRect(cx - 60, neckY + 310, 120, 90);
    ctx.fillStyle = "#1d1a18";
    ctx.fillRect(cx - 34, neckY + 332, 68, 46);
  }
  // centre trim and collar
  const circles = [];
  for (let y = neckY + 60; y < CARD.H + 40; y += 34) circles.push([cx, y, 30]);
  for (let k = 0; k <= 12; k++) {
    const a = Math.PI * (k / 12);
    circles.push([cx - Math.cos(a) * 230, neckY + 34 + Math.sin(a) * 40, 34]);
  }
  fluff(ctx, circles, trim, outline);
}

function beard(ctx, slot, f, { outline } = {}) {
  const o = oval(slot);
  const nose = toCard(slot, f.nose);
  const mouth = toCard(slot, f.mouth);
  const ex = o.cx, ey = o.cy + o.ry * 0.06, erx = o.rx * 1.12, ery = o.ry * 1.1;
  const yTop = mouth.y - 0.35 * (mouth.y - nose.y);
  const s = Math.max(-0.95, Math.min(0.95, (yTop - ey) / ery));
  const a0 = Math.asin(s);
  const a1 = Math.PI - a0;
  const under = mouth.y + 44;
  const left = { x: ex + Math.cos(a1) * erx, y: ey + Math.sin(a1) * ery };
  const right = { x: ex + Math.cos(a0) * erx, y: ey + Math.sin(a0) * ery };

  const shape = () => {
    ctx.beginPath();
    ctx.ellipse(ex, ey, erx, ery, 0, a0, a1);
    ctx.quadraticCurveTo(mouth.x, 2 * under - yTop, right.x, right.y);
    ctx.closePath();
  };
  const circles = [];
  for (let k = 0; k <= 22; k++) {
    const a = a0 + ((a1 - a0) * k) / 22;
    circles.push([ex + Math.cos(a) * erx, ey + Math.sin(a) * ery, 34 + (k % 3) * 4]);
  }
  for (let k = 0; k <= 10; k++) {
    const t = k / 10;
    const x = (1 - t) * (1 - t) * left.x + 2 * (1 - t) * t * mouth.x + t * t * right.x;
    const y = (1 - t) * (1 - t) * left.y + 2 * (1 - t) * t * (2 * under - yTop) + t * t * right.y;
    circles.push([x, y, 20]);
  }
  if (outline) fluff(ctx, circles, "#fbf7f0", outline);
  shape();
  const g = ctx.createLinearGradient(0, yTop, 0, o.bottom + 60);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(1, "#e6dfd6");
  ctx.fillStyle = g;
  ctx.fill();
  fluff(ctx, circles, "#f7f3ee");
  // moustache
  const my = nose.y + 0.3 * (mouth.y - nose.y);
  const dist = Math.abs(toCard(slot, f.rightEye).x - toCard(slot, f.leftEye).x);
  for (const side of [-1, 1]) {
    const x = nose.x + side * dist * 0.27;
    if (outline) {
      ellipse(ctx, x, my, dist * 0.3 + 7, dist * 0.1 + 7, side * -0.22);
      ctx.fillStyle = outline;
      ctx.fill();
    }
    ellipse(ctx, x, my, dist * 0.3, dist * 0.1, side * -0.22);
    ctx.fillStyle = "#fdfbf8";
    ctx.fill();
    ctx.strokeStyle = "rgba(150,140,130,0.35)";
    ctx.lineWidth = 3;
    ctx.stroke();
  }
}

function label(ctx, title, subtitle, { bg = "#fff8ec", ink = "#143d2b", accent = "#c83b3b" } = {}) {
  const x = 90, y = 1150, w = 900, h = 150;
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.28)";
  ctx.shadowBlur = 30;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 42);
  ctx.fill();
  ctx.restore();
  ctx.textAlign = "center";
  ctx.fillStyle = ink;
  ctx.font = '700 68px Fraunces, Georgia, serif';
  ctx.fillText(title, CARD.W / 2, y + 78);
  ctx.fillStyle = accent;
  ctx.font = '700 30px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(subtitle, CARD.W / 2, y + 124);
}

function giftBox(ctx, x, y, w, h, { box = "#2d7552", ribbon = "#e3b65c" } = {}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.08);
  ctx.fillStyle = box;
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h / 2, w, h, 16);
  ctx.fill();
  ctx.fillStyle = "rgba(0,0,0,0.15)";
  ctx.fillRect(-w / 2, -h / 2, w, 36);
  ctx.fillStyle = ribbon;
  ctx.fillRect(-18, -h / 2, 36, h);
  ctx.fillRect(-w / 2, -18, w, 36);
  for (const s of [-1, 1]) {
    ellipse(ctx, s * 42, -h / 2 - 22, 44, 26, s * 0.5);
    ctx.lineWidth = 14;
    ctx.strokeStyle = ribbon;
    ctx.stroke();
  }
  ctx.restore();
}

// ---------- the looks ----------

function bgGradient(ctx, stops, radial = false) {
  const g = radial ? ctx.createRadialGradient(CARD.W / 2, 450, 60, CARD.W / 2, 600, 1100) : ctx.createLinearGradient(0, 0, 0, CARD.H);
  stops.forEach(([at, color]) => g.addColorStop(at, color));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CARD.W, CARD.H);
}

function bokeh(ctx, seed, colors) {
  const r = rng(seed);
  for (let i = 0; i < 26; i++) {
    const rad = 20 + r() * 70;
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rad);
    const c = colors[i % colors.length];
    g.addColorStop(0, c.replace("ALPHA", "0.55"));
    g.addColorStop(1, c.replace("ALPHA", "0"));
    ctx.save();
    ctx.translate(r() * CARD.W, r() * CARD.H * 0.85);
    ctx.fillStyle = g;
    ellipse(ctx, 0, 0, rad, rad);
    ctx.fill();
    ctx.restore();
  }
}

export const LOOKS = [
  {
    id: "santa",
    title: "Santa Claus",
    subtitle: "Ho ho ho! Been good this year?",
    filter: "photo",
    draw(ctx, face, f) {
      bgGradient(ctx, [[0, "#173f2c"], [1, "#0b2318"]]);
      bokeh(ctx, 3, ["rgba(236,208,154,ALPHA)", "rgba(232,117,106,ALPHA)"]);
      snow(ctx, 11, 70);
      suit(ctx, SLOT);
      drawFace(ctx, face, SLOT);
      beard(ctx, SLOT, f);
      santaHat(ctx, SLOT);
      label(ctx, this.title, this.subtitle);
    },
  },
  {
    id: "secret",
    title: "Secret Santa",
    subtitle: "Shh… I know who you got.",
    filter: "photo",
    draw(ctx, face) {
      bgGradient(ctx, [[0, "#7d1a22"], [1, "#3c0a10"]], true);
      bokeh(ctx, 21, ["rgba(236,208,154,ALPHA)", "rgba(255,248,236,ALPHA)"]);
      suit(ctx, SLOT, { belt: false });
      drawFace(ctx, face, SLOT);
      santaHat(ctx, SLOT, { side: -1 });
      giftBox(ctx, 830, 1040, 230, 190);
      label(ctx, this.title, this.subtitle, { accent: "#7f5c1f" });
    },
  },
  {
    id: "cartoon",
    title: "Cartoon Santa",
    subtitle: "Straight out of a Christmas comic",
    filter: "cartoon",
    draw(ctx, face, f) {
      bgGradient(ctx, [[0, "#ffd35c"], [1, "#ff9d3c"]], true);
      ctx.save();
      ctx.translate(CARD.W / 2, 560);
      ctx.fillStyle = "rgba(255,255,255,0.28)";
      for (let k = 0; k < 18; k++) {
        ctx.rotate((Math.PI * 2) / 18);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-90, -1200);
        ctx.lineTo(90, -1200);
        ctx.fill();
      }
      ctx.restore();
      ctx.fillStyle = "rgba(200,59,59,0.18)";
      for (let y = 0; y < CARD.H; y += 28) for (let x = (y / 28) % 2 ? 14 : 0; x < CARD.W; x += 28) {
        ellipse(ctx, x, y, 5, 5);
        ctx.fill();
      }
      const ink = "#1b1410";
      suit(ctx, SLOT, { outline: ink });
      drawFace(ctx, face, SLOT, 0.1);
      beard(ctx, SLOT, f, { outline: ink });
      santaHat(ctx, SLOT, { outline: ink, red: "#e3262f", dark: "#b0141c" });
      label(ctx, this.title, this.subtitle, { bg: "#fffdf5", accent: "#c83b3b" });
    },
  },
  {
    id: "elf",
    title: "Santa's Elf",
    subtitle: "Head of gift wrapping",
    filter: "elf",
    draw(ctx, face, f, skin) {
      bgGradient(ctx, [[0, "#fff4e6"], [1, "#f6dcc0"]]);
      ctx.save();
      ctx.fillStyle = "rgba(200,59,59,0.14)";
      ctx.rotate(-0.5);
      for (let x = -1400; x < 1600; x += 110) ctx.fillRect(x, -200, 46, 2400);
      ctx.restore();
      const o = oval(SLOT);
      // tunic with a zig-zag collar
      ctx.fillStyle = "#1f7a4c";
      ctx.beginPath();
      ctx.moveTo(o.cx - 500, CARD.H + 10);
      ctx.bezierCurveTo(o.cx - 480, o.bottom + 100, o.cx - 360, o.bottom + 30, o.cx, o.bottom - 20);
      ctx.bezierCurveTo(o.cx + 360, o.bottom + 30, o.cx + 480, o.bottom + 100, o.cx + 500, CARD.H + 10);
      ctx.fill();
      const ears = [-1, 1].map((s) => [o.cx + s * o.rx * 0.9, toCard(SLOT, f.leftEye).y + 40, s]);
      for (const [x, y, s] of ears) {
        ctx.fillStyle = skin;
        ctx.beginPath();
        ctx.moveTo(x, y - 40);
        ctx.quadraticCurveTo(x + s * 140, y - 120, x + s * 175, y - 150);
        ctx.quadraticCurveTo(x + s * 110, y + 20, x, y + 70);
        ctx.fill();
        ctx.strokeStyle = "rgba(120,60,40,0.35)";
        ctx.lineWidth = 4;
        ctx.stroke();
      }
      drawFace(ctx, face, SLOT);
      for (let k = 0; k < 9; k++) {
        const x = o.cx - 320 + k * 80;
        const y = o.bottom - 6 + Math.abs(k - 4) * 10;
        ctx.fillStyle = k % 2 ? "#c83b3b" : "#2d9a63";
        ctx.beginPath();
        ctx.moveTo(x - 46, y);
        ctx.lineTo(x + 46, y);
        ctx.lineTo(x, y + 90);
        ctx.fill();
      }
      for (let k = 0; k < 3; k++) {
        ellipse(ctx, o.cx, o.bottom + 150 + k * 90, 18, 18);
        ctx.fillStyle = "#e3b65c";
        ctx.fill();
      }
      // pointed hat with a bell
      const brimY = o.top + 44;
      ctx.fillStyle = "#24a35f";
      ctx.beginPath();
      ctx.moveTo(o.cx - 1.18 * o.rx, brimY);
      ctx.quadraticCurveTo(o.cx - 0.3 * o.rx, brimY - 330, o.cx + 0.55 * o.rx, brimY - 470);
      ctx.quadraticCurveTo(o.cx + 0.4 * o.rx, brimY - 260, o.cx + 1.18 * o.rx, brimY);
      ctx.fill();
      ellipse(ctx, o.cx + 0.55 * o.rx, brimY - 470, 34, 34);
      ctx.fillStyle = "#e3b65c";
      ctx.fill();
      ctx.fillStyle = "#c83b3b";
      ctx.beginPath();
      ctx.roundRect(o.cx - 1.25 * o.rx, brimY - 46, 2.5 * o.rx, 92, 46);
      ctx.fill();
      ctx.fillStyle = "#fff8ec";
      for (let k = 0; k < 10; k++) ctx.fillRect(o.cx - 1.25 * o.rx + 40 + k * 46, brimY - 46, 18, 92);
      label(ctx, this.title, this.subtitle, { accent: "#1f7a4c" });
    },
  },
  {
    id: "rudolph",
    title: "Rudolph",
    subtitle: "Guiding the sleigh tonight",
    filter: "photo",
    draw(ctx, face, f) {
      bgGradient(ctx, [[0, "#0c1d3a"], [1, "#1d3f6e"]]);
      ellipse(ctx, 900, 170, 80, 80);
      ctx.fillStyle = "#fdf3d1";
      ctx.fill();
      snow(ctx, 5, 90, { alpha: 0.7 });
      const o = oval(SLOT);
      // antlers
      ctx.strokeStyle = "#7a4a26";
      ctx.lineCap = "round";
      for (const s of [-1, 1]) {
        const bx = o.cx + s * o.rx * 0.45;
        const by = o.top + 40;
        ctx.lineWidth = 30;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.quadraticCurveTo(bx + s * 120, by - 140, bx + s * 230, by - 260);
        ctx.stroke();
        ctx.lineWidth = 22;
        for (const [t, len] of [[0.35, 110], [0.65, 120], [0.9, 80]]) {
          const px = bx + s * 230 * t;
          const py = by - 260 * t;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px - s * 20, py - len);
          ctx.stroke();
        }
      }
      // head and body fur
      ctx.fillStyle = "#8b5a33";
      ellipse(ctx, o.cx, o.cy + 20, o.rx * 1.25, o.ry * 1.18);
      ctx.fill();
      for (const s of [-1, 1]) {
        ellipse(ctx, o.cx + s * o.rx * 1.35, o.top + 170, 90, 44, s * 0.5);
        ctx.fillStyle = "#8b5a33";
        ctx.fill();
        ellipse(ctx, o.cx + s * o.rx * 1.35, o.top + 170, 60, 24, s * 0.5);
        ctx.fillStyle = "#e7b48c";
        ctx.fill();
      }
      ctx.fillStyle = "#8b5a33";
      ctx.beginPath();
      ctx.moveTo(o.cx - 480, CARD.H + 10);
      ctx.bezierCurveTo(o.cx - 460, o.bottom + 120, o.cx - 260, o.bottom + 10, o.cx, o.bottom);
      ctx.bezierCurveTo(o.cx + 260, o.bottom + 10, o.cx + 460, o.bottom + 120, o.cx + 480, CARD.H + 10);
      ctx.fill();
      ellipse(ctx, o.cx, o.bottom + 260, 190, 230);
      ctx.fillStyle = "#e7c9a5";
      ctx.fill();
      drawFace(ctx, face, SLOT);
      // scarf
      ctx.fillStyle = "#c83b3b";
      ctx.beginPath();
      ctx.roundRect(o.cx - 260, o.bottom - 20, 520, 80, 40);
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect(o.cx + 120, o.bottom + 20, 80, 230, 30);
      ctx.fill();
      ctx.fillStyle = "#fff8ec";
      for (let k = 0; k < 6; k++) ctx.fillRect(o.cx - 220 + k * 80, o.bottom - 20, 22, 80);
      // the famous nose
      const nose = toCard(SLOT, f.nose);
      ctx.save();
      ctx.shadowColor = "rgba(255,40,40,0.9)";
      ctx.shadowBlur = 50;
      const g = ctx.createRadialGradient(nose.x - 10, nose.y - 12, 4, nose.x, nose.y, 40);
      g.addColorStop(0, "#ff8a7a");
      g.addColorStop(0.4, "#ef2a2a");
      g.addColorStop(1, "#a50f12");
      ctx.fillStyle = g;
      ellipse(ctx, nose.x, nose.y, 38, 34);
      ctx.fill();
      ctx.restore();
      label(ctx, this.title, this.subtitle, { accent: "#a52e2e" });
    },
  },
  {
    id: "gingerbread",
    title: "Gingerbread",
    subtitle: "Sweet, but a little crunchy",
    filter: "ginger",
    draw(ctx, face) {
      ctx.fillStyle = "#fff8ec";
      ctx.fillRect(0, 0, CARD.W, CARD.H);
      ctx.fillStyle = "rgba(200,59,59,0.22)";
      for (let k = 0; k < CARD.W; k += 90) ctx.fillRect(k, 0, 45, CARD.H);
      for (let k = 0; k < CARD.H; k += 90) ctx.fillRect(0, k, CARD.W, 45);
      const o = oval(SLOT);
      const cookie = "#b8692f";
      ctx.fillStyle = cookie;
      ctx.strokeStyle = "#8a4a1e";
      ctx.lineWidth = 10;
      // body, arms, legs
      ctx.beginPath();
      ctx.roundRect(o.cx - 230, o.bottom - 40, 460, 560, 140);
      ctx.fill();
      ctx.stroke();
      for (const s of [-1, 1]) {
        ctx.save();
        ctx.translate(o.cx + s * 260, o.bottom + 90);
        ctx.rotate(s * -0.5);
        ctx.beginPath();
        ctx.roundRect(-70, -60, 140, 330, 70);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ellipse(ctx, o.cx, o.cy, o.rx * 1.32, o.ry * 1.2);
      ctx.fill();
      ctx.stroke();
      // icing around the head
      ctx.strokeStyle = "#fffaf3";
      ctx.lineWidth = 9;
      ctx.beginPath();
      for (let k = 0; k <= 72; k++) {
        const a = (k / 72) * Math.PI * 2;
        const wob = 12 * Math.sin(k * 1.6);
        const x = o.cx + Math.cos(a) * (o.rx * 1.2 + wob);
        const y = o.cy + Math.sin(a) * (o.ry * 1.1 + wob);
        k ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.stroke();
      drawFace(ctx, face, SLOT, 0.12);
      const drops = ["#c83b3b", "#2d9a63", "#e3b65c"];
      drops.forEach((c, k) => {
        ellipse(ctx, o.cx, o.bottom + 120 + k * 100, 30, 26);
        ctx.fillStyle = c;
        ctx.fill();
      });
      label(ctx, this.title, this.subtitle, { accent: "#8a4a1e" });
    },
  },
  {
    id: "agent",
    title: "Agent Santa",
    subtitle: "Mission: deliver the gift",
    filter: "agent",
    draw(ctx, face, f) {
      bgGradient(ctx, [[0, "#3a3f47"], [0.6, "#16181c"], [1, "#08090b"]], true);
      const o = oval(SLOT);
      // black suit, white shirt, red tie
      ctx.fillStyle = "#111215";
      ctx.beginPath();
      ctx.moveTo(o.cx - 500, CARD.H + 10);
      ctx.bezierCurveTo(o.cx - 490, o.bottom + 100, o.cx - 360, o.bottom + 20, o.cx, o.bottom - 20);
      ctx.bezierCurveTo(o.cx + 360, o.bottom + 20, o.cx + 490, o.bottom + 100, o.cx + 500, CARD.H + 10);
      ctx.fill();
      ctx.fillStyle = "#f4f4f2";
      ctx.beginPath();
      ctx.moveTo(o.cx - 150, o.bottom - 10);
      ctx.lineTo(o.cx + 150, o.bottom - 10);
      ctx.lineTo(o.cx, o.bottom + 330);
      ctx.fill();
      ctx.fillStyle = "#c8202b";
      ctx.beginPath();
      ctx.moveTo(o.cx - 34, o.bottom + 10);
      ctx.lineTo(o.cx + 34, o.bottom + 10);
      ctx.lineTo(o.cx + 46, o.bottom + 250);
      ctx.lineTo(o.cx, o.bottom + 310);
      ctx.lineTo(o.cx - 46, o.bottom + 250);
      ctx.fill();
      drawFace(ctx, face, SLOT);
      santaHat(ctx, SLOT);
      // shades along the eye line
      const l = toCard(SLOT, f.leftEye);
      const r = toCard(SLOT, f.rightEye);
      const d = Math.hypot(r.x - l.x, r.y - l.y);
      const ang = Math.atan2(r.y - l.y, r.x - l.x);
      ctx.save();
      ctx.translate((l.x + r.x) / 2, (l.y + r.y) / 2 + d * 0.04);
      ctx.rotate(ang);
      ctx.strokeStyle = "#0b0b0c";
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.moveTo(-d * 0.16, -d * 0.12);
      ctx.quadraticCurveTo(0, -d * 0.2, d * 0.16, -d * 0.12);
      ctx.moveTo(-d * 0.95, -d * 0.12);
      ctx.lineTo(-d * 1.15, -d * 0.05);
      ctx.moveTo(d * 0.95, -d * 0.12);
      ctx.lineTo(d * 1.15, -d * 0.05);
      ctx.stroke();
      for (const s of [-1, 1]) {
        const g = ctx.createLinearGradient(0, -d * 0.3, 0, d * 0.3);
        g.addColorStop(0, "#2b2f36");
        g.addColorStop(1, "#050506");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.roundRect(s * d * 0.55 - d * 0.42, -d * 0.24, d * 0.84, d * 0.5, d * 0.2);
        ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.22)";
        ctx.beginPath();
        ctx.ellipse(s * d * 0.55 - d * 0.16, -d * 0.1, d * 0.12, d * 0.05, -0.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      // TOP SECRET stamp
      ctx.save();
      ctx.translate(250, 210);
      ctx.rotate(-0.22);
      ctx.strokeStyle = "rgba(226,58,58,0.85)";
      ctx.lineWidth = 8;
      ctx.strokeRect(-190, -50, 380, 100);
      ctx.fillStyle = "rgba(226,58,58,0.85)";
      ctx.font = '800 56px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = "center";
      ctx.fillText("TOP SECRET", 0, 20);
      ctx.restore();
      label(ctx, this.title, this.subtitle, { bg: "#f4f4f2", ink: "#111215" });
    },
  },
];

/** Renders one look to a new CARD-sized canvas. */
export function renderLook(look, alignedFace, features, skin) {
  const canvas = makeCanvas(CARD.W, CARD.H);
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingQuality = "high";
  const face = FILTERS[look.filter](copyCanvas(alignedFace));
  look.draw(ctx, face, features, skin);
  return canvas;
}
