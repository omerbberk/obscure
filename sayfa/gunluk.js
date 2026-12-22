// Tattiana'nın yapay günlükleri. Üretici obscure/veri/tattiana.py ile aynı dağılımı kullanır.

export const KARARLAR = { temiz: 'Temiz', kaba_kuvvet: 'Kaba kuvvet', port_tarama: 'Port taraması', sql_enjeksiyon: 'SQL enjeksiyonu', dizin_gezinme: 'Dizin gezinme', veri_sizintisi: 'Veri sızıntısı' };
export const SATIR = 7;
const AG = ['192.0.2', '198.51.100', '203.0.113']; // RFC 5737: belgeleme için ayrılmış, kimseye ait değil
const KULLANICI = ['root', 'admin', 'omer', 'deploy', 'yedek', 'ayse', 'web', 'test', 'postgres'];
const SAYFA = ['/', '/urun', '/sepet', '/iletisim', '/hakkinda', '/giris', '/blog', '/api/durum'];
const ARAMA = ['kahve', 'select+kahve', 'union+jack', 'kitap', 'drop+shot', 'or+kan', 'tablo'];
const SQLI = ["1'+OR+'1'='1", '1+UNION+SELECT+parola', "x';DROP+TABLE+uye", '1+AND+SLEEP(5)', "0'+OR+1=1--", '%27+OR+1=1'];
const GEZINME = ['../../etc/passwd', '..%2f..%2fetc%2fshadow', '....//....//.env', '%2e%2e/%2e%2e/id_rsa', '../../../var/log'];
const PORT = [21, 22, 23, 25, 80, 110, 139, 443, 445, 1433, 3306, 3389, 5432, 6379, 8080];

const r = Math.random, tam = (a, b) => a + Math.floor(r() * (b - a + 1)), sec = d => d[tam(0, d.length - 1)];
const kez = (n, f) => Array.from({ length: n }, f);
const karis = d => { for (let i = d.length - 1; i > 0; i--) { const j = tam(0, i); [d[i], d[j]] = [d[j], d[i]]; } return d; };
const ip = dis => (dis ? `${sec(AG)}.${tam(1, 254)}` : `10.0.${tam(0, 9)}.${tam(2, 254)}`);

function sicak(a) {
  const t = r();
  if (t < 0.35) return `web ${a} GET ${sec(SAYFA)} 200`;
  if (t < 0.45) return `web ${a} GET /ara?q=${sec(ARAMA)} 200`;
  if (t < 0.52) return `web ${a} GET /urun?id=${tam(1, 99)} ${sec([200, 200, 404])}`;
  if (t < 0.70) return `ssh ${a} giris tamam ${sec(KULLANICI)}`;
  if (t < 0.85) return `ag ${a} baglanti port=${sec([443, 443, 80, 22])}`;
  return `ag ${a} giden ${tam(1, 90)}MB hedef=${ip(r() < 0.5)}`;
}
function yaniltici() {
  const a = ip(r() < 0.6);
  switch (tam(0, 3)) {
    case 0: { const k = sec(KULLANICI); return [...kez(tam(1, 2), () => `ssh ${a} giris hata ${k}`), `ssh ${a} giris tamam ${k}`]; }
    case 1: return [`ag ${ip(false)} giden ${tam(600, 4000)}MB hedef=10.0.0.5`];
    case 2: { const p = sec([443, 80, 22, 8080]); return kez(tam(3, 4), () => `ag ${a} baglanti port=${p}`); }
    default: return kez(2, () => `web ${a} GET /ara?q=${sec(ARAMA)} 200`);
  }
}
function saldiri(tur, a) {
  if (tur === 'kaba_kuvvet') { const tek = r() < 0.5, k = sec(KULLANICI); return kez(tam(4, 5), () => `ssh ${a} giris hata ${tek ? k : sec(KULLANICI)}`); }
  if (tur === 'port_tarama') return karis([...PORT]).slice(0, tam(4, 5)).map(p => `ag ${a} baglanti port=${p}`);
  if (tur === 'sql_enjeksiyon') return kez(tam(1, 3), () => `web ${a} GET /urun?id=${sec(SQLI)} ${sec([200, 500, 403])}`);
  if (tur === 'dizin_gezinme') return kez(tam(1, 3), () => `web ${a} GET /indir?d=${sec(GEZINME)} ${sec([200, 403, 404])}`);
  const h = ip(true);
  return kez(tam(1, 3), () => `ag ${a} giden ${tam(600, 4000)}MB hedef=${h}`);
}

export const EN_UZUN = 353; // bağlam 384 bayt; "KARAR " eki ve cevap için yer kalmalı

/** { karar, kaynak, metin }: yedi satırlık pencere ve doğru cevabı. */
export function gunlukUret(karar) {
  for (;;) { const g = pencere(karar); if (g.metin.length <= EN_UZUN) return g; }
}
function pencere(karar) {
  const a = ip(karar !== 'veri_sizintisi'), temiz = karar === 'temiz';
  const ana = temiz ? [] : saldiri(karar, a);
  if (temiz || r() < 0.4) for (let i = 0; i < (temiz ? 2 : 1); i++) { const ek = yaniltici(); if (ana.length + ek.length <= SATIR) ana.push(...ek); }
  const dolgu = kez(3, () => ip(r() < 0.6));
  if (ana.length && r() < 0.3) dolgu.push(a);
  while (ana.length < SATIR) ana.push(sicak(sec(dolgu)));
  // Satırlar karışır, her kaynağın kendi iç sırası korunur
  const sira = {};
  for (const s of ana) (sira[s.split(' ')[1]] ??= []).push(s);
  const metin = karis(ana.map(s => s.split(' ')[1])).map(k => sira[k].shift()).join('\n');
  return { karar, kaynak: temiz ? 'yok' : a, metin };
}
