/* Comic-Kopf in 3D: Pigmentpunkte füllen die Kopfhaut, dann staunt er und freut sich.
   Reines Canvas, keine Bibliothek. Texte kommen aus versteckten Elementen (mehrsprachig). */
(function () {
  var cv = document.getElementById('head3d');
  if (!cv || !cv.getContext) return;
  var ctx = cv.getContext('2d');
  var badge = document.getElementById('head3d-n');
  var txtWow = document.getElementById('head3d-wow');
  var txtYay = document.getElementById('head3d-yay');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var INK = '#1b1c3d';
  var SX = 0.86, SY = 1.0, SZ = 1.08;
  var TONES = ['#2a211c', '#3b2e26', '#4a3a30', '#5d4a3d'];
  var HAIR = ['#1f1814', '#2b211b', '#352820']; // echtes Resthaar etwas dunkler und dichter
  var pts = [], N = 7000, golden = Math.PI * (3 - Math.sqrt(5));

  function hairline(phi) {
    var a = Math.abs(phi);
    return 0.2 + 0.17 * Math.exp(-Math.pow(a - 0.62, 2) / 0.035) - 0.62 * Math.pow(a / Math.PI, 2);
  }
  for (var i = 0; i < N; i++) {
    var y = Math.max(-1, Math.min(1, 1 - (i / (N - 1)) * 2 + (Math.random() - 0.5) * 0.004));
    var r = Math.sqrt(1 - y * y), th = golden * i + (Math.random() - 0.5) * 0.35;
    var x = Math.cos(th) * r, z = Math.sin(th) * r;
    var d = y - hairline(Math.atan2(x, z));
    if (d < -0.05) continue;
    if (d < 0.07 && Math.random() > (d + 0.05) / 0.12) continue;
    var phi = Math.abs(Math.atan2(x, z));
    // Resthaar: Haarkranz an den Seiten und hinten (Glatze nur oben)
    var rim = 0.38 + 0.04 * Math.sin(phi * 5) - 0.04 * (phi / Math.PI);
    var rest = phi > 0.95 && y < rim + (Math.random() - 0.5) * 0.06 && y > -0.62;
    var copies = 4; // oben: je Sitzung eine Lage, nach Sitzung 4 so dicht wie das Resthaar
    for (var c = 0; c < copies; c++) {
      var j = 1.006 + Math.random() * 0.01, s = rest ? 0 : c + 1;
      var jx = c ? (Math.random() - 0.5) * 0.07 : 0, jy = c ? (Math.random() - 0.5) * 0.07 : 0;
      pts.push({ x: (x + jx) * j * SX, y: (y + jy) * j * SY, z: z * j * SZ, s: s,
        t: rest || c >= 2 ? HAIR[(Math.random() * 3) | 0] : TONES[(Math.random() * 4) | 0],
        r: 0.9 + Math.random() * 0.8 });
    }
  }
  var shell = [];
  for (var q = 0; q < 600; q++) { var yy = 1 - (q / 599) * 2, rr = Math.sqrt(1 - yy * yy), tt = golden * q; shell.push([Math.cos(tt) * rr * SX, yy * SY, Math.sin(tt) * rr * SZ]); }
  function hull(P) { P.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }); function cr(o, a, b) { return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); } var L = [], U = [], i; for (i = 0; i < P.length; i++) { while (L.length >= 2 && cr(L[L.length - 2], L[L.length - 1], P[i]) <= 0) L.pop(); L.push(P[i]); } for (i = P.length - 1; i >= 0; i--) { while (U.length >= 2 && cr(U[U.length - 2], U[U.length - 1], P[i]) <= 0) U.pop(); U.push(P[i]); } U.pop(); L.pop(); return L.concat(U); }

  var W, H, dpr = Math.min(window.devicePixelRatio || 1, 2), R0;
  function size() {
    var b = cv.getBoundingClientRect(); W = b.width; H = b.height;
    cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    R0 = Math.min(W * 0.27, H * 0.31);
  }
  size(); window.addEventListener('resize', size);

  var yaw = 0, pitch = 0.36, drag = null;
  cv.addEventListener('pointerdown', function (e) { drag = { x: e.clientX, y: e.clientY, yaw: yaw, pitch: pitch }; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', function (e) {
    if (!drag) return;
    yaw = drag.yaw + (e.clientX - drag.x) * 0.01;
    pitch = Math.max(0.05, Math.min(1.0, drag.pitch + (e.clientY - drag.y) * 0.006));
  });
  function up() { drag = null; }
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);

  function easeBack(t) { var c = 1.7; t = Math.min(1, Math.max(0, t)); return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); }
  function line(w) { ctx.lineWidth = w; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; }

  // Phasen (ms): Auftauchen, Füllen, Staunen, Freuen, Abtauchen
  var T_IN = 600, T_FILL = 4200, T_WOW = 1300, T_YAY = 3200, T_OUT = 500;
  var TOTAL = T_IN + T_FILL + T_WOW + T_YAY + T_OUT, clock = 0;

  function draw(now) {
    var t = clock, phase, fill, scale = 1, hop = 0, sinceStep = 9999;
    if (t < T_IN) { phase = 'in'; fill = 0; scale = easeBack(t / T_IN); }
    else if ((t -= T_IN) < T_FILL) { phase = 'fill'; var stepLen = T_FILL / 4, si = Math.floor(t / stepLen); sinceStep = t - si * stepLen; fill = si + 1; scale = 1 + 0.05 * Math.max(0, 1 - sinceStep / 180); }
    else if ((t -= T_FILL) < T_WOW) { phase = 'wow'; fill = 4; hop = Math.sin(Math.min(1, t / 350) * Math.PI) * 0.18; }
    else if ((t -= T_WOW) < T_YAY) { phase = 'yay'; fill = 4; hop = Math.abs(Math.sin(t / 260)) * 0.06; }
    else { t -= T_YAY; phase = 'out'; fill = 4; scale = 1 - easeBack(t / T_OUT) * 0.999; }
    if (reduce) { phase = 'yay'; fill = 4; scale = 1; hop = 0; }

    var session = Math.min(4, Math.max(1, fill));
    if (badge && badge.textContent !== String(session)) badge.textContent = session;
    if (badge) badge.parentNode.style.opacity = phase === 'in' ? '0' : '1';

    if (!drag && !reduce) {
      var target = phase === 'fill' ? 0.55 * Math.sin(now * 0.0011) : 0;
      yaw += (target - yaw) * 0.06; pitch += (0.36 - pitch) * 0.04;
    }
    var R = R0 * Math.max(0.001, scale);
    var cx = W * 0.44, cy = H * 0.56 - hop * R0;
    ctx.clearRect(0, 0, W, H);
    if (scale < 0.02) return;

    var cyw = Math.cos(yaw), syw = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    function proj(x, y, z) { var X = x * cyw + z * syw, Z = -x * syw + z * cyw; var Y = y * cp - Z * sp; Z = y * sp + Z * cp; return [cx + X * R, cy - Y * R, Z]; }
    function surf(x, y) { var k = 1 - (x / SX) * (x / SX) - (y / SY) * (y / SY); return proj(x, y, SZ * Math.sqrt(Math.max(0, k))); }

    // Bodenschatten
    ctx.fillStyle = 'rgba(27,28,61,.12)'; ctx.beginPath(); ctx.ellipse(cx, H * 0.56 + R0 * 1.28, R0 * 0.75 * scale, R0 * 0.1 * scale, 0, 0, 7); ctx.fill();
    // Hals mit Kontur
    var nw = R * 0.34; ctx.fillStyle = '#e3a988';
    ctx.beginPath(); ctx.moveTo(cx - nw, cy + R * 0.55); ctx.lineTo(cx - nw * 1.1, cy + R * 1.25); ctx.lineTo(cx + nw * 1.1, cy + R * 1.25); ctx.lineTo(cx + nw, cy + R * 0.55); ctx.closePath(); ctx.fill();
    line(R * 0.035); ctx.beginPath(); ctx.moveTo(cx - nw, cy + R * 0.55); ctx.lineTo(cx - nw * 1.1, cy + R * 1.25); ctx.moveTo(cx + nw, cy + R * 0.55); ctx.lineTo(cx + nw * 1.1, cy + R * 1.25); ctx.stroke();

    // Ohren (hinter dem Kopf gezeichnet, ragen seitlich heraus)
    [-1, 1].forEach(function (side) {
      var e = proj(side * SX * 0.98, -0.12, -0.05);
      if (e[2] < -0.35) return;
      var w = R * 0.11 * (0.35 + Math.abs(cyw)), h = R * 0.2;
      ctx.fillStyle = '#efb593'; ctx.beginPath(); ctx.ellipse(e[0], e[1], w, h, 0, 0, 7); ctx.fill();
      line(R * 0.03); ctx.stroke();
    });

    // Kopf: flache Comic-Schattierung
    var hp = hull(shell.map(function (v) { var p = proj(v[0], v[1], v[2]); return [p[0], p[1]]; }));
    function headPath() { ctx.beginPath(); hp.forEach(function (v, i) { i ? ctx.lineTo(v[0], v[1]) : ctx.moveTo(v[0], v[1]); }); ctx.closePath(); }
    headPath(); ctx.fillStyle = '#f4c7a6'; ctx.fill();
    ctx.save(); headPath(); ctx.clip();
    ctx.fillStyle = '#e2a785'; ctx.beginPath(); ctx.ellipse(cx + R * 0.42, cy + R * 0.25, R * 0.75, R * 1.05, -0.4, 0, 7); ctx.fill();
    ctx.fillStyle = '#f4c7a6'; ctx.beginPath(); ctx.ellipse(cx - R * 0.08, cy - R * 0.08, R * 0.82, R * 0.95, -0.3, 0, 7); ctx.fill();

    // Pigmentpunkte
    for (var k = 0; k < pts.length; k++) {
      var p = pts[k];
      if (p.s > fill) continue;
      var X = p.x * cyw + p.z * syw, Z = -p.x * syw + p.z * cyw;
      var Y = p.y * cp - Z * sp; Z = p.y * sp + Z * cp;
      if (Z < (p.s === 0 ? -0.05 : 0.02)) continue;
      var pop = p.s === fill && phase === 'fill' ? Math.min(1, sinceStep / 120) : 1;
      ctx.globalAlpha = (p.s === 0 ? Math.min(1, 0.55 + Z) : Math.min(1, Z * 1.6)) * pop;
      ctx.fillStyle = p.t;
      ctx.beginPath(); ctx.arc(cx + X * R, cy - Y * R, p.r * (0.6 + Z * 0.55) * (R / 150) * (0.6 + pop * 0.4), 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Gesicht
    var sq = Math.max(0.25, Math.abs(cyw));
    [-1, 1].forEach(function (side) {
      var e = surf(side * 0.3, -0.16); if (e[2] < 0.08) return;
      var b = surf(side * 0.3, phase === 'wow' ? 0.1 : (phase === 'yay' ? 0.02 : -0.02));
      // Augenbrauen
      line(R * 0.045); ctx.beginPath();
      var bw = R * 0.13 * sq, tilt = (phase === 'fill' || phase === 'in') ? -side * R * 0.025 : 0;
      ctx.moveTo(b[0] - bw, b[1] + tilt); ctx.quadraticCurveTo(b[0], b[1] - R * (phase === 'wow' ? 0.08 : 0.04), b[0] + bw, b[1] - tilt); ctx.stroke();
      if (phase === 'yay') { // glückliche Augen ^ ^
        line(R * 0.045); ctx.beginPath(); ctx.moveTo(e[0] - R * 0.1 * sq, e[1] + R * 0.03); ctx.quadraticCurveTo(e[0], e[1] - R * 0.11, e[0] + R * 0.1 * sq, e[1] + R * 0.03); ctx.stroke();
        return;
      }
      var big = phase === 'wow' ? 1.3 : 1;
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(e[0], e[1], R * 0.1 * sq * big, R * 0.13 * big, 0, 0, 7); ctx.fill();
      line(R * 0.03); ctx.stroke();
      var look = phase === 'fill' || phase === 'in' ? -R * 0.05 : 0; // schaut nach oben zur Kopfhaut
      ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(e[0] + yaw * R * 0.03, e[1] + look, R * (phase === 'wow' ? 0.04 : 0.055), 0, 7); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(e[0] + yaw * R * 0.03 - R * 0.018, e[1] + look - R * 0.02, R * 0.015, 0, 7); ctx.fill();
    });
    var n = surf(0, -0.32);
    if (n[2] > 0.1) { line(R * 0.03); ctx.beginPath(); ctx.moveTo(n[0], n[1] - R * 0.08); ctx.quadraticCurveTo(n[0] + R * 0.07 * sq, n[1] + R * 0.02, n[0] - R * 0.01, n[1] + R * 0.03); ctx.stroke(); }
    var m = surf(0, -0.52);
    if (m[2] > 0.1) {
      line(R * 0.035);
      if (phase === 'wow') {
        ctx.fillStyle = '#5a1f2a'; ctx.beginPath(); ctx.ellipse(m[0], m[1], R * 0.08 * sq, R * 0.11, 0, 0, 7); ctx.fill(); ctx.stroke();
      } else if (phase === 'yay' || phase === 'out') {
        var mw = R * 0.24 * sq;
        ctx.fillStyle = '#5a1f2a'; ctx.beginPath(); ctx.moveTo(m[0] - mw, m[1] - R * 0.05); ctx.quadraticCurveTo(m[0], m[1] + R * 0.26, m[0] + mw, m[1] - R * 0.05); ctx.closePath(); ctx.fill();
        ctx.save(); ctx.clip(); ctx.fillStyle = '#e8606f'; ctx.beginPath(); ctx.ellipse(m[0], m[1] + R * 0.12, mw * 0.55, R * 0.08, 0, 0, 7); ctx.fill(); ctx.restore();
        ctx.beginPath(); ctx.moveTo(m[0] - mw, m[1] - R * 0.05); ctx.quadraticCurveTo(m[0], m[1] + R * 0.26, m[0] + mw, m[1] - R * 0.05); ctx.closePath(); ctx.stroke();
        ctx.fillStyle = 'rgba(240,110,120,.45)';
        [-1, 1].forEach(function (s) { var c = surf(s * 0.5, -0.42); if (c[2] > 0.1) { ctx.beginPath(); ctx.ellipse(c[0], c[1], R * 0.09 * sq, R * 0.05, 0, 0, 7); ctx.fill(); } });
      } else {
        ctx.beginPath(); ctx.moveTo(m[0] - R * 0.11 * sq, m[1] - R * 0.01); ctx.quadraticCurveTo(m[0], m[1] + R * 0.06, m[0] + R * 0.11 * sq, m[1] - R * 0.01); ctx.stroke();
      }
    }
    ctx.restore();
    headPath(); line(R * 0.04); ctx.stroke(); // Comic-Kontur

    // Effekte
    if (phase === 'fill' && sinceStep < 260) { // „Pam!“ bei jeder Sitzung
      var k2 = sinceStep / 260; line(R * 0.03); ctx.globalAlpha = 1 - k2;
      for (var a2 = 0; a2 < 10; a2++) { var an2 = a2 / 10 * Math.PI * 2 - Math.PI / 2, ra = R * (1.12 + k2 * 0.15), rb = R * (1.22 + k2 * 0.25);
        ctx.beginPath(); ctx.moveTo(cx + Math.cos(an2) * ra, cy + Math.sin(an2) * ra); ctx.lineTo(cx + Math.cos(an2) * rb, cy + Math.sin(an2) * rb); ctx.stroke(); }
      ctx.globalAlpha = 1;
    }
    if (phase === 'wow') {
      line(R * 0.03);
      for (var a = 0; a < 8; a++) { var an = -Math.PI / 2 + (a - 3.5) * 0.32; var r1 = R * 1.18, r2 = R * (1.32 + 0.05 * Math.sin(now / 60 + a));
        ctx.beginPath(); ctx.moveTo(cx + Math.cos(an) * r1, cy + Math.sin(an) * r1); ctx.lineTo(cx + Math.cos(an) * r2, cy + Math.sin(an) * r2); ctx.stroke(); }
      burst(W * 0.8, H * 0.24, R0 * 0.42, txtWow ? txtWow.textContent : 'WOW!');
    }
    if (phase === 'yay' || phase === 'out') {
      for (var st = 0; st < 6; st++) {
        var ang = st / 6 * Math.PI * 2 + now / 1400, rad = R * (1.25 + 0.06 * Math.sin(now / 200 + st));
        star(cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad * 0.85, R0 * (0.07 + 0.03 * Math.sin(now / 150 + st)));
      }
      if (phase === 'yay') bubble(W * 0.79, H * 0.2, txtYay ? txtYay.textContent : 'Endlich volles Haar!');
    }
  }

  function star(x, y, s) {
    ctx.fillStyle = '#ffd23f'; ctx.beginPath();
    for (var i = 0; i < 8; i++) { var a = i * Math.PI / 4, r = i % 2 ? s * 0.4 : s; ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, y + Math.sin(a) * r); }
    ctx.closePath(); ctx.fill(); line(Math.max(1.5, s * 0.18)); ctx.stroke();
  }
  function burst(x, y, r, txt) {
    ctx.fillStyle = '#ffd23f'; ctx.beginPath();
    for (var i = 0; i < 24; i++) { var a = i / 24 * Math.PI * 2, rr = i % 2 ? r * 0.72 : r * 1.05; ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rr * 1.25, y + Math.sin(a) * rr); }
    ctx.closePath(); ctx.fill(); line(Math.max(2, r * 0.06)); ctx.stroke();
    ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '600 ' + Math.round(r * 0.5) + 'px Inter, "Noto Sans Arabic", sans-serif';
    ctx.fillText(txt, x, y + 1);
  }
  function bubble(x, y, txt) {
    var fs = Math.round(Math.max(12, R0 * 0.17));
    ctx.font = '600 ' + fs + 'px Inter, "Noto Sans Arabic", sans-serif';
    var words = txt.split(' '), lines = [], cur = '', maxW = Math.min(W * 0.36, fs * 9);
    words.forEach(function (w) { var test = cur ? cur + ' ' + w : w; if (ctx.measureText(test).width > maxW && cur) { lines.push(cur); cur = w; } else cur = test; });
    lines.push(cur);
    var bw = Math.max.apply(null, lines.map(function (l) { return ctx.measureText(l).width; })) + fs * 1.4, bh = lines.length * fs * 1.25 + fs * 0.9;
    x = Math.min(x, W - bw / 2 - 8); x = Math.max(x, bw / 2 + 8);
    var lx = x - bw / 2, ty = Math.max(8, y - bh / 2);
    ctx.fillStyle = '#fff'; ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(lx, ty, bw, bh, fs * 0.8); else ctx.rect(lx, ty, bw, bh);
    ctx.fill(); line(Math.max(2, fs * 0.13)); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(lx + bw * 0.2, ty + bh - 2); ctx.lineTo(lx + bw * 0.05, ty + bh + fs * 1.1); ctx.lineTo(lx + bw * 0.38, ty + bh - 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(lx + bw * 0.2, ty + bh); ctx.lineTo(lx + bw * 0.05, ty + bh + fs * 1.1); ctx.lineTo(lx + bw * 0.38, ty + bh); ctx.stroke();
    ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    lines.forEach(function (l, i) { ctx.fillText(l, x, ty + fs * 0.45 + fs * 1.25 * (i + 0.5)); });
  }

  if (reduce) { clock = T_IN + T_FILL + T_WOW + 500; draw(0); return; }
  var visible = true, last = performance.now();
  if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { visible = e[0].isIntersecting; }).observe(cv);
  (function loop(now) {
    var dt = Math.min(now - last, 50); last = now;
    if (visible && !document.hidden) { clock = (clock + dt) % TOTAL; draw(now); }
    requestAnimationFrame(loop);
  })(last);
})();
