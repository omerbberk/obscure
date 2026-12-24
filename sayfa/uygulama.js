// Sayfanın akışı: 3B oda, üç deney paneli ve ölçümler.
import { EN_UZUN, KARARLAR, gunlukUret } from './gunluk.js';
import { modelAc } from './motor/index.js';
import { olcekKur } from './olcek.js';
import { KONULAR, coz, denetle, gorulmemis, sema, soruUret } from './sorular.js';

const $ = (s, k = document) => k.querySelector(s);
const kok = new URL('../', import.meta.url);
const azHareket = matchMedia('(prefers-reduced-motion: reduce)').matches;
const dar = matchMedia('(max-width: 899px)');
const kucukCihaz = matchMedia('(pointer: coarse)').matches || (navigator.deviceMemory ?? 8) <= 4;
const sayi = (x, hane = 0) => x.toLocaleString('tr-TR', { minimumFractionDigits: hane, maximumFractionDigits: hane });
const json = async yol => { const c = await fetch(new URL(yol, kok)); if (!c.ok) throw new Error(`${yol}: ${c.status}`); return c.json(); };

/** rAF ile bekler: sekme gizlenince kendiliğinden durur. İptal edilirse hata fırlatır. */
function bekle(ms, sinyal) {
  return new Promise((tamam, iptal) => {
    let ilk;
    const adim = t => {
      if (sinyal?.aborted) return iptal(sinyal.reason);
      ilk ??= t;
      if (t - ilk >= ms) tamam(); else requestAnimationFrame(adim);
    };
    requestAnimationFrame(adim);
  });
}
const iptalMi = h => h?.name === 'AbortError';
class Uyari extends Error {} // kullanıcıya söylenecek söz, sayfa hatası değil

// --- 3B oda -----------------------------------------------------------------
const tuvalKutu = $('.tuval'), tuval = $('#sahne');
let sahne = null, bolge = 'giris', odaEkranda = false, gozAcik = false; // gozAcik: göz odayı tamamen örttü
const CIKIS = { x: 0.5, y: 0.34 }; // çıkış pozunda deliğin ekrandaki yeri

/** Logodaki O'nun odadaki yeri. O ekrandan çıkınca delik üst kenarda bekler, tezgâhlar görünür kalır. */
function logoDeligi() {
  const o = $('.logo circle').getBoundingClientRect(), k = tuvalKutu.getBoundingClientRect();
  return { x: (o.x + o.width / 2) / k.width, y: Math.max(-0.08, (o.y + o.height / 2 - k.top) / k.height) };
}
/** Lyra'nın her adımı buzlu camda kendi satırında durur. */
const camaYaz = (ad, s) => sahne?.yazi(ad, ad === 'lyra' ? s.replaceAll(';', ';\n') : s);
function pozVer(sure) {
  if (!sahne) return;
  if (bolge in PANEL) sahne.poz(bolge, { sure, kadraj: dar.matches ? { x: 0, y: 0, w: 1, h: 0.48 } : { x: 0.42, y: 0, w: 0.58, h: 1 } });
  else sahne.poz('hepsi', { sure, delik: bolge === 'giris' ? logoDeligi() : CIKIS });
}

/** Oda ekrandan çıkınca, göz odayı örtünce ya da film açılınca çizim de kayıt da durur. */
function odaIsle() {
  if (!sahne) return;
  if (odaEkranda && !gozAcik && !film.open) { sahne.baslat(); kayitCal(); } else { sahne.durdur(); kayitDur(); }
}

async function odaKur() {
  if (!document.createElement('canvas').getContext('webgl2')) return tuvalKutu.classList.add('yedek');
  if (document.readyState !== 'complete') await new Promise(r => addEventListener('load', r, { once: true }));
  const { sahneKur } = await import('./sahne/sahne.js');
  sahne = await sahneKur(tuval, { kalite: kucukCihaz ? 'orta' : 'yuksek', hareket: !azHareket });
  const boyutla = () => {
    if (!sahne) return;
    sahne.boyut(tuvalKutu.clientWidth, tuvalKutu.clientHeight, Math.min(devicePixelRatio, kucukCihaz ? 1.5 : 1.75));
    pozVer(0);
    gozAc();
  };
  new ResizeObserver(boyutla).observe(tuvalKutu);
  boyutla();
  new IntersectionObserver(([g]) => { odaEkranda = g.isIntersecting; odaIsle(); }).observe($('.oda'));
  // Telefon belleği geri alırsa çizim biter, yerini fotoğraf alır
  tuval.addEventListener('webglcontextlost', () => { sahne?.durdur(); sahne = null; kayitDur(); tuvalKutu.classList.add('yedek'); }, { once: true });
  tuvalKutu.classList.add('acik');
}

// Ekranın ortasından geçen bölüm kamerayı yönetir
const bolgeler = new IntersectionObserver(g => {
  for (const { isIntersecting, target } of g) if (isIntersecting && target.id !== bolge) { bolge = target.id; pozVer(1.6); kayitCal(); if (bolge === 'cikis') gozIzle(performance.now() + 1700); }
}, { rootMargin: '-50% 0px -50% 0px' });
document.querySelectorAll('.giris, .model, .cikis').forEach(b => bolgeler.observe(b));
const cikis = $('#cikis'), gozYazi = $('.goz-yazi'), gozResmi = $('.goz img');
const BEBEK = { x: 0.4187, y: 0.525 }; // fotoğrafta gözbebeğinin yeri
let gozde = null; // gözbebeğinin ekrandaki yeri; film oradan açılır
const sikistir = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), yumusak = x => x * x * (3 - 2 * x), ara = (a, b, t) => a + (b - a) * t;
/** Çıkışta kaydırdıkça iğne deliği büyür: önce ışık, sonra içindeki göz. Göz ekranı kaplayınca filmlerin yazısı gelir. */
function gozAc() {
  if (azHareket) return;
  const r = cikis.getBoundingClientRect(), en = tuvalKutu.clientWidth, boy = tuvalKutu.clientHeight;
  const t = sikistir(-r.top / (0.72 * boy));
  tuvalKutu.classList.toggle('doluyor', t > 0);
  gozYazi.classList.toggle('acildi', t > 0.86);
  if (gozAcik !== t >= 1) { gozAcik = t >= 1; odaIsle(); }
  if (!t) return;
  const { x, y } = sahne?.delik() ?? { x: CIKIS.x * en, y: CIKIS.y * boy }, R = 1.03 * Math.hypot(Math.max(x, en - x), Math.max(y, boy - y));
  // Göz, bebeği deliğin üstünde ve yakından başlar; fotoğraf hiçbir an ekranın kenarını açmaz
  const W = gozResmi.width, H = gozResmi.height, kapla = Math.max(en / W, boy / H), k = yumusak(t);
  const o = kapla * ara(2, dar.matches ? 1.28 : 1.15, k), son = dar.matches ? { x: 0.5, y: 0.36 } : { x: 0.48, y: 0.38 };
  const sol = sikistir(ara(x, son.x * en, k) - BEBEK.x * W * o, en - W * o, 0), ust = sikistir(ara(y, son.y * boy, k) - BEBEK.y * H * o, boy - H * o, 0);
  gozResmi.style.transform = `translate(${sol.toFixed(1)}px, ${ust.toFixed(1)}px) scale(${o.toFixed(4)})`;
  gozde = { x: sol + BEBEK.x * W * o, y: ust + BEBEK.y * H * o };
  for (const [ad, v] of [['--ix', `${x.toFixed(1)}px`], ['--iy', `${y.toFixed(1)}px`], ['--ir', `${(R * t ** 2.2).toFixed(1)}px`], ['--belir', yumusak(sikistir((t - 0.16) / 0.3)).toFixed(3)], ['--son', yumusak(sikistir((t - 0.7) / 0.3)).toFixed(3)]]) tuvalKutu.style.setProperty(ad, v);
}
/** Kamera odaya dönerken delik ekranda kayar; göz de kaydırma olmadan onu izler. */
function gozIzle(son) { gozAc(); if (bolge === 'cikis' && performance.now() < son) requestAnimationFrame(() => gozIzle(son)); }
// Girişte iğne deliği logodaki O harfinden ayrılmasın
addEventListener('scroll', () => {
  if (bolge === 'giris') sahne?.poz('hepsi', { delik: logoDeligi(), surdur: true });
  gozAc();
  olcekCiz();
}, { passive: true });

// --- kayıt: canlı deney başlamadan camlarda dönen gerçek çalıştırma -------------
let kayitSozu, kayitDurdur;
const kayitDur = () => { kayitDurdur?.abort(); kayitDurdur = null; };
const kayitYukle = () => (kayitSozu ??= json('sayfa/kayit.json').then(k => {
  for (const v of Object.values(k)) v.isik = Uint8Array.from(atob(v.veri), c => c.charCodeAt(0));
  return k;
}).catch(h => { kayitSozu = null; throw h; }));
async function kayitCal() {
  kayitDur();
  if (!sahne || !odaEkranda || gozAcik || film.open) return;
  const k = (kayitDurdur = new AbortController()), adlar = (bolge in PANEL ? [bolge] : Object.keys(PANEL)).filter(a => !PANEL[a].canli);
  try {
    const kayit = await kayitYukle();
    if (k.signal.aborted || !adlar.length) return;
    for (let i = 0; ; i++) {
      for (const a of adlar) {
        const { on, parca, nokta, isik } = kayit[a], t = azHareket ? parca.length - 1 : Math.min(i % (parca.length + 14), parca.length - 1);
        if (azHareket || i % (parca.length + 14) < parca.length) { sahne.yak(a, isik.subarray(t * nokta, (t + 1) * nokta)); camaYaz(a, on + parca.slice(0, t + 1).join('')); }
      }
      if (azHareket) return;
      await bekle(190, k.signal);
    }
  } catch (h) { if (!iptalMi(h)) console.error(h); }
}

// --- film --------------------------------------------------------------------
const FILMLER = {
  tr: { genis: 'film/obscure.mp4', dar: 'film/obscure-720.mp4', afis: 'film/afis.jpg',
    not: 'Anlattığı tek akıl kurgu; gerçek olan, bu sayfadaki üç küçük model.',
    etiket: '72 saniyelik film. Türkçe yazılı ve müzikli, konuşma yok.' },
  en: { genis: 'film/obscure-en.mp4', dar: 'film/obscure-en-720.mp4', afis: 'film/afis-en.jpg',
    not: 'Tattiana, Lyra ve Fira\'nın filmde yaptıkları kurgu; gerçek olan, bu sayfadaki küçük hâlleri.',
    etiket: '72 saniyelik film. İngilizce yazılı ve müzikli, konuşma yok.' },
};
const film = $('.film'), video = $('video', film);
let kapaniyor = false, takili = null; // takili: oynatıcıdaki film

function filmTak(ad) {
  if (takili === ad && !video.error) return;
  if (video.src.startsWith('blob:')) URL.revokeObjectURL(video.src);
  const f = FILMLER[takili = ad];
  $('#film-not span').textContent = f.not;
  video.setAttribute('aria-label', f.etiket);
  video.removeAttribute('poster');
  video.src = new URL(dar.matches ? f.dar : f.genis, kok);
}
function filmAc(e, ad = e.currentTarget.dataset.film) {
  if (e?.metaKey || e?.ctrlKey || e?.shiftKey) return; // yeni sekmede açmak isteyen dosyayı görür
  e?.preventDefault();
  if (film.open) return;
  const o = $(bolge === 'giris' ? '.logo circle' : '.amblem').getBoundingClientRect(), n = bolge === 'cikis' && gozde ? gozde : { x: o.x + o.width / 2, y: o.y + o.height / 2 };
  film.style.setProperty('--fx', `${n.x}px`);
  film.style.setProperty('--fy', `${n.y}px`);
  filmTak(ad);
  film.showModal();
  film.getBoundingClientRect(); // kapalı hâli çizilsin ki geçiş oradan başlasın
  film.classList.add('acik');
  odaIsle();
  video.play().catch(() => { video.poster = new URL(FILMLER[ad].afis, kok); }); // tarayıcı izin vermedi: afiş ve oynat düğmesi
}
async function filmKapat() {
  if (!film.open || kapaniyor) return;
  kapaniyor = true;
  video.pause();
  if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
  film.classList.remove('acik');
  if (!azHareket) await new Promise(r => setTimeout(r, 820));
  film.close();
  video.currentTime = 0;
  kapaniyor = false;
  odaIsle();
}
document.querySelectorAll('[data-film]').forEach(b => b.addEventListener('click', filmAc));
$('[data-kapat]', film).addEventListener('click', filmKapat);
film.addEventListener('cancel', e => { e.preventDefault(); filmKapat(); });
video.addEventListener('ended', filmKapat);
// Safari, dosyayı parça parça veremeyen sunucudan (python3 -m http.server) oynatmaz: bütün indirip dener
video.addEventListener('error', async () => {
  const yol = video.src;
  if (!yol || yol.startsWith('blob:')) return;
  try {
    const c = await fetch(yol);
    if (!c.ok) throw new Error(`${yol}: ${c.status}`);
    const dosya = await c.blob();
    if (video.src !== yol) return; // indirirken öteki film açıldı
    video.src = URL.createObjectURL(dosya);
    if (film.open) await video.play();
  } catch (h) { if (h.name !== 'NotAllowedError') console.error(h); }
});
if (/^#film(-en)?$/.test(location.hash)) filmAc(null, location.hash === '#film' ? 'tr' : 'en');

// Sabit logo ve menü: logo girişte gizli, ikisi de aydınlık bölümde koyu
const amblem = $('.amblem'), menu = $('.menu');
new IntersectionObserver(([g]) => amblem.classList.toggle('gorunur', !g.isIntersecting), { rootMargin: '0px 0px -70% 0px' }).observe($('.giris'));
new IntersectionObserver(([g]) => { for (const e of [amblem, menu]) e.classList.toggle('gunduz', g.isIntersecting); }, { rootMargin: '0px 0px -95% 0px' }).observe($('.disari'));
const menuYeri = new Map([...menu.children].map(m => { const h = m.getAttribute('href'); return [$({ '#filmler': '#cikis', '#sonuclar': '.disari' }[h] ?? h), m]; }));
const menuGoz = new IntersectionObserver(g => { for (const { target, isIntersecting } of g) menuYeri.get(target).toggleAttribute('aria-current', isIntersecting); }, { rootMargin: '-50% 0px -50% 0px' });
for (const b of menuYeri.keys()) menuGoz.observe(b);

// --- ölçek: kaydırdıkça bir Lyra-mini'den Lyra 3'e uzaklaşır ---------------------
const olcek = $('.olcek'), dev = $('.dev'), sayac = $('[data-sayac]');
const olcekSur = olcekKur(dev, +sayac.textContent.replace('.', ''));
function olcekCiz() {
  if (!olcekSur || !dev.classList.contains('canli')) return;
  const r = olcek.getBoundingClientRect(), yol = r.height - innerHeight;
  if (r.top > innerHeight || r.bottom < 0) return;
  const u = azHareket || yol <= 0 ? 1 : yumusak(sikistir((-r.top / yol - 0.04) / 0.8));
  sayac.textContent = sayi(olcekSur(u));
  dev.classList.toggle('uzak', u > 0.97);
}
new ResizeObserver(olcekCiz).observe(dev);

// --- deney panelleri ---------------------------------------------------------
const INDIRME = { tattiana: '9,1 MB', lyra: '12,6 MB', fira: '16,6 MB' };
const acik = {}, indi = new Set();

/** Modeli ilk kullanımda indirir. Telefonda bellekte tek model kalır. */
function modeliAc(ad, sinyal, ilerleme) {
  if (kucukCihaz) for (const d in acik) if (d !== ad) { PANEL[d].dur(); const m = acik[d]; delete acik[d]; m.then(q => q.kapat(), () => {}); }
  return (acik[ad] ??= modelAc(ad, { ilerleme, sinyal }).then(m => { indi.add(ad); return m; }, h => { delete acik[ad]; throw h; }));
}

const duyuru = $('[data-duyuru]'); // ekran okuyucu cevabı harf harf değil, bitince bir kez duyar

function panelKur(ad, { secenekler, secilince, calistir }) {
  const b = $('#' + ad), form = $('.deney', b), dugme = $('.dugme', form), durum = $('.durum', b), [soz, oran] = durum.children, sonuc = $('.sonuc', b);
  const p = { b, form, dugme, sonuc, canli: false, kontrol: null, iniyor: false };
  const yazi = $('span', dugme), etiket = yazi.textContent;
  p.durum = (s = '', hata = false) => { soz.textContent = s; oran.textContent = ''; durum.classList.toggle('hata', hata); };
  p.dur = () => { p.kontrol?.abort(); p.kontrol = null; };
  const ilkSoz = () => p.durum(indi.has(ad) ? '' : `İlk çalıştırmada ${INDIRME[ad]} iner.`);
  /** Seçim ya da metin değişti. Model iniyorsa inmeyi sürdürür, inince yeni hâli okur. */
  p.sifirla = () => { sonuc.hidden = true; b.classList.remove('cozuldu'); if (!p.iniyor) { p.dur(); ilkSoz(); } };

  $('[data-secenekler]', b).innerHTML = Object.entries(secenekler).map(([k, v], i) => `<label><input type="radio" name="${ad}" value="${k}"${i ? '' : ' checked'}>${v}</label>`).join('');
  $('.secim', b).addEventListener('change', e => secilince(e.target.value));
  $('[data-yeni]', b)?.addEventListener('click', () => secilince($('.secim input:checked', b).value));

  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (p.kontrol) return p.dur(); // ikinci tıklama durdurur
    const k = (p.kontrol = new AbortController());
    try {
      if (!acik[ad]) { p.iniyor = true; p.durum('Model iniyor'); yazi.textContent = 'Vazgeç'; dugme.style.setProperty('--oran', 0); }
      const m = await modeliAc(ad, k.signal, o => { if (k.signal.aborted) return; dugme.style.setProperty('--oran', o); oran.textContent = `, %${Math.round(o * 100)}`; });
      k.signal.throwIfAborted();
      p.iniyor = false;
      form.classList.add('calisiyor');
      p.canli = true;
      kayitCal();
      p.durum('');
      yazi.textContent = 'Durdur';
      duyuru.textContent = '';
      await calistir(m, k.signal);
      duyuru.textContent = sonuc.innerText;
    } catch (h) {
      if (iptalMi(h)) { if (p.iniyor) ilkSoz(); }
      else { if (!(h instanceof Uyari)) { console.error(h); delete acik[ad]; } p.durum(h.message, true); } // sonraki deneme modeli yeniden açar
    } finally {
      if (p.kontrol === k || !p.kontrol) { p.kontrol = null; p.iniyor = false; form.classList.remove('calisiyor'); yazi.textContent = etiket; dugme.style.removeProperty('--oran'); }
    }
  });
  return p;
}

/** Motorun olaylarını gözle izlenecek hızda, geldikçe sırayla verir. */
async function* izle(ad, m, metin, secenek, sinyal) {
  const sira = [];
  let bitti = false, okuma, uyandir = () => {};
  const soz = m.uret(metin, { ...secenek, sinyal, okuma: o => { okuma = o; uyandir(); }, adim: o => { sira.push(o); uyandir(); } });
  soz.then(() => { bitti = true; uyandir(); }, () => { bitti = true; uyandir(); });
  const olay = () => new Promise(r => { uyandir = r; });
  while (!okuma && !bitti) await olay();
  if (okuma) yield { okuma };
  for (let i = 0; ; i++) {
    while (i >= sira.length && !bitti) await olay();
    sinyal.throwIfAborted(); // motor durdurulunca hata vermez, yarım sonuç döner
    if (i >= sira.length) break;
    sahne?.yak(ad, sira[i].isik);
    yield sira[i];
    camaYaz(ad, (secenek.on ?? '') + sira[i].metin);
    if (!azHareket) await bekle(secenek.hiz, sinyal);
  }
  const son = await soz;
  if (son.bitis === 'durduruldu') throw new DOMException('Model kapatıldı', 'AbortError'); // yarım cevaba not verilmez
  return son;
}

const PANEL = {};

// Tattiana
{
  const b = $('#tattiana'), alan = $('textarea', b), vurgu = $('.vurgu', b);
  let dogru = null;
  const guvenli = c => c.replace(/[&<]/g, k => (k === '&' ? '&amp;' : '&lt;'));
  const kaydir = () => { vurgu.scrollLeft = alan.scrollLeft; vurgu.scrollTop = alan.scrollTop; };
  const boya = (okunan = Infinity, isi = null) => {
    const s = alan.value;
    if (isi) { const enb = Math.max(...isi); vurgu.innerHTML = [...s].map((c, i) => (isi[i] > enb * 0.04 && c !== '\n' ? `<b style="background:rgb(219 70 48 / ${Math.min(0.8, (isi[i] / enb) ** 0.6).toFixed(2)})">${guvenli(c)}</b>` : guvenli(c))).join(''); }
    else vurgu.innerHTML = guvenli(s.slice(0, okunan)) + (okunan < s.length ? `<span class="bekle">${guvenli(s.slice(okunan))}</span>` : '');
    vurgu.append('\n'); // sondaki boş satır <pre>'de de yer tutsun
    kaydir();
  };
  const yeni = karar => { dogru = gunlukUret(karar); alan.value = dogru.metin; alan.scrollLeft = alan.scrollTop = 0; PANEL.tattiana.sifirla(); boya(); };
  alan.addEventListener('input', () => { dogru = null; PANEL.tattiana.sifirla(); boya(); });
  alan.addEventListener('scroll', kaydir);
  alan.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); PANEL.tattiana.form.requestSubmit(); } });

  const p = (PANEL.tattiana = panelKur('tattiana', {
    secenekler: { kaba_kuvvet: 'Kaba kuvvet', port_tarama: 'Port taraması', sql_enjeksiyon: 'SQL enjeksiyonu', dizin_gezinme: 'Dizin gezinme', veri_sizintisi: 'Veri sızıntısı', temiz: 'Temiz' },
    secilince: yeni,
    async calistir(m, sinyal) {
      const metin = alan.value.trim(), bas = alan.value.indexOf(metin);
      if (!metin) throw new Uyari('Önce bir günlük yapıştır.');
      if (new TextEncoder().encode(metin).length > EN_UZUN) throw new Uyari(`Günlük uzun: en çok ${EN_UZUN} bayt okuyabilir.`);
      p.sonuc.hidden = false;
      const karar = $('[data-karar]', b), kaynak = $('[data-kaynak]', b), aciklama = $('[data-aciklama]', b);
      karar.textContent = kaynak.textContent = aciklama.textContent = '';
      // Bayt sırası → kutudaki karakter sırası (Türkçe harfler birden çok bayt tutar)
      const yer = []; [...metin].forEach((c, i) => { for (let n = new TextEncoder().encode(c).length; n--;) yer.push(bas + i); });
      const isi = new Float32Array(alan.value.length), t0 = performance.now();
      const akis = izle('tattiana', m, metin, { enCok: 40, hiz: 62 }, sinyal);
      let o, tam = '';
      while (!(o = await akis.next()).done) {
        const a = o.value;
        if (a.okuma) {
          const { n, isik } = a.okuma, N = isik.length / n;
          for (let i = 0; i < n && !azHareket; i += 3) { sahne?.yak('tattiana', isik.subarray(i * N, (i + 1) * N), { dalga: 14 }); boya(yer[i] ?? Infinity); await bekle(0, sinyal); }
          boya();
          continue;
        }
        tam = a.metin;
        const [k, adres] = tam.split(' ');
        karar.textContent = KARARLAR[k] ?? k;
        if (adres !== undefined) {
          kaynak.textContent = adres === 'yok' ? '' : adres;
          // 5. katmanın bu belirteçteki dikkati, günlüğün harflerine
          for (let i = 0; i < yer.length; i++) isi[yer[i]] += a.dikkat[4 * a.T + i];
          if (k !== 'temiz') boya(Infinity, isi);
        }
      }
      const [k, adres] = tam.split(' '), ms = o.value.ms;
      const tutar = dogru && k === dogru.karar && adres === dogru.kaynak;
      aciklama.textContent = (dogru ? (tutar ? 'Doğru. ' : `Yanlış. Doğrusu: ${KARARLAR[dogru.karar]}${dogru.kaynak === 'yok' ? '' : ' ' + dogru.kaynak}. `) : '')
        + (k === 'temiz' ? '' : 'Kızaran yerler, adresi yazarken baktığı karakterler. ') + `Bu cihazda ${sayi(ms)} ms sürdü.`;
    },
  }));
  yeni('kaba_kuvvet');
}

// Lyra
{
  const b = $('#lyra'), alan = $('.soru textarea', b), cizim = $('[data-sema]', b), adimlar = $('[data-adimlar]', b), aciklama = $('[data-aciklama]', b);
  const ciz = () => {
    const c = coz(alan.value.trim());
    cizim.innerHTML = c ? sema(c) : '';
    PANEL.lyra.sifirla();
    if (!c && !PANEL.lyra.iniyor) PANEL.lyra.durum('Bu biçimi tanımıyor. Bir konu seç, sayıları değiştir.');
    return c;
  };
  const yeni = konu => { alan.value = soruUret(konu); ciz(); };
  alan.addEventListener('input', ciz);
  alan.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); PANEL.lyra.form.requestSubmit(); } });
  const p = (PANEL.lyra = panelKur('lyra', {
    secenekler: KONULAR,
    secilince: yeni,
    async calistir(m, sinyal) {
      const soru = alan.value.trim(), c = coz(soru);
      if (!c) throw new Uyari('Bu biçimi tanımıyor. Bir konu seç, sayıları değiştir.');
      p.sonuc.hidden = false;
      b.classList.remove('cozuldu');
      adimlar.innerHTML = aciklama.textContent = '';
      const akis = izle('lyra', m, soru, { enCok: 80, hiz: 78 }, sinyal);
      let o, tam = '';
      const yaz = s => { adimlar.replaceChildren(...s.split(';').map(q => Object.assign(document.createElement('li'), { textContent: q }))); };
      while (!(o = await akis.next()).done) if (!o.value.okuma) yaz((tam = o.value.metin));
      b.classList.add('cozuldu');
      const parca = denetle(c, tam), dogruMu = tam === c.cevap;
      if (c.konu !== 'turev') [...adimlar.children].forEach((li, i) => { const d = parca[i]?.dogru; li.dataset.not = d ? 'doğru' : 'yanlış'; li.classList.toggle('yanlis', !d); });
      aciklama.textContent = (dogruMu ? 'Doğru çözüm. ' : `Yanlış. Doğrusu: ${c.tamsayi ? c.cevap.split(';').at(-1) : 'sonuç tam sayı değil, Lyra böyle soru görmedi'}. `)
        + (gorulmemis(soru) ? 'Bu soru eğitimde yoktu. ' : '') + `Bu cihazda ${sayi(o.value.ms)} ms sürdü.`;
    },
  }));
  yeni('paralel');
}

// Fira
{
  const b = $('#fira'), alan = $('.soru input', b), cikis = $('[data-metin]', b), cosku = $('.ayar input', b);
  const BAS = { 'Efendiler,': 'Nutuk', 'Karadır kaşların': 'Türkü', 'Kapı açıldı.': 'Hikâye', 'Ey sâkî': 'Divan' };
  let tohum = 1;
  alan.addEventListener('input', () => { PANEL.fira.sifirla(); });
  const p = (PANEL.fira = panelKur('fira', {
    secenekler: BAS,
    secilince: s => { alan.value = s; PANEL.fira.sifirla(); },
    async calistir(m, sinyal) {
      const bas = alan.value.trim();
      if (!bas) throw new Uyari('Önce bir başlangıç yaz.');
      p.sonuc.hidden = false;
      const devam = document.createElement('span');
      cikis.replaceChildren(bas, devam);
      const akis = izle('fira', m, bas, { enCok: 130, sicaklik: +cosku.value, tohum: tohum++, hiz: 48, on: bas }, sinyal);
      let o;
      while (!(o = await akis.next()).done) if (!o.value.okuma) devam.textContent = o.value.metin;
      p.durum(`${o.value.belirtec} parça, bu cihazda saniyede ${sayi(1000 * o.value.belirtec / o.value.ms)}.`);
    },
  }));
  alan.value = 'Efendiler,';
  p.sifirla();
}

odaKur().catch(h => { console.error('3B oda açılamadı:', h); tuvalKutu.classList.add('yedek'); });

// --- oda dışı: ölçümler ve takvim ---------------------------------------------
json('olcumler/lyra-sinama.json').then(s => {
  const ad = { ohm: 'Ohm yasası', guc: 'Güç', seri: 'Seri direnç', paralel: 'Paralel direnç', bolucu: 'Gerilim bölücü', mantik: 'Mantık kapısı', turev: 'Türev' };
  $('[data-cubuklar]').innerHTML = Object.entries(s.tam_dogru).sort((a, c) => c[1] - a[1])
    .map(([k, v]) => `<li><span>${ad[k]}</span><i style="--v:${v}"></i><b>%${sayi(100 * v, 1)}</b></li>`).join('');
}).catch(console.error);

json('senaryo/takvim.json').then(t => {
  const ay = s => { const [y, a] = s.split('-').map(Number); return (y - 2024) * 12 + a; }; // Oca 2024 = 1
  const AD = { tattiana: 'Tattiana', lyra: 'Lyra', fira: 'Fira' };
  const olayAy = s => new Date(s + '-15').toLocaleDateString('tr-TR', { month: 'short', year: 'numeric' });
  $('[data-takvim]').innerHTML = '<div class="yillar"><span>2024</span><span>2025</span><span>2026</span></div>' + Object.entries(AD).map(([k, ad]) => `<div class="yol ${k}"><h4>${ad}</h4><div class="serit">`
    + t.kusaklar.filter(q => q.ayar.startsWith(k)).map(q => `<i style="grid-column:${ay(q.bas)} / ${ay(q.son) + 1}"><span>${ad} </span>${q.ayar.at(-1)}</i>`).join('') + '</div><ul>'
    + t.olaylar.filter(q => q.model === k).map(q => `<li><small>${olayAy(q.ay)}</small> ${q.kisa}</li>`).join('') + '</ul></div>').join('');
}).catch(console.error);
