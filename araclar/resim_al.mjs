// README, model kartı ve paylaşım görselleri: sayfadaki film kareleri, aynı kodla (sayfa/perde.js) çizilir.
// simge: sayfa/simge.svg'nin telefon ana ekranı için köşesiz PNG'si.
// Bir kez: npm i --no-save playwright-core && npx playwright-core install chromium   (cwebp de gerekir)
// node araclar/resim_al.mjs [kart] [paylasim] [simge]
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const { chromium } = await import(process.env.PLAYWRIGHT ?? 'playwright-core');
const KOK = path.resolve(import.meta.dirname, '..'), GORSEL = path.join(KOK, 'gorseller');
const TUR = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
// Kartın kadrajı, telefondakinden biraz yakın: fotoğraf kartın altına kadar iner
const KART = {
  tattiana: { u: 0.295, v: 0.65, x: 0.5, y: 0.62, z: 1.35, ad: { x: 0.5, v: 0.517, boy: 0.112 } },
  lyra: { u: 0.255, v: 0.29, x: 0.5, y: 0.377, z: 1.3, ad: { x: 0.5, v: 0.42, boy: 0.115 } },
  fira: { u: 0.31, v: 0.3, x: 0.5, y: 0.4, z: 1.25, ad: { x: 0.54, v: 0.135, boy: 0.122 } },
};
const sunucu = http.createServer((q, s) => {
  const yol = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  if (yol === '/kart') { s.setHeader('content-type', 'text/html'); return s.end('<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="/sayfa/stil.css"><canvas class="perde" style="z-index: 0; height: 100%"></canvas>'); }
  const f = path.join(KOK, yol === '/' ? 'index.html' : yol);
  if (!f.startsWith(KOK + path.sep) || !fs.existsSync(f)) { s.statusCode = 404; return s.end(); }
  s.setHeader('content-type', TUR[path.extname(f)] ?? 'application/octet-stream');
  fs.createReadStream(f).pipe(s);
}).listen(0, '127.0.0.1');
await new Promise(r => sunucu.once('listening', r));
const tarayici = await chromium.launch({ executablePath: process.env.CHROME, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const gecici = fs.mkdtempSync(path.join(os.tmpdir(), 'obscure-'));

async function sayfa(yol, en, boy, olcek) {
  const s = await tarayici.newPage({ viewport: { width: en, height: boy }, deviceScaleFactor: olcek, reducedMotion: 'reduce' });
  s.on('pageerror', h => { throw h; });
  await s.goto(`http://127.0.0.1:${sunucu.address().port}${yol}`, { waitUntil: 'networkidle' });
  return s;
}
const boyut = yol => console.log(path.relative(KOK, yol), `${(fs.statSync(yol).size / 1024).toFixed(0)} KB`);
/** JPEG'e gömülen renk profilini (APP2) çıkarır: sRGB zaten varsayılan, profil ise üretici adı taşıyor. */
function sade(v) {
  const p = [v.subarray(0, 2)];
  let i = 2;
  for (; v[i] === 0xff && v[i + 1] !== 0xda; i += 2 + v.readUInt16BE(i + 2)) if (v[i + 1] !== 0xe2) p.push(v.subarray(i, i + 2 + v.readUInt16BE(i + 2)));
  return Buffer.concat([...p, v.subarray(i)]);
}

const is = {
  kart: () => Promise.all(Object.entries(KART).map(async ([ad, kadraj]) => {
    const s = await sayfa('/kart', 480, 600, 2), png = path.join(gecici, `${ad}.png`), yol = path.join(GORSEL, `${ad}.webp`);
    await s.evaluate(async ([ad, kadraj]) => {
      const { KARE, perdeKur } = await import('/sayfa/perde.js');
      KARE[ad].dar = kadraj;
      await document.fonts.load('480 100px "Obscure Serif"', KARE[ad].isim);
      const p = perdeKur(document.querySelector('canvas'), { hareket: false });
      p.goster(ad, 1);
      await p.onden(ad);
      for (let i = 0; i < 8; i++) await new Promise(requestAnimationFrame);
    }, [ad, kadraj]);
    await s.screenshot({ path: png });
    await s.close();
    execFileSync('cwebp', ['-quiet', '-metadata', 'none', '-q', '82', '-m', '6', '-sharp_yuv', png, '-o', yol]);
    boyut(yol);
  })),
  async paylasim() {
    const s = await sayfa('/', 1200, 630, 1), yol = path.join(GORSEL, 'paylasim.jpg');
    await s.addStyleTag({ content: 'h1 svg { width: 400px; } .iris, .adlar { display: none; }' }); // küçük önizlemede okunacak tek şey ad
    await s.evaluate(async () => { (await import('/sayfa/perde.js')).KARE.goz.isim = ''; dispatchEvent(new Event('resize')); });
    await s.waitForTimeout(600);
    fs.writeFileSync(yol, sade(await s.screenshot({ type: 'jpeg', quality: 90 })));
    await s.close();
    boyut(yol);
  },
  async simge() {
    const s = await tarayici.newPage({ viewport: { width: 180, height: 180 } }), yol = path.join(KOK, 'sayfa', 'simge-180.png');
    await s.setContent(`<style>body { margin: 0; } svg { display: block; width: 180px; } rect { rx: 0; }</style>${fs.readFileSync(path.join(KOK, 'sayfa', 'simge.svg'), 'utf8')}`);
    await s.screenshot({ path: yol });
    await s.close();
    boyut(yol);
  },
};
await Promise.all((process.argv.length > 2 ? process.argv.slice(2) : Object.keys(is)).map(ad => is[ad]()));
fs.rmSync(gecici, { recursive: true });
await tarayici.close();
sunucu.close();
