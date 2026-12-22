// Mini modellerin tarayıcı motoru: obscure/model.py, belirtec.py ve konus.py'nin karşılığı.
// DOM'a ve ağa dokunmaz; Worker'da da Node'da da aynı çalışır.
import { yedekCekirdek } from './yedek.js';

export const DOLGU = 0, SON = 1;
const PAY = 24;                      // istemden sonra cevaba bırakılan en az yer
const EPS = 1e-5;                    // nn.RMSNorm varsayılanı
const EK = { tattiana: '\nKARAR ', lyra: '\n', fira: '' };
const EN_COK = { tattiana: 80, lyra: 80, fira: 160 };

// ---------------------------------------------------------------- belirteçleyiciler

const yaz = new TextEncoder();
const cozucu = () => new TextDecoder('utf-8', { ignoreBOM: true });

export class Bayt {
  boy = 256;
  kodla(s) { return Array.from(yaz.encode(s)); }
  bayt(id) { return [id]; }
}

export class BPE {
  // Python'daki \w = harf + sayı + _ ; \d = ondalık rakam ; \s ise JS'inkinden biraz farklı
  static KALIP = (() => {
    const bosluk = '\\t-\\r\\x1c-\\x20\\x85\\xa0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000';
    return new RegExp(` ?[\\p{L}\\p{Nl}\\p{No}]+| ?\\p{Nd}+| ?[^${bosluk}\\p{L}\\p{N}_]+|[${bosluk}]+|_+`, 'gu');
  })();

  constructor(birlesimler) {
    this.boy = 256 + birlesimler.length;
    this.sira = new Map(birlesimler.map(([a, b], i) => [a * 65536 + b, 256 + i]));
    this.parca = Array.from({ length: 256 }, (_, i) => [i]);
    for (const [a, b] of birlesimler) this.parca.push([...this.parca[a], ...this.parca[b]]);
  }

  bayt(id) { return this.parca[id]; }

  kelime(k) {
    let p = Array.from(yaz.encode(k));
    while (p.length > 1) {
      let en = Infinity;
      for (let j = 1; j < p.length; j++) en = Math.min(en, this.sira.get(p[j - 1] * 65536 + p[j]) ?? Infinity);
      if (en === Infinity) break;
      const y = [];
      for (let j = 0; j < p.length; j++) {
        if (j + 1 < p.length && this.sira.get(p[j] * 65536 + p[j + 1]) === en) { y.push(en); j++; }
        else y.push(p[j]);
      }
      p = y;
    }
    return p;
  }

  kodla(s) { return (s.match(BPE.KALIP) ?? []).flatMap(k => this.kelime(k)); }
}

/** Belirteçleri teker teker metne çevirir; yarım kalan harfi tamamlanana dek bekletir. */
export class Akis {
  constructor(belirtec) { this.b = belirtec; this.c = cozucu(); }
  ekle(id) { return id > SON ? this.c.decode(Uint8Array.from(this.b.bayt(id)), { stream: true }) : ''; }
  bitir() { return this.c.decode(); }
}

export function coz(belirtec, ids) {
  return cozucu().decode(Uint8Array.from([...ids].flatMap(i => i > SON ? belirtec.bayt(i) : [])));
}

/** Tek belirtecin ekranda gösterilecek adı; harf ortasından bölünmüşse baytları yazılır. */
function adi(belirtec, id) {
  if (id === SON) return '⟨son⟩';
  if (id === DOLGU) return '⟨boş⟩';
  const b = belirtec.bayt(id), s = coz(belirtec, [id]);
  return s.includes('\ufffd') ? b.map(x => '0x' + x.toString(16).toUpperCase().padStart(2, '0')).join(' ') : s;
}

// ---------------------------------------------------------------- ağırlık dosyası

/** safetensors: 8 bayt başlık boyu, JSON başlık, ardından ham veri. */
export function safetensors(tampon) {
  if (tampon.byteLength < 8) throw new Error('Ağırlık dosyası bozuk.');
  const boy = Number(new DataView(tampon).getBigUint64(0, true));
  if (8 + boy > tampon.byteLength) throw new Error('Ağırlık dosyası bozuk.');
  const baslik = JSON.parse(new TextDecoder().decode(new Uint8Array(tampon, 8, boy)));
  delete baslik.__metadata__;
  const t = {};
  for (const [ad, { dtype, shape, data_offsets: [bas, son] }] of Object.entries(baslik)) {
    if (dtype !== 'F16') throw new Error(`${ad}: F16 bekleniyordu, ${dtype} geldi.`);
    if (8 + boy + son > tampon.byteLength) throw new Error('Ağırlık dosyası yarım.');
    t[ad] = { sekil: shape, bas: 8 + boy + bas, son: 8 + boy + son };
  }
  return t;
}

/** fp16 → fp32, kayıpsız. Üs ve kesir yerine kaydırılır, üs farkı 2^112 ile çarpılarak kapatılır. */
export function yariAc(u16, f32 = new Float32Array(u16.length)) {
  const u32 = new Uint32Array(f32.buffer, f32.byteOffset, f32.length), K = 2 ** 112;
  for (let i = 0; i < u16.length; i++) {
    u32[i] = (u16[i] & 0x8000) << 16 | (u16[i] & 0x7fff) << 13;
    f32[i] *= K;
  }
  return f32;
}

// ---------------------------------------------------------------- örnekleme

/** En büyük k değerin sıra numaraları, büyükten küçüğe. Eşitlikte küçük numara öndedir. */
export function enBuyukler(z, k) {
  const en = [];
  for (let i = 0; i < z.length; i++) {
    if (en.length === k && !(z[i] > z[en[k - 1]])) continue;
    let j = en.length < k ? en.push(i) - 1 : k - 1;
    for (; j > 0 && z[i] > z[en[j - 1]]; j--) en[j] = en[j - 1];
    en[j] = i;
  }
  return en;
}

/** mulberry32: 32 bitlik tohumdan [0, 1) aralığında sayı üretir. */
export function rastgele(tohum) {
  let a = tohum | 0;
  return () => {
    a = a + 0x6d2b79f5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function sec(z, sicaklik, enIyi, r) {
  if (!(sicaklik > 0)) return enBuyukler(z, 1)[0];
  const aday = enBuyukler(z, Math.max(1, Math.min(enIyi, z.length)));
  const p = aday.map(i => Math.exp((z[i] - z[aday[0]]) / sicaklik));
  let u = r() * p.reduce((a, b) => a + b);
  return aday[p.findIndex(q => (u -= q) < 0)] ?? aday[0];
}

// ---------------------------------------------------------------- model

export class Motor {
  /** agirlik: safetensors dosyası (ArrayBuffer); sozluk: BPE birleşimleri (yalnız Fira);
   *  olcek: katman başına ışık ölçeği; wasm: cekirdek.wasm baytları, verilmezse sade JS yedeği çalışır. */
  constructor({ ad, ayar, agirlik, sozluk, olcek, wasm }) {
    const a = this.ayar = { uzman: 0, secilen: 0, ortak: 0, yogun_katman: 0, rope_taban: 10000, ...ayar };
    this.ad = ad;
    this.belirtec = sozluk ? new BPE(sozluk) : new Bayt();
    this.h = a.boyut / a.kafa;
    this.olcek = olcek;
    if (a.ortak) throw new Error('Ortak uzman bu motorda yok.');
    if (a.boyut % 8 || this.h % 4 || a.ileri % 8 || a.baglam % 4) throw new Error('Boyutlar çekirdeğe uymuyor.');

    this.camlar = Array.from({ length: a.katman }, (_, i) =>
      !a.uzman ? a.ileri : i < a.yogun_katman ? a.yogun_ileri : a.uzman * a.ileri);
    this.toplam = this.camlar.reduce((x, y) => x + y);
    this.kaydir = this.camlar.map((_, i) => this.camlar.slice(0, i).reduce((x, y) => x + y, 0));

    this.#yerles(wasm);
    this.#yukle(agirlik);

    const yari = this.h / 2;
    this.cos = new Float32Array(a.baglam * yari);
    this.sin = new Float32Array(a.baglam * yari);
    for (let t = 0; t < a.baglam; t++) for (let i = 0; i < yari; i++) {
      const aci = t * a.rope_taban ** (-i / yari);
      this.cos[t * yari + i] = Math.cos(aci);
      this.sin[t * yari + i] = Math.sin(aci);
    }
    this.sifirla();
  }

  /** Bütün ağırlık, önbellek ve ara dizilerin adreslerini tek bellekte belirler. */
  #yerles(wasm) {
    const { boyut: d, katman, kafa, kv_kafa: kv, baglam: N, sozluk, uzman: E } = this.ayar, { h } = this;
    let uc = 64;
    const yer = n => { const p = uc; uc += Math.ceil(n / 4) * 16; return p; };
    const F = Math.max(...this.camlar.map((c, i) => i < this.ayar.yogun_katman || !E ? c : c / E));

    this.gomme = yer(sozluk * d);
    this.cikis = this.ayar.bagli_cikis ? this.gomme : yer(sozluk * d);
    this.norm = yer(d);
    this.bloklar = this.camlar.map((c, i) => {
      const uzmanli = E > 0 && i >= this.ayar.yogun_katman, f = uzmanli ? c / E : c;
      const ileri = Array.from({ length: uzmanli ? E : 1 }, () =>
        ({ kapi: yer(f * d), ic: yer(f * d), dis: yer(d * f), boy: new Float32Array(f) }));
      return {
        n1: yer(d), n2: yer(d), q: yer(kafa * h * d), k: yer(kv * h * d), v: yer(kv * h * d), o: yer(d * kafa * h),
        K: yer(kv * N * h), V: yer(kv * N * h), uzmanli, f, ileri, yon: uzmanli ? yer(E * d) : 0,
      };
    });
    this.ara = {
      x: yer(N * d), u: yer(N * d), q: yer(N * kafa * h), k: yer(N * kv * h), v: yer(N * kv * h), y: yer(N * kafa * h),
      s: yer(N + 4), ort: yer(N), a: yer(N * F), b: yer(N * F), h: yer(N * F), c: yer(N * d),
      gx: E ? yer(N * d) : 0, p: E ? yer(N * E) : 0, z: yer(sozluk),
    };

    if (wasm) {
      const memory = new WebAssembly.Memory({ initial: Math.ceil(uc / 65536) });
      this.c = new WebAssembly.Instance(new WebAssembly.Module(wasm), { env: { memory } }).exports;
      this.tampon = memory.buffer;
    } else {
      this.tampon = new ArrayBuffer(uc);
      this.c = yedekCekirdek(this.tampon);
    }
    this.F = new Float32Array(this.tampon);
  }

  dizi(yer, n) { return new Float32Array(this.tampon, yer, n); }

  #yukle(tampon) {
    const { boyut: d, uzman: E } = this.ayar, t = safetensors(tampon);
    const al = (ad, ...sekil) => {
      const k = t[ad];
      if (!k || k.sekil.join() !== sekil.join()) throw new Error(`Ağırlık dosyası ayarla uyuşmuyor: ${ad}`);
      delete t[ad];
      return k.bas % 2 ? new Uint16Array(tampon.slice(k.bas, k.son)) : new Uint16Array(tampon, k.bas, (k.son - k.bas) / 2);
    };
    const koy = (yer, ad, ...sekil) => yariAc(al(ad, ...sekil), this.dizi(yer, sekil.reduce((x, y) => x * y)));
    // Uzman ağırlıkları [E, giriş, çıkış] sırasındadır; çekirdek [çıkış, giriş] okur
    const cevir = (ad, giris, cikis, yerler) => {
      const w = yariAc(al(ad, E, giris, cikis));
      yerler.forEach((yer, e) => {
        const y = this.dizi(yer, giris * cikis);
        for (let i = 0, p = e * giris * cikis; i < giris; i++) for (let j = 0; j < cikis; j++) y[j * giris + i] = w[p++];
      });
    };

    const { kafa, kv_kafa: kv, sozluk } = this.ayar, { h } = this;
    koy(this.gomme, 'gomme.weight', sozluk, d);
    if (!this.ayar.bagli_cikis) koy(this.cikis, 'cikis.weight', sozluk, d);
    koy(this.norm, 'norm.weight', d);
    this.bloklar.forEach((b, i) => {
      const on = `bloklar.${i}.`;
      koy(b.n1, on + 'n1.weight', d);
      koy(b.n2, on + 'n2.weight', d);
      koy(b.q, on + 'dikkat.q.weight', kafa * h, d);
      koy(b.k, on + 'dikkat.k.weight', kv * h, d);
      koy(b.v, on + 'dikkat.v.weight', kv * h, d);
      koy(b.o, on + 'dikkat.o.weight', d, kafa * h);
      if (b.uzmanli) {
        koy(b.yon, on + 'ileri.yonlendirici.weight', E, d);
        cevir(on + 'ileri.kapi', d, b.f, b.ileri.map(u => u.kapi));
        cevir(on + 'ileri.ic', d, b.f, b.ileri.map(u => u.ic));
        cevir(on + 'ileri.dis', b.f, d, b.ileri.map(u => u.dis));
      } else {
        koy(b.ileri[0].kapi, on + 'ileri.kapi.weight', b.f, d);
        koy(b.ileri[0].ic, on + 'ileri.ic.weight', b.f, d);
        koy(b.ileri[0].dis, on + 'ileri.dis.weight', d, b.f);
      }
      for (const u of b.ileri) {  // ‖çıkış_j‖: j. nöronun gizli duruma yazdığı vektörün boyu
        const w = this.dizi(u.dis, d * b.f);
        for (let k = 0; k < d; k++) for (let j = 0; j < b.f; j++) u.boy[j] += w[k * b.f + j] ** 2;
        u.boy.forEach((v, j) => { u.boy[j] = Math.sqrt(v); });
      }
    });
    if (Object.keys(t).length) throw new Error(`Ağırlık dosyasında fazlalık var: ${Object.keys(t)[0]}`);
  }

  sifirla() { this.konum = 0; }

  #rms(y, x, w, n) {
    const { F } = this, d = this.ayar.boyut;
    y >>= 2; x >>= 2; w >>= 2;
    for (let t = 0; t < n; t++, x += d, y += d) {
      let s = 0;
      for (let j = 0; j < d; j++) s += F[x + j] * F[x + j];
      s = 1 / Math.sqrt(s / d + EPS);
      for (let j = 0; j < d; j++) F[y + j] = F[x + j] * s * F[w + j];
    }
  }

  /** nn.RoPE(traditional=False): i. boyut i + h/2 ile döner. */
  #don(p, t) {
    const { F } = this, yari = this.h / 2, m = t * yari;
    for (let i = 0; i < yari; i++) {
      const a = F[p + i], b = F[p + yari + i], c = this.cos[m + i], s = this.sin[m + i];
      F[p + i] = a * c - b * s;
      F[p + yari + i] = a * s + b * c;
    }
  }

  #topla(y, x, n) {
    const { F } = this;
    y >>= 2; x >>= 2;
    for (let i = 0; i < n; i++) F[y + i] += F[x + i];
  }

  #dikkat(b, i, n) {
    const { F, c, ara, h, konum } = this, { boyut: d, kafa, kv_kafa: kv, baglam: N } = this.ayar;
    c.carp(ara.q, ara.u, b.q, n, d, kafa * h);
    c.carp(ara.k, ara.u, b.k, n, d, kv * h);
    c.carp(ara.v, ara.u, b.v, n, d, kv * h);
    for (let t = 0; t < n; t++) {
      for (let k = 0; k < kafa; k++) this.#don((ara.q >> 2) + (t * kafa + k) * h, konum + t);
      for (let k = 0; k < kv; k++) {
        const p = (t * kv + k) * h, hedef = (k * N + konum + t) * h;
        this.#don((ara.k >> 2) + p, konum + t);
        F.copyWithin((b.K >> 2) + hedef, (ara.k >> 2) + p, (ara.k >> 2) + p + h);
        F.copyWithin((b.V >> 2) + hedef, (ara.v >> 2) + p, (ara.v >> 2) + p + h);
      }
    }
    c.dikkat(ara.y, ara.ort, ara.s, ara.q, b.K, b.V, n, konum, kafa, kv, h, N);
    const T = konum + n;
    this.dikkat.set(this.dizi(ara.ort, T), i * T);
    c.carp(ara.c, ara.y, b.o, n, kafa * h, d);
  }

  #swiglu(y, x, u, f, n) {
    const { c, ara } = this, d = this.ayar.boyut;
    c.carp(ara.a, x, u.kapi, n, d, f);
    c.carp(ara.b, x, u.ic, n, d, f);
    c.kapila(ara.h, ara.a, ara.b, n * f);
    c.carp(y, ara.h, u.dis, n, f, d);
  }

  /** Yönlendirici ağırlıkları: en olası `secilen` uzman kalır, ağırlıkları 1'e tamamlanır. */
  #yonlendir(b, n) {
    const { F, ara } = this, { boyut: d, uzman: E, secilen } = this.ayar, w = new Float32Array(n * E);
    this.c.carp(ara.p, ara.u, b.yon, n, d, E);
    for (let t = 0; t < n; t++) {
      const z = F.subarray((ara.p >> 2) + t * E, (ara.p >> 2) + (t + 1) * E);
      const en = enBuyukler(z, secilen), p = en.map(e => Math.exp(z[e] - z[en[0]])), top = p.reduce((x, y) => x + y);
      en.forEach((e, j) => { w[t * E + e] = p[j] / top; });
    }
    return w;
  }

  /** Yalnız seçilen uzmanlar çalışır: her uzman, kendisine düşen konumları toplu işler. */
  #uzmanlar(b, i, n) {
    const { F, ara } = this, { boyut: d, uzman: E, yogun_katman } = this.ayar, w = this.#yonlendir(b, n);
    const cc = ara.c >> 2, gx = ara.gx >> 2, uu = ara.u >> 2, y = ara.y >> 2;
    this.uzman.set(w.subarray((n - 1) * E), (i - yogun_katman) * E);
    F.fill(0, cc, cc + n * d);
    for (let e = 0; e < E; e++) {
      const yerler = [];
      for (let t = 0; t < n; t++) if (w[t * E + e] > 0) yerler.push(t);
      if (!yerler.length) continue;
      yerler.forEach((t, m) => F.copyWithin(gx + m * d, uu + t * d, uu + (t + 1) * d));
      this.#swiglu(ara.y, ara.gx, b.ileri[e], b.f, yerler.length);
      yerler.forEach((t, m) => {
        const a = w[t * E + e];
        for (let j = 0; j < d; j++) F[cc + t * d + j] += a * F[y + m * d + j];
        this.#isikYaz(i, t, e * b.f, m, b.ileri[e].boy, a);
      });
    }
  }

  /** Nöron katkısı |h_j| · ‖çıkış_j‖ · uzman ağırlığı → 0..255 */
  #isikYaz(i, t, kay, m, boy, a) {
    const { F } = this, f = boy.length, h = (this.ara.h >> 2) + m * f, ters = 1 / this.olcek[i];
    const y = t * this.toplam + this.kaydir[i] + kay;
    for (let j = 0; j < f; j++) {
      const v = Math.abs(F[h + j]) * boy[j] * a;
      if (this.katki) this.katki[y + j] = v;
      const o = v * ters;
      this.isik[y + j] = o >= 1 ? 255 : 255 * o ** 0.6 + 0.5;
    }
  }

  /** Belirteçleri önbelleğin ucuna ekler, son konumun (hepsi=true ise bütün konumların) logitlerini döner.
   *  Yan ürünler: this.isik (n × toplam), this.dikkat (katman × T), this.uzman (uzmanlı katman × uzman). */
  ileri(ids, { hepsi = false, katki = false } = {}) {
    const { F, c, ara } = this, { boyut: d, baglam, sozluk, katman, uzman: E, yogun_katman } = this.ayar;
    const n = ids.length, T = this.konum + n;
    if (!n || T > baglam) throw new Error(`Bağlam ${baglam} belirteç; ${T} istendi.`);
    this.isik = new Uint8Array(n * this.toplam);
    this.katki = katki ? new Float32Array(n * this.toplam) : null;
    this.dikkat = new Float32Array(katman * T);
    this.uzman = E ? new Float32Array((katman - yogun_katman) * E) : null;

    for (let t = 0; t < n; t++) F.copyWithin((ara.x >> 2) + t * d, (this.gomme >> 2) + ids[t] * d, (this.gomme >> 2) + (ids[t] + 1) * d);
    this.bloklar.forEach((b, i) => {
      this.#rms(ara.u, ara.x, b.n1, n);
      this.#dikkat(b, i, n);
      this.#topla(ara.x, ara.c, n * d);
      this.#rms(ara.u, ara.x, b.n2, n);
      if (b.uzmanli) this.#uzmanlar(b, i, n);
      else {
        this.#swiglu(ara.c, ara.u, b.ileri[0], b.f, n);
        for (let t = 0; t < n; t++) this.#isikYaz(i, t, 0, t, b.ileri[0].boy, 1);
      }
      this.#topla(ara.x, ara.c, n * d);
    });
    this.konum = T;

    const ilk = hepsi ? 0 : n - 1, z = new Float32Array((n - ilk) * sozluk);
    this.#rms(ara.u, ara.x + ilk * d * 4, this.norm, n - ilk);
    for (let t = 0; t < n - ilk; t++) {
      c.carp(ara.z, ara.u + t * d * 4, this.cikis, 1, d, sozluk);
      z.set(this.dizi(ara.z, sozluk), t * sozluk);
    }
    return z;
  }

  /** Kullanıcı metnini modelin eğitimde gördüğü biçime getirir. */
  istem(metin) {
    const s = metin.replace(/\r\n?/g, '\n').replace(/^\n+|\n+$/g, '').normalize('NFC');
    if (!s) throw new Error('İstem boş.');
    const ids = this.belirtec.kodla(s + EK[this.ad]), en = this.ayar.baglam - PAY;
    if (ids.length > en) {
      const birim = this.ad === 'fira' ? 'belirteç' : 'bayt', ek = EK[this.ad].length;
      throw new Error(`İstem uzun: ${ids.length - ek} ${birim}, en çok ${en - ek} ${birim} olabilir.`);
    }
    return ids;
  }

  #olasi(z) {
    const en = enBuyukler(z, 6), m = z[en[0]];
    let top = 0;
    for (const v of z) top += Math.exp(v - m);
    return en.map(id => ({ id, metin: adi(this.belirtec, id), p: Math.exp(z[id] - m) / top }));
  }

  /** Üretimi adım adım verir: önce { tur: 'okuma' }, sonra her belirteç için { tur: 'adim' }.
   *  next(true) üretimi durdurur. Dönüş değeri özet nesnesidir. */
  *uret(metin, { enCok = EN_COK[this.ad], sicaklik = 0, enIyi = 40, tohum = 1 } = {}) {
    const bas = performance.now(), ids = this.istem(metin), n = ids.length, r = rastgele(tohum);
    const { baglam, katman } = this.ayar, akis = new Akis(this.belirtec), oku = new Akis(this.belirtec);
    let yazi = '', sira = 0, bitis = 'sinir';

    this.sifirla();
    let z = this.ileri(ids);
    const okumaMs = performance.now() - bas;
    const { isik } = this;
    this.isik = isik.slice((n - 1) * this.toplam);
    let dur = yield { tur: 'okuma', n, parcalar: ids.map(i => oku.ekle(i)), isik };

    while (true) {
      if (dur) { bitis = 'durduruldu'; break; }
      if (sira >= enCok || n + sira >= baglam) break;
      const id = sec(z, sicaklik, enIyi, r);
      if (id === SON) { bitis = 'son'; break; }
      const parca = akis.ekle(id);
      yazi += parca;
      dur = yield {
        tur: 'adim', sira, id, parca, metin: yazi, isik: this.isik, uzman: this.uzman,
        dikkat: this.dikkat, T: this.dikkat.length / katman, olasi: this.#olasi(z),
      };
      sira++;
      if (!dur && sira < enCok && n + sira < baglam) z = this.ileri([id]);
    }
    return { metin: yazi + akis.bitir(), belirtec: sira, ms: performance.now() - bas, okumaMs, bitis };
  }
}
