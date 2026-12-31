// Dessine des objets imprimés, couche par couche, dans un <canvas>.
// Chaque forme donne un rayon r(t, a) : t = hauteur de 0 à 1, a = angle.
const { PI, cos, sin, abs, min, max, hypot } = Math;
const TOUR = 2 * PI;

const polygone = (a, n) => {
  const p = TOUR / n;
  return cos(PI / n) / cos((((a % p) + p) % p) - PI / n);
};
const lisse = (a, b, x) => { x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

const FORMES = {
  onde: { h: 2.5, couches: 84, r: (t, a) =>
    (0.56 + 0.27 * sin(PI * (0.12 + 0.98 * t)) - 0.12 * lisse(0.6, 0.86, t) + 0.17 * lisse(0.84, 1, t))
    * (1 + 0.075 * cos(9 * (a + 1.5 * t))) },
  torsade: { h: 2.5, couches: 80, r: (t, a) => (0.78 + 0.1 * cos(TOUR * t)) * polygone(a + PI / 2 * t, 4) },
  facette: { h: 1.45, couches: 50, r: (t, a) => (0.72 + 0.32 * sin(PI * (0.1 + 0.62 * t))) * polygone(a + 0.8 * t, 8) },
  hexa: { h: 1.9, couches: 62, r: (t, a) => 0.9 * polygone(a + 0.3, 6) },
  petale: { h: 0.85, couches: 32, r: (t, a) => (0.42 + 0.78 * t ** 0.6) * (1 + 0.1 * t * cos(8 * a)) },
  galet: { h: 0.5, couches: 20, r: (t, a) => (0.85 + 0.3 * t ** 0.6) / hypot(cos(a), sin(a) / 0.68) },
  toupie: { h: 1.7, couches: 56, plein: true, r: (t, a) =>
    t < 0.5 ? 0.05 + 0.95 * lisse(0, 0.5, t) * (1 + 0.02 * cos(24 * a))
      : 0.13 + 0.85 * (1 - lisse(0.5, 0.64, t)) + 0.05 * lisse(0.85, 0.95, t) },
  sapin: { h: 2.4, couches: 78, plein: true, r: (t, a) =>
    0.01 + 0.98 * (1 - t) ** 0.9 * (1 + 0.24 * cos(6 * (a + 1.3 * t))) * 0.86 },
  fusee: { h: 2.7, couches: 88, plein: true, r: (t, a) => {
    const corps = 0.02 + 0.5 * (t < 0.45 ? 0.78 + 0.22 * lisse(0, 0.45, t) : (1 - ((t - 0.45) / 0.55) ** 2.1) ** 0.85);
    const aileron = max(0, 1 - t / 0.42) ** 0.8 * 0.5 * abs(cos(2 * a)) ** 26;
    return corps + aileron;
  } },
};

const INCLINAISON = 0.42;
const rvb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));

// Prépare toutes les facettes visibles d'une forme sous un angle donné.
function maille(nom, angle) {
  const f = FORMES[nom], N = f.couches, M = 128;
  const ci = cos(INCLINAISON), si = sin(INCLINAISON);
  const pts = [];
  for (let k = 0; k <= N; k++) {
    const t = k / N, rang = [];
    for (let j = 0; j <= M; j++) {
      const a = j / M * TOUR, r = max(0.001, f.r(t, a + angle));
      rang.push([r * cos(a), r * sin(a), t * f.h]);
    }
    pts.push(rang);
  }
  const ecran = ([x, y, z]) => [x, y * si - z * ci];
  const couches = [];
  for (let k = 0; k < N; k++) {
    const avant = [], arriere = [];
    for (let j = 0; j < M; j++) {
      const A = pts[k][j], B = pts[k][j + 1], C = pts[k + 1][j + 1], D = pts[k + 1][j];
      const u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], v = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
      let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const l = hypot(...n) || 1; n = n.map(c => c / l);
      const face = n[1] * ci + n[2] * si > 0;
      const s = face ? 1 : -1;
      const lum = max(0, s * (n[0] * -0.55 + n[1] * 0.55 + n[2] * 0.63));
      (face ? avant : arriere).push({ q: [A, B, C, D].map(ecran), lum: face ? 0.5 + 0.62 * lum : 0.34 + 0.32 * lum, y: A[1] });
    }
    avant.sort((a, b) => a.y - b.y);
    couches.push({ avant, arriere });
  }
  return { f, N, couches, contours: pts.map(r => r.map(ecran)) };
}

const teinter = (c, l) => {
  // sous 1 on assombrit, au-dessus on tire vers le blanc
  const v = c.map(x => Math.round(l <= 1 ? x * l : x + (255 - x) * (l - 1) * 1.6));
  return `rgb(${v})`;
};

function tracer(ctx, p, remplir) {
  ctx.beginPath();
  p.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.closePath();
  ctx.fillStyle = remplir;
  ctx.fill();
}

// Dessine les n premières couches ; (cx, base) = centre du pied, e = échelle.
function dessiner(ctx, m, couleur, cx, base, e, n = m.N) {
  const c = rvb(couleur);
  ctx.save();
  ctx.translate(cx, base);
  ctx.scale(e, e);
  ctx.lineWidth = 0.007;
  const facette = ({ q, lum }) => {
    const s = teinter(c, lum);
    tracer(ctx, q, s);
    ctx.strokeStyle = s;   // referme les jointures entre facettes
    ctx.stroke();
  };
  const sillon = (faces, alpha) => {
    ctx.beginPath();
    for (const { q } of faces) { ctx.moveTo(...q[0]); ctx.lineTo(...q[1]); }
    ctx.strokeStyle = `rgba(10,12,40,${alpha})`;
    ctx.stroke();
  };
  if (!m.f.plein) {
    tracer(ctx, m.contours[0], teinter(c, 0.45));
    for (let k = 0; k < n; k++) { m.couches[k].arriere.forEach(facette); sillon(m.couches[k].arriere, 0.16); }
  }
  for (let k = 0; k < n; k++) { m.couches[k].avant.forEach(facette); sillon(m.couches[k].avant, 0.2); }
  if (m.f.plein && n) tracer(ctx, m.contours[n], teinter(c, 0.95));
  ctx.restore();
}

// Une vignette carrée : ombre au sol + objet centré.
function vignette(canvas, forme, couleur, angle = 0.35) {
  const ctx = canvas.getContext('2d'), L = canvas.width, H = canvas.height;
  const m = maille(forme, angle);
  let x = 0, haut = 0, bas = 0;
  for (const r of m.contours) for (const p of r) { x = max(x, abs(p[0])); haut = min(haut, p[1]); bas = max(bas, p[1]); }
  const e = min(L * 0.37 / x, H * 0.74 / (bas - haut), L * 0.36);
  const base = H / 2 - (haut + bas) / 2 * e;
  ctx.clearRect(0, 0, L, H);
  ombre(ctx, m, L / 2, base, e);
  dessiner(ctx, m, couleur, L / 2, base, e);
}

function ombre(ctx, m, cx, base, e, n = m.N) {
  // projection de l'objet sur le plateau, lumière venant de la gauche
  ctx.save();
  ctx.translate(cx, base);
  ctx.scale(e, e);
  ctx.fillStyle = 'rgba(21,25,58,.2)';
  ctx.beginPath();
  for (let k = 0; k <= n; k += 2) {
    const z = k / m.N * m.f.h;
    m.contours[k].forEach(([x, y], i) => {
      const X = x + z * 0.5, Y = y + z * cos(INCLINAISON) - z * 0.1;
      i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y);
    });
    ctx.closePath();
  }
  ctx.fill();
  ctx.restore();
}
