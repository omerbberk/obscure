// Sayfanın kullandığı arayüz: modelAc(ad, { ilerleme, sinyal }) → { camlar, uret, kapat }. Hesap isci.js'te yürür.
const ADLAR = ['tattiana', 'lyra', 'fira'];
const acik = new Map();  // ad → { soz, dinleyen, oran, vazgec }

/** Model inerken sinyal iptal edilirse indirme de durur; açıldıktan sonra sinyalin etkisi kalmaz. */
export function modelAc(ad, { ilerleme, sinyal } = {}) {
  if (!ADLAR.includes(ad)) return Promise.reject(new Error(`Böyle bir model yok: ${ad}`));
  let k = acik.get(ad);
  if (!k) {
    k = { dinleyen: new Set(), oran: 0 };
    acik.set(ad, k);
    const birak = () => { if (acik.get(ad) === k) acik.delete(ad); };
    k.soz = baslat(ad, oran => { k.oran = oran; k.dinleyen.forEach(f => f(oran)); }, birak, k);
    k.soz.then(() => k.dinleyen.clear(), birak);
  }
  if (ilerleme) {
    k.dinleyen.add(ilerleme);
    if (k.oran) ilerleme(k.oran);
  }
  sinyal?.addEventListener('abort', () => k.vazgec(sinyal.reason), { once: true });
  return k.soz;
}

function baslat(ad, ilerle, birak, k) {
  return new Promise((coz, reddet) => {
    const isci = new Worker(new URL('./isci.js', import.meta.url), { type: 'module' });
    const isler = new Map();  // no → süren üretim
    let no = 0, kapali = false, hazir = false;

    // Worker'ı ve belleği bırakır; süren üretimler o ana kadarki metinle biter
    function kapat() {
      if (kapali) return;
      kapali = true;
      isci.terminate();
      birak();
      for (const i of [...isler.values()]) i.bitir({ ...i.ara, ms: performance.now() - i.bas, bitis: 'durduruldu' });
    }

    k.vazgec = neden => { if (!hazir) { reddet(neden); kapat(); } };

    function coktu(ileti) {
      const h = new Error(ileti);
      reddet(h);
      for (const i of [...isler.values()]) i.dusur(h);
      kapat();
    }

    function uret(metin, { sinyal, okuma, adim, ...secenek } = {}) {
      return new Promise((tamam, hata) => {
        if (kapali) return hata(new Error('Model kapatıldı.'));
        const ara = { metin: '', belirtec: 0, ms: 0, okumaMs: 0 };
        if (sinyal?.aborted) return tamam({ ...ara, bitis: 'durduruldu' });
        const n = ++no, dur = () => isci.postMessage({ tur: 'dur', no: n });
        const birakan = f => v => { isler.delete(n); sinyal?.removeEventListener('abort', dur); f(v); };
        const is = {
          ara, bas: performance.now(), bitir: birakan(tamam), dusur: birakan(hata),
          okuma(o) { ara.okumaMs = performance.now() - is.bas; if (!sinyal?.aborted) okuma?.(o); },
          adim(o) { ara.metin = o.metin; ara.belirtec = o.sira + 1; if (!sinyal?.aborted) adim?.(o); },
        };
        isler.set(n, is);
        sinyal?.addEventListener('abort', dur, { once: true });
        isci.postMessage({ tur: 'uret', no: n, metin, secenek });
      });
    }

    isci.onmessage = ({ data: { tur, no: n, o, oran, ileti, ...bilgi } }) => {
      const is = isler.get(n);
      if (tur === 'ilerleme') ilerle(oran);
      else if (tur === 'hazir') { hazir = true; coz({ ad, ...bilgi, uret, kapat }); }
      else if (tur === 'hata' && n === undefined) coktu(ileti);
      else if (!is) return;
      else if (tur === 'hata') is.dusur(new Error(ileti));
      else if (tur === 'son') is.bitir(o);
      else try { is[tur](o); } catch (h) {  // sayfanın kendi geri çağrısı hata verdi
        isci.postMessage({ tur: 'dur', no: n });
        is.dusur(h);
      }
    };
    isci.onerror = h => { h.preventDefault?.(); coktu(h.message || 'Motor yüklenemedi.'); };
    isci.postMessage({ tur: 'ac', ad });
  });
}
