'use strict';
const $ = s => document.querySelector(s), N = 60;
const video = $('#video'), panza = document.createElement('canvas'), cx = panza.getContext('2d', { willReadFrequently: true });
panza.width = panza.height = N;
let interval = 3, automat = false, scaneaza = false, asezare = 0;
let flux = null, pista = null, ceas = 0, porneste = false, ecran = null;
let aprinsa = false, intuneric = 0;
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
  try { await pista.applyConstraints({ advanced: [{ torch: da }] }); aprinsa = da; asezare = performance.now() + 1200; } catch { aprinsa = false; }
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
    ultimele = []; spusa = ''; intuneric = 0; aprinsa = singura = laProba = false; rabdare = 10000;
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

const eIntuneric = r => r.medie < .42 && r.ref < .6;
const stai = ms => new Promise(r => setTimeout(r, ms));

// câteva poze la rând; câștigă răspunsul cel mai des
async function citiri(k) {
  const L = [];
  for (let i = 0; i < 3 * k && L.length < k; i++) {
    const d = flux && poza();
    if (d) L.push(Culoare.citeste(d, N, aprinsa));
    await stai(70);
  }
  const V = {};
  L.forEach(r => { const t = text(r); (V[t] = V[t] || []).push(r); });
  return Object.values(V).sort((a, b) => b.length - a.length)[0]?.[0];
}

// O apăsare = o citire. Dacă lumina e slabă ori colorată sau obiectul e închis, se uită încă o dată cu lanterna, apoi o stinge.
async function scan() {
  if (scaneaza) return;
  scaneaza = true;
  try {
    let r = await citiri(4);
    if (r && (r.medie < .5 || r.m[0] < .45 || r.nesigur || r.tenta > .045)) {
      if (poate('torch') && await lanterna(true)) {
        await stai(1200);                 // telefonul își potrivește lumina și culorile
        r = await citiri(5) || r;
        lanterna(false);
      } else if (eIntuneric(r)) { zi('e prea întuneric'); return; }
    }
    if (r) { zi(text(r)); $('#mare').textContent = text(r); }
  } finally { scaneaza = false; }
}

// Cu lanterna aprinsă nu se vede cât e de lumină în cameră: din când în când se stinge o clipă și se măsoară.
async function incearcaFara() {
  laProba = true;
  await lanterna(false);
  await new Promise(r => setTimeout(r, 900));
  const d = flux && poza();
  if (!d || !singura) { laProba = false; return; }
  if (eIntuneric(Culoare.citeste(d, N))) {
    await lanterna(true);
    rabdare = Math.min(60000, rabdare * 2);
    proba = performance.now() + rabdare;
    await new Promise(r => setTimeout(r, 400));
  } else { singura = false; rabdare = 10000; zi('lanternă stinsă'); }
  ultimele = []; intuneric = 0; laProba = false;
}

const text = r => r.nesigur ? 'nu sunt sigur, depărtează puțin telefonul' : r.text;

function pas() {
  if (!automat || laProba || !$('#foaie').hidden || performance.now() < asezare) return;
  if (singura && aprinsa && performance.now() > proba) { incearcaFara(); return; }
  const d = poza();
  if (!d) return;
  const r = Culoare.citeste(d, N, aprinsa);
  // întuneric: aprinde singură lanterna
  if (eIntuneric(r)) {
    if (++intuneric === 8) {
      if (poate('torch') && !aprinsa) {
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
$('#vedere').onclick = () => { if (flux) scan(); else start(); };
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
function puneAutomat(da) {
  automat = da;
  spusa = ''; ultimele = [];
  $('#mare').textContent = '';
  if (!da && singura) { singura = false; if (pista) lanterna(false); }
  $('#automat').checked = da;
  $('#cadenta').hidden = !da;
}
$('#automat').onchange = e => { puneAutomat(e.target.checked); try { localStorage.setItem('culori-automat', automat ? '1' : ''); } catch {} };
let salvat = null;
try { salvat = localStorage.getItem('culori-interval'); puneAutomat(localStorage.getItem('culori-automat') === '1'); } catch { puneAutomat(false); }
puneInterval(+salvat || 3);
document.addEventListener('visibilitychange', () => { if (document.hidden) opreste(); else start(); });
window.addEventListener('pagehide', opreste);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
start();
