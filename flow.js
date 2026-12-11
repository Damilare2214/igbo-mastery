/* App-page scroll behaviour. Config comes from this script tag's data-* attributes. */
(function () {
  var s = document.currentScript, c = s.dataset, d = document, r = d.documentElement;
  var calm = matchMedia("(prefers-reduced-motion: reduce)");
  var SKIP = "header,nav,footer,canvas,script,style,.modal,.modal-backdrop,.modal-card,.fx-band,.toast,#toast,.site-header,.top,.navbar";

  // 1. Reveal on scroll
  var io = "IntersectionObserver" in window && new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
  }, { threshold: 0.1, rootMargin: "0px 0px -4% 0px" });
  function tag() {
    if (!io) return;
    d.querySelectorAll("section > *, main > *, #app > *, .container > *, .wrap > *").forEach(function (el) {
      if (el.__fx || el.matches(SKIP) || el.closest(".modal,.fx-band,header,nav,footer," + c.hero)) return;
      var p = getComputedStyle(el).position;
      if (p === "fixed" || p === "sticky" || p === "absolute") return;
      el.__fx = 1;
      el.classList.add("fx-rv");
      el.style.setProperty("--fi", Math.min(5, Array.prototype.indexOf.call(el.parentNode.children, el)));
      io.observe(el);
    });
  }

  // 2. Hero drift
  var hero = null;
  function heroFx() {
    hero = d.querySelector(c.hero);
    if (!hero) return;
    hero.classList.add("fx-hero");
    if (calm.matches) { hero.style.removeProperty("--hp"); return; }
    var q = hero.getBoundingClientRect();
    hero.style.setProperty("--hp", Math.max(0, Math.min(1, -q.top / Math.max(1, q.height * 0.9))).toFixed(3));
  }

  // 3. Pinned 3D band after the hero; the renderer is created once and the node is moved back in if the app re-renders.
  var band = d.createElement("section");
  band.className = "fx-band";
  band.style.setProperty("--fx-bg", c.dark);
  band.setAttribute("aria-label", c.h);
  band.innerHTML = '<div class="fx-pin"><canvas class="fx-stage" aria-hidden="true"></canvas><div class="fx-cap"><small></small><h2></h2><p></p></div></div>';
  band.querySelector("small").textContent = c.k;
  band.querySelector("h2").textContent = c.h;
  band.querySelector("p").textContent = c.p;
  var mounted = false;
  function prog() {
    var q = band.getBoundingClientRect(), m = q.height - innerHeight;
    return calm.matches ? 0.3 : (m > 0 ? Math.max(0, Math.min(1, -q.top / m)) : 0);
  }
  function place() {
    var h = d.querySelector(c.hero);
    if (h && h.nextElementSibling !== band) h.after(band);
    if (h && !mounted && "IntersectionObserver" in window) {
      mounted = true;
      var o = new IntersectionObserver(function (es) {
        if (!es[0].isIntersecting) return;
        o.disconnect();
        Promise.all([import("./kit.js"), import("./scene.js")]).then(function (m) {
          m[0].mount(band.querySelector("canvas"), m[1].build, { mode: "scroll", offsetX: 0.12, progress: prog });
        }).catch(function () { r.classList.add("no3d"); });
      }, { rootMargin: "700px 0px" });
      o.observe(band);
    }
  }

  var queued = false;
  function mutate() { if (queued) return; queued = true; requestAnimationFrame(function () { queued = false; place(); tag(); heroFx(); }); }
  new MutationObserver(mutate).observe(d.body, { childList: true, subtree: true });
  addEventListener("scroll", function () { heroFx(); }, { passive: true });
  if (d.readyState === "loading") d.addEventListener("DOMContentLoaded", mutate); else mutate();
})();
