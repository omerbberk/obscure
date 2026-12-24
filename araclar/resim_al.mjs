// README, model kartı ve paylaşım görselleri: sayfadaki halka, sayfa/kayit.json'daki gerçek çalıştırmalarla çizilir.
// simge: sayfa/simge.svg'nin telefon ana ekranı için köşesiz PNG'si.
// Bir kez: npm i --no-save playwright-core && npx playwright-core install chromium   (cwebp ve img2webp de gerekir)
// node araclar/resim_al.mjs [canli] [kart] [paylasim] [simge]
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const { chromium } = await import(process.env.PLAYWRIGHT ?? 'playwright-core');
const KOK = path.resolve(import.meta.dirname, '..'), GORSEL = path.join(KOK, 'gorseller'), ADLAR = ['tattiana', 'lyra', 'fira'];
const TUR = { '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const SAYFA = `<!doctype html><html lang="tr"><meta charset="utf-8"><link rel="stylesheet" href="/sayfa/stil.css">
<style>html { background: none; } .halka { margin: 0; min-width: 0; }
.paylasim { position: relative; width: 1200px; height: 630px; overflow: hidden; background: #fff; }
.paylasim .halka { position: absolute; left: 612px; top: 57px; width: 516px; }
.paylasim img { position: absolute; left: 72px; top: 72px; width: 208px; }
.paylasim h1 { position: absolute; left: 70px; bottom: 66px; font-size: 76px; }</style>
<div id="kap"><div class="halka"><canvas></canvas><span class="harf"></span></div></div>`;
const sunucu = http.createServer((q, s) => {
  const yol = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  if (yol === '/') { s.setHeader('content-type', 'text/html'); return s.end(SAYFA); }
  const f = path.join(KOK, yol);
  if (!f.startsWith(KOK + path.sep) || !fs.existsSync(f)) { s.statusCode = 404; return s.end(); }
  s.setHeader('content-type', TUR[path.extname(f)] ?? 'application/octet-stream');
  fs.createReadStream(f).pipe(s);
}).listen(0, '127.0.0.1');
await new Promise(r => sunucu.once('listening', r));
const tarayici = await chromium.launch({ executablePath: process.env.CHROME, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });

const ADIM = 170, BAS = 1300; // belirteç arası ve ilk belirtecin anı (ms); açılış ışığı ondan önce biter
const CANLI = { tattiana: 11, lyra: 15, fira: 11 }; // döngüye giren belirteç: "kaba_kuvvet", ilk iki işlem, ilk iki dize
/** Halkayı en piksel genişlikte kurar. Zaman yalnız ilerle(t) ile akar. */
async function halkaAc(ad, en, { olcek = 2, paylasim = false, enCok = 99 } = {}) {
  const s = await tarayici.newPage({ viewport: { width: 1200, height: 700 }, deviceScaleFactor: olcek });
  s.on('pageerror', h => { throw h; });
  await s.goto(`http://127.0.0.1:${sunucu.address().port}/`);
  s.sure = await s.evaluate(async ({ ad, en, paylasim, enCok, ADIM, BAS }) => {
    const kap = document.querySelector('#kap'), tuval = document.querySelector('canvas'), harf = document.querySelector('.harf');
    if (paylasim) { kap.className = 'paylasim'; kap.insertAdjacentHTML('beforeend', '<img src="/gorseller/logo.svg" alt=""><h1>İçi görünen<br>üç dil modeli</h1>'); await kap.querySelector('img').decode(); }
    else kap.style.width = kap.firstElementChild.style.width = `${en}px`;
    await Promise.all(['400 20px "Plex Mono"', '500 20px "Instrument Sans"'].map(y => document.fonts.load(y, 'aİğ')));
    const { halkaKur } = await import('/sayfa/halka.js');
    const { parca: hepsi, nokta, veri } = (await (await fetch('/sayfa/kayit.json')).json())[ad], parca = hepsi.slice(0, enCok), isik = Uint8Array.from(atob(veri), c => c.charCodeAt(0));
    const h = halkaKur(tuval, { elle: true }), son = BAS + parca.length * ADIM;
    const harfYaz = c => { harf.textContent = c.trim(); harf.style.setProperty('--n', Math.max(1, [...c.trim()].length)); };
    h.boyutla(); h.goster(ad, 0);
    let an = 0, sira = 0, sondu = false;
    window.ilerle = t => {
      while (an < t) {
        an = Math.min(t, an + 10);
        for (; sira < parca.length && BAS + sira * ADIM <= an; sira++) { h.yak(isik.subarray(sira * nokta, (sira + 1) * nokta), { an: BAS + sira * ADIM }); harfYaz(parca[sira]); }
        if (an >= son) harfYaz('');
        if (an >= son + 500 && !sondu) { sondu = true; h.sondur(an); }
        h.ilerle(an);
      }
    };
    return son + 1500; // ışıklar bu anda tamamen sönmüş olur
  }, { ad, en, paylasim, enCok, ADIM, BAS });
  return s;
}
const boyut = ad => `${(fs.statSync(path.join(GORSEL, ad)).size / 1024).toFixed(0)} KB`;
/** JPEG'e gömülen renk profilini (APP2) çıkarır: sRGB zaten varsayılan, profil ise üretici adı taşıyor. */
function sade(v) {
  const p = [v.subarray(0, 2)];
  let i = 2;
  for (; v[i] === 0xff && v[i + 1] !== 0xda; i += 2 + v.readUInt16BE(i + 2)) if (v[i + 1] !== 0xe2) p.push(v.subarray(i, i + 2 + v.readUInt16BE(i + 2)));
  return Buffer.concat([...p, v.subarray(i)]);
}
const gecici = fs.mkdtempSync(path.join(os.tmpdir(), 'halka-'));

const is = {
  // Dikişsiz döngü: halka sönükken başlar, bir cevabı baştan sona yazar, söner
  canli: ({ fps = 12.5 } = {}) => Promise.all(ADLAR.map(async ad => {
    const s = await halkaAc(ad, 220, { enCok: CANLI[ad] }), kap = s.locator('#kap'), dosya = `${ad}-canli.webp`, kare = [];
    for (let t = BAS - 100; t < s.sure; t += 1000 / fps) {
      await s.evaluate(t => ilerle(t), t);
      kare.push(path.join(gecici, `${ad}-${String(kare.length).padStart(4, '0')}.png`));
      await kap.screenshot({ path: kare.at(-1), omitBackground: true });
    }
    await s.close();
    execFileSync('img2webp', ['-loop', '0', '-min_size', '-d', String(1000 / fps), '-lossy', '-q', '52', '-m', '4', ...kare, '-o', path.join(GORSEL, dosya)], { stdio: 'ignore' });
    console.log(dosya, kare.length, 'kare', boyut(dosya));
  })),
  kart: () => Promise.all(ADLAR.map(async ad => {
    const s = await halkaAc(ad, 480), png = path.join(gecici, `${ad}.png`), dosya = `${ad}.webp`;
    await s.evaluate(t => ilerle(t), BAS + { tattiana: 0, lyra: 2, fira: 3 }[ad] * ADIM + 165);
    await s.locator('#kap').screenshot({ path: png, omitBackground: true });
    await s.close();
    execFileSync('cwebp', ['-quiet', '-metadata', 'none', '-q', '86', '-m', '6', png, '-o', path.join(GORSEL, dosya)]);
    console.log(dosya, boyut(dosya));
  })),
  async paylasim() {
    const s = await halkaAc('tattiana', 516, { olcek: 1, paylasim: true });
    await s.evaluate(t => ilerle(t), BAS + 165);
    fs.writeFileSync(path.join(GORSEL, 'paylasim.jpg'), sade(await s.locator('#kap').screenshot({ type: 'jpeg', quality: 92 })));
    await s.close();
    console.log('paylasim.jpg', boyut('paylasim.jpg'));
  },
  async simge() {
    const s = await tarayici.newPage({ viewport: { width: 180, height: 180 } }), yol = path.join(KOK, 'sayfa', 'simge-180.png');
    await s.setContent(`<style>body { margin: 0; } svg { display: block; width: 180px; } rect { rx: 0; }</style>${fs.readFileSync(path.join(KOK, 'sayfa', 'simge.svg'), 'utf8')}`);
    await s.screenshot({ path: yol });
    await s.close();
    console.log('sayfa/simge-180.png', fs.statSync(yol).size, 'bayt');
  },
};
await Promise.all((process.argv.length > 2 ? process.argv.slice(2) : Object.keys(is)).map(ad => is[ad]()));
fs.rmSync(gecici, { recursive: true });
await tarayici.close();
sunucu.close();
