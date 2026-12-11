/* Intro behaviour. The intro always shows on a plain visit; only deep links (e.g. password-reset
   emails, which carry a hash) go straight to the app. Scroll effects are driven by one rAF loop. */
(function () {
  var d = document, r = d.documentElement, b = d.body;
  var app = b.getAttribute("data-app") || "app.html";
  var h = location.hash;
  if (h.length > 1 && h !== "#start") { location.replace(app + location.search + h); return; }

  var calm = matchMedia("(prefers-reduced-motion: reduce)");
  r.classList.add("js");
  function sync() { r.classList.toggle("reduced", calm.matches); }
  sync(); calm.addEventListener("change", sync);

  // Split the scrub paragraph into words (keeps <em> emphasis).
  d.querySelectorAll(".scrub").forEach(function (el) {
    (function walk(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (c) {
        if (c.nodeType === 3) {
          var frag = d.createDocumentFragment();
          c.textContent.split(/(\s+)/).forEach(function (t) {
            if (!t) return;
            if (/^\s+$/.test(t)) { frag.appendChild(d.createTextNode(" ")); return; }
            var s = d.createElement("span"); s.className = "w"; s.textContent = t; frag.appendChild(s);
          });
          node.replaceChild(frag, c);
        } else if (c.nodeType === 1) walk(c);
      });
    })(el);
  });

  // Reveal on entry
  var io = "IntersectionObserver" in window && new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
  }, { threshold: 0.2 });
  d.querySelectorAll(".ch, .ln, .fade").forEach(function (el, i) {
    if (!io) { el.classList.add("in"); return; }
    io.observe(el);
  });
  d.querySelectorAll(".ln > span").forEach(function (s) {
    var ln = s.parentNode, k = 0, p = ln.previousElementSibling;
    while (p && p.classList.contains("ln")) { k++; p = p.previousElementSibling; }
    s.style.setProperty("--i", k);
  });

  var reel = [].slice.call(d.querySelectorAll(".reel li"));
  var scrubs = [].slice.call(d.querySelectorAll(".scrub")).map(function (el) { return { el: el, w: [].slice.call(el.querySelectorAll(".w")) }; });
  var slides = [].slice.call(d.querySelectorAll("[data-slide]"));
  var ticking = false;
  function frame() {
    ticking = false;
    var vh = innerHeight, mid = vh * 0.5;
    if (calm.matches) return;
    reel.forEach(function (li) {
      var q = li.getBoundingClientRect(), c = q.top + q.height / 2;
      var o = 1 - Math.min(1, Math.abs(c - mid) / (vh * 0.34));
      li.style.setProperty("--o", (0.22 + 0.78 * o).toFixed(3));
    });
    scrubs.forEach(function (s) {
      var q = s.el.getBoundingClientRect();
      var p = (vh * 0.82 - q.top) / (q.height + vh * 0.2);
      p = Math.max(0, Math.min(1, p));
      var n = s.w.length, at = p * (n + 6);
      s.w.forEach(function (w, i) { w.style.setProperty("--wo", Math.max(0.2, Math.min(1, (at - i) / 5)).toFixed(2)); });
    });
    slides.forEach(function (el) {
      var q = el.parentNode.getBoundingClientRect();
      var p = (vh - q.top) / (vh + q.height);
      el.style.transform = "translate3d(" + ((0.5 - p) * parseFloat(el.getAttribute("data-slide"))).toFixed(1) + "vw,0,0)";
    });
  }
  function req() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }
  addEventListener("scroll", req, { passive: true });
  addEventListener("resize", req);
  calm.addEventListener("change", function () {
    if (calm.matches) { reel.forEach(function (l) { l.style.removeProperty("--o"); }); scrubs.forEach(function (s) { s.w.forEach(function (w) { w.style.removeProperty("--wo"); }); }); slides.forEach(function (el) { el.style.transform = ""; }); }
    else req();
  });
  frame();
})();
