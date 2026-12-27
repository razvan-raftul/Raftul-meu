'use strict';
const $ = s => document.querySelector(s), N = 60;
const video = $('#video'), panza = document.createElement('canvas'), cx = panza.getContext('2d', { willReadFrequently: true });
panza.width = panza.height = N;
let interval = 3;
let flux = null, pista = null, ceas = 0, porneste = false, ecran = null;
let corectie = null, aprinsa = false, stinsaDeEl = false, intuneric = 0;
let singura = false, proba = 0, rabdare = 10000, laProba = false;      // lanterna aprinsă de aplicație: când se încearcă iar fără ea
let ultimele = [], spusa = '', cand = 0, tulbure = 0, vorba = 0;

function zi(t) {
  // golit întâi, ca VoiceOver să citească și același text de două ori
  clearTimeout(vorba);
  $('#say').textContent = '';
  vorba = setTimeout(() => { $('#say').textContent = t; }, 60);
  cand = performance.now();
}

const poate = k => { try { return (pista.getCapabilities?.() || {})[k]; } catch { return null; } };

async function lanterna(da) {
  try { await pista.applyConstraints({ advanced: [{ torch: da }] }); aprinsa = da; } catch { aprinsa = false; }
  $('#lanterna').setAttribute('aria-pressed', String(aprinsa));
  return aprinsa === da;
}

async function start() {
  if (porneste || (flux && pista?.readyState === 'live')) return;
  porneste = true;
  try {
    flux = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 640 }, height: { ideal: 480 } } });
    pista = flux.getVideoTracks()[0];
    pista.onended = () => { opreste(); if (!document.hidden) start(); };
    video.srcObject = flux;
    await video.play().catch(() => {});
    $('#porneste').hidden = true;
    $('#lanterna').hidden = !poate('torch');
    ultimele = []; spusa = ''; intuneric = 0; aprinsa = singura = laProba = false; rabdare = 10000; corectie = null;
    $('#lanterna').setAttribute('aria-pressed', 'false');
    clearInterval(ceas);
    ceas = setInterval(pas, 110);
    navigator.wakeLock?.request('screen').then(w => { ecran = w; }).catch(() => {});
  } catch (e) {
    flux = null;
    $('#porneste').hidden = false;
    zi(e.name === 'NotAllowedError' ? 'Camera nu are voie. Apasă pe Pornește camera și alege Permite.' : 'Nu pot porni camera. Apasă pe Pornește camera.');
  } finally { porneste = false; }
}

function opreste() {
  clearInterval(ceas);
  flux?.getTracks().forEach(t => { t.onended = null; t.stop(); });
  flux = pista = null;
  ecran?.release().catch(() => {});
  ecran = null;
}

function poza() {
  const w = video.videoWidth, h = video.videoHeight;
  if (!w || video.readyState < 2) return null;
  const l = Math.min(w, h);
  cx.drawImage(video, (w - l) / 2, (h - l) / 2, l, l, 0, 0, N, N);
  return cx.getImageData(0, 0, N, N).data;
}

const eIntuneric = r => r.medie < .36 && r.ref < .55;

// Cu lanterna aprinsă nu se vede cât e de lumină în cameră: din când în când se stinge o clipă și se măsoară.
async function incearcaFara() {
  laProba = true;
  await lanterna(false);
  await new Promise(r => setTimeout(r, 900));
  const d = flux && poza();
  if (!d || !singura) { laProba = false; return; }
  if (eIntuneric(Culoare.citeste(d, N, null))) {
    await lanterna(true);
    rabdare = Math.min(60000, rabdare * 2);
    proba = performance.now() + rabdare;
    await new Promise(r => setTimeout(r, 400));
  } else { singura = false; rabdare = 10000; zi('lanternă stinsă'); }
  ultimele = []; intuneric = 0; laProba = false;
}

const text = r => r.nesigur ? 'nu sunt sigur, depărtează puțin telefonul' : r.text;

function pas() {
  if (laProba || !$('#foaie').hidden) return;
  if (singura && aprinsa && performance.now() > proba) { incearcaFara(); return; }
  const d = poza();
  if (!d) return;
  const r = Culoare.citeste(d, N, corectie);
  // întuneric: aprinde singură lanterna; dacă a stins-o el, rămâne stinsă
  if (eIntuneric(r)) {
    if (++intuneric === 8) {
      if (poate('torch') && !aprinsa && !stinsaDeEl) {
        lanterna(true).then(da => { if (!da) return; singura = true; proba = performance.now() + rabdare; zi('lanternă aprinsă'); });
        ultimele = [];
        return;
      }
      if (!aprinsa) zi('e prea întuneric');
    }
    if (intuneric >= 8 && !aprinsa) return;
  } else intuneric = 0;
  const t = text(r);
  $('#mare').textContent = t;
  ultimele.push(t);
  if (ultimele.length > 6) ultimele.shift();
  const c = ultimele.filter(x => x === t).length;
  if (c < 5) { if (++tulbure > 10) spusa = ''; return; }       // s-a plimbat cu telefonul: următoarea culoare se spune chiar dacă e aceeași
  tulbure = 0;
  const de = performance.now() - cand;
  if (t !== spusa && de > (r.nesigur ? 2500 : 700)) { spusa = t; zi(t); }
  else if (t === spusa && de >= Math.max(interval, r.nesigur ? 4 : 0) * 1000 - 60) zi(t);
}

$('#porneste').onclick = start;
$('#lanterna').onclick = async () => {
  const da = !aprinsa;
  stinsaDeEl = !da;
  singura = false;
  if (await lanterna(da)) zi(da ? 'aprinsă' : 'stinsă'); else zi('Lanterna nu merge.');
  corectie = null;                    // lumina s-a schimbat, potrivirea nu mai e bună
};
$('#alb').onclick = async () => {
  if (!flux || laProba) return;
  // telefonul își potrivește albul pe foaie, apoi rămâne așa, dacă se poate
  const m = poate('whiteBalanceMode') || [];
  if (m.includes('manual') && m.includes('continuous')) {
    try {
      await pista.applyConstraints({ advanced: [{ whiteBalanceMode: 'continuous' }] });
      await new Promise(r => setTimeout(r, 1200));
      await pista.applyConstraints({ advanced: [{ whiteBalanceMode: 'manual' }] });
      if (aprinsa) await lanterna(true);
      await new Promise(r => setTimeout(r, 300));
    } catch {}
  }
  const d = poza(), k = d && Culoare.potriveste(d, N);
  if (k) { corectie = k; ultimele = []; spusa = 'alb'; zi('potrivit'); } else zi('Ține telefonul deasupra unei foi albe, la lumină.');
};
// Setări: la câte secunde se repetă culoarea
function puneInterval(v) {
  interval = Math.min(20, Math.max(1, Math.round(v) || 3));
  const t = interval === 1 ? 'o secundă' : interval === 20 ? '20 de secunde' : interval + ' secunde';
  $('#interval').value = interval;
  $('#interval').setAttribute('aria-valuetext', t);
  $('#cat').textContent = t;
}
$('#interval').oninput = e => { puneInterval(+e.target.value); try { localStorage.setItem('culori-interval', interval); } catch {} };
const restul = [$('#vedere'), document.querySelector('.rand'), $('#porneste')];
$('#setari').onclick = () => { $('#foaie').hidden = false; restul.forEach(x => { x.inert = true; }); $('#titlu').focus(); };
$('#gata').onclick = () => { $('#foaie').hidden = true; restul.forEach(x => { x.inert = false; }); ultimele = []; spusa = ''; $('#setari').focus(); };
let salvat = null;
try { salvat = localStorage.getItem('culori-interval'); } catch {}
puneInterval(+salvat || 3);
document.addEventListener('visibilitychange', () => { if (document.hidden) opreste(); else start(); });
window.addEventListener('pagehide', opreste);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
start();
