/* Shared 3D scene kit (three.js loaded from CDN on demand).
 * mount(canvas, build, {mode:"scroll"|"ambient", offsetX})
 *  - scroll: canvas is fixed and full-viewport; scene progress follows page scroll (0..1).
 *  - ambient: canvas sits inside a container; pauses when off screen.
 * Always degrades: no WebGL / blocked CDN / context loss -> <html class="no3d"> and the page stays fully usable.
 */
const THREE_URL = "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

export function glyphTexture(THREE, text, o = {}) {
  const size = o.size || 256;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d");
  if (o.bg) { g.fillStyle = o.bg; g.fillRect(0, 0, size, size); }
  g.fillStyle = o.color || "#fff";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = `${o.weight || 700} ${Math.floor(size * (o.scale || 0.6))}px ${o.font || "sans-serif"}`;
  g.fillText(text, size / 2, size / 2 + size * 0.03);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export async function mount(canvas, build, opts = {}) {
  const root = document.documentElement;
  const mode = opts.mode || "scroll";
  const fail = () => { root.classList.add("no3d"); };

  const mq = matchMedia("(prefers-reduced-motion: reduce)");
  let reduced = mq.matches;

  let THREE;
  try { THREE = await import(THREE_URL); } catch (e) { return fail(); }
  try {
    const probe = document.createElement("canvas");
    if (!(probe.getContext("webgl2") || probe.getContext("webgl"))) return fail();
  } catch (e) { return fail(); }

  const lowEnd = (navigator.hardwareConcurrency || 4) <= 4 || (navigator.deviceMemory || 4) <= 2;
  const quality = lowEnd || innerWidth < 700 ? 0 : 1;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: quality > 0, alpha: true, powerPreference: "low-power" });
  } catch (e) { return fail(); }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, quality ? 1.75 : 1.25));
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 220);
  const api = build({ THREE, scene, camera, renderer, quality, mode, glyph: (t, o) => glyphTexture(THREE, t, o) });
  const update = api.update;

  let W = 1, H = 1;
  function size() {
    W = Math.max(1, canvas.clientWidth); H = Math.max(1, canvas.clientHeight);
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    const shift = mode === "scroll" && W >= 900 ? (opts.offsetX || 0) : 0;
    if (shift) camera.setViewOffset(W, H, -W * shift, 0, W, H); else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    if (api.resize) api.resize(camera.aspect);
  }
  size();
  new ResizeObserver(() => { size(); if (reduced) draw(0, 0); }).observe(canvas);

  const ptr = { x: 0, y: 0, tx: 0, ty: 0 };
  addEventListener("pointermove", (e) => {
    ptr.tx = (e.clientX / innerWidth) * 2 - 1;
    ptr.ty = (e.clientY / innerHeight) * 2 - 1;
  }, { passive: true });

  let target = 0, p = 0;
  const readScroll = () => {
    if (mode !== "scroll") return;
    if (opts.progress) { target = opts.progress(); return; }
    const m = root.scrollHeight - innerHeight;
    target = m > 0 ? Math.min(1, Math.max(0, scrollY / m)) : 0;
  };
  addEventListener("scroll", readScroll, { passive: true });
  addEventListener("resize", readScroll, { passive: true });
  readScroll();
  p = target;

  function draw(t, dt) {
    update(t, dt, p, ptr, reduced);
    renderer.render(scene, camera);
  }

  let last = performance.now(), raf = 0, visible = true, ready = false;
  function loop(now) {
    raf = requestAnimationFrame(loop);
    if (!visible || document.hidden || reduced) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    p += (target - p) * (1 - Math.pow(0.0015, dt));
    ptr.x += (ptr.tx - ptr.x) * 0.06; ptr.y += (ptr.ty - ptr.y) * 0.06;
    draw(now / 1000, dt);
    if (!ready) { ready = true; root.classList.add(mode === "scroll" && !opts.progress ? "ready3d" : "ready3d-stage"); }
  }

  if (mode === "ambient" || opts.progress) {
    new IntersectionObserver((e) => { visible = e[0].isIntersecting; }, { threshold: 0 }).observe(canvas);
  }
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); cancelAnimationFrame(raf); fail(); });

  mq.addEventListener("change", (e) => {
    reduced = e.matches;
    if (reduced) { draw(0, 0); } else { last = performance.now(); }
  });

  if (reduced) { draw(0, 0); root.classList.add(mode === "scroll" && !opts.progress ? "ready3d" : "ready3d-stage"); }
  raf = requestAnimationFrame(loop);
}
