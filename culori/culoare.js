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

  // ref = cât de luminos e cel mai luminos lucru din imagine (telefonul își schimbă singur expunerea)
  function nume(L, a, b, ref) {
    const C = Math.hypot(a, b), h = (Math.atan2(b, a) * 180 / Math.PI + 360) % 360;
    if (L < .2 || (L < .33 && C < .035)) return 'negru';
    if (C < .022 || (L > .84 && C < .028)) {
      if (L > .85 || (L > .76 && ref && L > .95 * ref)) return 'alb';
      return L < .5 ? 'gri închis' : L > .76 ? 'gri deschis' : 'gri';
    }
    if (h >= 342 || h < 12) return L < .5 ? 'vișiniu' : C > .15 && L < .78 ? 'roz aprins' : 'roz';
    if (h < 36) return L < .42 ? 'vișiniu' : L > .7 ? 'roz' : C < .085 ? (L < .6 ? 'maro roșcat' : 'roz') : L < .5 ? 'roșu închis' : 'roșu';
    if (h < 75) {
      if (C >= .125 && L >= .6) return 'portocaliu';
      if (L > .86 && C < .05) return 'crem';
      if (L > .66) return C > .07 && h < 55 ? 'portocaliu deschis' : 'bej';
      return L < .4 ? 'maro închis' : L < .57 || C >= .06 ? 'maro' : 'bej închis';
    }
    if (h < 115) {
      if (L > .86 && C < .075) return 'crem';
      if (C >= .1 && L > .68) return L < .78 ? 'galben muștar' : 'galben';
      if (L > .66) return 'bej';
      return h < 95 ? (L < .4 ? 'maro închis' : 'maro') : 'verde oliv';
    }
    if (h < 168) return C < .035 ? 'gri spre verde' : h < 126 && L > .7 ? 'verde gălbui' : L < .45 ? 'verde închis' : L > .82 ? 'verde deschis' : h < 126 && C < .1 ? 'verde oliv' : 'verde';
    if (h < 218) return C < .03 ? 'gri spre verde' : L < .45 ? 'turcoaz închis' : 'turcoaz';
    if (h < 286) return L < .37 ? 'bleumarin' : C < .035 ? 'gri spre albastru' : L > .72 ? 'albastru deschis' : L < .45 && C < .16 ? 'albastru închis' : 'albastru';
    if (h < 322) return C < .035 ? 'gri spre mov' : L > .74 ? 'lila' : L < .4 ? 'mov închis' : 'mov';
    return L > .74 ? 'roz' : C > .2 && L > .6 ? 'roz aprins' : L < .4 ? 'mov închis' : 'mov';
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
  const MAXIM = .028;
  function tenta(T) {
    const rar = T.filter((_, i) => i % 3 === 0);
    let v = null, c = 9;
    for (const g of grupe(rar, 6)) {
      const [L, a, b] = g.m;
      if (g.n < .04 || L < .4) continue;
      const C = Math.hypot(a, b) / L;
      if (C < c) { c = C; v = [a / L, b / L]; }
    }
    if (!v || c < .012 || c > .11) return [0, 0];
    const h = (Math.atan2(v[1], v[0]) * 180 / Math.PI + 360) % 360;
    if (!(h > 35 && h < 125) && !(h > 205 && h < 285)) return [0, 0];      // becurile sunt gălbui sau albăstrui, nu verzi ori roz
    const k = Math.min(1, MAXIM / c);
    return [v[0] * k, v[1] * k];
  }

  // d = RGBA, latura n; mijlocul = pătratul din centru
  function citeste(d, n) {
    const T = [], c0 = Math.round(n * .33), c1 = n - c0, C = [];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const i = 4 * (y * n + x), p = lab(lin[d[i]], lin[d[i + 1]], lin[d[i + 2]]);
      T.push(p);
      if (x >= c0 && x < c1 && y >= c0 && y < c1) C.push(p);
    }
    const t = tenta(T);
    if (t[0] || t[1]) for (const p of T) { p[1] -= t[0] * p[0]; p[2] -= t[1] * p[0]; }        // C are aceleași puncte
    const LL = T.map(p => p[0]).sort((a, b) => a - b), ref = LL[Math.floor(.97 * LL.length)], medie = LL.reduce((a, b) => a + b) / LL.length;
    // luciul (pete albe mici pe un obiect colorat) nu e culoarea lui
    const mate = C.filter(p => !(p[0] > .95 && Math.hypot(p[1], p[2]) < .03));
    const G = grupe(mate.length > .6 * C.length ? mate : C, 4), R = [];
    // imagine întunecată, dar cu ceva mai luminos în jur: se ridică lumina până când acel ceva ar fi aproape alb
    const f = ref < .62 && ref - G[0].m[0] > .1 ? Math.min(1.5, .85 / ref) : 1;
    for (const g of G) {
      const s = nume(g.m[0] * f, g.m[1] * f, g.m[2] * f, ref * f), v = R.find(r => r.s === s || dist(r.m, g.m) < .085);
      if (v) v.n += g.n; else R.push({ s, m: g.m, n: g.n });
    }
    R.sort((a, b) => b.n - a.n);
    const m = R[0].m, neutru = Math.hypot(m[1], m[2]) < .022;
    // totul e de o singură culoare fără culoare: telefonul și-a potrivit albul și lumina după obiect, deci nu se poate ști
    const plin = T.filter(p => dist(p, m) < .09).length / T.length;
    const nesigur = neutru && plin > .93 && m[0] > .33 && m[0] < .85;
    const L = R.filter((r, i) => !i || (r.n > .24 && dist(r.m, m) > .13)).slice(0, 2).map(r => r.s);
    return { text: L[0] === L[1] ? L[0] : L.join(' cu '), nesigur, medie, m, ref };
  }

  g.Culoare = { citeste, nume, lab, lin };
})(typeof window === 'undefined' ? module.exports : window);
