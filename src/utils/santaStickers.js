import { makeCanvas } from "./santaStudio";

/**
 * "Santa Me" stickers: the person's real head (hair and all, cut out of the photo) on a
 * cute big-head cartoon Santa body, finished with a white sticker border and a soft
 * shadow. Everything is drawn on the device with canvas.
 *
 * Figure space: FIG.W x FIG.H, with the eyes level at EYES and EYE_DIST apart.
 */
export const FIG = { W: 1000, H: 1350 };
const CX = 500;
const EYES = { x: CX, y: 505 };
const EYE_DIST = 168; // big-head style: the photo head is drawn large
const OUTLINE = 18;

const C = {
  red: "#d62828",
  redDark: "#9d0208",
  redLight: "#ef4444",
  fur: "#ffffff",
  furShade: "#e4ddd3",
  belt: "#2b2d42",
  gold: "#f4c542",
  boot: "#3b2a25",
  green: "#2d6a4f",
  brown: "#9c6644",
  brownDark: "#7f5539",
};

function copyCanvas(src) {
  const c = makeCanvas(src.width, src.height);
  c.getContext("2d").drawImage(src, 0, 0);
  return c;
}

function blurred(src, factor) {
  const small = makeCanvas(src.width / factor, src.height / factor);
  const s = small.getContext("2d");
  s.imageSmoothingQuality = "high";
  s.drawImage(src, 0, 0, small.width, small.height);
  return small;
}

function christmasYear() {
  const d = new Date();
  return d.getMonth() === 0 ? d.getFullYear() - 1 : d.getFullYear();
}

// ---------- the head ----------

/**
 * The person's head, upright, scaled into figure space, with soft edges below the chin.
 * `subject` comes from santaStudio.prepareSubject (already cut out of the background).
 */
export function prepareHead(subject) {
  const { canvas: src, frame: f } = subject;
  const c = makeCanvas(FIG.W, FIG.H);
  const ctx = c.getContext("2d");
  ctx.imageSmoothingQuality = "high";
  ctx.save();
  ctx.translate(EYES.x, EYES.y);
  ctx.scale(EYE_DIST / f.dist, EYE_DIST / f.dist);
  ctx.rotate(-f.angle);
  ctx.translate(-f.mid.x, -f.mid.y);
  ctx.drawImage(src, 0, 0);
  ctx.restore();
  // Keep the head (and hair) only; the cartoon body takes over below the chin.
  ctx.globalCompositeOperation = "destination-in";
  ctx.save();
  ctx.translate(EYES.x, EYES.y - 0.15 * EYE_DIST);
  ctx.scale(1, 1.06);
  const g = ctx.createRadialGradient(0, 0, EYE_DIST * 1.5, 0, 0, EYE_DIST * 1.72);
  g.addColorStop(0, "#000");
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(-FIG.W, -FIG.H, FIG.W * 2, FIG.H * 2);
  ctx.restore();
  // A touch brighter and warmer so the photo sits happily next to the cartoon.
  const img = ctx.getImageData(0, 0, FIG.W, FIG.H);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    const r = d[i] * 1.06, gg = d[i + 1] * 1.04, b = d[i + 2] * 1.0;
    const l = 0.299 * r + 0.587 * gg + 0.114 * b;
    d[i] = Math.min(255, (l + (r - l) * 1.12) * 1.02);
    d[i + 1] = Math.min(255, l + (gg - l) * 1.12);
    d[i + 2] = Math.min(255, (l + (b - l) * 1.12) * 0.97);
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

// ---------- cartoon pieces ----------

function shadeFill(ctx, path, light, mid, dark, box) {
  const [x0, y0, x1, y1] = box;
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, light);
  g.addColorStop(0.5, mid);
  g.addColorStop(1, dark);
  ctx.fillStyle = g;
  ctx.fill(path);
}

/** A soft white fur band with a puffy, scalloped edge. */
function furBand(ctx, x, y, w, h) {
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, C.fur);
  g.addColorStop(1, C.furShade);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, h / 2);
  ctx.fill();
  const n = Math.max(3, Math.round(w / (h * 0.55)));
  for (let k = 0; k <= n; k++) {
    const px = x + h * 0.3 + ((w - h * 0.6) * k) / n;
    for (const py of [y + h * 0.12, y + h * 0.88]) {
      ctx.beginPath();
      ctx.arc(px, py, h * 0.26, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function mitten(ctx, x, y, r = 46, angle = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r * 1.1);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(1, C.furShade);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(0, 0, r, r * 0.92, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(-r * 0.75, -r * 0.35, r * 0.38, r * 0.28, -0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** A sleeve along points, with a fur cuff and a mitten at the end. */
function arm(ctx, points, { hand = true, handR = 46 } = {}) {
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    for (const [x, y] of points.slice(1)) ctx.lineTo(x, y);
  };
  ctx.strokeStyle = C.redDark;
  ctx.lineWidth = 112;
  path();
  ctx.stroke();
  ctx.strokeStyle = C.red;
  ctx.lineWidth = 98;
  path();
  ctx.stroke();
  const [ax, ay] = points[points.length - 2];
  const [bx, by] = points[points.length - 1];
  const len = Math.hypot(bx - ax, by - ay);
  const ux = (bx - ax) / len;
  const uy = (by - ay) / len;
  ctx.strokeStyle = C.fur;
  ctx.lineWidth = 116;
  ctx.lineCap = "butt";
  ctx.beginPath();
  ctx.moveTo(bx - ux * 34, by - uy * 34);
  ctx.lineTo(bx + ux * 4, by + uy * 4);
  ctx.stroke();
  ctx.lineCap = "round";
  if (hand) mitten(ctx, bx + ux * 40, by + uy * 40, handR, Math.atan2(uy, ux) - Math.PI / 2);
}

function jacket(ctx, { hemY = 1015 } = {}) {
  const torso = new Path2D();
  torso.moveTo(CX - 165, 690);
  torso.quadraticCurveTo(CX, 648, CX + 165, 690);
  torso.lineTo(CX + 215, hemY);
  torso.quadraticCurveTo(CX, hemY + 26, CX - 215, hemY);
  torso.closePath();
  shadeFill(ctx, torso, C.redLight, C.red, C.redDark, [CX - 220, 650, CX + 220, hemY]);
  ctx.fillStyle = C.fur;
  ctx.fillRect(CX - 26, 700, 52, hemY - 700);
  ctx.fillStyle = C.belt;
  ctx.beginPath();
  ctx.roundRect(CX - 205, hemY - 120, 410, 50, 12);
  ctx.fill();
  ctx.strokeStyle = C.gold;
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.roundRect(CX - 40, hemY - 128, 80, 66, 10);
  ctx.stroke();
  furBand(ctx, CX - 228, hemY - 32, 456, 64);
}

function legs(ctx, { top = 1000 } = {}) {
  for (const s of [-1, 1]) {
    const x = s < 0 ? CX - 150 : CX + 25;
    ctx.fillStyle = s < 0 ? C.red : C.redDark;
    ctx.beginPath();
    ctx.roundRect(x, top, 125, 150, 30);
    ctx.fill();
    ctx.fillStyle = C.boot;
    ctx.beginPath();
    ctx.roundRect(s < 0 ? CX - 175 : CX + 15, top + 120, 160, 92, [40, 40, 30, 30]);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.18)";
    ctx.beginPath();
    ctx.ellipse(s < 0 ? CX - 120 : CX + 70, top + 150, 40, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    furBand(ctx, s < 0 ? CX - 165 : CX + 20, top + 108, 140, 38);
  }
}

function collar(ctx) {
  furBand(ctx, CX - 150, 662, 300, 58);
}

function beard(ctx, kind) {
  const d = EYE_DIST;
  const noseY = EYES.y + 0.62 * d;
  if (kind === "full") {
    const g = ctx.createLinearGradient(0, noseY, 0, EYES.y + 2 * d);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(1, C.furShade);
    ctx.fillStyle = g;
    const puffs = [];
    // Starts below the lips, so the smile still shows.
    const top = EYES.y + 1.12 * d;
    for (let k = 0; k <= 12; k++) {
      const a = Math.PI * (0.04 + (0.92 * k) / 12);
      puffs.push([CX + Math.cos(a) * 0.98 * d, top + Math.sin(a) * 0.62 * d, 0.27 * d]);
    }
    for (const s of [-1, 1]) puffs.push([CX + s * 0.98 * d, top - 0.22 * d, 0.22 * d]);
    ctx.beginPath();
    ctx.ellipse(CX, top + 0.18 * d, 0.98 * d, 0.5 * d, 0, 0, Math.PI * 2);
    ctx.fill();
    for (const [x, y, r] of puffs) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (kind === "full" || kind === "moustache") {
    for (const s of [-1, 1]) {
      ctx.save();
      ctx.translate(CX + s * 0.26 * d, noseY + 0.16 * d);
      ctx.rotate(s * -0.25);
      ctx.scale(0.85, 0.85);
      const g = ctx.createLinearGradient(0, -0.15 * d, 0, 0.15 * d);
      g.addColorStop(0, "#ffffff");
      g.addColorStop(1, "#ddd6cc");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(0, 0, 0.36 * d, 0.15 * d, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(s * 0.36 * d, -0.08 * d, 0.07 * d, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}

function cartoonHat(ctx, side = 1) {
  const w = EYE_DIST * 2.4;
  const x = EYES.x;
  const y = EYES.y - EYE_DIST * 1.12; // brim sits on the hairline, clear of the eyebrows
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(side, 0.8); // a shorter cone than the portrait hat, for the big-head look
  const cone = new Path2D();
  cone.moveTo(-0.46 * w, -0.02 * w);
  cone.bezierCurveTo(-0.45 * w, -0.5 * w, -0.04 * w, -0.86 * w, 0.38 * w, -0.76 * w);
  cone.bezierCurveTo(0.6 * w, -0.7 * w, 0.75 * w, -0.48 * w, 0.73 * w, -0.3 * w);
  cone.bezierCurveTo(0.64 * w, -0.43 * w, 0.5 * w, -0.5 * w, 0.31 * w, -0.51 * w);
  cone.bezierCurveTo(0.41 * w, -0.34 * w, 0.46 * w, -0.2 * w, 0.46 * w, -0.02 * w);
  cone.closePath();
  shadeFill(ctx, cone, C.redLight, C.red, C.redDark, [-0.45 * w, -0.8 * w, 0.5 * w, 0]);
  ctx.save();
  ctx.clip(cone);
  ctx.fillStyle = "rgba(255,255,255,0.16)";
  ctx.beginPath();
  ctx.ellipse(-0.18 * w, -0.42 * w, 0.12 * w, 0.28 * w, 0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.scale(1, 1 / 0.8);
  furBand(ctx, -0.54 * w, -0.13 * w, 1.08 * w, 0.26 * w);
  ctx.scale(1, 0.8);
  const pg = ctx.createRadialGradient(0.7 * w, -0.33 * w, 0.02 * w, 0.73 * w, -0.29 * w, 0.13 * w);
  pg.addColorStop(0, "#ffffff");
  pg.addColorStop(1, C.furShade);
  ctx.fillStyle = pg;
  ctx.beginPath();
  ctx.ellipse(0.73 * w, -0.29 * w, 0.12 * w, 0.15 * w, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function giftBox(ctx, x, y, w, h) {
  ctx.fillStyle = C.green;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.fillStyle = "rgba(0,0,0,0.12)";
  ctx.fillRect(x, y, w, 30);
  ctx.fillStyle = C.gold;
  ctx.fillRect(x + w / 2 - 18, y, 36, h);
  ctx.fillRect(x, y + h / 2 - 16, w, 32);
  ctx.strokeStyle = C.gold;
  ctx.lineWidth = 16;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(x + w / 2 + s * 40, y - 22, 42, 24, s * 0.5, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function mug(ctx, x, y) {
  ctx.strokeStyle = "rgba(255,255,255,0.8)";
  ctx.lineWidth = 9;
  ctx.lineCap = "round";
  for (const dx of [-26, 6, 36]) {
    ctx.beginPath();
    ctx.moveTo(x + dx, y - 20);
    ctx.bezierCurveTo(x + dx - 20, y - 50, x + dx + 20, y - 70, x + dx, y - 105);
    ctx.stroke();
  }
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.roundRect(x - 62, y - 10, 124, 128, [10, 10, 26, 26]);
  ctx.fill();
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.arc(x + 66, y + 50, 30, -Math.PI / 2, Math.PI / 2);
  ctx.stroke();
  ctx.fillStyle = C.red;
  for (const yy of [y + 20, y + 62]) ctx.fillRect(x - 62, yy, 124, 18);
  ctx.fillStyle = "#6f4e37";
  ctx.beginPath();
  ctx.ellipse(x, y - 4, 56, 12, 0, 0, Math.PI * 2);
  ctx.fill();
}

function plushReindeer(ctx, x, y) {
  ctx.strokeStyle = "#c9a26b";
  ctx.lineWidth = 16;
  ctx.lineCap = "round";
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(x + s * 40, y - 140);
    ctx.quadraticCurveTo(x + s * 70, y - 210, x + s * 60, y - 250);
    ctx.moveTo(x + s * 58, y - 196);
    ctx.lineTo(x + s * 100, y - 215);
    ctx.stroke();
  }
  ctx.fillStyle = C.brown;
  ctx.beginPath();
  ctx.ellipse(x, y + 40, 96, 115, 0, 0, Math.PI * 2);
  ctx.fill();
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(x + s * 95, y - 120, 36, 18, s * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(x, y - 100, 82, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#e9c9a6";
  ctx.beginPath();
  ctx.ellipse(x, y - 72, 48, 36, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(x, y + 52, 56, 70, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#1f1a17";
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(x + s * 30, y - 118, 10, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "#ffffff";
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(x + s * 30 + 3, y - 121, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "#e63946";
  ctx.beginPath();
  ctx.arc(x, y - 80, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255,150,160,0.55)";
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(x + s * 52, y - 88, 14, 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function candyCane(ctx) {
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(CX - 330, 1190);
    ctx.lineTo(CX - 330, 640);
    ctx.arc(CX - 270, 640, 60, Math.PI, 0);
    ctx.lineTo(CX - 210, 690);
  };
  ctx.lineCap = "round";
  ctx.lineWidth = 48;
  ctx.strokeStyle = "#ffffff";
  ctx.setLineDash([]);
  path();
  ctx.stroke();
  ctx.strokeStyle = "#e63946";
  ctx.setLineDash([34, 34]);
  ctx.lineCap = "butt";
  path();
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.lineCap = "round";
}

function dress(ctx) {
  const body = new Path2D();
  body.moveTo(CX - 160, 690);
  body.quadraticCurveTo(CX, 648, CX + 160, 690);
  body.bezierCurveTo(CX + 200, 860, CX + 290, 1000, CX + 300, 1110);
  body.quadraticCurveTo(CX, 1150, CX - 300, 1110);
  body.bezierCurveTo(CX - 290, 1000, CX - 200, 860, CX - 160, 690);
  body.closePath();
  shadeFill(ctx, body, C.redLight, C.red, C.redDark, [CX - 300, 650, CX + 300, 1120]);
  ctx.fillStyle = C.belt;
  ctx.beginPath();
  ctx.roundRect(CX - 190, 860, 380, 42, 10);
  ctx.fill();
  ctx.strokeStyle = C.gold;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.roundRect(CX - 34, 854, 68, 54, 8);
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  for (const y of [760, 815]) {
    ctx.beginPath();
    ctx.arc(CX, y, 14, 0, Math.PI * 2);
    ctx.fill();
  }
  furBand(ctx, CX - 315, 1082, 630, 66);
}

// ---------- poses ----------

const DOWN_LEFT = [[CX - 170, 740], [CX - 215, 900]];
const DOWN_RIGHT = [[CX + 170, 740], [CX + 215, 900]];

export const POSES = [
  {
    id: "wave",
    name: "Hello there!",
    draw(ctx, head) {
      legs(ctx);
      jacket(ctx);
      arm(ctx, DOWN_RIGHT);
      arm(ctx, [[CX - 165, 740], [CX - 270, 650], [CX - 300, 520]]);
      collar(ctx);
      ctx.drawImage(head, 0, 0);
      beard(ctx, "full");
      cartoonHat(ctx);
    },
  },
  {
    id: "gift",
    name: "Gift giver",
    draw(ctx, head) {
      legs(ctx);
      jacket(ctx);
      arm(ctx, [[CX - 170, 740], [CX - 215, 860], [CX - 150, 905]], { hand: false });
      arm(ctx, [[CX + 170, 740], [CX + 215, 860], [CX + 150, 905]], { hand: false });
      giftBox(ctx, CX - 125, 820, 250, 200);
      mitten(ctx, CX - 132, 915, 44);
      mitten(ctx, CX + 132, 915, 44);
      collar(ctx);
      ctx.drawImage(head, 0, 0);
      beard(ctx, "moustache");
      cartoonHat(ctx, -1);
    },
  },
  {
    id: "cocoa",
    name: "Cocoa break",
    draw(ctx, head) {
      // cross-legged
      for (const s of [-1, 1]) {
        ctx.fillStyle = s < 0 ? C.red : C.redDark;
        ctx.beginPath();
        ctx.ellipse(CX + s * 120, 1065, 170, 66, s * 0.08, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = C.boot;
        ctx.beginPath();
        ctx.ellipse(CX + s * 285, 1072, 70, 52, 0, 0, Math.PI * 2);
        ctx.fill();
        furBand(ctx, CX + s * 230 - 22, 1028, 44, 88);
      }
      jacket(ctx, { hemY: 1000 });
      arm(ctx, [[CX - 170, 740], [CX - 200, 880], [CX - 105, 950]], { hand: false });
      arm(ctx, [[CX + 170, 740], [CX + 200, 880], [CX + 105, 950]], { hand: false });
      mug(ctx, CX, 880);
      mitten(ctx, CX - 80, 960, 42);
      mitten(ctx, CX + 80, 960, 42);
      collar(ctx);
      ctx.drawImage(head, 0, 0);
      beard(ctx, "full");
      cartoonHat(ctx);
    },
  },
  {
    id: "reindeer",
    name: "Best buddies",
    draw(ctx, head) {
      legs(ctx);
      jacket(ctx);
      arm(ctx, DOWN_LEFT);
      plushReindeer(ctx, CX + 245, 935);
      arm(ctx, [[CX + 165, 740], [CX + 175, 880], [CX + 150, 960]]);
      collar(ctx);
      ctx.drawImage(head, 0, 0);
      beard(ctx, "moustache");
      cartoonHat(ctx, -1);
    },
  },
  {
    id: "dress",
    name: "Holiday glam",
    draw(ctx, head) {
      for (const s of [-1, 1]) {
        ctx.fillStyle = "#f8f4ee";
        ctx.fillRect(CX + s * 80 - 30, 1100, 60, 70);
        ctx.fillStyle = C.boot;
        ctx.beginPath();
        ctx.roundRect(CX + s * 80 - 48, 1150, 96 + s * 10, 70, [36, 36, 24, 24]);
        ctx.fill();
      }
      dress(ctx);
      arm(ctx, [[CX - 160, 740], [CX - 230, 880], [CX - 250, 960]]);
      arm(ctx, [[CX + 160, 740], [CX + 230, 880], [CX + 250, 960]]);
      collar(ctx);
      ctx.drawImage(head, 0, 0);
      // rosy cheeks instead of a beard
      ctx.fillStyle = "rgba(255,120,130,0.22)";
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(CX + s * 0.62 * EYE_DIST, EYES.y + 0.6 * EYE_DIST, 0.22 * EYE_DIST, 0.13 * EYE_DIST, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      cartoonHat(ctx);
    },
  },
  {
    id: "candy",
    name: "Sweet tooth",
    draw(ctx, head) {
      candyCane(ctx);
      legs(ctx);
      jacket(ctx);
      arm(ctx, DOWN_RIGHT);
      arm(ctx, [[CX - 165, 740], [CX - 250, 820], [CX - 300, 870]]);
      collar(ctx);
      ctx.drawImage(head, 0, 0);
      beard(ctx, "full");
      cartoonHat(ctx, -1);
    },
  },
];

/** White die-cut border plus a soft drop shadow around whatever is on the canvas. */
function stickerize(fig) {
  const out = makeCanvas(fig.width, fig.height);
  const ctx = out.getContext("2d");
  const white = copyCanvas(fig);
  const w = white.getContext("2d");
  w.globalCompositeOperation = "source-in";
  w.fillStyle = "#fff";
  w.fillRect(0, 0, white.width, white.height);
  const dark = blurred(fig, 10);
  const dctx = dark.getContext("2d");
  dctx.globalCompositeOperation = "source-in";
  dctx.fillStyle = "#000";
  dctx.fillRect(0, 0, dark.width, dark.height);
  ctx.save();
  ctx.globalAlpha = 0.3;
  ctx.drawImage(dark, 10, 22, fig.width, fig.height);
  ctx.restore();
  for (let k = 0; k < 28; k++) {
    const a = (k / 28) * Math.PI * 2;
    ctx.drawImage(white, Math.cos(a) * OUTLINE, Math.sin(a) * OUTLINE);
  }
  ctx.drawImage(fig, 0, 0);
  return out;
}

/** One finished sticker (transparent background) for a pose. */
export function renderSticker(pose, head) {
  const fig = makeCanvas(FIG.W, FIG.H);
  const ctx = fig.getContext("2d");
  ctx.imageSmoothingQuality = "high";
  pose.draw(ctx, head);
  return stickerize(fig);
}

/** All the stickers laid out on paper, ready to share as one picture. */
export function renderSheet(stickers) {
  const W = 1080, H = 1350;
  const c = makeCanvas(W, H);
  const ctx = c.getContext("2d");
  const bg = ctx.createRadialGradient(W / 2, H / 2, 100, W / 2, H / 2, 900);
  bg.addColorStop(0, "#f7f6f3");
  bg.addColorStop(1, "#dedcd7");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  // faint paper creases
  ctx.strokeStyle = "rgba(255,255,255,0.55)";
  ctx.lineWidth = 2;
  for (const [x0, y0, x1, y1] of [[0, 300, 1080, 520], [200, 0, 420, 1350], [0, 1000, 1080, 820], [760, 0, 640, 1350]]) {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }
  const cellW = 330, cellH = cellW * (FIG.H / FIG.W);
  const xs = [30, 375, 720];
  stickers.slice(0, 3).forEach((s, i) => ctx.drawImage(s, xs[i], 20, cellW, cellH));
  stickers.slice(3, 6).forEach((s, i) => ctx.drawImage(s, xs[i], H - cellH - 20, cellW, cellH));
  ctx.textAlign = "center";
  ctx.fillStyle = "#2b2b2b";
  ctx.font = '120px "Great Vibes", "Snell Roundhand", cursive';
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.18)";
  ctx.shadowOffsetY = 6;
  ctx.shadowBlur = 8;
  ctx.fillText("My Santa Squad", W / 2, H / 2 + 20);
  ctx.restore();
  ctx.font = '700 26px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = "#3a3a3a";
  const label = `SECRET SANTA · ${christmasYear()}`;
  const chars = [...label];
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  let x = W / 2 - (widths.reduce((a, b) => a + b, 0) + 6 * (chars.length - 1)) / 2;
  ctx.textAlign = "left";
  chars.forEach((ch, i) => {
    ctx.fillText(ch, x, H / 2 + 76);
    x += widths[i] + 6;
  });
  return c;
}
