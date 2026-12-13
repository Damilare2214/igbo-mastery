/* The intro always shows on a plain visit; only links with a hash go straight to the app. All motion on this page is the ink (ink/scene.js). */
(function () {
  var app = document.body.getAttribute("data-app") || "app.html", h = location.hash;
  if (h.length > 1 && h !== "#start") location.replace(app + location.search + h);
})();
