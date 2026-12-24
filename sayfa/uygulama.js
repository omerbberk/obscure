// Sayfanın akışı: canlı O, üç deney paneli ve film.
import { EN_UZUN, KARARLAR, gunlukUret } from './gunluk.js';
import { halkaKur } from './halka.js';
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

// --- canlı O ------------------------------------------------------------------
const ADLAR = ['tattiana', 'lyra', 'fira'], AD = { tattiana: 'Tattiana', lyra: 'Lyra', fira: 'Fira' };
const ilk = $('.ilk'), oKutu = $('.halka'), harf = $('.harf'), yazilan = $('.yazilan');
const halka = halkaKur($('#halka'), { hareket: !azHareket });
let secili = 'tattiana', giriste = true, oEkranda = false;
const denenen = new Set(); // ziyaretçinin çalıştırdığı modeller: onlarda kayıt dönmez

/** O'nun ortasında, ışıkları yanan harf durur. */
function harfYaz(s = '') {
  s = s.trim();
  harf.textContent = s;
  harf.style.setProperty('--n', Math.max(1, [...s].length));
}

/** Halka hangi modeli gösterecek: girişte üçü sırayla, denemede seçili olan. */
function halkaDurum() {
  const giris = giriste && !dar.matches;
  ilk.dataset.altyazi = giris ? 'giris' : secili;
  if (giris || (dar.matches && !denenen.has(secili))) return kayitCal();
  kayitDur();
  if (PANEL[secili].kontrol) return;
  halka?.goster(secili);
  halka?.sondur();
}

// Giriş kaydı: üç modelin gerçek birer çalıştırması
let kayitSozu, kayitDurdur;
function kayitDur() {
  if (!kayitDurdur) return;
  kayitDurdur.abort();
  kayitDurdur = null;
  harfYaz();
  yazilan.textContent = '';
}
const kayitYukle = () => (kayitSozu ??= fetch(new URL('sayfa/kayit.json', kok)).then(c => { if (!c.ok) throw new Error(`kayit.json: ${c.status}`); return c.json(); }).then(k => {
  for (const v of Object.values(k)) v.isik = Uint8Array.from(atob(v.veri), c => c.charCodeAt(0));
  return k;
}).catch(h => { kayitSozu = null; throw h; }));
async function kayitCal() {
  kayitDur();
  if (!halka || !oEkranda || film.open) return;
  const k = (kayitDurdur = new AbortController()), sirayla = !dar.matches;
  try {
    halka.goster(sirayla ? ADLAR[0] : secili);
    const kayit = await kayitYukle();
    for (let i = 0; !k.signal.aborted; i++) {
      const ad = sirayla ? ADLAR[i % 3] : secili, { on, parca, nokta, isik } = kayit[ad];
      const yaz = s => { yazilan.replaceChildren(Object.assign(document.createElement('b'), { textContent: AD[ad] }), ' ', s.split('\n').at(-1)); };
      halka.goster(ad);
      if (azHareket) { halka.yak(isik.subarray(-nokta)); return yaz(on + parca.join('')); }
      yaz(on);
      await bekle(700, k.signal);
      let tam = on;
      for (let t = 0; t < parca.length; t++) {
        halka.yak(isik.subarray(t * nokta, (t + 1) * nokta));
        harfYaz(parca[t]);
        yaz(tam += parca[t]);
        await bekle(170, k.signal);
      }
      harfYaz();
      await bekle(1500, k.signal);
      halka.sondur();
      await bekle(700, k.signal);
    }
  } catch (h) { if (!iptalMi(h)) console.error(h); }
}
new IntersectionObserver(([g]) => { if (oEkranda !== g.isIntersecting) { oEkranda = g.isIntersecting; halkaDurum(); } }).observe(oKutu);
new IntersectionObserver(([g]) => { if (giriste !== g.isIntersecting) { giriste = g.isIntersecting; halkaDurum(); } }, { rootMargin: '-45% 0px 0px 0px' }).observe($('.giris'));
dar.addEventListener('change', halkaDurum);

// --- film --------------------------------------------------------------------
const film = $('.film'), video = $('video', film), gozResmi = $('.goz img');
const FILM = { genis: 'film/obscure-en.mp4', dar: 'film/obscure-en-720.mp4', afis: 'film/afis-en.jpg' };
const BEBEK = { x: 0.4187, y: 0.525 }; // fotoğrafta gözbebeğinin yeri
let kapaniyor = false;

/** Film gözbebeğinden açılır; göz ekranda değilse ortadan. */
function filmYeri() {
  const r = gozResmi.getBoundingClientRect(), W = gozResmi.width / gozResmi.height, k = Math.max(r.width / 2100, r.height / 1400);
  const x = r.left + r.width / 2 + (BEBEK.x - 0.5) * 2100 * k, y = r.top + r.height / 2 + (BEBEK.y - 0.5) * 1400 * k;
  return W && y > 0 && y < innerHeight ? { x, y } : { x: innerWidth / 2, y: innerHeight / 2 };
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
  halkaDurum();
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
  halkaDurum();
}
$('[data-film]').addEventListener('click', filmAc);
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
      denenen.add(ad);
      kayitDur();
      halka?.goster(ad);
      p.durum('');
      yazi.textContent = 'Durdur';
      duyuru.textContent = '';
      // Dar ekranda O ile cevap birlikte görünsün
      if (dar.matches && oKutu.getBoundingClientRect().top < 0) oKutu.scrollIntoView({ behavior: azHareket ? 'auto' : 'smooth', block: 'start' });
      await calistir(m, k.signal);
      duyuru.textContent = sonuc.innerText;
    } catch (h) {
      if (iptalMi(h)) { if (p.iniyor) ilkSoz(); }
      else { if (!(h instanceof Uyari)) { console.error(h); delete acik[ad]; } p.durum(h.message, true); } // sonraki deneme modeli yeniden açar
    } finally {
      if (ad === secili && !kayitDurdur) harfYaz();
      if (p.kontrol === k || !p.kontrol) { p.kontrol = null; p.iniyor = false; form.classList.remove('calisiyor'); yazi.textContent = etiket; dugme.style.removeProperty('--oran'); }
    }
  });
  return p;
}

/** Motorun olaylarını gözle izlenecek hızda, geldikçe sırayla verir. */
async function* izle(m, metin, secenek, sinyal) {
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
    halka?.yak(sira[i].isik);
    harfYaz(azHareket ? '' : sira[i].parca);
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
      const akis = izle(m, metin, { enCok: 40, hiz: 62 }, sinyal);
      let o, tam = '';
      while (!(o = await akis.next()).done) {
        const a = o.value;
        if (a.okuma) {
          const { n, isik } = a.okuma, N = isik.length / n;
          for (let i = 0; i < n && !azHareket; i += 3) { halka?.yak(isik.subarray(i * N, (i + 1) * N), { dalga: 14 }); boya(yer[i] ?? Infinity); await bekle(0, sinyal); }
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
      const akis = izle(m, soru, { enCok: 80, hiz: 78 }, sinyal);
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
      const akis = izle(m, bas, { enCok: 130, sicaklik: +cosku.value, tohum: tohum++, hiz: 48 }, sinyal);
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
  if (ad !== secili) PANEL[secili].dur(); // halka tek modeli gösterir
  secili = ilk.dataset.model = ad;
  ADLAR.forEach((d, i) => {
    sekmeler[i].setAttribute('aria-selected', d === ad);
    sekmeler[i].tabIndex = d === ad ? 0 : -1;
    PANEL[d].b.hidden = d !== ad;
  });
  halkaDurum();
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
