// Uli wall: Igbo line-painting motifs (spirals, concentric moons, zigzag snake paths, dotted rows, kite shapes)
// drawn stroke by stroke with the brush engine as the page scrolls. Lines are fine and even, as uli is.
import { mk, drawSeq } from './brush.js';
import { mulberry, clamp } from './lib.js';
const ss = t => (t = clamp(t), t * t * (3 - 2 * t));

const LINE = { tone: .94, dry: .12, wet: .15, prof: 'even', rough: .06 };
const line = (pts, w, seed) => mk(pts, { ...LINE, w, seed, nb: 10 });
const dot = (x, y, r, seed) => mk([[x - r * .3, y], [x + r * .3, y + r * .05]], { ...LINE, w: r * 2, prof: 'dot', seed, nb: 6 });

function spiral(cx, cy, r, turns, w, seed) {
  const pts = [], n = Math.ceil(turns * 40);
  for (let i = 0; i <= n; i++) { const t = i / n, a = t * turns * Math.PI * 2; pts.push([cx + Math.cos(a) * r * t, cy + Math.sin(a) * r * t, 1]); }
  return [line(pts, w, seed)];
}
function ring(cx, cy, r, w, seed, gap = .12) {
  const pts = [], n = 48, a0 = seed % 6;
  for (let i = 0; i <= n; i++) { const a = a0 + i / n * Math.PI * 2 * (1 - gap); pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
  return line(pts, w, seed);
}
// onwa: a moon of concentric rings ringed with dots
function moon(cx, cy, r, w, seed) {
  const S = [ring(cx, cy, r, w, seed), ring(cx, cy, r * .66, w, seed + 1), ring(cx, cy, r * .3, w, seed + 2, .05)];
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; S.push(dot(cx + Math.cos(a) * r * 1.28, cy + Math.sin(a) * r * 1.28, w * 1.3, seed + 10 + i)); }
  return S;
}
// eke: the python's path, a long wave with a parallel line and dots in its bends
function snake(x0, y0, len, amp, w, seed) {
  const a = [], b = [], n = 60, S = [];
  for (let i = 0; i <= n; i++) { const t = i / n, x = x0 + t * len, y = y0 + Math.sin(t * Math.PI * 4) * amp; a.push([x, y]); b.push([x, y + amp * .55]); }
  S.push(line(a, w, seed), line(b, w * .8, seed + 1));
  for (let k = 0; k < 4; k++) { const t = (k + .25) / 4, x = x0 + t * len, y = y0 + Math.sin(t * Math.PI * 4) * amp; S.push(dot(x, y + (k % 2 ? -1 : 1) * amp * .6 + amp * .27, w * 1.4, seed + 5 + k)); }
  return S;
}
// a zigzag band with dots in each triangle
function zigzag(x0, y0, len, h, w, seed) {
  const pts = [], n = Math.max(4, Math.round(len / (h * 1.1))), S = [];
  for (let i = 0; i <= n; i++) pts.push([x0 + i / n * len, y0 + (i % 2 ? -h / 2 : h / 2)]);
  S.push(line(pts, w, seed), line([[x0, y0 + h * .8], [x0 + len, y0 + h * .8]], w * .7, seed + 1));
  for (let i = 0; i < n; i++) S.push(dot(x0 + (i + .5) / n * len, y0 + (i % 2 ? h * .18 : -h * .18), w * 1.2, seed + 3 + i));
  return S;
}
// egbe: kite, a diamond with curved inner lines
function kite(cx, cy, r, w, seed) {
  const P = [[cx, cy - r], [cx + r * .7, cy], [cx, cy + r], [cx - r * .7, cy], [cx, cy - r]];
  return [line(P, w, seed), line([[cx, cy - r * .6], [cx + r * .2, cy], [cx, cy + r * .6]], w * .8, seed + 1), line([[cx, cy - r * .6], [cx - r * .2, cy], [cx, cy + r * .6]], w * .8, seed + 2), dot(cx, cy, w * 1.6, seed + 3)];
}
function dots(x0, y0, len, n, w, seed) { const S = []; for (let i = 0; i < n; i++) S.push(dot(x0 + i / (n - 1) * len, y0, w * 1.2, seed + i)); return S; }

// The wall. sec: camera x (layer px) at each section start. Items: { x, y, strokes } in layer px, drawn relative to (x, y).
export function uliWall(W, H, sec, cssW) {
  const s = H / 1000, z = Math.min(1, Math.max(.55, W / (H * 1.4))), w = 3.2 * s * (cssW < 700 ? .8 : 1), R = mulberry(5), out = [];
  const at = i => sec[Math.min(i, sec.length - 1)] + Math.max(0, i - sec.length + 1) * W * .6;
  const put = (x, y, strokes) => out.push({ x, y, strokes });
  put(at(0) + W * .02, H * .9, [...dots(0, 0, W * 1.8, 40, w, 1)]);
  put(at(1) + W * .58, H * .62, moon(0, 0, 120 * s * z, w, 20));
  put(at(1) + W * .1, H * .86, snake(0, 0, W * .9, 26 * s, w, 40));
  put(at(2) + W * .66, H * .3, spiral(0, 0, 130 * s * z, 3.2, w, 60));
  put(at(2) + W * .62, H * .72, zigzag(0, 0, W * .34, 46 * s, w, 70));
  put(at(3) + W * .6, H * .55, [...kite(0, 0, 110 * s * z, w, 90), ...kite(200 * s * z, 40 * s, 70 * s * z, w, 95)]);
  put(at(3) + W * .2, H * .9, snake(0, 0, W * 1.1, 22 * s, w, 110));
  put(at(4) + W * .7, H * .45, [...moon(0, 0, 80 * s * z, w, 130), ...spiral(0, 260 * s, 70 * s * z, 2.4, w, 140)]);
  for (const it of out) it.len = it.strokes.reduce((a, k) => a + k.len, 0);
  return out;
}

// Hero art: a large uli spiral ringed with dots, drawn in a page element's box.
export function uliSpiral() {
  let S, key;
  return (c, r, p) => {
    if (key !== r.w + 'x' + r.h) {
      key = r.w + 'x' + r.h; const cx = r.w / 2, cy = r.h / 2, R0 = Math.min(r.w, r.h) * .42, w = Math.max(2.5, R0 * .025);
      S = [...spiral(cx, cy, R0 * .72, 3.4, w * 1.3, 7), ring(cx, cy, R0 * .86, w, 8), ...Array.from({ length: 28 }, (_, i) => { const a = i / 28 * Math.PI * 2; return dot(cx + Math.cos(a) * R0, cy + Math.sin(a) * R0, w * 1.4, 30 + i); })];
    }
    drawSeq(c, S, ss(p), 1, .02);
  };
}
