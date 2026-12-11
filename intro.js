/* Intro page behaviour: skip for returning learners, reveal on scroll, progress bar, card tilt. */
(function () {
  var d = document, r = d.documentElement, b = d.body;
  var app = b.getAttribute("data-app") || "app.html";
  var tok = b.getAttribute("data-token");
  var flag = "intro_seen_" + (b.getAttribute("data-site") || "site");
  var force = /[?&]intro(&|$)/.test(location.search);

  // Returning learners, deep links (e.g. password-reset emails) and installed-app launches go straight to the classroom.
  try {
    var seen = localStorage.getItem(flag) || (tok && localStorage.getItem(tok));
    if (!force && (location.hash.length > 1 || seen)) {
      location.replace(app + location.search + location.hash);
      return;
    }
  } catch (e) {}

  r.classList.add("js");
  d.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("[data-enter]");
    if (a) { try { localStorage.setItem(flag, "1"); } catch (x) {} }
  });

  var top = d.querySelector(".top");
  function onScroll() {
    var m = r.scrollHeight - innerHeight;
    r.style.setProperty("--p", m > 0 ? Math.min(1, scrollY / m).toFixed(4) : 0);
    if (top) top.classList.toggle("solid", scrollY > 40);
  }
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  var els = d.querySelectorAll(".rv");
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
    }, { threshold: 0.15, rootMargin: "0px 0px -6% 0px" });
    els.forEach(function (el) { io.observe(el); });
  } else { els.forEach(function (el) { el.classList.add("in"); }); }

  // Gentle 3D tilt on cards (fine pointers only, never with reduced motion)
  var fine = matchMedia("(hover:hover) and (pointer:fine)").matches;
  var calm = matchMedia("(prefers-reduced-motion: reduce)");
  if (fine) {
    d.querySelectorAll(".stage-card").forEach(function (c) {
      c.addEventListener("pointermove", function (e) {
        if (calm.matches) return;
        var q = c.getBoundingClientRect();
        var x = (e.clientX - q.left) / q.width - 0.5, y = (e.clientY - q.top) / q.height - 0.5;
        c.style.transform = "rotateY(" + (x * 9).toFixed(2) + "deg) rotateX(" + (-y * 9).toFixed(2) + "deg) translateZ(8px)";
      });
      c.addEventListener("pointerleave", function () { c.style.transform = ""; });
    });
  }
})();
