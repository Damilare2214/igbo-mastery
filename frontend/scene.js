/* Igbo Mastery: a clay pot painted with uli patterns, orbited by letter tablets (\u00e1\u00bb\u2039 \u00e1\u00bb\u008d \u00e1\u00bb\u00a5 \u00e1\u00b9\u2026 ...).
 * Scroll circles the camera around the pot. A ring of sun-dots turns behind it. */
export function build({ THREE, scene, camera, quality, mode, glyph }) {
  const scroll = mode === "scroll";
  scene.fog = new THREE.FogExp2(0x120a06, scroll ? 0.02 : 0.0);
  scene.add(new THREE.AmbientLight(0x6b4a34, 1.3));
  const key = new THREE.DirectionalLight(0xffd9a0, 2.8); key.position.set(5, 6, 6); scene.add(key);
  const warm = new THREE.PointLight(0xff8a3c, 60, 36, 1.5); warm.position.set(-4, 1, 4); scene.add(warm);
  const cool = new THREE.PointLight(0x4d7ac2, 26, 40, 1.5); cool.position.set(6, 3, -6); scene.add(cool);

  // uli pattern texture
  const W = 1024, H = 512;
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d");
  g.fillStyle = "#b4532a"; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${60 + Math.random() * 40},20,5,${Math.random() * 0.12})`; g.fillRect(Math.random() * W, Math.random() * H, 2 + Math.random() * 3, 2 + Math.random() * 3); }
  const dark = "#2a1209", chalk = "#f1e3c8";
  g.lineCap = "round"; g.lineJoin = "round";
  function band(y, h, col) { g.fillStyle = col; g.fillRect(0, y, W, h); }
  band(70, 10, dark); band(86, 4, chalk); band(210, 4, chalk); band(220, 10, dark); band(340, 10, dark); band(356, 4, chalk); band(430, 10, dark);
  // spirals row
  g.strokeStyle = dark; g.lineWidth = 5;
  for (let x = 40; x < W; x += 128) {
    g.beginPath();
    for (let a = 0; a < 9; a += 0.2) { const r = 3 + a * 3.2; const px = x + Math.cos(a) * r, py = 150 + Math.sin(a) * r; a ? g.lineTo(px, py) : g.moveTo(px, py); }
    g.stroke();
    g.beginPath();
    for (let a = 0; a < 9; a += 0.2) { const r = 3 + a * 3.2; const px = x + 64 - Math.cos(a) * r, py = 150 - Math.sin(a) * r; a ? g.lineTo(px, py) : g.moveTo(px, py); }
    g.stroke();
  }
  // zigzag + dots
  g.strokeStyle = chalk; g.lineWidth = 6; g.beginPath();
  for (let x = 0; x <= W; x += 32) { const y = 285 + ((x / 32) % 2 ? 22 : -22); x ? g.lineTo(x, y) : g.moveTo(x, y); }
  g.stroke();
  g.fillStyle = dark;
  for (let x = 16; x < W; x += 32) { g.beginPath(); g.arc(x, 285 + ((x / 32 | 0) % 2 ? -34 : 34), 4, 0, 6.283); g.fill(); }
  // lozenges
  g.strokeStyle = dark; g.lineWidth = 5;
  for (let x = 0; x < W; x += 64) { g.beginPath(); g.moveTo(x + 32, 372); g.lineTo(x + 56, 396); g.lineTo(x + 32, 420); g.lineTo(x + 8, 396); g.closePath(); g.stroke(); g.fillStyle = chalk; g.beginPath(); g.arc(x + 32, 396, 4, 0, 6.283); g.fill(); }
  const potTex = new THREE.CanvasTexture(c); potTex.colorSpace = THREE.SRGBColorSpace; potTex.wrapS = THREE.RepeatWrapping; potTex.anisotropy = 4;

  const prof = [[0.001, -1.0], [0.5, -1.0], [0.85, -0.85], [1.1, -0.4], [1.15, 0.1], [1.0, 0.6], [0.65, 0.95], [0.55, 1.15], [0.62, 1.28], [0.68, 1.36], [0.6, 1.4], [0.5, 1.3]].map(([x, y]) => new THREE.Vector2(x, y));
  const pot = new THREE.Mesh(new THREE.LatheGeometry(prof, quality ? 72 : 36), new THREE.MeshStandardMaterial({ map: potTex, roughness: 0.78, metalness: 0, side: THREE.DoubleSide }));
  const potGroup = new THREE.Group(); potGroup.add(pot); potGroup.scale.setScalar(scroll ? 1.7 : 1.5); potGroup.position.y = -0.3; scene.add(potGroup);

  // letter tablets
  const letters = ["\u1ecb", "\u1ecd", "\u1ee5", "\u1e45", "gb", "kp", "ch", "nw", "\u00e1", "\u00e0", "sh", "\u00f1"];
  const font = '"Noto Sans","Segoe UI","DejaVu Sans",Arial,sans-serif';
  const edge = new THREE.MeshStandardMaterial({ color: 0x7a3519, roughness: 0.9 });
  const geo = new THREE.BoxGeometry(0.85, 0.85, 0.14);
  const n = scroll ? (quality ? 12 : 8) : 6;
  const tabs = [];
  for (let i = 0; i < n; i++) {
    const face = new THREE.MeshStandardMaterial({ map: glyph(letters[i], { color: "#f6e7c9", bg: "#8e3f1c", font, size: 256, scale: letters[i].length > 1 ? 0.5 : 0.66, weight: 800 }), roughness: 0.85 });
    const m = new THREE.Mesh(geo, [edge, edge, edge, edge, face, face]);
    m.userData = { ang: (i / n) * 6.283, rad: 3.1 + (i % 3) * 0.5, y: ((i % 4) - 1.5) * 0.9, sp: 0.14 + (i % 3) * 0.04 };
    scene.add(m); tabs.push(m);
  }

  // sun ring of dots
  const ring = new THREE.Group();
  const dotGeo = new THREE.SphereGeometry(0.09, 8, 6), dotMat = new THREE.MeshBasicMaterial({ color: 0xe8aa42 });
  const rays = scroll ? 48 : 28;
  for (let i = 0; i < rays; i++) {
    const a = (i / rays) * 6.283, d = new THREE.Mesh(dotGeo, dotMat);
    const r = i % 2 ? 4.7 : 5.3; d.position.set(Math.cos(a) * r, Math.sin(a) * r, 0); d.scale.setScalar(i % 2 ? 0.8 : 1.3); ring.add(d);
  }
  ring.position.set(0, 0.3, -5.5); scene.add(ring);

  // dust
  const DN = scroll ? (quality ? 260 : 90) : 50;
  const dp = new Float32Array(DN * 3);
  for (let i = 0; i < DN; i++) { dp[i * 3] = (Math.random() - 0.5) * 22; dp[i * 3 + 1] = (Math.random() - 0.5) * 12; dp[i * 3 + 2] = (Math.random() - 0.5) * 22; }
  const dg = new THREE.BufferGeometry(); dg.setAttribute("position", new THREE.BufferAttribute(dp, 3));
  const dust = new THREE.Points(dg, new THREE.PointsMaterial({ color: 0xe8aa42, size: 0.07, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(dust);

  let aspect = 1;
  return {
    resize(a) { aspect = a; },
    update(t, dt, p, ptr, reduced) {
      const k = reduced ? 0 : 1;
      const back = aspect < 1 ? (1 - aspect) * 9 : 0;
      potGroup.rotation.y = t * 0.12 * k;
      ring.rotation.z = t * 0.07 * k;
      dust.rotation.y = t * 0.02 * k;
      tabs.forEach((m, i) => {
        const u = m.userData, a = u.ang + t * u.sp * k;
        m.position.set(Math.cos(a) * u.rad, u.y + Math.sin(t * 0.5 + i) * 0.18 * k, Math.sin(a) * u.rad);
        m.rotation.set(0.12 * Math.sin(i), -a + Math.PI / 2, 0);
      });
      if (scroll) {
        const az = -0.35 + p * 5.2 + ptr.x * 0.12 * k;
        const R = 10.5 + back;
        camera.position.set(Math.sin(az) * R, 1.3 + Math.sin(p * Math.PI) * 1.6 - ptr.y * 0.5 * k, Math.cos(az) * R);
        camera.lookAt(0, 0.1, 0);
        ring.lookAt(camera.position.x, ring.position.y, camera.position.z);
        ring.rotateZ(t * 0.07 * k);
      } else {
        camera.position.set(ptr.x * 0.8 * k, 0.9 - ptr.y * 0.4 * k, 7.8 + back * 0.4);
        camera.lookAt(0, 0, 0);
      }
    },
  };
}

