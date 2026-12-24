// README, model kartı ve paylaşım görselleri: sayfadaki gravürler, aynı kodla (sayfa/gravur.js) çizilir.
// simge: sayfa/simge.svg'nin telefon ana ekranı için köşesiz PNG'si.
// Bir kez: npm i --no-save playwright-core && npx playwright-core install chromium   (cwebp de gerekir)
// node araclar/resim_al.mjs [heykeller] [kart] [paylasim] [simge]
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const { chromium } = await import(process.env.PLAYWRIGHT ?? 'playwright-core');
const KOK = path.resolve(import.meta.dirname, '..'), GORSEL = path.join(KOK, 'gorseller'), ADLAR = ['tattiana', 'lyra', 'fira'];
const TUR = { '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const SAYFA = `<!doctype html><html lang="tr"><meta charset="utf-8"><link rel="stylesheet" href="/sayfa/stil.css">
<style>#kap { position: relative; isolation: isolate; overflow: hidden; background: var(--mavi); color: var(--isik); } .gravur { z-index: -1; }</style><div id="kap"><canvas class="gravur"></canvas></div>`;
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

/** En × boy birimlik levhaya heykelleri dizer, çizgiyi merkezden (oran) sonuna kadar çizer. heykel: [ad, stil] */
async function levha(en, boy, merkez, heykeller, { olcek = 2, ek = '', aralik } = {}) {
  const s = await tarayici.newPage({ viewport: { width: en, height: boy }, deviceScaleFactor: olcek });
  s.on('pageerror', h => { throw h; });
  await s.goto(`http://127.0.0.1:${sunucu.address().port}/`);
  await s.evaluate(async ({ en, boy, merkez, heykeller, ek, aralik }) => {
    const kap = document.querySelector('#kap'), tuval = kap.querySelector('canvas');
    Object.assign(kap.style, { width: `${en}px`, height: `${boy}px` });
    kap.insertAdjacentHTML('beforeend', heykeller.map(([ad, stil]) => `<i data-gravur="${ad}" style="${stil}"></i>`).join('') + ek);
    await Promise.all([...kap.querySelectorAll('img')].map(r => r.decode()));
    const { gravurKur } = await import('/sayfa/gravur.js');
    const kutu = e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; };
    const g = gravurKur(tuval, () => ({ merkez: [en * merkez[0], boy * merkez[1]], resimler: [...kap.querySelectorAll('[data-gravur]')].map(e => ({ ad: e.dataset.gravur, kutu: kutu(e) })) }), { hareket: false, aralik });
    await g.ilerle(1);
  }, { en, boy, merkez, heykeller, ek, aralik });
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
const gecici = fs.mkdtempSync(path.join(os.tmpdir(), 'gravur-'));
async function webp(s, ad, kalite) {
  const png = path.join(gecici, `${ad}.png`), dosya = `${ad}.webp`;
  await s.locator('#kap').screenshot({ path: png });
  await s.close();
  execFileSync('cwebp', ['-quiet', '-metadata', 'none', '-q', String(kalite), '-m', '6', png, '-o', path.join(GORSEL, dosya)]);
  console.log(dosya, boyut(dosya));
}
const YAN = { tattiana: 'left: 50%; height: 92%; translate: -50%;', lyra: 'left: 50%; height: 148%; bottom: -58%; translate: -50%;', fira: 'left: 50%; height: 88%; translate: -50%;' };
const ODAK = { tattiana: [0.57, 0.514], lyra: [0.707, 0.46], fira: [0.48, 0.72] };

const is = {
  heykeller: async () => webp(await levha(1280, 640, [0.5, -0.12], [['lyra', 'left: 9%; height: 94%'], ['tattiana', 'left: 50%; height: 88%; translate: -50%'], ['fira', 'right: 8%; height: 88%']], { olcek: 1.5, aralik: 3.4 }), 'heykeller', 72),
  kart: () => Promise.all(ADLAR.map(async ad => webp(await levha(480, 560, ODAK[ad], [[ad, YAN[ad]]], { aralik: 3.6 }), ad, 70))),
  async paylasim() {
    const s = await levha(1200, 630, [0.5, 0.08], [['lyra', 'left: 8%; height: 91%'], ['tattiana', 'left: 50%; height: 80%; translate: -50%'], ['fira', 'right: 7%; height: 84%']], {
      olcek: 1, aralik: 4,
      ek: '<img src="/gorseller/logo.svg" alt="" style="position: absolute; left: 50%; top: 40px; width: 250px; translate: -50%; filter: invert(1) brightness(.93);">',
    });
    fs.writeFileSync(path.join(GORSEL, 'paylasim.jpg'), sade(await s.locator('#kap').screenshot({ type: 'jpeg', quality: 88 })));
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
