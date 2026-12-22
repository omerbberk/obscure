// Karanlık oda: üç optik tezgâh, tek iğne deliği. Dış arayüz: sahneKur().
import * as T from 'three';
import { tezgahKur, bilezikKur, Yapi, donus, EKSEN_Y, CAM, PERDE, CAM_Z, PERDE_Z, DELIK_R } from './geometri.js';
import * as G from './golgelendirici.js';

const ADLAR = ['tattiana', 'lyra', 'fira'],
  ACI = [-36, 0, 36].map(a => (a * Math.PI) / 180),
  ISIK_RENGI = ['#D1402A', '#2A56C6', '#DB8E08'];
const HAR_EN = 312,
  HAR_BOY = 96,
  SONME = 0.065; // nokta haritası; ışığın sönme süresi (s)
const IZGARA = [
  [32, 22, 0.00663, 0],
  [48, 24, 0.00424, 1],
  [32, 28, 0.00556, 0],
];
const CAM_NOKTA = [
  [704, 704, 704, 704, 704, 704],
  [704, 1152, 1152, 1152, 1152, 1152],
  [896, 896, 896, 896, 896, 896],
];
const KALITE = {
  yuksek: { msaa: 4, hiz: 0.55, ayna: 0.28, huzme: 0.5, adim: 9, hedef: 80, olcek: 1, golge: 2048, kaba: 0, odak: true, yansi: 0.25, toz: 420 },
  orta: { msaa: 2, hiz: 0.58, ayna: 0.25, huzme: 0.34, adim: 8, hedef: 40, olcek: 0.86, golge: 2048, kaba: 1, odak: true, yansi: 0.2, toz: 260 },
  dusuk: { msaa: 2, hiz: 0.56, ayna: 0.2, huzme: 0.25, adim: 6, hedef: 24, olcek: 0.7, golge: 1024, kaba: 1, odak: false, yansi: 0.16, toz: 140 },
};
const YAKIN = 0.25,
  UZAK = 9,
  URL_ = d => new URL(d, import.meta.url).href;
const rad = d => (d * Math.PI) / 180,
  halton = (i, b) => {
    let f = 1,
      r = 0;
    while (i > 0) {
      f /= b;
      r += f * (i % b);
      i = Math.floor(i / b);
    }
    return r;
  };
const yumusak = x => (x < 0 ? 0 : x > 1 ? 1 : x * x * x * (x * (x * 6 - 15) + 10)),
  kar = (a, b, t) => a + (b - a) * t;
const V3 = (x, y, z) => new T.Vector3(x, y, z);

async function doku(ad, renkli = false) {
  const y = await fetch(URL_('./doku/' + ad));
  if (!y.ok) throw new Error('doku yok: ' + ad);
  const t = new T.Texture(await createImageBitmap(await y.blob(), { colorSpaceConversion: 'none' }));
  t.flipY = false;
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.anisotropy = 8;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.colorSpace = renkli ? T.SRGBColorSpace : T.NoColorSpace;
  t.needsUpdate = true;
  return t;
}
const YAZI_TIPI = [
  ['ObscureSans', 'instrument-sans-ek.woff2', 'U+0100-02BA,U+1E00-1E9F,U+20A0-20C0'],
  [
    'ObscureSans',
    'instrument-sans.woff2',
    'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215',
  ],
  ['ObscureMono', 'plex-mono-400.woff2', 'U+0000-FFFF'],
];
let yaziTipleri; // bir kez yüklenir
const yaziTipiYukle = () =>
  (yaziTipleri ??= Promise.all(
    YAZI_TIPI.map(async ([ad, d, aralik]) => {
      const f = new FontFace(ad, `url(${URL_('../yazitipi/' + d)}) format("woff2")`, {
        weight: ad === 'ObscureSans' ? '400 700' : '400',
        unicodeRange: aralik,
      });
      document.fonts.add(await f.load());
    }),
  ));

export async function sahneKur(tuval, { kalite = 'yuksek', hareket = true } = {}) {
  const Q = KALITE[kalite] || KALITE.yuksek;
  const dokular = Promise.all([
    doku('ceviz.webp', true),
    doku('siva.webp'),
    doku('leke.webp'),
    doku('pirinc.webp'),
    doku('cizik.webp'),
    doku('iz.webp'),
    yaziTipiYukle(),
  ]);
  const R = new T.WebGLRenderer({ canvas: tuval, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  R.autoClear = false;
  R.toneMapping = T.NoToneMapping;
  R.info.autoReset = false;
  R.debug.checkShaderErrors = false;
  const cop = [];
  const sakla = x => (cop.push(x), x); // kapat() hepsini bırakır

  // ---- Ortak uniform değerleri
  const u = o => ({ value: o }),
    renk = ISIK_RENGI.map(r => {
      const c = new T.Color(r);
      return V3(c.r, c.g, c.b);
    });
  const eksen = ACI.map(a => V3(Math.sin(a), 0, Math.cos(a))),
    yan = ACI.map(a => V3(Math.cos(a), 0, -Math.sin(a)));
  const U = {
    uPV: u(new T.Matrix4()),
    uPVt: u(new T.Matrix4()),
    uGoz: u(V3(0, 1, 3)),
    uRenk: u(renk),
    uEksen: u(eksen),
    uYan: u(yan),
    uJ: u(new Float32Array(21).fill(0.6)),
    uKar: u(new Float32Array(21)),
    uVuru: u(new Float32Array(21)),
    uParca: u(new Float32Array(21).fill(1)),
    uAcik: u(new Float32Array(3).fill(1)),
    uLamba: u(V3(-2.35, 1.2, 1.05)),
    uLambaYon: u(V3(0.7 + 2.35, -1.2, 0.95 - 1.05).normalize()),
    uLambaRenk: u(V3(1.0, 0.7, 0.42).multiplyScalar(8.2)),
    uDelikRenk: u(V3(1.0, 0.82, 0.58)),
    uOrnek: u(new T.Vector4()),
    uOda: u(null),
    uGolgeL: u(null),
    uGolgeD: u(null),
    uGolgeLM: u(new T.Matrix4()),
    uGolgeDM: u(new T.Matrix4()),
    uAhsap: u(null),
    uAhsapK: u(null),
    uSivaK: u(null),
    uPirinc: u(null),
    uEtiket: u(null),
    uAyna: u(null),
    uAynaD: u(null),
    uZemin: u(null),
    uYay: u(null),
    uKose: u(null),
    uKoseVar: u(1),
    uBoyut: u(new T.Vector2(1, 1)),
    uBirlesik: u(1),
    uAynada: u(0),
    uSikis: u(0),
    uDerinlik: u(null),
    uNokta: u(null),
    uZaman: u(0),
    uIzgara: u(IZGARA.map(g => new T.Vector4(...g))),
    uCizik: u(null),
    uIz: u(null),
    uYazi0: u(null),
    uYazi1: u(null),
    uYazi2: u(null),
    uTers: u(new Float32Array(3)),
    uKaba: u(Q.kaba),
    uOdak: u(new T.Vector4()),
    uYZ: u(new T.Vector2(YAKIN, UZAK)),
  };
  const malzeme = (vs, fs, ek = {}, ayar = {}) => {
    const { defines, ...g } = ayar,
      hepsi = {};
    for (const k of Object.keys(U)) if ((vs + fs).includes(k)) hepsi[k] = U[k];
    Object.assign(hepsi, ek);
    return sakla(
      new T.ShaderMaterial({
        vertexShader: vs,
        fragmentShader: fs,
        uniforms: hepsi,
        defines: defines || {},
        glslVersion: T.GLSL3,
        side: T.DoubleSide,
        blending: T.NoBlending,
        ...g,
      }),
    );
  };
  const gecisM = (fs, ek, ayar) => malzeme(G.TAM_V, fs, ek, { depthTest: false, depthWrite: false, ...ayar });
  const TOPLA = { blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendEquation: T.AddEquation, transparent: true };

  const kamera = new T.Camera();
  const hedef = (w, h, o = {}) =>
    new T.WebGLRenderTarget(Math.max(1, Math.round(w)), Math.max(1, Math.round(h)), {
      type: T.HalfFloatType,
      minFilter: T.LinearFilter,
      magFilter: T.LinearFilter,
      depthBuffer: false,
      generateMipmaps: false,
      ...o,
    });
  const ucgen = sakla(new T.BufferGeometry());
  ucgen.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const ucgenN = sakla(ucgen.clone());
  ucgenN.setAttribute('normal', ucgen.attributes.position);

  const katiM = [0, 1, 2, 3].map(n => malzeme(G.KATI_V, G.KATI_F, {}, { defines: { MALZEME: n } })),
    derinM = malzeme(G.KATI_V, G.DERINLIK_F, {}, { colorWrite: false });
  const camM = malzeme(
    G.CAM_V,
    G.CAM_F,
    {},
    {
      depthTest: false,
      depthWrite: false,
      transparent: true,
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.OneMinusSrcAlphaFactor,
      blendEquation: T.AddEquation,
    },
  );
  const tozM = malzeme(G.TOZ_V, G.TOZ_F, {}, { depthTest: false, depthWrite: false, ...TOPLA });
  // ---- Geçiş malzemeleri
  const huzmeM = gecisM(G.HUZME_F, {}, { defines: { ADIM: Q.adim } }),
    birlesM = gecisM(G.BIRLES_F, {
      uSabit: u(null),
      uCanli: u(null),
      uOnceki: u(null),
      uHuzme: u(null),
      uYansi: u(null),
      uKaris: u(new T.Vector4(1, 1, 1, 0)),
      uYariBoy: u(new T.Vector2()),
    });
  const odakM = gecisM(G.ODAK_F, { uRenkT: u(null) }),
    yerlesM = gecisM(G.YERLES_F, { uA: u(null), uB: u(null), uKat: u(1) }),
    ekleM = gecisM(G.EKLE_F, { uA: u(null), uB: u(null), uKat: u(1) }, TOPLA),
    kucultM = gecisM(G.KUCULT_F, { uA: u(null), uIlk: u(0) }),
    buyutM = gecisM(G.BUYUT_F, { uA: u(null), uKat: u(1) }, TOPLA);
  const filmM = gecisM(G.FILM_F, { uA: u(null), uIsima: u(null), uPoz: u(1.12), uGren: u(0.03), uTur: u(0) });

  const kabartM = gecisM(G.KABARTMA_F, { uKaynak: u(null), uEk: u(null), uGuc: u(1), uRenkli: u(0) }),
    odaM = gecisM(G.ODA_F),
    yayM = gecisM(G.YAY_F),
    kopyaM = gecisM('in vec2 vUv; out vec4 c; uniform sampler2D uA; void main() { c = texture(uA, vUv); }', { uA: u(null) });
  const uH = u(null),
    uHM = u(new T.Matrix4()),
    uYon = u(V3(0, 1, 0)),
    uYer = u(new T.Matrix4()),
    uKat = u(new T.Vector4());
  const zeminM = gecisM(G.ZEMIN_F, { uH, uHM, uKat }, TOPLA),
    koseM = malzeme(G.KOSE_V, G.KOSE_F, { uH, uHM, uYon, uYer, uSat: u(1) }, { depthTest: false, depthWrite: false, ...TOPLA }),
    koseBolM = gecisM(G.KOSE_BOL_F, { uT: u(null) });

  // Programlar dokular inerken, aynı anda ve ana iş parçacığını bekletmeden derlenir; ilk karede gerekmeyenler sona kalır
  const derle = (ciftler, h) => {
    const d = new T.Scene();
    for (const [m, tur, geo] of ciftler)
      d.add(tur === 'nokta' ? new T.Points(geo || ucgen, m) : tur === 'coklu' ? sakla(new T.InstancedMesh(ucgenN, m, 1)) : new T.Mesh(ucgen, m));
    R.setRenderTarget(h);
    const s = R.compileAsync(d, kamera);
    R.setRenderTarget(null);
    return s;
  };
  const kucuk = sakla(hedef(4, 4)),
    hazir = (() => {
      const h = kucuk,
        once = [...katiM, derinM].map(m => derle([[m, 'coklu']], h));
      once.push(
        derle(
          [[huzmeM], [birlesM], [odakM], [kucultM], [buyutM], [kabartM], [odaM], [yayM], [zeminM], [koseBolM], [koseM, 'nokta', ucgenN], [camM]],
          h,
        ),
        derle([[filmM]], null),
      );
      return Promise.all(once);
    })();

  // ---- Sahne nesneleri
  const katiS = new T.Scene(),
    camS = new T.Scene(),
    tamS = new T.Scene();
  const { ahsap, pirinc } = tezgahKur(),
    bilezik = bilezikKur(),
    dekor = dekorKur();
  [ahsap, pirinc, bilezik, dekor.ahsap, dekor.pirinc].forEach(sakla);
  const coklu = (geo, m, dizeyler) => {
    const n = sakla(new T.InstancedMesh(geo, m, dizeyler.length));
    dizeyler.forEach((d, i) => n.setMatrixAt(i, d));
    n.frustumCulled = false;
    n.matrixAutoUpdate = false;
    return n;
  };
  const D3 = ACI.map(donus),
    BIR = [new T.Matrix4()];
  const ahsapN = coklu(ahsap, katiM[0], D3),
    pirincN = coklu(pirinc, katiM[1], D3),
    bilezikN = coklu(bilezik, katiM[1], BIR),
    dekorN = coklu(dekor.ahsap, katiM[0], BIR),
    esyaN = coklu(dekor.pirinc, katiM[1], BIR);
  const duz = (k, n) => {
    const g = sakla(new T.BufferGeometry());
    g.setAttribute('position', new T.Float32BufferAttribute(k, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute([...n, ...n, ...n, ...n], 3));
    g.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    g.setAttribute('bilgi', new T.Float32BufferAttribute(new Float32Array(16), 4));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    return g;
  };
  const masaN = coklu(duz([-9, 0, 0, 9, 0, 0, 9, 0, 6, -9, 0, 6], [0, 1, 0]), katiM[2], BIR),
    duvarN = coklu(duz([-9, 0, 0, 9, 0, 0, 9, 6, 0, -9, 6, 0], [0, 0, 1]), katiM[3], BIR);
  const govde = [ahsapN, pirincN, bilezikN, dekorN, esyaN];
  const koseVar = new Map(); // geometri → köşe gölgesi dokusu
  katiS.add(...govde, masaN, duvarN);
  for (const n of govde)
    n.onBeforeRender = (r, s, c, g, m) => {
      U.uKose.value = koseVar.get(n) || null;
      U.uKoseVar.value = koseVar.has(n) ? 1 : 0;
      m.uniformsNeedUpdate = true;
    };
  masaN.onBeforeRender = duvarN.onBeforeRender = (r, s, c, g, m) => {
    U.uKoseVar.value = 0;
    m.uniformsNeedUpdate = true;
  };

  // Cam plakalar: 18 plaka + 3 buzlu cam, uzaktan yakına sıralı tek çizim
  const camG = sakla(new T.InstancedBufferGeometry()),
    sira = new Float32Array(21).map((_, i) => i),
    siraO = new T.InstancedBufferAttribute(sira, 1);
  siraO.setUsage(T.DynamicDrawUsage);
  camG.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0, -1, -1, 1, 1, -1, 1, 1, 1, 1, -1, 1, 1], 3));
  camG.setAttribute('kim', siraO);
  camG.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
  camG.instanceCount = 21;
  const camN = new T.Mesh(camG, camM);
  camN.frustumCulled = false;
  camS.add(camN);
  const tozG = sakla(new T.BufferGeometry()),
    toh = new Float32Array(Q.toz * 4);
  for (let i = 0; i < Q.toz; i++) {
    toh[i * 4] = halton(i + 1, 2);
    toh[i * 4 + 1] = halton(i + 1, 3);
    toh[i * 4 + 2] = halton(i + 1, 5);
    toh[i * 4 + 3] = halton(i + 1, 7);
  }
  tozG.setAttribute('position', new T.BufferAttribute(new Float32Array(Q.toz * 3), 3));
  tozG.setAttribute('tohum', new T.BufferAttribute(toh, 4));
  const tozN = new T.Points(tozG, tozM);
  tozN.frustumCulled = false;
  const tozS = new T.Scene();
  tozS.add(tozN);

  const tam = new T.Mesh(ucgen);
  tam.frustumCulled = false;
  tamS.add(tam);
  const gecis = (m, hedef, temizle = false) => {
    tam.material = m;
    R.setRenderTarget(hedef);
    if (temizle) R.clear();
    R.render(tamS, kamera);
  };

  // ---- Hedefler
  const derinlikli = (w, h, o = {}) => {
    w = Math.max(1, Math.round(w));
    h = Math.max(1, Math.round(h));
    const d = new T.DepthTexture(w, h, T.FloatType);
    d.minFilter = d.magFilter = T.NearestFilter;
    return hedef(w, h, { depthBuffer: true, depthTexture: d, ...o });
  };
  const golgeHedef = (w, h) => {
    const d = new T.DepthTexture(w, h, T.UnsignedIntType);
    d.compareFunction = T.LessEqualCompare;
    d.minFilter = d.magFilter = T.LinearFilter;
    return new T.WebGLRenderTarget(w, h, {
      format: T.RedFormat,
      depthBuffer: true,
      depthTexture: d,
      minFilter: T.NearestFilter,
      magFilter: T.NearestFilter,
    });
  };
  const birak = h => {
    h.depthTexture?.dispose();
    h.dispose();
  };
  function hedefSeti(w, h, foto = false) {
    const S = { w, h },
      y = 1 / 2;
    w = Math.round(w);
    h = Math.round(h);
    S.w = w;
    S.h = h;
    const hz = foto ? 1 : Q.hiz;
    S.kati = derinlikli(w * hz, h * hz, { samples: foto ? 0 : Q.msaa }); // hareketliyken katı katman düşük çözünürlükte
    S.ayna = derinlikli(w * Q.ayna, h * Q.ayna, { minFilter: T.LinearMipmapLinearFilter, generateMipmaps: true });
    S.yansi = hedef(w * Q.yansi, h * Q.yansi, { minFilter: T.LinearMipmapLinearFilter, generateMipmaps: true });
    S.huzme = hedef(w * Q.huzme, h * Q.huzme);
    S.hdr = hedef(w, h);
    if (foto) S.birik = hedef(w, h, { type: T.FloatType });
    else {
      S.ornek = derinlikli(w, h, { count: 2 });
      S.birik = hedef(w, h, { count: 2 });
      S.son = hedef(w, h, { count: 2 });
      S.derin = derinlikli(w, h, { type: T.UnsignedByteType, format: T.RedFormat });
      S.once = hedef(w * hz, h * hz);
    }
    S.isima = [];
    for (let i = 0, a = w * y, b = h * y; i < 6 && b > 6; i++, a /= 2, b /= 2) S.isima.push(hedef(a, b));
    S.birak = () => {
      for (const k of Object.values(S))
        if (Array.isArray(k)) k.forEach(birak);
        else if (k?.isWebGLRenderTarget) birak(k);
    };
    return S;
  }
  let set = null;

  const [ahsapD, sivaD, lekeD, pirincD, cizikD, izD] = await dokular;
  [ahsapD, sivaD, lekeD, pirincD, cizikD, izD].forEach(sakla);
  U.uAhsap.value = ahsapD;
  U.uPirinc.value = pirincD;
  U.uCizik.value = cizikD;
  U.uIz.value = izD;
  await hazir;
  derle([[yerlesM], [ekleM], [kopyaM], [tozM, 'nokta']], kucuk);

  // ---- Bir kerelik hazırlık: kabartma, oda, gölgeler
  const LIN = {
    minFilter: T.LinearMipmapLinearFilter,
    generateMipmaps: true,
    type: T.UnsignedByteType,
    wrapS: T.RepeatWrapping,
    wrapT: T.RepeatWrapping,
    anisotropy: 8,
  };
  const kabart = (d, ek, guc, renkli) => {
    const h = sakla(hedef(d.image.width, d.image.height, LIN)),
      m = kabartM.uniforms;
    m.uKaynak.value = d;
    m.uEk.value = ek;
    m.uGuc.value = guc;
    m.uRenkli.value = renkli;
    gecis(kabartM, h);
    return h.texture;
  };
  U.uAhsapK.value = kabart(ahsapD, lekeD, 0.9, 1);
  U.uSivaK.value = kabart(sivaD, lekeD, 1.15, 0);
  {
    const h = sakla(hedef(512, 256, { minFilter: T.LinearMipmapLinearFilter, generateMipmaps: true, wrapS: T.RepeatWrapping }));
    gecis(odaM, h);
    U.uOda.value = h.texture;
  }
  U.uEtiket.value = sakla(etiketDokusu());
  const golgeCiz = (h, M, gizle = []) => {
    U.uPV.value.copy(M);
    gizle.forEach(n => (n.visible = false));
    katiS.overrideMaterial = derinM;
    R.setRenderTarget(h);
    R.clear();
    R.render(katiS, kamera);
    katiS.overrideMaterial = null;
    gizle.forEach(n => (n.visible = true));
  };
  const bakis = (goz, hedefN, P) =>
    P.clone().multiply(
      new T.Matrix4()
        .lookAt(goz, hedefN, Math.abs(hedefN.clone().sub(goz).normalize().y) > 0.98 ? V3(0, 0, 1) : V3(0, 1, 0))
        .setPosition(goz)
        .invert(),
    );
  const lambaP = new T.Matrix4().makePerspective(-0.43, 0.43, 0.285, -0.285, 0.8, 5.5),
    delikP = new T.Matrix4().makePerspective(-1.15 * 0.06, 1.15 * 0.06, 0.42 * 0.06, -0.42 * 0.06, 0.06, 2.2);
  const golgeL = sakla(golgeHedef(Q.golge, Math.round(Q.golge * 0.66))),
    golgeD = sakla(golgeHedef(2048, 748));
  const lambaBak = (k = V3(0, 0, 0)) => bakis(U.uLamba.value.clone().add(k), V3(0.0, 0.12, 0.72), lambaP),
    delikBak = (k = V3(0, 0, 0)) => bakis(V3(0, EKSEN_Y, 0).add(k), V3(0, EKSEN_Y, 1).add(k), delikP);
  U.uGolgeLM.value.copy(lambaBak());
  U.uGolgeDM.value.copy(delikBak());
  golgeCiz(golgeL, U.uGolgeLM.value, [masaN, duvarN]);
  golgeCiz(golgeD, U.uGolgeDM.value, [masaN, duvarN]);
  U.uGolgeL.value = golgeL.depthTexture;
  U.uGolgeD.value = golgeD.depthTexture;
  {
    const h = sakla(hedef(512, 320));
    gecis(yayM, h);
    U.uYay.value = h.texture;
  }
  golgePisir();

  function golgePisir() {
    // masaya ve köşelere yumuşak gölge
    const zemin = sakla(hedef(1024, 640)),
      g = golgeHedef(1024, 1024),
      M = uHM.value,
      uK = uKat;
    uH.value = g.depthTexture;
    R.setRenderTarget(zemin);
    R.clear();
    const kos = govde.map(n => {
      const say = n.geometry.attributes.position.count,
        sat = Math.ceil(say / 256),
        geo = new T.BufferGeometry();
      geo.setAttribute('position', n.geometry.attributes.position);
      geo.setAttribute('normal', n.geometry.attributes.normal);
      const top = hedef(256, sat),
        p = new T.Points(geo, koseM),
        s = new T.Scene(),
        yer = new T.Matrix4();
      n.getMatrixAt(n.count > 1 ? 1 : 0, yer);
      p.frustumCulled = false;
      s.add(p);
      R.setRenderTarget(top);
      R.clear();
      return { n, top, s, sat, yer, geo };
    });
    const orto = new T.Matrix4().makeOrthographic(-1.75, 1.75, 1.75, -1.75, 0.5, 6.5),
      NG = 40;
    for (let i = 0; i < NG; i++) {
      // gök kubbesi: ortam gölgesi
      const y = 1 - ((i + 0.5) / NG) * 0.97,
        r = Math.sqrt(1 - y * y),
        a = i * 2.39996,
        yon = V3(Math.cos(a) * r, y, Math.sin(a) * r);
      M.copy(
        bakis(
          yon
            .clone()
            .multiplyScalar(3.4)
            .add(V3(0, 0.1, 0.8)),
          V3(0, 0.1, 0.8),
          orto,
        ),
      );
      golgeCiz(g, M, [masaN, duvarN]);
      uYon.value.copy(yon);
      uK.value.set(0, (2 * y) / NG / 1.0, 0, 0);
      gecis(zeminM, zemin);
      for (const k of kos) {
        uYer.value.copy(k.yer);
        koseM.uniforms.uSat.value = k.sat;
        koseM.uniformsNeedUpdate = true;
        R.setRenderTarget(k.top);
        R.render(k.s, kamera);
      }
    }
    const NL = 20;
    for (let i = 0; i < NL; i++) {
      const k = V3(halton(i + 1, 2) - 0.5, halton(i + 1, 3) - 0.5, halton(i + 1, 5) - 0.5).multiplyScalar(0.17);
      M.copy(lambaBak(k));
      golgeCiz(golgeL, M, [masaN, duvarN]);
      uH.value = golgeL.depthTexture;
      uK.value.set(1 / NL, 0, 0, 0);
      gecis(zeminM, zemin);
    }
    const ND = 12;
    for (let i = 0; i < ND; i++) {
      const a = i * 2.39996,
        r = Math.sqrt((i + 0.5) / ND) * DELIK_R;
      M.copy(delikBak(V3(Math.cos(a) * r, Math.sin(a) * r, 0)));
      golgeCiz(golgeD, M, [masaN, duvarN]);
      uH.value = golgeD.depthTexture;
      uK.value.set(0, 0, 1 / ND, 0);
      gecis(zeminM, zemin);
    }
    golgeCiz(golgeL, U.uGolgeLM.value, [masaN, duvarN]);
    golgeCiz(golgeD, U.uGolgeDM.value, [masaN, duvarN]);
    for (const k of kos) {
      const h = sakla(hedef(256, k.sat, { minFilter: T.NearestFilter, magFilter: T.NearestFilter }));
      koseBolM.uniforms.uT.value = k.top.texture;
      gecis(koseBolM, h);
      koseVar.set(k.n, h.texture);
      k.top.dispose();
      k.geo.dispose();
    }
    birak(g);
    U.uZemin.value = zemin.texture;
  }

  // ---- Nöron ışığı: olaylar sırayla işlenir, değer kapalı biçimde hesaplanır (kare hızından bağımsız)
  const nokta = new Uint8Array(HAR_EN * HAR_BOY * 2),
    noktaD = sakla(new T.DataTexture(nokta, HAR_EN, HAR_BOY, T.RGFormat, T.UnsignedByteType));
  noktaD.minFilter = T.LinearMipmapLinearFilter;
  noktaD.magFilter = T.LinearFilter;
  noktaD.generateMipmaps = true;
  noktaD.needsUpdate = true;
  U.uNokta.value = noktaD;
  const yeriniBul = CAM_NOKTA.map((c, k) =>
    c.map((n, i) => {
      const y = new Int32Array(n);
      for (let j = 0; j < n; j++) {
        let x, s;
        if (k === 1 && i > 0) {
          const e = Math.floor(j / 192),
            q = j % 192;
          x = (e % 3) * 16 + (q % 16);
          s = Math.floor(e / 3) * 12 + Math.floor(q / 16);
        } else {
          const en = 32;
          x = j % en;
          s = Math.floor(j / en);
        }
        y[j] = 2 * ((k * 32 + s) * HAR_EN + i * 52 + x);
      }
      return y;
    }),
  );
  const EGRI = Float32Array.from({ length: 256 }, (_, i) => Math.pow(i / 255, 2.7)),
    ortE = v => {
      let t = 0;
      for (let j = 0; j < v.length; j++) t += EGRI[v[j]];
      return t / v.length;
    };
  const camlar = CAM_NOKTA.map(c => c.map(n => ({ son: new Uint8Array(n), onc: new Uint8Array(n), an: -1e3, oS: 0, oO: 0 }))),
    kuyruk = [[], [], []],
    sonAn = [-1e3, -1e3, -1e3],
    perdeAn = [-1e3, -1e3, -1e3];
  let noktaDegisti = false;
  function olaylariIsle(t) {
    for (let k = 0; k < 3; k++) {
      for (const o of kuyruk[k])
        while (o.sira < 6 && o.an + o.sira * o.dalga <= t + 1e-6) {
          const i = o.sira++,
            c = camlar[k][i],
            te = o.an + i * o.dalga,
            m = Math.exp(-(te - c.an) / SONME),
            y = yeriniBul[k][i];
          let b = o.bas[i];
          for (let j = 0; j < c.son.length; j++, b++) {
            c.onc[j] = c.son[j] + (c.onc[j] - c.son[j]) * m;
            c.son[j] = o.isik[b];
            nokta[y[j]] = c.onc[j];
            nokta[y[j] + 1] = c.son[j];
          }
          c.oO = ortE(c.onc);
          c.oS = ortE(c.son);
          c.an = te;
          noktaDegisti = true;
          if (i === 5) perdeAn[k] = te + o.dalga;
        }
      while (kuyruk[k].length && kuyruk[k][0].sira >= 6) kuyruk[k].shift();
      for (let i = 0; i < 7; i++) {
        const n = k * 7 + i,
          c = camlar[k][Math.min(i, 5)],
          an = i < 6 ? c.an : perdeAn[k],
          g = Math.max(t - an, 0),
          m = an < 0 && an < -100 ? 0 : Math.exp(-g / SONME),
          v = t < an ? 0 : an < -100 ? 0 : Math.exp(-g / 0.12);
        U.uKar.value[n] = m;
        U.uVuru.value[n] = v;
        const o = c.oS + (c.oO - c.oS) * m;
        U.uJ.value[n] = Math.min(0.42 + o * 13 + v * 0.55, 2.4);
        if (i < 6) U.uParca.value[n + 1] = Math.pow(0.9, i) * (0.92 + o * 4 + v * 0.55);
      }
      U.uParca.value[k * 7] = 1;
    }
    if (noktaDegisti) {
      noktaD.needsUpdate = true;
      noktaDegisti = false;
    }
    for (let k = 0; k < 3; k++) perde[k].guncelle(t);
  }

  // ---- Buzlu camdaki yazı
  const perde = ADLAR.map((ad, k) => {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 758;
    const x = c.getContext('2d', { willReadFrequently: false }),
      d = sakla(new T.CanvasTexture(c));
    d.generateMipmaps = true;
    d.minFilter = T.LinearMipmapLinearFilter;
    d.anisotropy = 8;
    d.flipY = false;
    U['uYazi' + k].value = d;
    const tek = k < 2,
      aile = tek ? 'ObscureMono, "IBM Plex Mono", monospace' : 'ObscureSans, "Instrument Sans", sans-serif',
      KEN = 88,
      sira_ = [];
    let yazili = null,
      ters = { an: 0, a: 0, b: 0 };
    const sar = (m, boy) => {
      x.font = `${tek ? 400 : 500} ${boy}px ${aile}`;
      const en = 1024 - 2 * KEN,
        out = [];
      for (const p of m.split('\n')) {
        let s = '';
        for (const w of p.split(/(?<= )|(?<=[;&?\/])/)) {
          if (x.measureText((s + w).trimEnd()).width <= en) {
            s += w;
            continue;
          }
          if (s) out.push(s);
          s = w;
          while (x.measureText(s.trimEnd()).width > en) {
            let n = s.length - 1;
            while (n > 1 && x.measureText(s.slice(0, n)).width > en) n--;
            out.push(s.slice(0, n));
            s = s.slice(n);
          }
        }
        out.push(s);
      }
      return out;
    };
    function yaz(m) {
      x.fillStyle = '#000';
      x.fillRect(0, 0, 1024, 758);
      x.fillStyle = '#fff';
      x.textBaseline = 'alphabetic';
      let sat, boy, ar, en;
      for (boy of tek ? [80, 62, 49] : [84, 68, 56]) {
        ar = boy * (tek ? 1.36 : 1.28);
        en = Math.floor((758 - 2 * 66) / ar);
        sat = sar(m, boy);
        if (sat.length <= en) break;
      }
      sat = sat.slice(-en);
      let y = 379 - (sat.length * ar) / 2 + boy * 0.8 + (ar - boy) / 2;
      for (const s of sat) {
        x.fillText(s, KEN, y);
        y += ar;
      }
      d.needsUpdate = true;
    }
    yaz('');
    return {
      ekle(m, t, tr) {
        sira_.push({ m, t });
        if (sira_.length > 64) sira_.splice(0, sira_.length - 64);
        if (tr !== ters.b) ters = { an: t, a: this.tersDeger(t), b: tr };
      },
      tersDeger: t => kar(ters.a, ters.b, hareket ? yumusak((t - ters.an) / 0.9) : 1),
      guncelle(t) {
        let s = null;
        while (sira_.length && sira_[0].t <= t + 1e-6) s = sira_.shift();
        if (s && s.m !== yazili) {
          yazili = s.m;
          yaz(s.m);
        }
        U.uTers.value[k] = this.tersDeger(t);
      },
    };
  });

  // ---- Kadraj: her poz bir bakış yönü + sığdırılacak noktalar
  const tz = (k, x, y, z) => V3(0, y, 0).addScaledVector(eksen[k], z).addScaledVector(yan[k], x);
  const TEK = [
    { az: 1, eg: 14, uz: 3.3 },
    { az: 37, eg: 14, uz: 3.3 },
    { az: -1, eg: 14, uz: 3.3 },
  ];
  function pozHesapla(ad, W, H, { x = 0, y = 0, w = 1, h = 1 } = {}, delikYer) {
    const k = ADLAR.indexOf(ad),
      gen = w * W,
      yuk = h * H,
      dar = gen / yuk,
      nok = [];
    let az,
      eg,
      uz,
      mer,
      pay,
      n,
      c,
      A,
      dik = 0;
    if (k >= 0) {
      ({ az, eg, uz } = TEK[k]);
      mer = tz(k, 0, 0.2, 1.02);
      az = rad(az);
      eg = rad(eg);
      pay = [0.045, 0.055, 0.045, 0.05];
      for (const s of [-1, 1]) {
        for (const zz of [CAM_Z[0], CAM_Z[5]]) nok.push(tz(k, s * 0.14, 0.34, zz), tz(k, s * 0.14, 0.05, zz));
        for (const yy of [0.02, 0.39]) nok.push(tz(k, s * 0.186, yy, PERDE_Z));
      }
      n = yan[k].clone();
      c = tz(k, 0, EKSEN_Y, 1);
      A = 0.026;
    } else {
      dik = Math.max(0, Math.min(1, (1.05 - dar) / 0.55));
      az = 0;
      eg = rad(kar(22, 30, dik));
      uz = kar(3.0, 3.7, dik);
      mer = V3(0, 0.12, 0.85);
      pay = [0.035, 0.36, 0.035, 0.045];
      const tas = kar(1, 0.62, dik);
      for (const s of [-1, 1]) {
        nok.push(
          V3(s * 0.955 * tas, 0.39, 1.12),
          V3(s * 0.955 * tas, 0.03, 1.12),
          V3(s * 0.19, 0.02, PERDE_Z + 0.02),
          V3(s * 0.2, EKSEN_Y + 0.05, 0),
        );
      }
      n = V3(0, 1, 0);
      c = V3(0, EKSEN_Y, 0);
      A = 0.01;
    }
    const acik = V3(...[0, 1, 2].map(i => (k < 0 || i === k ? 1 : 0.26))),
      goz = V3(Math.sin(az) * Math.cos(eg), Math.sin(eg), Math.cos(az) * Math.cos(eg))
        .multiplyScalar(uz)
        .add(mer),
      P = { goz, az, eg, n, c, A, acik };
    const { sag, ust, ileri } = yonler(P),
      tan = q => {
        const d = q.clone().sub(goz),
          z = d.dot(ileri);
        return [d.dot(sag) / z, d.dot(ust) / z];
      };
    let [x0, y0, x1, y1] = [1e9, 1e9, -1e9, -1e9];
    for (const q of nok) {
      const [a, b] = tan(q);
      x0 = Math.min(x0, a);
      x1 = Math.max(x1, a);
      y0 = Math.min(y0, b);
      y1 = Math.max(y1, b);
    }
    const [sl, su, sg, al] = pay,
      kx0 = (x + sl * w) * W,
      kx1 = (x + w - sg * w) * W,
      ky0 = (y + su * h) * H,
      ky1 = (y + h - al * h) * H;
    let f = Math.min((kx1 - kx0) / (x1 - x0), (ky1 - ky0) / (y1 - y0)),
      ox = (kx0 + kx1) / 2 - (f * (x0 + x1)) / 2,
      oy = (ky0 + ky1) / 2 + (f * (y0 + y1)) / 2; // ekran = o + f·tan
    if (k < 0 && ky1 - ky0 > f * (y1 - y0)) oy = ky1 + f * y0 - (ky1 - ky0 - f * (y1 - y0)) * kar(0.22, 0.52, dik);
    if (k < 0 && delikYer) {
      const [a, b] = tan(V3(0, EKSEN_Y, 0.004)),
        X = delikYer.x * W,
        Y = delikYer.y * H;
      const f2 = Math.min((ky1 - Y) / Math.max(b - y0, 1e-3), Math.max(X - kx0, kx1 - X) / Math.max(x1 - a, 1e-3));
      f = Math.min(Math.max(f2, f * 0.72), f * 1.35);
      ox = X - f * a;
      oy = Y + f * b;
    }
    P.lf = Math.log(f / H);
    P.kx = (2 * ox) / W - 1;
    P.ky = 1 - (2 * oy) / H;
    return P;
  }
  function yonler(P) {
    const ileri = V3(-Math.sin(P.az) * Math.cos(P.eg), -Math.sin(P.eg), -Math.cos(P.az) * Math.cos(P.eg)),
      sag = V3(Math.cos(P.az), 0, -Math.sin(P.az));
    return { ileri, sag, ust: sag.clone().cross(ileri) };
  }
  const pozKaris = (a, b, t) => {
    const n = a.n.clone(),
      m = b.n.clone();
    if (n.dot(m) < 0) n.negate();
    return {
      goz: a.goz
        .clone()
        .lerp(b.goz, t)
        .add(V3(0, Math.sin(Math.PI * t) * 0.05 * a.goz.distanceTo(b.goz), 0)),
      az: kar(a.az, b.az, t),
      eg: kar(a.eg, b.eg, t),
      n: n.lerp(m, t).normalize(),
      c: a.c.clone().lerp(b.c, t),
      A: kar(a.A, b.A, t),
      acik: a.acik.clone().lerp(b.acik, t),
      lf: kar(a.lf, b.lf, t),
      kx: kar(a.kx, b.kx, t),
      ky: kar(a.ky, b.ky, t),
    };
  };

  let W = 1,
    H = 1,
    oran = 1,
    simdi = 0,
    son = { ad: 'hepsi', ayar: {} },
    gecisP = null,
    kam = null,
    kamAnahtar = '',
    birikim = 0,
    kareNo = 0,
    agir = false;
  const pozAn = t => {
    if (!gecisP) return null;
    const q = gecisP.sure > 0 ? yumusak((t - gecisP.an) / gecisP.sure) : 1;
    return q >= 1 ? gecisP.b : pozKaris(gecisP.a, gecisP.b, q);
  };

  // Dizeyler: mercek kaydırma + istenirse mercek üstünde örnekleme (odak düzlemi eğilebilir)
  const Vm = new T.Matrix4(),
    Pm = new T.Matrix4(),
    PVg = new T.Matrix4(),
    AY = new T.Matrix4().makeScale(1, -1, 1);
  function kameraKur(P, w, h, jx = 0, jy = 0, lx = 0, ly = 0) {
    const { sag, ust, ileri } = yonler(P),
      g = P.goz,
      p11 = 2 * Math.exp(P.lf),
      p00 = (p11 * h) / w;
    Vm.set(sag.x, sag.y, sag.z, -sag.dot(g), ust.x, ust.y, ust.z, -ust.dot(g), -ileri.x, -ileri.y, -ileri.z, ileri.dot(g), 0, 0, 0, 1);
    const nx = P.n.dot(sag),
      ny = P.n.dot(ust),
      nz = P.n.dot(ileri),
      d = P.n.dot(P.c.clone().sub(g)),
      al = nx / d,
      be = ny / d,
      ga = nz / d,
      kx = P.kx + (jx * 2) / w,
      ky = P.ky + (jy * 2) / h;
    Pm.set(
      p00 * (1 + lx * al),
      p00 * lx * be,
      -(p00 * lx * ga + kx),
      -p00 * lx,
      p11 * ly * al,
      p11 * (1 + ly * be),
      -(p11 * ly * ga + ky),
      -p11 * ly,
      0,
      0,
      -(UZAK + YAKIN) / (UZAK - YAKIN),
      (-2 * UZAK * YAKIN) / (UZAK - YAKIN),
      0,
      0,
      -1,
      0,
    );
    PVg.copy(Pm).multiply(Vm);
    U.uOdak.value.set(al / p00, be / p11, ga - (al * P.kx) / p00 - (be * P.ky) / p11, P.A * p00 * 0.5);
    U.uGoz.value.copy(g).addScaledVector(sag, lx).addScaledVector(ust, ly);
    return PVg;
  }
  const ANA = () => {
      U.uPV.value.copy(PVg);
    },
    gozD = V3(0, 0, 0);
  const aynala = f => {
    gozD.copy(U.uGoz.value);
    U.uGoz.value.y *= -1;
    U.uPV.value.copy(AY).multiply(PVg).multiply(AY);
    f();
    U.uGoz.value.copy(gozD);
    ANA();
  };
  function aynaCiz(S) {
    aynala(() => {
      U.uAynada.value = 1;
      U.uBirlesik.value = 1;
      masaN.visible = false;
      R.setRenderTarget(S.ayna);
      R.clear();
      R.render(katiS, kamera);
      masaN.visible = true;
      U.uAynada.value = 0;
    });
    U.uAyna.value = S.ayna.texture;
    U.uAynaD.value = S.ayna.depthTexture;
  }
  function katiCiz(h, birlesik) {
    U.uBirlesik.value = birlesik;
    U.uBoyut.value.set(h.width, h.height);
    R.setRenderTarget(h);
    R.clear();
    R.render(katiS, kamera);
  }
  const uzak = new Float32Array(21),
    dizi = Array.from({ length: 21 }, (_, i) => i);
  function camCiz(h, derinlik) {
    const g = U.uGoz.value;
    for (let n = 0; n < 21; n++) {
      const k = Math.floor(n / 7),
        i = n % 7,
        z = i < 6 ? CAM_Z[i] : PERDE_Z;
      uzak[n] = Math.hypot(eksen[k].x * z - g.x, eksen[k].z * z - g.z);
    }
    dizi.sort((a, b) => uzak[b] - uzak[a]);
    dizi.forEach((n, i) => (sira[i] = n));
    siraO.needsUpdate = true;
    U.uDerinlik.value = derinlik;
    U.uBoyut.value.set(h.width, h.height);
    R.setRenderTarget(h);
    R.render(camS, kamera);
  }
  function ustKatmanlar(S, derinlik, katman) {
    // canlı kısım: her karede
    aynala(() => {
      R.setRenderTarget(S.yansi);
      R.clear();
      const kb = U.uKaba.value;
      U.uKaba.value = 1;
      camCiz(S.yansi, S.ayna.depthTexture);
      U.uKaba.value = kb;
    });
    U.uDerinlik.value = derinlik;
    gecis(huzmeM, S.huzme);
    const b = birlesM.uniforms;
    Object.assign(b.uSabit, { value: katman.sabit });
    b.uCanli.value = katman.canli;
    b.uOnceki.value = katman.once;
    b.uKaris.value.set(katman.kat, katman.karis, katman.tek ? 1 : 0, 0);
    b.uHuzme.value = S.huzme.texture;
    b.uYansi.value = S.yansi.texture;
    b.uYariBoy.value.set(S.huzme.width, S.huzme.height);
    gecis(birlesM, S.hdr);
    camCiz(S.hdr, derinlik);
    U.uDerinlik.value = derinlik;
    U.uBoyut.value.set(S.w, S.h);
    R.setRenderTarget(S.hdr);
    R.render(tozS, kamera);
  }
  function banyo(S, kaynak, cikti, t) {
    // ışıma, ton eğrisi, gren
    const D = S.isima;
    D.forEach((h, i) => {
      kucultM.uniforms.uA.value = i ? D[i - 1].texture : kaynak;
      kucultM.uniforms.uIlk.value = i ? 0 : 1;
      gecis(kucultM, h);
    });
    for (let i = D.length - 1; i > 1; i--) {
      buyutM.uniforms.uA.value = D[i].texture;
      buyutM.uniforms.uKat.value = 0.82;
      gecis(buyutM, D[i - 1]);
    }
    U.uBoyut.value.set(S.w, S.h);
    filmM.uniforms.uA.value = kaynak;
    filmM.uniforms.uIsima.value = D[1].texture;
    filmM.uniforms.uTur.value = hareket ? Math.floor(t * 24) : 0;
    gecis(filmM, cikti);
  }
  const adimN = n => {
    let k = Math.max(1, Math.round(n * 0.618));
    const e = (a, b) => (b ? e(b, a % b) : a);
    while (e(k, n) !== 1) k++;
    return k;
  };
  const dinlen = S => {
    U.uPV.value.copy(PVg);
    katiS.overrideMaterial = derinM;
    R.setRenderTarget(S.derin);
    R.clear();
    R.render(katiS, kamera);
    katiS.overrideMaterial = null;
  };
  const mercek = (i, A, n) => {
    const j = (i * adimN(n)) % n,
      r = Math.sqrt((j + 0.5) / n) * A,
      a = j * 2.399963;
    return [halton(i + 1, 2) - 0.5, halton(i + 1, 3) - 0.5, r * Math.cos(a), r * Math.sin(a)];
  };
  const ornekAyarla = i => U.uOrnek.value.set(halton(i + 1, 11) - 0.5, halton(i + 1, 13) - 0.5, halton(i + 1, 3), 0.002 * halton(i + 1, 2));

  function ciz(t, tamamla) {
    simdi = t;
    olaylariIsle(t);
    U.uZaman.value = hareket ? t : 0;
    kam = pozAn(t) || (gecisP = { a: null, b: pozHesapla(son.ad, W, H, son.ayar.kadraj, son.ayar.delik), an: t, sure: 0 }).b;
    if (!set) set = hedefSeti(W * oran * Q.olcek, H * oran * Q.olcek);
    const S = set,
      anahtar = [kam.goz.x, kam.goz.y, kam.goz.z, kam.az, kam.eg, kam.lf, kam.kx, kam.ky, S.w, S.h].join();
    kam.acik.toArray(U.uAcik.value);
    kameraKur(kam, S.w, S.h);
    U.uPVt.value.copy(PVg).invert();
    ANA();
    if (anahtar !== kamAnahtar) {
      // kamera oynadı: tek örnek + sonradan bulanıklık
      kamAnahtar = anahtar;
      birikim = 0;
      U.uOrnek.value.set(0, 0, 0, 0);
      aynaCiz(S);
      U.uSikis.value = Q.odak ? 1 : 0;
      katiCiz(S.kati, 1);
      U.uSikis.value = 0;
      odakM.uniforms.uRenkT.value = S.kati.texture;
      U.uDerinlik.value = S.kati.depthTexture;
      U.uBoyut.value.set(S.kati.width, S.kati.height);
      if (Q.odak) gecis(odakM, S.once);
    }
    const durdu = tamamla || birikim > 0 || !gecisP || t >= gecisP.an + gecisP.sure;
    if (durdu && !birikim) dinlen(S);
    if (durdu && (tamamla || !agir || ++kareNo % 3 === 0))
      for (let n = tamamla ? Q.hedef : 1; n > 0 && birikim < Q.hedef; n--) {
        // durdu: mercek üstünde örnek biriktir
        const [jx, jy, lx, ly] = mercek(birikim, kam.A, Q.hedef);
        kameraKur(kam, S.w, S.h, jx, jy, lx, ly);
        ANA();
        ornekAyarla(birikim);
        aynaCiz(S);
        katiCiz(S.ornek, 0);
        if (!birikim) {
          R.setRenderTarget(S.birik);
          R.clear();
        }
        ekleM.uniforms.uA.value = S.ornek.textures[0];
        ekleM.uniforms.uB.value = S.ornek.textures[1];
        gecis(ekleM, S.birik);
        birikim++;
        if (birikim === Q.hedef) {
          kameraKur(kam, S.w, S.h);
          U.uDerinlik.value = S.derin.depthTexture;
          const y = yerlesM.uniforms;
          y.uA.value = S.birik.textures[0];
          y.uB.value = S.birik.textures[1];
          y.uKat.value = 1 / birikim;
          gecis(yerlesM, S.son);
        }
      }
    kameraKur(kam, S.w, S.h);
    ANA();
    U.uOrnek.value.set(0, 0, 0, 0);
    const once = Q.odak ? S.once.texture : S.kati.texture,
      tamam = birikim === Q.hedef,
      kaynak = tamam ? S.son : S.birik;
    ustKatmanlar(
      S,
      birikim ? S.derin.depthTexture : S.kati.depthTexture,
      birikim
        ? {
            sabit: kaynak.textures[0],
            canli: kaynak.textures[1],
            once,
            kat: tamam ? 1 : 1 / birikim,
            karis: yumusak(birikim / Math.min(28, Q.hedef)),
          }
        : { sabit: once, canli: once, once, kat: 1, karis: 1, tek: true },
    );
    banyo(S, S.hdr.texture, null, t);
  }

  // ---- Dış arayüz
  let raf = 0,
    tabanSaat = 0,
    kapali = false,
    oncekiZ = 0,
    ortDt = 16;
  const sahne = {
    boyut(en, boy, dpr = 1) {
      if (en < 1 || boy < 1 || kapali) return;
      W = en;
      H = boy;
      oran = dpr;
      R.setPixelRatio(1);
      R.setSize(Math.round(en * dpr), Math.round(boy * dpr), false);
      set?.birak();
      set = null;
      kamAnahtar = '';
      const b = pozHesapla(son.ad, W, H, son.ayar.kadraj, son.ayar.delik);
      gecisP = { a: b, b, an: simdi, sure: 0 };
    },
    // surdur: süren geçiş baştan başlamaz, yalnız varacağı yer değişir
    poz(ad, { sure = 1.6, kadraj, delik, surdur = false } = {}) {
      const a = pozAn(simdi);
      son = { ad, ayar: { kadraj, delik } };
      const b = pozHesapla(ad, W, H, kadraj, delik);
      gecisP = surdur && gecisP ? { ...gecisP, b } : { a: a || b, b, an: simdi, sure: a && hareket ? sure : 0 };
    },
    delik() {
      const P = pozAn(simdi) || pozHesapla(son.ad, W, H, son.ayar.kadraj, son.ayar.delik),
        { sag, ust, ileri } = yonler(P),
        pr = q => {
          const d = q.sub(P.goz),
            z = d.dot(ileri),
            f = Math.exp(P.lf) * H;
          return [((P.kx + 1) / 2) * W + (f * d.dot(sag)) / z, ((1 - P.ky) / 2) * H - (f * d.dot(ust)) / z];
        };
      const m = pr(V3(0, EKSEN_Y, 0.004)),
        k = pr(V3(0, EKSEN_Y, 0.004).addScaledVector(sag, DELIK_R));
      return { x: m[0], y: m[1], r: Math.hypot(k[0] - m[0], k[1] - m[1]) };
    },
    yak(ad, isik, { dalga = 45, an = simdi } = {}) {
      const k = ADLAR.indexOf(ad);
      if (k < 0) return;
      const bas = [];
      CAM_NOKTA[k].reduce((t, n, i) => ((bas[i] = t), t + n), 0);
      kuyruk[k].push({ an, dalga: hareket ? dalga / 1000 : 0, isik: isik.slice(), bas, sira: 0 });
      sonAn[k] = an + (hareket ? (dalga / 1000) * 6 : 0);
    },
    yazi(ad, metin, { ters = 0, an = simdi } = {}) {
      const k = ADLAR.indexOf(ad);
      if (k < 0) return;
      perde[k].ekle(String(metin), Math.max(an, sonAn[k] > an && sonAn[k] - an < 0.6 ? sonAn[k] : an), ters);
    },
    kare(saniye) {
      if (!kapali) ciz(saniye, !gecisP || saniye >= gecisP.an + gecisP.sure);
    },
    baslat() {
      if (raf || kapali) return;
      tabanSaat = performance.now() - simdi * 1000;
      const don = z => {
        raf = requestAnimationFrame(don);
        if (oncekiZ) {
          ortDt += (Math.min(z - oncekiZ, 100) - ortDt) * 0.1;
          agir = ortDt > (agir ? 18 : 22);
        }
        oncekiZ = z;
        ciz(Math.max((z - tabanSaat) / 1000, simdi), false);
      };
      raf = requestAnimationFrame(don);
    },
    durdur() {
      cancelAnimationFrame(raf);
      raf = 0;
      oncekiZ = 0;
    },
    async fotograf({ en, boy, ornek = 64, saniye = simdi }) {
      const eski = { W, H };
      olaylariIsle(saniye);
      U.uZaman.value = hareket ? saniye : 0;
      const S = hedefSeti(en, boy, true),
        P = pozHesapla(son.ad, en, boy, son.ayar.kadraj, son.ayar.delik),
        cik = hedef(en, boy, { type: T.UnsignedByteType });
      P.acik.toArray(U.uAcik.value);
      R.setRenderTarget(S.birik);
      R.clear();
      for (let i = 0; i < ornek; i++) {
        const [jx, jy, lx, ly] = mercek(i, P.A, ornek);
        kameraKur(P, en, boy, jx, jy, lx, ly);
        U.uOdak.value.w = 0;
        U.uPVt.value.copy(PVg).invert();
        ANA();
        ornekAyarla(i);
        aynaCiz(S);
        katiCiz(S.kati, 1);
        ustKatmanlar(S, S.kati.depthTexture, { sabit: S.kati.texture, canli: S.kati.texture, once: S.kati.texture, kat: 1, karis: 1, tek: true });
        ekleM.uniforms.uA.value = S.hdr.texture;
        ekleM.uniforms.uB.value = S.hdr.texture;
        ekleM.uniforms.uKat.value = 1 / ornek;
        gecis(ekleM, S.birik);
        ekleM.uniforms.uKat.value = 1;
      }
      U.uOrnek.value.set(0, 0, 0, 0);
      kopyaM.uniforms.uA.value = S.birik.texture;
      gecis(kopyaM, S.hdr);
      banyo(S, S.hdr.texture, cik, saniye);
      const b = new Uint8Array(en * boy * 4);
      R.readRenderTargetPixels(cik, 0, 0, en, boy, b);
      S.birak();
      cik.dispose();
      W = eski.W;
      H = eski.H;
      kamAnahtar = '';
      const c = document.createElement('canvas');
      c.width = en;
      c.height = boy;
      const x = c.getContext('2d'),
        v = x.createImageData(en, boy);
      for (let y = 0; y < boy; y++) v.data.set(b.subarray((boy - 1 - y) * en * 4, (boy - y) * en * 4), y * en * 4);
      for (let i = 3; i < v.data.length; i += 4) v.data[i] = 255;
      x.putImageData(v, 0, 0);
      return new Promise(r => c.toBlob(r, 'image/png'));
    },
    kapat() {
      if (kapali) return;
      sahne.durdur();
      kapali = true;
      set?.birak();
      set = null;
      for (const x of cop) x.isWebGLRenderTarget ? birak(x) : x.dispose?.();
      for (const n of [masaN, duvarN, camN, tozN, tam]) n.geometry.dispose();
      R.setRenderTarget(null);
      R.dispose();
      R.forceContextLoss();
    },
  };
  sahne.poz('hepsi', { sure: 0 });
  return sahne;
}

// Duvar dibi süpürgeliği ve sahneye ölçek veren birkaç atölye eşyası
function dekorKur() {
  const a = new Yapi(),
    p = new Yapi();
  a.kutu(0, 0.02, 0.011, 18, 0.04, 0.022, 0.004, { damar: 0, bol: [40, 1, 1] });
  a.kutu(0, 0.045, 0.007, 18, 0.01, 0.014, 0.003, { damar: 0, bol: [40, 1, 1] });
  const sise = (x, z, r, h) => {
    // kahverengi ecza şişesi, cam tıpa, kâğıt etiket
    const g = [
      [0, 0],
      [r * 0.9, 0, 6],
      [r, r * 0.1, 'p'],
      [r, h * 0.16, 6],
      [r * 1.004, h * 0.16, 7],
      [r * 1.004, h * 0.52, 7],
      [r, h * 0.52, 6],
      [r, h * 0.62, 6],
    ];
    for (let i = 1; i <= 7; i++) {
      const q = ((i / 7) * Math.PI) / 2;
      g.push([r * (0.36 + 0.64 * Math.cos(q)), h * (0.62 + 0.16 * Math.sin(q)), 6]);
    }
    g.push(
      [r * 0.36, h * 0.88, 6],
      [r * 0.46, h * 0.895, 6],
      [r * 0.46, h * 0.915, 6],
      [r * 0.3, h * 0.92, 6],
      [r * 0.3, h * 0.94, 6],
      [r * 0.44, h * 0.965, 6],
      [r * 0.4, h * 0.995, 6],
      [0, h, 6],
    );
    p.torna(x, 0, z, g, { dilim: 40 });
  };
  sise(-1.02, 0.115, 0.04, 0.2);
  sise(-1.135, 0.15, 0.034, 0.165);
  sise(-1.225, 0.105, 0.046, 0.235);
  sise(1.15, 0.115, 0.04, 0.2);
  sise(1.275, 0.135, 0.046, 0.235);
  sise(1.4, 0.11, 0.034, 0.165);
  return { ahsap: a.bitir(), pirinc: p.bitir() };
}

// Kazınmış yazılar: 18 etiket (3 sütun × 6 satır) ve cetvel rakamları
function etiketDokusu() {
  const c = document.createElement('canvas');
  c.width = 1536;
  c.height = 1024;
  const x = c.getContext('2d');
  x.fillStyle = '#000';
  x.fillRect(0, 0, 1536, 1024);
  x.fillStyle = '#fff';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  const gh = (1024 * 0.8) / 6;
  ADLAR.forEach((ad, k) => {
    for (let i = 0; i < 6; i++) {
      x.save();
      x.translate((k + 0.5) * 512, (i + 0.5) * gh);
      x.scale(1, (gh / 512) * 7.52);
      x.font = '600 38px ObscureSans, "Instrument Sans", sans-serif';
      x.letterSpacing = '5px';
      x.fillText(`${ad.toUpperCase()}  ${i + 1}/6`, 2, 2);
      x.restore();
    }
  });
  for (let i = 0; i < 10; i++) {
    x.save();
    x.translate((i + 0.5) * 153.6, 1024 * 0.9);
    x.font = '500 92px ObscureSans, "Instrument Sans", sans-serif';
    x.fillText(String(i * 10), 0, 6);
    x.restore();
  }
  const d = new T.CanvasTexture(c);
  d.flipY = false;
  d.anisotropy = 8;
  d.generateMipmaps = true;
  d.minFilter = T.LinearMipmapLinearFilter;
  return d;
}
