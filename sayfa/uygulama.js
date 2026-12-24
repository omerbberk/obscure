// Sayfanın akışı: gravürler, üç deney paneli ve film.
import { EN_UZUN, KARARLAR, gunlukUret } from './gunluk.js';
import { gravurKur } from './gravur.js';
import { modelAc } from './motor/index.js';
import { KONULAR, coz, denetle, gorulmemis, sema, soruUret } from './sorular.js';

const $ = (s, k = document) => k.querySelector(s);
const kok = new URL('../', import.meta.url);
const azHareket = matchMedia('(prefers-reduced-motion: reduce)').matches;
const dar = matchMedia('(max-width: 899px)');
const kucukCihaz = matchMedia('(pointer: coarse)').matches || (navigator.deviceMemory ?? 8) <= 4;
const sayi = (x, hane = 0) => x.toLocaleString('tr-TR', { minimumFractionDigits: hane, maximumFractionDigits: hane });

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

// --- gravürler ----------------------------------------------------------------
const ADLAR = ['tattiana', 'lyra', 'fira'];
const giris = $('.giris'), dene = $('.dene'), oda = $('.oda'), goz = $('.goz');
let secili = 'tattiana';

/** Bir öğenin, tuvalin sol üstüne göre yeri. */
const kutu = (e, tuval) => { const a = e.getBoundingClientRect(), b = tuval.getBoundingClientRect(); return [a.left - b.left, a.top - b.top, a.width, a.height]; };
const orta = (e, tuval, x = 0.5, y = 0.5) => { const [l, t, w, h] = kutu(e, tuval); return [l + w * x, t + h * y]; };
/** Görünür olunca bir kez çalışır. */
const gorununce = (e, f) => new IntersectionObserver(([g], n) => { if (g.isIntersecting) { n.disconnect(); f(); } }).observe(e);

// Giriş: üç heykel de logonun O'sundan çıkan tek çizgiyle çizilir
const heykeller = [...giris.querySelectorAll('[data-gravur]')];
let bakilan = null;
const girisGravuru = gravurKur($('.gravur', giris), () => {
  const t = $('.gravur', giris);
  return { merkez: orta($('.ust .logo circle'), t), resimler: heykeller.map(e => ({ ad: e.dataset.gravur, kutu: kutu(e, t), pencere: kutu(e.parentElement, t), guc: !bakilan ? 0.8 : bakilan === e.parentElement ? 0.95 : 0.5 })) };
}, { hareket: !azHareket });
document.documentElement.classList.toggle('gravursuz', !girisGravuru);
girisGravuru?.ilerle(1, 620);
for (const { parentElement: e } of heykeller) {
  const bak = v => () => { bakilan = v; girisGravuru?.canlan(); };
  for (const [olay, v] of [['pointerenter', e], ['focus', e], ['pointerleave', null], ['blur', null]]) e.addEventListener(olay, bak(v));
  e.addEventListener('click', o => { if (e.hash === location.hash) { o.preventDefault(); adreseGit(o); } }); // adres değişmeyince hashchange gelmez
}

// Deneme: seçili modelin heykeli. Çizgi her birinde anlamlı bir yerden başlar: Athena'nın gözü, lirin telleri, eldeki tomar
const ODAK = { tattiana: [0.6, 0.47], lyra: [0.77, 0.27], fira: [0.47, 0.69] };
const odaYeri = $('[data-gravur]', oda), odaTuvali = $('.gravur', oda);
const odaGravuru = gravurKur(odaTuvali, () => ({ merkez: orta(odaYeri, odaTuvali, ...ODAK[odaYeri.dataset.gravur]), resimler: [{ ad: odaYeri.dataset.gravur, kutu: kutu(odaYeri, odaTuvali) }] }), { hareket: !azHareket });
let resimYeri = 0, degisiyor = false;
/** Model çalışırken resim de onunla birlikte ilerler. */
function resimOrani(x, ms = 260) {
  resimYeri = azHareket ? 1 : x;
  if (!degisiyor) odaGravuru?.ilerle(resimYeri, ms);
}
/** Sekme değişti: eldeki çizgi geri sarılır, seçili modelinki başlar. */
async function resmiDegistir() {
  resimYeri = 1;
  if (!odaGravuru) odaYeri.dataset.gravur = secili;
  if (!odaGravuru || degisiyor) return;
  degisiyor = true;
  await odaGravuru.ilerle(0, 70);
  odaYeri.dataset.gravur = secili;
  degisiyor = false;
  odaGravuru.ilerle(resimYeri, 520);
}

// Film: çizgi gözbebeğinden başlar
const filmDugmesi = $('[data-film]'), gozYeri = $('[data-gravur]', goz), gozTuvali = $('.gravur', goz);
const gozGravuru = gravurKur(gozTuvali, () => ({ merkez: orta(gozYeri, gozTuvali), resimler: [{ ad: 'goz', kutu: kutu(gozYeri, gozTuvali) }] }), { hareket: !azHareket });
gorununce(goz, () => gozGravuru?.ilerle(1, 700));

// --- film --------------------------------------------------------------------
const film = $('.film'), video = $('video', film);
const FILM = { genis: 'film/obscure-en.mp4', dar: 'film/obscure-en-720.mp4', afis: 'film/afis-en.jpg' };
let kapaniyor = false;

/** Film gözbebeğinden açılır; göz ekranda değilse ortadan. */
function filmYeri() {
  const r = filmDugmesi.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
  return y > 0 && y < innerHeight ? { x, y } : { x: innerWidth / 2, y: innerHeight / 2 };
}
function filmAc(e) {
  if (e?.metaKey || e?.ctrlKey || e?.shiftKey) return; // yeni sekmede açmak isteyen dosyayı görür
  e?.preventDefault();
  if (film.open) return;
  const n = filmYeri();
  film.style.setProperty('--fx', `${n.x}px`);
  film.style.setProperty('--fy', `${n.y}px`);
  if (!video.src || video.error) video.src = new URL(dar.matches ? FILM.dar : FILM.genis, kok);
  film.showModal();
  video.focus({ preventScroll: true });
  film.getBoundingClientRect(); // kapalı hâli çizilsin ki geçiş oradan başlasın
  film.classList.add('acik');
  video.play().catch(() => { video.poster = new URL(FILM.afis, kok); }); // tarayıcı izin vermedi: afiş ve oynat düğmesi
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
}
filmDugmesi.addEventListener('click', filmAc);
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
    video.src = URL.createObjectURL(await c.blob());
    if (film.open) await video.play();
  } catch (h) { if (h.name !== 'NotAllowedError') console.error(h); }
});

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
  const p = { b, form, dugme, sonuc, kontrol: null, iniyor: false };
  const yazi = $('span', dugme), etiket = yazi.textContent;
  p.durum = (s = '', hata = false) => { soz.textContent = s; oran.textContent = ''; durum.classList.toggle('hata', hata); };
  p.dur = () => { p.kontrol?.abort(); p.kontrol = null; };
  const ilkSoz = () => p.durum(indi.has(ad) ? '' : `İlk çalıştırmada ${INDIRME[ad]} iner.`);
  /** Seçim ya da metin değişti. Model iniyorsa inmeyi sürdürür, inince yeni hâli okur. */
  p.sifirla = () => { sonuc.hidden = true; b.classList.remove('cozuldu'); if (!p.iniyor) { p.dur(); ilkSoz(); } };

  $('[data-secenekler]', b).innerHTML = Object.entries(secenekler).map(([k, v], i) => `<label><input type="radio" name="${ad}" value="${k}"${i ? '' : ' checked'}><span>${v}</span></label>`).join('');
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
      resimOrani(0, 70);
      p.durum('');
      yazi.textContent = 'Durdur';
      duyuru.textContent = '';
      // Dar ekranda resimle cevap birlikte görünsün
      if (dar.matches && oda.getBoundingClientRect().top < 0) oda.scrollIntoView({ behavior: azHareket ? 'auto' : 'smooth', block: 'start' });
      await calistir(m, k.signal);
      duyuru.textContent = sonuc.innerText;
    } catch (h) {
      if (iptalMi(h)) { if (p.iniyor) ilkSoz(); }
      else { if (!(h instanceof Uyari)) { console.error(h); delete acik[ad]; } p.durum(h.message, true); } // sonraki deneme modeli yeniden açar
    } finally {
      if (ad === secili) resimOrani(1);
      if (p.kontrol === k || !p.kontrol) { p.kontrol = null; p.iniyor = false; form.classList.remove('calisiyor'); yazi.textContent = etiket; dugme.style.removeProperty('--oran'); }
    }
  });
  return p;
}

/** Motorun olaylarını gözle izlenecek hızda, geldikçe sırayla verir. beklenen: cevabın aşağı yukarı kaç parça tuttuğu, resim ona göre ilerler. */
async function* izle(m, metin, { beklenen, ...secenek }, sinyal) {
  const sira = [];
  let bitti = false, okuma, uyandir = () => {}, okumaPayi = 0;
  const soz = m.uret(metin, { ...secenek, sinyal, okuma: o => { okuma = o; uyandir(); }, adim: o => { sira.push(o); uyandir(); } });
  soz.then(() => { bitti = true; uyandir(); }, () => { bitti = true; uyandir(); });
  const olay = () => new Promise(r => { uyandir = r; });
  while (!okuma && !bitti) await olay();
  if (okuma) { yield { okuma }; okumaPayi = resimYeri; }
  for (let i = 0; ; i++) {
    while (i >= sira.length && !bitti) await olay();
    sinyal.throwIfAborted(); // motor durdurulunca hata vermez, yarım sonuç döner
    if (i >= sira.length) break;
    resimOrani(1 - (1 - okumaPayi) * Math.max(0.04, 1 - (i + 1) / beklenen));
    yield sira[i];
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
    if (isi) { const enb = Math.max(...isi); vurgu.innerHTML = [...s].map((c, i) => (isi[i] > enb * 0.09 && c !== '\n' ? `<b style="background:rgb(255 74 43 / ${(0.68 * (isi[i] / enb) ** 0.85).toFixed(2)})">${guvenli(c)}</b>` : guvenli(c))).join(''); }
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
      const isi = new Float32Array(alan.value.length);
      const akis = izle(m, metin, { enCok: 40, hiz: 62, beklenen: 26 }, sinyal);
      let o, tam = '';
      while (!(o = await akis.next()).done) {
        const a = o.value;
        if (a.okuma) {
          const { n } = a.okuma;
          for (let i = 0; i < n && !azHareket; i += 3) { resimOrani(0.7 * i / n); boya(yer[i] ?? Infinity); await bekle(0, sinyal); }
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
        + (k === 'temiz' ? '' : 'Kızaran yerler, adresi yazarken baktığı karakterler. ') + `Bu cihazda ${sayi(ms)}\u00a0ms sürdü.`;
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
      const akis = izle(m, soru, { enCok: 80, hiz: 78, beklenen: 26 }, sinyal);
      let o, tam = '';
      const yaz = s => { adimlar.replaceChildren(...s.split(';').map(q => { const li = document.createElement('li'); li.append(Object.assign(document.createElement('span'), { textContent: q })); return li; })); };
      while (!(o = await akis.next()).done) if (!o.value.okuma) yaz((tam = o.value.metin));
      b.classList.add('cozuldu');
      const parca = denetle(c, tam), dogruMu = tam === c.cevap;
      if (c.konu !== 'turev') [...adimlar.children].forEach((li, i) => { const d = parca[i]?.dogru; li.dataset.not = d ? 'doğru' : 'yanlış'; li.classList.toggle('yanlis', !d); });
      aciklama.textContent = (dogruMu ? 'Doğru çözüm. ' : `Yanlış. Doğrusu: ${c.tamsayi ? c.cevap.split(';').at(-1) : 'sonuç tam sayı değil, Lyra böyle soru görmedi'}. `)
        + (gorulmemis(soru) ? 'Bu soru eğitimde yoktu. ' : '') + `Bu cihazda ${sayi(o.value.ms)}\u00a0ms sürdü.`;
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
      const akis = izle(m, bas, { enCok: 130, sicaklik: +cosku.value, tohum: tohum++, hiz: 48, beklenen: 130 }, sinyal);
      let o;
      while (!(o = await akis.next()).done) if (!o.value.okuma) devam.textContent = o.value.metin;
      p.durum(`${o.value.belirtec} parça, bu cihazda saniyede ${sayi(1000 * o.value.belirtec / o.value.ms)}.`);
    },
  }));
  alan.value = 'Efendiler,';
  p.sifirla();
}

// --- sekmeler ------------------------------------------------------------------
const sekmeler = ADLAR.map(ad => $('#s-' + ad));
function sec(ad) {
  const yeni = ad !== secili;
  if (yeni) PANEL[secili].dur();
  secili = dene.dataset.model = ad;
  ADLAR.forEach((d, i) => {
    sekmeler[i].setAttribute('aria-selected', d === ad);
    sekmeler[i].tabIndex = d === ad ? 0 : -1;
    PANEL[d].b.hidden = d !== ad;
  });
  if (yeni) resmiDegistir();
}
sekmeler.forEach((s, i) => {
  s.addEventListener('click', () => { sec(ADLAR[i]); history.replaceState(null, '', '#' + ADLAR[i]); });
  s.addEventListener('keydown', e => {
    const yon = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!yon) return;
    e.preventDefault();
    const y = sekmeler[(i + yon + 3) % 3];
    y.focus(); y.click();
  });
});

/** #lyra o modeli, #film filmi açar. */
function adreseGit(e) {
  const h = location.hash.slice(1);
  if (ADLAR.includes(h)) { sec(h); $('#dene').scrollIntoView({ behavior: e ? 'auto' : 'instant' }); }
  else if (/^film(-en)?$/.test(h)) filmAc();
}
addEventListener('hashchange', adreseGit);
sec('tattiana');
adreseGit();
gorununce(oda, () => resimOrani(1, 700));
