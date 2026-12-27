import * as THREE from 'three';
import handUrl from '@fontsource/covered-by-your-grace/files/covered-by-your-grace-latin-400-normal.woff2';

// Seeded random, so the wear is the same on every load.
let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

function canvas(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  return c;
}
function tex(c, { color = false, mm = null } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 8;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  if (mm) { // extruded shapes carry UVs in millimetres
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1 / mm, 1 / mm);
  }
  return t;
}
function noise(ctx, w, h, lo, hi) {
  const d = ctx.createImageData(w, h);
  for (let i = 0; i < d.data.length; i += 4) {
    const v = lo + rnd() * (hi - lo);
    d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255;
  }
  ctx.putImageData(d, 0, 0);
}

export const plasticGrain = () => tex(canvas(512, 512, (c, w, h) => {
  noise(c, w, h, 90, 165);
}), { mm: 26 });

export function brushed() {
  const make = (lo, hi, scratches) => canvas(1024, 1024, (c, w, h) => {
    c.fillStyle = `rgb(${(lo + hi) / 2},${(lo + hi) / 2},${(lo + hi) / 2})`;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) {
      const v = lo + rnd() * (hi - lo) | 0, x = rnd() * w, len = 60 + rnd() * 500;
      c.strokeStyle = `rgba(${v},${v},${v},.35)`;
      c.lineWidth = .5 + rnd();
      const y = rnd() * h;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + len, y); c.moveTo(x - w, y); c.lineTo(x - w + len, y); c.stroke();
    }
    for (let i = 0; i < scratches; i++) {
      c.strokeStyle = `rgba(255,255,255,${.15 + rnd() * .3})`; c.lineWidth = .8;
      const x = rnd() * w, y = rnd() * h, a = rnd() * 6.28, l = 20 + rnd() * 110;
      c.beginPath(); c.moveTo(x, y);
      c.quadraticCurveTo(x + Math.cos(a) * l / 2 + 6, y + Math.sin(a) * l / 2, x + Math.cos(a) * l, y + Math.sin(a) * l);
      c.stroke();
    }
  });
  return { rough: tex(make(95, 190, 26), { mm: 62 }), bump: tex(make(100, 155, 0), { mm: 62 }) };
}

export const turned = () => { // hub: concentric lathe marks, UV centred on the spindle
  const t = tex(canvas(1024, 1024, (c, w) => {
    c.fillStyle = '#808080'; c.fillRect(0, 0, w, w);
    for (let r = 2; r < 512; r += .8) {
      const v = 95 + rnd() * 70 | 0;
      c.strokeStyle = `rgb(${v},${v},${v})`; c.lineWidth = 1;
      c.beginPath(); c.arc(512, 512, r, 0, 6.3); c.stroke();
    }
  }));
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.repeat.set(1 / 32, 1 / 32); t.offset.set(.5, .5);
  return t;
};

export const fabric = () => tex(canvas(512, 512, (c, w, h) => {
  noise(c, w, h, 200, 235);
  for (let i = 0; i < 5200; i++) {
    const v = 185 + rnd() * 70 | 0, x = rnd() * w, y = rnd() * h, a = rnd() * 6.28, l = 8 + rnd() * 26;
    c.strokeStyle = `rgba(${v},${v},${v},.5)`; c.lineWidth = .7 + rnd();
    c.beginPath(); c.moveTo(x, y);
    c.quadraticCurveTo(x + 6 * rnd(), y + 6 * rnd(), x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke();
  }
}), { color: true, mm: 24 });

// Magnetic film. The faint scuffs and tonal patches are what make rotation readable.
export function film() {
  const S = 2048, M = S / 2, k = S / 86;
  const centre = t => { t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.repeat.set(1 / 86, 1 / 86); t.offset.set(.5, .5); return t; };
  const scuffs = Array.from({ length: 46 }, () => ({ r: (17 + rnd() * 25) * k, a: rnd() * 6.28, l: .08 + rnd() * .7, o: rnd() }));
  const patches = Array.from({ length: 9 }, (_, i) => ({ a: i * .698 + rnd() * .4, w: .06 + rnd() * .16, o: rnd() }));
  const paint = (c, base, ring, mark, gain) => {
    c.fillStyle = base; c.fillRect(0, 0, S, S);
    for (const p of patches) {
      const g = c.createRadialGradient(M, M, 14 * k, M, M, 43 * k);
      g.addColorStop(0, `rgba(${mark},0)`); g.addColorStop(.5, `rgba(${mark},${(.05 + p.o * .1) * gain * 6 / 28})`); g.addColorStop(1, `rgba(${mark},.004)`);
      c.fillStyle = g;
      for (let s = 0; s < 28; s++) { // stacked wedges give soft edges
        c.beginPath(); c.moveTo(M, M); c.arc(M, M, 43 * k, p.a - p.w * (s + 1) / 28, p.a + p.w * (s + 1) / 28); c.fill();
      }
    }
    for (let r = 20; r < 41; r += .1875 * 2) {
      c.strokeStyle = `rgba(${ring},${.03 + rnd() * .07})`; c.lineWidth = 1.4;
      c.beginPath(); c.arc(M, M, r * k, 0, 6.3); c.stroke();
    }
    for (const s of scuffs) {
      c.strokeStyle = `rgba(${mark},${(.12 + s.o * .3) * gain})`; c.lineWidth = 1 + s.o * 2.2; c.lineCap = 'round';
      c.beginPath(); c.arc(M, M, s.r, s.a, s.a + s.l); c.stroke();
    }
  };
  return {
    map: centre(tex(canvas(S, S, c => paint(c, '#40362f', '16,11,8', '176,156,138', .85)), { color: true })),
    rough: centre(tex(canvas(S, S, c => paint(c, '#5c5c5c', '150,150,150', '200,200,200', .7)))),
  };
}

export async function label(w, h, foldAt) { // millimetres; foldAt = where the front ends
  try {
    const f = new FontFace('Hand', `url(${handUrl})`);
    document.fonts.add(await f.load());
  } catch { /* falls back to a system hand below */ }
  const k = 26, hand = s => `${s * k}px Hand, "Bradley Hand", "Segoe Print", cursive`;
  const print = (s, wt = 700) => `${wt} ${s * k}px "Helvetica Neue", Arial, sans-serif`;
  const t = tex(canvas(w * k, h * k, (c, W, H) => {
    c.beginPath(); c.roundRect(0, 0, W, H, 1.6 * k); c.clip();
    c.fillStyle = '#efece2'; c.fillRect(0, 0, W, H);
    // printed header
    c.fillStyle = '#c8372d'; c.fillRect(0, 0, W, 8 * k);
    c.fillStyle = '#e9a23b'; c.fillRect(0, 8 * k, W, 1.1 * k);
    c.fillStyle = '#fbf8ef'; c.textBaseline = 'middle';
    c.font = print(4.1, 800); c.fillText('MF 2HD', 3.4 * k, 4.2 * k);
    c.font = print(2.2, 500); c.textAlign = 'right';
    c.fillText('Double sided  High density', (w - 3.4) * k, 3.1 * k);
    c.fillText('135 TPI  1.44 MB formatted', (w - 3.4) * k, 5.8 * k);
    // rules
    c.textAlign = 'left';
    for (let y = 18; y < foldAt - 3; y += 7.6) {
      c.fillStyle = 'rgba(70,96,140,.55)'; c.fillRect(3.4 * k, y * k, (w - 6.8) * k, .14 * k);
    }
    // handwriting
    const write = (s, x, y, size, col, rot = 0) => {
      c.save(); c.translate(x * k, y * k); c.rotate(rot);
      c.font = hand(size); c.fillStyle = col; c.textBaseline = 'alphabetic';
      c.fillText(s, 0, 0); c.restore();
    };
    write('GAMES  disk 1 of 3', 4.6, 17.3, 8.4, '#1d2a5c', -.012);
    write('saves + high scores', 5, 32.6, 6.8, '#1d2a5c', -.006);
    write("backup 14 / 3 / 94", 5, 40.2, 6.8, '#1d2a5c', .006);
    write("DON'T FORMAT !!", 29, 48.2, 6.8, '#b3261e', -.035);
    c.strokeStyle = '#b3261e'; c.lineWidth = .4 * k; c.lineCap = 'round';
    c.beginPath(); c.moveTo(29 * k, 49.9 * k); c.quadraticCurveTo(46 * k, 48.6 * k, 66 * k, 48.4 * k); c.stroke();
    // back flap, printed upside down so it reads when the disk is turned end over end
    c.fillStyle = '#c8372d'; c.fillRect(0, H - 1.2 * k, W, 1.2 * k);
    // wear: grubby edges, fold line, a few specks
    c.fillStyle = 'rgba(90,75,50,.10)'; c.fillRect(0, (foldAt - .2) * k, W, .5 * k);
    for (let i = 0; i < 420; i++) {
      const edge = rnd() < .7, x = rnd() * W, y = edge ? (rnd() < .5 ? rnd() * 2 * k + 9 * k : foldAt * k - rnd() * 3 * k) : rnd() * H;
      c.fillStyle = `rgba(95,78,52,${rnd() * .12})`;
      c.beginPath(); c.ellipse(x, y, rnd() * .5 * k, rnd() * .22 * k, rnd() * 3, 0, 6.3); c.fill();
    }
    const g = c.createRadialGradient(W * .9, foldAt * k * .9, 0, W * .9, foldAt * k * .9, 13 * k);
    g.addColorStop(0, 'rgba(120,95,55,.16)'); g.addColorStop(1, 'rgba(120,95,55,0)');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
  }), { color: true });
  return t;
}

export const shadowBlob = () => tex(canvas(512, 256, (c) => {
  c.scale(1, .5);
  const g = c.createRadialGradient(256, 256, 0, 256, 256, 256);
  g.addColorStop(0, 'rgba(40,30,15,.55)'); g.addColorStop(.35, 'rgba(40,30,15,.28)'); g.addColorStop(1, 'rgba(40,30,15,0)');
  c.fillStyle = g; c.fillRect(0, 0, 512, 512);
}), { color: true });
