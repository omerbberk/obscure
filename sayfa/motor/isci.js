// Motoru sayfanın dışında çalıştıran Worker. İletiler: ac, uret, dur. Karşılığı index.js'tedir.
import { Motor } from './model.js';

const adres = yol => new URL(yol, import.meta.url);
const durdurulan = new Set();
let motor, biten = 0, sira = Promise.resolve();

/** Dosyayı getirir. İnenler tarayıcıda saklanır: aynı model ikinci kez inmez, bağlantı kesilse de açılır. */
async function getir(yol) {
  const a = adres(yol), depo = await self.caches?.open('obscure').catch(() => null), eski = await depo?.match(a);
  const damga = eski?.headers.get('etag'), tarih = eski?.headers.get('last-modified');
  const y = await fetch(a, { headers: damga ? { 'If-None-Match': damga } : tarih ? { 'If-Modified-Since': tarih } : {} }).catch(() => null);
  if (y?.ok) {
    depo?.put(a, y.clone()).catch(() => {});
    return y;
  }
  if (eski) return eski; // değişmemiş (304) ya da bağlantı yok
  throw new Error(`Model indirilemedi${y ? ` (${y.status})` : ': bağlantı yok'}.`);
}
const json = async yol => (await getir(yol)).json();

/** Ağırlıkları indirirken ilerlemeyi bildirir. Toplam boy dosyanın kendi başlığından okunur;
 *  sunucu sıkıştırsa ya da content-length vermese de doğrudur. */
async function indir(yol, bildir) {
  const akis = (await getir(yol)).body.getReader();
  const oku = () => akis.read().catch(() => { throw new Error('İndirme yarıda kesildi.'); });
  let veri = new Uint8Array(1 << 16), n = 0, toplam = 0;
  for (let k; !(k = await oku()).done;) {
    if (n + k.value.length > veri.length) {
      const y = new Uint8Array(Math.max(n + k.value.length, veri.length * 2));
      y.set(veri.subarray(0, n));
      veri = y;
    }
    veri.set(k.value, n);
    n += k.value.length;
    if (!toplam && n >= 8) {
      const boy = Number(new DataView(veri.buffer).getBigUint64(0, true));
      if (boy > 1e6) throw new Error('Ağırlık dosyası bozuk.');
      if (n >= 8 + boy) {
        const b = JSON.parse(new TextDecoder().decode(veri.subarray(8, 8 + boy)));
        toplam = 8 + boy + Math.max(...Object.values(b).map(t => t?.data_offsets?.[1] ?? 0));
        const y = new Uint8Array(Math.max(toplam, n));
        y.set(veri.subarray(0, n));
        veri = y;
      }
    }
    if (toplam) bildir(Math.min(1, n / toplam));
  }
  if (!toplam || n !== toplam) throw new Error('Ağırlık dosyası yarım indi.');
  return veri.buffer;
}

async function ac(ad) {
  let son = -1;
  const bildir = oran => {
    if (oran < 1 && oran - son < 0.01) return;
    son = oran;
    postMessage({ tur: 'ilerleme', oran });
  };
  const [ayar, olcek, sozluk, wasm, agirlik] = await Promise.all([
    json(`../../ayarlar/${ad}-mini.json`),
    json('olcek.json'),
    ad === 'fira' ? json('../../agirliklar/fira-mini.bpe.json') : null,
    getir('cekirdek.wasm').then(y => y.arrayBuffer()),
    indir(`../../agirliklar/${ad}-mini.safetensors`, bildir),
  ]);
  let simd = true;
  try { new WebAssembly.Module(wasm); } catch { simd = false; }  // SIMD yok ya da sayfa kuralı WASM'ı yasaklıyor
  motor = new Motor({ ad, ayar, agirlik, sozluk, olcek: olcek[ad], wasm: simd ? wasm : null });
  agirlik.transfer?.(0);  // çöp toplayıcıyı beklemeden indirilen dosyayı bırak
  const { camlar, tampon } = motor;
  postMessage({ tur: 'hazir', camlar, ayar, simd, bellek: tampon.byteLength });
}

// Bekleyen iletilere (dur) yol verir. setTimeout'un 4 ms'lik alt sınırına takılmaz.
const kanal = new MessageChannel();
let uyan;
kanal.port1.onmessage = () => uyan();
const nefes = () => new Promise(c => { uyan = c; kanal.port2.postMessage(0); });

async function uret({ no, metin, secenek }) {
  try {
    const g = motor.uret(metin, secenek);
    let son = performance.now(), a = g.next();
    while (!a.done) {
      const o = a.value;
      const tasinan = [o.isik, o.uzman, o.dikkat].filter(Boolean).map(d => d.buffer);
      postMessage({ tur: o.tur, no, o }, tasinan);
      if (o.tur === 'okuma' || performance.now() - son > 8) { await nefes(); son = performance.now(); }
      a = g.next(durdurulan.has(no));
    }
    postMessage({ tur: 'son', no, o: a.value });
  } catch (h) {
    postMessage({ tur: 'hata', no, ileti: h.message });
  }
  durdurulan.delete(no);
  biten = no;
}

onmessage = ({ data }) => {
  if (data.tur === 'ac') ac(data.ad).catch(h => postMessage({ tur: 'hata', ileti: h.message }));
  else if (data.tur === 'uret') sira = sira.then(() => uret(data));
  else if (data.tur === 'dur' && data.no > biten) durdurulan.add(data.no);
};
