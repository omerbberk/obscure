// README ve paylaşım görsellerini 3B sahneden çeker. Işıklar sayfa/kayit.json'daki gerçek çalıştırmalar.
// Bir kez: npm i --no-save playwright-core && npx playwright-core install chromium   (animasyon için img2webp gerekir)
// node araclar/resim_al.mjs [modeller] [oda] [paylasim] [kapak]
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const { chromium } = await import(process.env.PLAYWRIGHT ?? 'playwright-core');
const KOK = path.resolve(import.meta.dirname, '..'), GORSEL = path.join(KOK, 'gorseller');
const TUR = { '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.woff2': 'font/woff2', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
const SAYFA = `<!doctype html><meta charset="utf-8"><script type="importmap">{"imports":{"three":"./sayfa/three/three.min.js"}}</script><canvas id="t" style="width:1600px;height:800px"></canvas>`;
const sunucu = http.createServer((q, s) => {
  const yol = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  if (yol === '/') { s.setHeader('content-type', 'text/html'); return s.end(SAYFA); }
  const f = path.join(KOK, yol);
  if (!f.startsWith(KOK) || !fs.existsSync(f)) { s.statusCode = 404; return s.end(); }
  s.setHeader('content-type', TUR[path.extname(f)] ?? 'application/octet-stream');
  fs.createReadStream(f).pipe(s);
}).listen(0, '127.0.0.1');
await new Promise(r => sunucu.once('listening', r));

const tarayici = await chromium.launch({ executablePath: process.env.CHROME, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });

// Tarayıcı tarafı: zaman elle ilerler, her belirtecin ışığı kendi anında yanar
const oda = async () => {
  const { sahneKur } = await import('/sayfa/sahne/sahne.js');
  const kayit = await (await fetch('/sayfa/kayit.json')).json(), logo = await (await fetch('/gorseller/logo.svg')).text();
  for (const k of Object.values(kayit)) k.isik = Uint8Array.from(atob(k.veri), c => c.charCodeAt(0));
  const im = new Image(); im.src = URL.createObjectURL(new Blob([logo.replaceAll('currentColor', '#f1e9db').replace('<svg ', '<svg width="2112" height="201.6" ')], { type: 'image/svg+xml' })); await im.decode();
  let s, an, sira;
  const yeni = async () => { s = await sahneKur(document.querySelector('#t'), { kalite: 'yuksek', hareket: false }); await document.fonts.ready; s.boyut(1600, 800, 1); an = 0; sira = {}; };
  /** t anına kadar gelen belirteçleri yakar; bir tur `tur` saniye sürer */
  window.ilerle = (t, { adim = 0.19, tur = Infinity } = {}) => {
    for (const [ad, k] of Object.entries(kayit)) for (let i = sira[ad] ?? 0; ; i++) {
      const d = Math.floor(i / k.parca.length), j = i % k.parca.length, ne = (d && d * tur) + j * adim;
      if (!(ne <= t)) { sira[ad] = i; break; }
      s.yak(ad, k.isik.subarray(j * k.nokta, (j + 1) * k.nokta), { an: ne }); s.yazi(ad, (k.on + k.parca.slice(0, j + 1).join('')).replaceAll(';', ';\n'));
    }
    an = t;
  };
  window.cek = async ({ ad = 'hepsi', en, boy, ornek, kadraj, delik, logoEn, tip = 'image/png', nitelik }) => {
    s.poz(ad, { sure: 0, kadraj, delik });
    const b = await createImageBitmap(await s.fotograf({ en, boy, ornek, saniye: an })), t = new OffscreenCanvas(en, boy), c = t.getContext('2d');
    c.drawImage(b, 0, 0);
    if (logoEn) { const w = logoEn * en, h = w * 100.8 / 1056; c.drawImage(im, delik.x * en - w * .0477, delik.y * boy - h / 2, w, h); }
    const v = new Uint8Array(await (await t.convertToBlob({ type: tip, quality: nitelik })).arrayBuffer());
    let y = ''; for (let i = 0; i < v.length; i += 32768) y += String.fromCharCode(...v.subarray(i, i + 32768));
    return btoa(y);
  };
  await yeni();
};
async function sayfaAc() {
  const s = await tarayici.newPage({ viewport: { width: 1600, height: 800 } });
  s.on('pageerror', h => { throw h; });
  await s.goto(`http://127.0.0.1:${sunucu.address().port}/`);
  await s.evaluate(oda);
  return s;
}
const cek = async (s, ayar) => Buffer.from(await s.evaluate(a => cek(a), ayar), 'base64');
/** Bütün cevaplar yazılıp bitmişken tek kare. */
async function kare(...ayarlar) {
  const s = await sayfaAc();
  await s.evaluate(() => ilerle(5.3));
  for (const [dosya, a] of ayarlar) yaz(dosya, sade(await cek(s, { ornek: 96, tip: 'image/jpeg', nitelik: 0.88, ...a })));
  await s.close();
}
/** JPEG'e gömülen renk profilini (APP2) çıkarır: sRGB zaten varsayılan, profil ise üretici adı taşıyor. */
function sade(v) {
  const p = [v.subarray(0, 2)];
  let i = 2;
  for (; v[i] === 0xff && v[i + 1] !== 0xda; i += 2 + v.readUInt16BE(i + 2)) if (v[i + 1] !== 0xe2) p.push(v.subarray(i, i + 2 + v.readUInt16BE(i + 2)));
  return Buffer.concat([...p, v.subarray(i)]);
}
const yaz = (ad, veri) => { fs.writeFileSync(path.join(GORSEL, ad), veri); console.log(ad, (veri.length / 1024).toFixed(0), 'KB'); };
const DELIK = { x: 0.5, y: 0.3 };

const is = {
  modeller: () => kare(...['tattiana', 'lyra', 'fira'].map(ad => [`${ad}.jpg`, { ad, en: 1600, boy: 760 }])),
  oda: () => kare(['oda.jpg', { en: 1600, boy: 1000, delik: { x: 0.5, y: 0.36 } }]),
  paylasim: () => kare(['paylasim.jpg', { en: 1200, boy: 630, delik: DELIK, logoEn: 0.46 }]),
  // Dikişsiz döngü: ilk tur ısınma, ikinci tur kaydedilir. Kareler üç sayfada aynı anda çizilir.
  async kapak({ tur = 7.6, fps = 20, is = 3 } = {}) {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'kapak-')), n = Math.round(tur * fps), ad = i => path.join(d, `${String(i).padStart(4, '0')}.png`);
    await Promise.all(Array.from({ length: is }, async (_, q) => {
      const s = await sayfaAc();
      for (let i = Math.round(q * n / is); i < Math.round((q + 1) * n / is); i++) {
        await s.evaluate(([t, tur]) => ilerle(t, { tur }), [(n + i) / fps, tur]);
        fs.writeFileSync(ad(i), await cek(s, { en: 1600, boy: 800, ornek: 16, delik: DELIK, logoEn: 0.46 }));
      }
      await s.close();
    }));
    execFileSync('img2webp', ['-loop', '0', '-min_size', '-d', String(1000 / fps), '-lossy', '-q', '74', '-m', '4', ...Array.from({ length: n }, (_, i) => ad(i)), '-o', path.join(GORSEL, 'kapak.webp')], { stdio: 'ignore' });
    fs.rmSync(d, { recursive: true });
    console.log('kapak.webp', n, 'kare', (fs.statSync(path.join(GORSEL, 'kapak.webp')).size / 1048576).toFixed(1), 'MB');
  },
};
await Promise.all((process.argv.length > 2 ? process.argv.slice(2) : Object.keys(is)).map(ad => is[ad]()));
await tarayici.close();
sunucu.close();
