// Live ink-wash stage: rice paper, a handscroll landscape that paints itself in as the page scrolls,
// marks pinned to page elements (calligraphy, seal, tone contours) and a brush that follows the pointer.
// Renders only when something changed. Built on the Lemo-Opuscar ink engine (see LICENSE).
import { makeComp, layerSet } from './paper.js';
import { mk, draw, drawSeq, blot, mass, qpts, TONE } from './brush.js';
import { ridgeFn, mountainLayer, cun, cliff, pine, reed } from './land.js';
import { clamp, lerp, mulberry } from './lib.js';
import { uliWall } from './uli.js';

export const VERM = 'rgb(176,46,34)';
export const FONT = 'Georgia, serif';
const ss = t => (t = clamp(t), t * t * (3 - 2 * t));
const NOPAINT = 'a,button,input,textarea,select,label,h1,h2,h3,p,li,summary,[data-nopaint]';

// Draw src (w×h) into a scratch canvas, masked by a soft wipe at progress p. dir: right | up | down
let scr, sx;
function wipe(src, w, h, p, dir) {
  if (!scr) { scr = document.createElement('canvas'); sx = scr.getContext('2d'); }
  if (scr.width < w || scr.height < h) { scr.width = Math.max(scr.width, w); scr.height = Math.max(scr.height, h); }
  sx.globalCompositeOperation = 'source-over'; sx.globalAlpha = 1; sx.clearRect(0, 0, w, h); sx.drawImage(src, 0, 0);
  const e = .3, a = lerp(-e, 1, p);
  const g = dir === 'right' ? sx.createLinearGradient(a * w, 0, (a + e) * w, 0)
    : dir === 'down' ? sx.createLinearGradient(0, a * h, 0, (a + e) * h)
    : sx.createLinearGradient(0, (1 - a) * h, 0, (1 - a - e) * h);
  g.addColorStop(0, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)');
  sx.globalCompositeOperation = 'destination-in'; sx.fillStyle = g; sx.fillRect(0, 0, w, h);
  sx.globalCompositeOperation = 'source-over';
  return scr;
}

function sprite(w, h, paint) {
  const S = layerSet(Math.max(1, Math.ceil(w)), Math.max(1, Math.ceil(h)));
  paint(S.ink, S);
  return S;
}

// The handscroll. sec: camera x (layer px) at which each page section starts.
function shanshui(W, H, sec, cssW) {
  const s = H / 1000, z = clamp(W / (H * 1.4), .55, 1), R = mulberry(7), out = [];
  const at = i => sec[Math.min(i, sec.length - 1)] + Math.max(0, i - sec.length + 1) * W * .6;
  const end = at(sec.length) + W * 1.4;

  // Far ranges, pale, the whole length of the scroll
  const fh = Math.round(H * .44), peaks = [];
  for (let x = -200 * s; x < end; x += (380 + R() * 420) * s) peaks.push([x, (80 + R() * 170) * s * z, (120 + R() * 140) * s]);
  const fr = ridgeFn(peaks, fh * .64, 3, 16 * s);
  out.push({ x: 0, y: H * .5, dir: 'fade', S: sprite(end, fh, (c, S) => S.cw.drawImage(mountainLayer({ W: S.W, H: fh, ridge: fr, depth: 230 * s, tone: TONE.qing, rim: .4, rimW: 12 * s, mist: 1, seed: 2 }), 0, 0)) });

  // Reeds at the water's edge
  const reeds = (seed, n) => sprite(300 * s * z, 320 * s, c => {
    const r = mulberry(seed);
    for (let i = 0; i < n; i++) reed(c, (30 + r() * 220) * s * z, 318 * s, (140 + r() * 150) * s * z, s * z, seed + i, (r() - .35) * .5, .6 + r() * .3);
  });
  out.push({ x: at(1) + W * .02, y: H - 320 * s, dir: 'up', S: reeds(21, 7) });

  // A boat on blank-paper water, one vermilion accent
  out.push({ x: at(1) + W * (z < .8 ? .35 : .6), y: H * .74, dir: 'right', S: sprite(320 * s, 170 * s, c => {
    const k = s * z, ox = 160 * s, oy = 110 * s;
    draw(c, mk(qpts(ox - 120 * k, oy - 10 * k, ox, oy + 18 * k, ox + 120 * k, oy - 14 * k, 10, .7, .9), { w: 13 * k, tone: .82, dry: .3, wet: .4, prof: 'lens', darkDir: [0, 1], side: .7, seed: 31 }));
    mass(c.wet, [[ox - 8 * k, oy - 8 * k], [ox + 14 * k, oy - 8 * k], [ox + 8 * k, oy - 50 * k], [ox - 4 * k, oy - 52 * k]], .4, 2 * k, 4);
    mass(c.wet, [[ox - 26 * k, oy - 48 * k], [ox + 2 * k, oy - 68 * k], [ox + 28 * k, oy - 47 * k]], .88, 1.5 * k, 5);
    draw(c, mk([[ox + 46 * k, oy - 96 * k], [ox + 8 * k, oy - 30 * k], [ox - 54 * k, oy + 44 * k]], { w: 2.6 * k, tone: .9, dry: .4, prof: 'tip', seed: 33 }));
    c.col.fillStyle = VERM; c.col.beginPath(); c.col.arc(ox + 1 * k, oy - 57 * k, 3.4 * k, 0, 7); c.col.fill();
    for (let i = 0; i < 5; i++) { const y = oy + (16 + i * 9) * k, x = ox + (R() - .5) * 170 * k, l = (40 + R() * 90) * k; draw(c, mk([[x - l / 2, y], [x + l / 2, y + (R() - .5) * 3 * k]], { w: 2.2 * k, tone: .4, dry: .75, prof: 'tip', seed: 40 + i })); }
  }) });

  // Cliff and old pine
  const mid = cssW < 1100 && z >= .8, ck = mid ? .72 : 1;   // mid-size screens: smaller and further right, clear of the text
  const cs = 1.45 * s * z * ck, ps = 1.05 * s * z * ck, top = 270 * ps;
  out.push({ x: at(2) + W * (z < .8 ? .42 : mid ? .7 : .64), y: H * .55 - top, dir: 'up', S: sprite(300 * cs, top + 280 * cs, c => { cliff(c, 45 * cs, top, cs, 3, 1); pine(c, 115 * cs, top + 2 * cs, ps, 5); }) });

  // Middle range with hemp-fibre texture and moss dots
  const mw = W * 1.15, mh = H * .42;
  const mr = ridgeFn([[.25 * mw, 210 * s * z, 190 * s], [.55 * mw, 300 * s * z, 160 * s], [.85 * mw, 170 * s * z, 200 * s]], mh * .92, 9, 14 * s);
  out.push({ x: at(3) + W * .42, y: H - mh, dir: 'right', S: sprite(mw, mh, (c, S) => {
    S.cw.drawImage(mountainLayer({ W: S.W, H: S.H, ridge: mr, depth: 260 * s, tone: TONE.dan, rim: .75, rimW: 12 * s, mist: .8, seed: 5 }), 0, 0);
    cun(c, { x0: 0, x1: mw, ridge: mr, tone: .3, seed: 11, cunW: s, cunLen: s, mossR: s });
  }) });

  out.push({ x: at(4) + W * .72, y: H - 320 * s, dir: 'up', S: reeds(57, 5) });
  return out;
}

// Mounts the stage on a canvas. o.pan(): camera x in CSS px. o.sections(): CSS px camera x of each section start.
// o.brush: paint with the pointer. Returns { mark, play } or null without WebGL2.
export function mountInk(canvas, o = {}) {
  const root = document.documentElement, calm = matchMedia('(prefers-reduced-motion: reduce)');
  let comp;
  try { comp = makeComp(canvas); } catch (e) { root.classList.add('noink'); return null; }
  root.classList.add('ink');
  const pan = o.pan || (() => 0), sections = o.sections || (() => [0]);
  let W = 0, H = 0, q = 1, L, items = [], built = '', raf = 0, t0 = performance.now(), cr = canvas.getBoundingClientRect();
  const marks = [], user = [];

  function size() {
    cr = canvas.getBoundingClientRect();
    q = Math.min(devicePixelRatio || 1, cr.width < 700 ? 1 : 1.25);
    const w = Math.max(1, Math.round(cr.width * q)), h = Math.max(1, Math.round(cr.height * q));
    if (w === W && h === H && L) return;
    W = w; H = h; canvas.width = W; canvas.height = H; L = layerSet(W, H);
    // Rebuild the landscape on a width change or a big height change (not for a phone's URL bar)
    if (Math.abs(H - (+built.split('x')[1] || 0)) > H * .15 || !built.startsWith(W + 'x')) {
      built = W + 'x' + H;
      items = (o.world === 'uli' ? uliWall : shanshui)(W, H, sections().map(v => v * q), cr.width);
      for (const it of items) if (it.strokes) { const xs = it.strokes.flatMap(k => k.P.map(p => p[0])); it.X0 = Math.min(...xs); it.W = Math.max(1, ...xs); }
    }
    req();
  }

  // Marks: page-anchored ink. paint(ctx, rect, p) where rect is in layer px.
  function mark(el, paint, opt = {}) {
    const m = { el, paint, dur: opt.dur || 1200, t: null };
    marks.push(m);
    if (opt.on === 'load') m.t = performance.now() + (opt.delay || 0);
    else if (opt.on !== 'manual' && 'IntersectionObserver' in window) {
      const io = new IntersectionObserver(es => { if (es[0].isIntersecting) { io.disconnect(); play(m, opt.delay); } }, { rootMargin: opt.margin || '0px 0px -30% 0px' });
      io.observe(el);
    } else if (opt.on !== 'manual') m.t = 0;
    return m;
  }
  function play(m, delay = 0) { m.t = performance.now() + delay; req(); }

  // Pointer brush
  let stroke = null, down = null;
  const bw = () => clamp(cr.width * .016, 12, 26) * q * (o.brushScale || 1);
  const at = e => [(e.clientX - cr.left) * q, (e.clientY - cr.top) * q];
  if (o.brush) {
    addEventListener('pointerdown', e => {
      if (e.button !== 0 || e.target.closest(NOPAINT)) return;
      const [x, y] = at(e);
      down = { x, y, t: performance.now(), type: e.pointerType };
      if (e.pointerType === 'mouse') { stroke = { pts: [[x, y, .7]], last: down.t, seed: (Math.random() * 1e6) | 0, end: Infinity }; user.push(stroke); e.preventDefault(); }
    });
    addEventListener('pointermove', e => {
      const [x, y] = at(e), now = performance.now();
      if (stroke) {
        const l = stroke.pts[stroke.pts.length - 1], d = Math.hypot(x - l[0], y - l[1]);
        if (d < 3 * q) return;
        const v = d / q / Math.max(4, now - stroke.last);
        stroke.pts.push([x, y, clamp(1.25 - v * .45, .3, 1.15)]); stroke.last = now; stroke.S = null;
        if (stroke.pts.length > 140) { stroke.end = now; const p = stroke.pts[stroke.pts.length - 1]; stroke = { pts: [p], last: now, seed: stroke.seed + 1, end: Infinity }; user.push(stroke); }
        req();
      }
    }, { passive: true });
    addEventListener('pointerup', e => {
      const [x, y] = at(e), now = performance.now();
      if (down && Math.hypot(x - down.x, y - down.y) < 8 * q && now - down.t < 400) {
        if (stroke) user.splice(user.indexOf(stroke), 1);
        user.push({ drop: true, x, y, t: now, seed: (Math.random() * 1e6) | 0, end: now + 900 });
      }
      if (stroke) stroke.end = now;
      stroke = null; down = null; req();
    });
    document.addEventListener('selectstart', e => { if (stroke) e.preventDefault(); });
  }

  function paintUser(now) {
    const w = bw();
    for (let i = user.length - 1; i >= 0; i--) {
      const u = user[i], am = 1 - ss((now - u.end) / 4500);
      if (am <= 0) { user.splice(i, 1); continue; }
      if (u.drop) {
        const g = ss((now - u.t) / 700), r = mulberry(u.seed);
        mass(L.cw, Array.from({ length: 14 }, (_, k) => { const a = k / 14 * 6.283, rr = w * (1.3 + r() * .5) * g; return [u.x + Math.cos(a) * rr, u.y + Math.sin(a) * rr]; }), .5 * am, w * .2, u.seed);
        for (let k = 0; k < 7; k++) { const a = r() * 6.283, d = w * (1.6 + r() * 2.4) * g; blot(L.cw, u.x + Math.cos(a) * d, u.y + Math.sin(a) * d, w * (.08 + r() * .14), .8 * am, a, .7, k); }
        continue;
      }
      if (u.pts.length < 2) continue;
      if (!u.S) u.S = mk(u.pts, { w, tone: TONE.nong, dry: .28, wet: .4, prof: 'even', rough: .14, seed: u.seed, nb: 26 });
      draw(L.ink, u.S, 1, am);
    }
    return user.length > 0;
  }

  function frame(now) {
    raf = 0;
    if (!L) return;
    const cam = calm.matches ? 0 : pan() * q;
    let busy = false;
    L.clear();
    items.forEach((it, i) => {
      const S = it.S || { W: it.W }, x = Math.round(it.x - cam), y = Math.round(it.y);
      if (x > W || x + S.W < 0) return;
      const ip = calm.matches ? 1 : clamp((now - t0 - 250 - i * 260) / 1500);
      if (ip < 1) busy = true;
      const p = ss(Math.min(ip, it.dir === 'fade' ? 1 : clamp((W * 1.02 - x) / (W * .38))));
      // Pieces dissolve into mist as they pan into the text column on the left (on phones the text is everywhere)
      // tr: right edge of the text column (about 600px of text after the page margin), as a fraction of the width
      const wide = W / q > 700, cx = (x + S.W / 2) / W, tr = Math.min(.8, (Math.min(88, cr.width * .06) + 600) / cr.width);
      const left = (x + (it.X0 || 0)) / W;   // motifs are drawn around their centre, so use their real left edge
      const a = it.dir === 'fade' ? 1 : (wide ? ss((left - tr + .02) / .12) : .55 * ss((cx - .1) / .4) + .1);
      if (p <= 0 || a <= .01) return;
      if (it.strokes) { L.xf(1, x, y); drawSeq(L.ink, it.strokes, clamp(p * 1.15), a, .02); L.xf(1, 0, 0); return; }   // uli lines draw themselves in
      for (const k of ['wet', 'dry', 'col']) {
        const c = L.ink[k];
        c.globalAlpha = it.dir === 'fade' ? p : a;
        if (it.dir === 'fade' || p >= 1) c.drawImage(S[k], x, y);
        else c.drawImage(wipe(S[k], S.W, S.H, p, it.dir), 0, 0, S.W, S.H, x, y, S.W, S.H);
        c.globalAlpha = 1;
      }
    });
    for (const m of marks) {
      if (m.t == null || now < m.t) { if (m.t != null) busy = true; continue; }
      const b = m.el.getBoundingClientRect();
      if (b.bottom < cr.top - 200 || b.top > cr.bottom + 200) continue;
      const p = calm.matches ? 1 : clamp((now - m.t) / m.dur);
      if (p < 1) busy = true;
      // Painters work in the element's own box; the context carries its position, so cached strokes stay valid
      L.xf(1, (b.left - cr.left) * q, (b.top - cr.top) * q);
      m.paint(L.ink, { x: 0, y: 0, w: b.width * q, h: b.height * q }, p);
      L.xf(1, 0, 0);
    }
    if (paintUser(now)) busy = true;
    comp(L, null, { paper: [cam, 0, q], bleed: (o.bleed ?? 5.5) * H / 1080, rim: .85, vig: .14, warm: .5, paperCol: o.paperCol });
    if (busy) req();
  }
  function req() { if (!raf) raf = requestAnimationFrame(frame); }

  addEventListener('scroll', req, { passive: true });
  addEventListener('resize', size);
  calm.addEventListener('change', req);
  size();
  requestAnimationFrame(() => root.classList.add('ink-on'));
  return { mark, play, req };
}

// ---- Mark painters (rect in layer px, p in 0..1) ----

// A brush-font character washed in from the top; cached per size.
export function glyph(ch, tone = .9) {
  let cv, key;
  return (c, r, p) => {
    const w = Math.ceil(r.w), h = Math.ceil(r.h);
    if (w < 2 || h < 2) return;
    if (key !== w + 'x' + h) {
      key = w + 'x' + h; cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      const x = cv.getContext('2d'), S = h * .92;
      x.font = `${S}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
      const m = x.measureText(ch);
      x.fillText(ch, w / 2, h / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
    }
    const src = p >= 1 ? cv : wipe(cv, w, h, ss(p), 'down');
    c.wet.globalAlpha = tone * .7; c.wet.drawImage(src, 0, 0, w, h, r.x, r.y, w, h);
    c.dry.globalAlpha = Math.min(1, tone * 1.1); c.dry.drawImage(src, 0, 0, w, h, r.x, r.y, w, h);
    c.wet.globalAlpha = c.dry.globalAlpha = 1;
  };
}

// Vermilion intaglio seal: a slightly irregular red square with the character knocked out, stamped down.
export function seal(ch) {
  let cv, key;
  return (c, r, p) => {
    const S = Math.ceil(Math.min(r.w, r.h));
    if (S < 4) return;
    if (key !== S) {
      key = S; cv = document.createElement('canvas'); cv.width = cv.height = S;
      const x = cv.getContext('2d'), R = mulberry(3), j = S * .02;
      x.beginPath();
      [[0, 0], [1, 0], [1, 1], [0, 1]].forEach(([a, b], i) => { const px = a * S + (R() - .5) * j * 2, py = b * S + (R() - .5) * j * 2; i ? x.lineTo(px, py) : x.moveTo(px, py); });
      x.closePath(); x.fillStyle = VERM; x.fill();
      x.globalCompositeOperation = 'destination-out';
      x.font = `${S * .78}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(ch, S / 2, S * .54);
      for (let i = 0; i < 60; i++) { x.globalAlpha = .4 + .6 * R(); x.beginPath(); x.arc(R() * S, R() * S, S * (.004 + .012 * R()), 0, 7); x.fill(); }
    }
    const k = 1 + .3 * (1 - ss(p * 1.4)), a = ss(p * 2);
    c.col.save(); c.col.globalAlpha = a; c.col.translate(r.x + r.w / 2, r.y + r.h / 2); c.col.scale(k, k); c.col.drawImage(cv, -S / 2, -S / 2); c.col.restore();
  };
}

// A pitch contour brushed above a character (Chao tone letters: 55, 35, 214, 51, neutral).
const CONTOUR = { 1: [[0, 5], [1, 5]], 2: [[0, 3], [1, 5]], 3: [[0, 2], [.45, 1], [1, 4]], 4: [[0, 5], [1, 1]] };
export function tone(n) {
  let S, key;
  return (c, r, p) => {
    const band = r.h * .62, X = u => r.x + r.w * (.12 + .76 * u), Y = v => r.y - r.h * .06 - (v - 1) / 4 * band;
    if (n === 5) { const g = ss(p); blot(c.wet, X(.5), Y(3), r.h * .065 * g, .9 * g, 0, .85, 5); blot(c.dry, X(.5), Y(3), r.h * .05 * g, .9 * g, 0, .85, 6); return; }
    if (key !== r.w + 'x' + r.h) { key = r.w + 'x' + r.h; S = mk(CONTOUR[n].map(([u, v]) => [X(u), Y(v), 1]), { w: r.h * .07, tone: TONE.jiao, dry: .3, wet: .3, prof: 'tip', seed: 70 + n, per: 12 }); }
    draw(c, S, ss(p));
  };
}

// One, two or three horizontal strokes: 一 二 三, written in stroke order.
const BARS = { 1: [[.5, 1]], 2: [[.3, .72], [.72, 1]], 3: [[.2, .82], [.5, .66], [.82, 1]] };
export function bars(n) {
  let S, key;
  return (c, r, p) => {
    if (key !== r.w + 'x' + r.h) {
      key = r.w + 'x' + r.h;
      S = BARS[n].map(([y, len], i) => { const x0 = r.x + r.w * (.5 - len * .46), x1 = r.x + r.w * (.5 + len * .46), yy = r.y + r.h * y;
        return mk([[x0, yy + r.h * .02, .75], [x0 + r.w * .06, yy, 1.1], [(x0 + x1) / 2, yy - r.h * .025, .85], [x1 - r.w * .05, yy - r.h * .03, 1], [x1, yy, 1.2]], { w: r.h * .11, tone: TONE.jiao, dry: .3, wet: .3, prof: 'even', seed: 80 + n * 3 + i, nb: 40 }); });
    }
    drawSeq(c, S, ss(p), 1, .05);
  };
}

// One fast dry stroke under an element: flying white.
export function sweep() {
  let S, key;
  return (c, r, p) => {
    if (key !== r.w + 'x' + r.h) {
      key = r.w + 'x' + r.h;
      const y = r.y + r.h * .96;
      S = mk([[r.x - r.h * .05, y + r.h * .03, .8], [r.x + r.w * .3, y - r.h * .01, 1.1], [r.x + r.w * .75, y - r.h * .04, 1], [r.x + r.w * 1.05, y - r.h * .09, .5]], { w: r.h * .14, tone: TONE.jiao, dry: .72, wet: .1, prof: 'even', rough: .16, seed: 99, nb: 56 });
    }
    draw(c, S, p < .15 ? 0 : ss((p - .15) / .85 * 1.6));
  };
}
