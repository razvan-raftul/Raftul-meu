// Din pixeli în numele culorii. Fără DOM, ca să se poată proba și în node.
(function (g) {
  const lin = Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; });

  // liniar -> [L, a, b] (OKLab)
  function lab(r, g, b) {
    const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b),
      m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b),
      s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
    return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s];
  }

  // Întâi culoarea de bază, apoi eventual „închis” sau „deschis”: mai bine fără nuanță decât altă culoare.
  // ref = cât de luminos e cel mai luminos lucru din imagine (telefonul își schimbă singur expunerea)
  function nume(L, a, b, ref) {
    const C = Math.hypot(a, b), h = (Math.atan2(b, a) * 180 / Math.PI + 360) % 360, cald = h > 20 && h < 115;
    // la întuneric culoarea slabă e doar zgomot sau reflexul luminii
    if (L < .2 || (L < .3 && C < .05) || (L < .42 && C < .035)) return 'negru';
    if (C < .024 || (L > .78 && C < (cald ? .046 : .028))) {
      if (L > .84 || (L > .74 && ref && L > .93 * ref)) return 'alb';
      return L < .5 ? 'gri închis' : L > .76 ? 'gri deschis' : 'gri';
    }
    if (C < .036 && !(cald && L > .7)) return L < .5 ? 'gri închis' : 'gri';
    if (h >= 342 || h < 12) return L < .5 ? 'roșu închis' : 'roz';
    if (h < 36) return L < .42 ? 'roșu închis' : L > .7 ? 'roz' : C < .085 ? (L < .6 ? 'maro' : 'roz') : L < .5 ? 'roșu închis' : 'roșu';
    if (h < 75) {
      if (C >= .125 && L >= .6) return 'portocaliu';
      if (L > .66) return C > .09 && h < 55 ? 'portocaliu deschis' : 'bej';
      return L < .4 ? 'maro închis' : 'maro';
    }
    if (h < 115) {
      if (C >= .1 && L > .68) return L < .78 ? 'galben închis' : 'galben';
      if (L > .66) return 'bej';
      return h < 95 ? (L < .4 ? 'maro închis' : 'maro') : 'verde închis';
    }
    if (h < 168) return L < .45 || (h < 126 && C < .1) ? 'verde închis' : L > .82 ? 'verde deschis' : 'verde';
    if (h < 218) return L < .45 ? 'turcoaz închis' : 'turcoaz';
    if (h < 286) return L < .4 ? 'albastru închis' : L > .72 ? 'albastru deschis' : 'albastru';
    if (h < 322) return L < .36 ? 'mov închis' : L > .74 ? 'mov deschis' : 'mov';
    return L > .74 || (C > .2 && L > .6) ? 'roz' : L < .36 ? 'mov închis' : 'mov';
  }

  const dist = (p, q) => Math.hypot(p[0] - q[0], 1.6 * (p[1] - q[1]), 1.6 * (p[2] - q[2]));

  function grupe(P, k) {
    // semințe: punctul cel mai departe de cele alese
    const M = [P[P.length >> 1].slice()];
    while (M.length < k) {
      let v = P[0], d = -1;
      for (const p of P) { const e = Math.min(...M.map(m => dist(p, m))); if (e > d) { d = e; v = p; } }
      if (d < .05) break;
      M.push(v.slice());
    }
    let N = [];
    for (let t = 0; t < 8; t++) {
      const S = M.map(() => [0, 0, 0, 0]);
      for (const p of P) { let i = 0, d = 9; M.forEach((m, j) => { const e = dist(p, m); if (e < d) { d = e; i = j; } }); const s = S[i]; s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; s[3]++; }
      S.forEach((s, j) => { if (s[3]) M[j] = [s[0] / s[3], s[1] / s[3], s[2] / s[3]]; });
      N = S.map(s => s[3]);
    }
    return M.map((m, j) => ({ m, n: N[j] / P.length })).filter(x => x.n > 0).sort((a, b) => b.n - a.n);
  }

  // Tenta luminii (bec gălbui sau lumină rece), pe unitatea de L. La lumină colorată nimic din imagine nu mai e fără culoare,
  // deci lucrul cel mai puțin colorat arată cât e de colorată lumina. Dacă ceva e deja neutru, lumina e bună.
  // Se scoate doar puțin: restul l-a corectat deja telefonul, iar ce rămâne colorat e chiar culoarea obiectului.
  const MAXIM = .022;
  function tenta(T) {
    const rar = T.filter((_, i) => i % 3 === 0);
    let v = null, c = 9;
    for (const g of grupe(rar, 6)) {
      const [L, a, b] = g.m;
      if (g.n < .04 || L < .4) continue;
      const C = Math.hypot(a, b) / L;
      if (C < c) { c = C; v = [a / L, b / L]; }
    }
    if (!v || c < .012 || c > .11) return [[0, 0], v || [0, 0]];
    const h = (Math.atan2(v[1], v[0]) * 180 / Math.PI + 360) % 360;
    if (!(h > 35 && h < 125) && !(h > 205 && h < 285)) return [[0, 0], v];      // becurile sunt gălbui sau albăstrui, nu verzi ori roz
    const k = Math.min(1, MAXIM / c);
    return [[v[0] * k, v[1] * k], v];
  }

  // d = RGBA, latura n; mijlocul = pătratul din centru; lampa = e aprinsă lanterna
  function citeste(d, n, lampa) {
    const T = [], c0 = Math.round(n * .33), c1 = n - c0, C = [];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const i = 4 * (y * n + x), p = lab(lin[d[i]], lin[d[i + 1]], lin[d[i + 2]]);
      T.push(p);
      if (x >= c0 && x < c1 && y >= c0 && y < c1) C.push(p);
    }
    const [t, t0] = tenta(T);
    if (t[0] || t[1]) for (const p of T) { p[1] -= t[0] * p[0]; p[2] -= t[1] * p[0]; }        // C are aceleași puncte
    const LL = T.map(p => p[0]).sort((a, b) => a - b), ref = LL[Math.floor(.97 * LL.length)], medie = LL.reduce((a, b) => a + b) / LL.length;
    // luciul (pete albe mici pe un obiect colorat) nu e culoarea lui
    const mate = C.filter(p => !(p[0] > .95 && Math.hypot(p[1], p[2]) < .03));
    const G = grupe(mate.length > .6 * C.length ? mate : C, 4), R = [];
    // imagine întunecată, dar cu ceva mai luminos în jur: se ridică lumina până când acel ceva ar fi aproape alb
    const f = ref < .62 && ref - G[0].m[0] > .1 && G[0].m[0] > .3 ? Math.min(1.5, .85 / ref) : 1;
    for (const g of G) {
      const s = nume(g.m[0] * f, g.m[1] * f, g.m[2] * f, ref * f), v = R.find(r => r.s === s || dist(r.m, g.m) < .085);
      if (v) v.n += g.n; else R.push({ s, m: g.m, n: g.n });
    }
    R.sort((a, b) => b.n - a.n);
    const m = R[0].m, neutru = Math.hypot(m[1], m[2]) < .022;
    // totul e de o singură culoare fără culoare: telefonul și-a potrivit albul și lumina după obiect, deci nu se poate ști
    const plin = T.filter(p => dist(p, m) < .09).length / T.length;
    let nesigur = neutru && plin > .93 && m[0] > .33 && m[0] < .85, text;
    const L = R.filter((r, i) => !i || (r.n > .16 && dist(r.m, m) > .13)).slice(0, 2).map(r => r.s);
    text = L.length < 2 || L[0] === L[1] ? L[0] : L.join(' cu ');
    // cu lanterna în față: ce rămâne închis e negru, ce se luminează tare e alb
    if (lampa && nesigur && (m[0] < .56 || m[0] > .74)) { nesigur = false; text = m[0] < .56 ? 'negru' : 'alb'; }
    if (lampa && !nesigur && medie < .4 && m[0] < .42 && Math.hypot(m[1], m[2]) < .06) text = 'negru';
    return { text, nesigur, medie, m, ref, tenta: Math.hypot(...t0) };
  }

  g.Culoare = { citeste, nume, lab, lin };
})(typeof window === 'undefined' ? module.exports : window);
