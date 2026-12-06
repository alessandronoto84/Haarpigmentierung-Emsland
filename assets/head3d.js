/* 3D-Kopf aus Pigmentpunkten: Dichte wird über 4 Sitzungen aufgebaut. Reines Canvas, keine Bibliothek. */
(function () {
  var cv = document.getElementById('head3d');
  if (!cv || !cv.getContext) return;
  var ctx = cv.getContext('2d');
  var badge = document.getElementById('head3d-n');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var SX = 0.86, SY = 1.0, SZ = 1.1; // Kopfform: schmaler als tief
  var TONES = ['#2a211c', '#3b2e26', '#4a3a30', '#5d4a3d']; // bis zu 4 Farbtöne
  var pts = [], N = 11000, golden = Math.PI * (3 - Math.sqrt(5));

  // Haarlinie: vorne leicht tiefer, Geheimratsecken an den Schläfen, hinten bis in den Nacken
  function hairline(phi) {
    var a = Math.abs(phi);
    return 0.16 + 0.17 * Math.exp(-Math.pow(a - 0.62, 2) / 0.035) - 0.62 * Math.pow(a / Math.PI, 2);
  }
  for (var i = 0; i < N; i++) {
    var y = Math.max(-1, Math.min(1, 1 - (i / (N - 1)) * 2 + (Math.random() - 0.5) * 0.004)), r = Math.sqrt(1 - y * y), th = golden * i + (Math.random() - 0.5) * 0.35;
    var x = Math.cos(th) * r, z = Math.sin(th) * r;
    var phi = Math.atan2(x, z), h = hairline(phi);
    var d = y - h;
    if (d < -0.05) continue;
    if (d < 0.07 && Math.random() > (d + 0.05) / 0.12) continue; // weicher Übergang
    var j = 1.006 + Math.random() * 0.01;
    pts.push({ x: x * j * SX, y: y * j * SY, z: z * j * SZ,
      s: Math.random() < 0.3 ? 1 : Math.random() < 0.45 ? 2 : Math.random() < 0.6 ? 3 : 4,
      t: TONES[(Math.random() * 4) | 0], r: 0.7 + Math.random() * 0.8 });
  }
  // Hautoberfläche für die Silhouette (Eiform)
  var shell = [];
  for (var q = 0; q < 700; q++) { var yy = 1 - (q / 699) * 2, rr = Math.sqrt(1 - yy * yy), tt = golden * q; shell.push([Math.cos(tt) * rr * SX, yy * SY, Math.sin(tt) * rr * SZ]); }
  function hull(P) { P.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }); function cr(o, a, b) { return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); } var L = [], U = [], i; for (i = 0; i < P.length; i++) { while (L.length >= 2 && cr(L[L.length - 2], L[L.length - 1], P[i]) <= 0) L.pop(); L.push(P[i]); } for (i = P.length - 1; i >= 0; i--) { while (U.length >= 2 && cr(U[U.length - 2], U[U.length - 1], P[i]) <= 0) U.pop(); U.push(P[i]); } U.pop(); L.pop(); return L.concat(U); }

  var W, H, dpr = Math.min(window.devicePixelRatio || 1, 2), R;
  function size() {
    var b = cv.getBoundingClientRect(); W = b.width; H = b.height;
    cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    R = Math.min(W, H) * 0.33;
  }
  size(); window.addEventListener('resize', size);

  var yaw = 0.5, pitch = 0.62, drag = null, vel = 0.0035;
  cv.addEventListener('pointerdown', function (e) { drag = { x: e.clientX, y: e.clientY, yaw: yaw, pitch: pitch }; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', function (e) {
    if (!drag) return;
    yaw = drag.yaw + (e.clientX - drag.x) * 0.01;
    pitch = Math.max(0.1, Math.min(1.1, drag.pitch + (e.clientY - drag.y) * 0.006));
  });
  function up() { drag = null; }
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);

  var session = 1, sessT = 0, fade = 1;
  function draw() {
    var cx = W / 2, cy = H * 0.5;
    ctx.clearRect(0, 0, W, H);
    // Schatten
    // Kopf (Haut)
    var g = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.45, R * 0.1, cx, cy, R * 1.05);
    g.addColorStop(0, '#f6d9c4'); g.addColorStop(0.55, '#e2b598'); g.addColorStop(1, '#b98468');
    var cyw = Math.cos(yaw), syw = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    function proj(x, y, z) { var X = x * cyw + z * syw, Z = -x * syw + z * cyw; var Y = y * cp - Z * sp; Z = y * sp + Z * cp; return [cx + X * R, cy - Y * R, Z]; }
    // Nacken
    var nw = R * 0.36; ctx.fillStyle = '#c99476'; ctx.beginPath(); ctx.moveTo(cx - nw, cy + R * 0.5); ctx.lineTo(cx + nw, cy + R * 0.5); ctx.lineTo(cx + nw * 1.15, H + 10); ctx.lineTo(cx - nw * 1.15, H + 10); ctx.closePath(); ctx.fill();
    var hp = hull(shell.map(function (v) { var q = proj(v[0], v[1], v[2]); return [q[0], q[1]]; }));
    ctx.fillStyle = g; ctx.beginPath(); hp.forEach(function (v, i) { i ? ctx.lineTo(v[0], v[1]) : ctx.moveTo(v[0], v[1]); }); ctx.closePath(); ctx.fill();
    ctx.save(); ctx.clip();
    // Ohren deuten die Drehung an
    [-1, 1].forEach(function (side) {
      var ex = side * SX * 1.0, ez = -0.05, ey = -0.2;
      var X = ex * Math.cos(yaw) + ez * Math.sin(yaw), Z = -ex * Math.sin(yaw) + ez * Math.cos(yaw);
      var Y = ey * Math.cos(pitch) - Z * Math.sin(pitch); Z = ey * Math.sin(pitch) + Z * Math.cos(pitch);
      if (Z < -0.15) return;
      ctx.fillStyle = 'rgba(200,140,110,' + (0.55 + Z * 0.4) + ')';
      ctx.beginPath(); ctx.ellipse(cx + X * R, cy - Y * R, R * 0.07 * (0.4 + Math.abs(Math.cos(yaw))) , R * 0.16, 0, 0, 7); ctx.fill();
    });
    for (var k = 0; k < pts.length; k++) {
      var p = pts[k];
      if (p.s > session) continue;
      var X = p.x * cyw + p.z * syw, Z = -p.x * syw + p.z * cyw;
      var Y = p.y * cp - Z * sp; Z = p.y * sp + Z * cp;
      if (Z < 0.02) continue;
      var a = Math.min(1, Z * 1.6) * (p.s === session ? fade : 1);
      ctx.globalAlpha = a * 0.95;
      ctx.fillStyle = p.t;
      ctx.beginPath(); ctx.arc(cx + X * R, cy - Y * R, p.r * (0.6 + Z * 0.55) * (R / 150), 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Glanzlicht
    var gl = ctx.createRadialGradient(cx - R * 0.38, cy - R * 0.5, 0, cx - R * 0.38, cy - R * 0.5, R * 0.55);
    gl.addColorStop(0, 'rgba(255,255,255,.28)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gl; ctx.fillRect(0, 0, W, H); ctx.restore();
  }

  if (reduce) { session = 4; badge.textContent = '4'; draw(); return; }
  var visible = true, last = performance.now();
  if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { visible = e[0].isIntersecting; }).observe(cv);
  (function loop(now) {
    var dt = Math.min(now - last, 50); last = now;
    if (visible && !document.hidden) {
      if (!drag) yaw += vel * dt * 0.06;
      sessT += dt; fade = Math.min(1, sessT / 700);
      if (sessT > (session === 4 ? 4200 : 2300)) {
        session = session === 4 ? 1 : session + 1; sessT = 0; fade = 0; badge.textContent = session;
      }
      draw();
    }
    requestAnimationFrame(loop);
  })(last);
})();
