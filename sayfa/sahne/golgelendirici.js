// Gölgelendiriciler (GLSL ES 3.00). Ortak parçalar yukarıda, geçişler aşağıda.
import { EKSEN_Y, CAM, PERDE, CAM_Z, PERDE_Z, DELIK_R } from './geometri.js';

const s = x => { const t = String(x); return /[.e]/.test(t) ? t : t + '.0'; };

export const ORTAK = /* glsl */`
#define PI 3.14159265
const float EY = ${s(EKSEN_Y)}, CX = ${s(CAM.en / 2)}, CY = ${s(CAM.boy / 2)}, PX = ${s(PERDE.en / 2)}, PY = ${s(PERDE.boy / 2)};
const float CZ0 = ${s(CAM_Z[0])}, CZA = ${s(CAM_Z[1] - CAM_Z[0])}, PZ = ${s(PERDE_Z)}, DR = ${s(DELIK_R)};
const float YAYIL = 0.190;                                  // ışık konisinin tan(yarım açı) değeri
float yerZ(float i) { return i > 5.5 ? PZ : CZ0 + CZA * i; }
float parlak(vec3 c) { return dot(c, vec3(.2126, .7152, .0722)); }
float karma(vec2 p) { p = fract(p * vec2(443.897, 441.423)); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x); }
float serpme(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
vec2 kuresel(vec3 d) { return vec2(atan(d.x, -d.z) / (2. * PI) + .5, acos(clamp(d.y, -1., 1.)) / PI); }
`;

const TEZGAH = /* glsl */`
uniform vec3 uRenk[3], uEksen[3], uYan[3];
uniform float uAcik[3];                                     // her tezgâhın ışık payı (öteki tezgâhlar kısılır)
uniform float uJ[21];                                       // her cam ve buzlu camın anlık ışığı (dinlenmede ~1)
// Noktanın yakınındaki camların anlık ışığı: dalga ahşapta ve pirinçte de ilerler
float dalgaOrani(vec3 P) {
  float t = 0., w = 1e-5;
  for (int k = 0; k < 3; k++) {
    float u = dot(P, uYan[k]), z = dot(P, uEksen[k]), wk = exp(-u * u * 38.);
    if (z < 0. || wk < 1e-6) continue;
    int o = int(clamp(floor((z - CZ0) / CZA + .5), 1., 4.)); for (int i = -1; i < 3; i++) { int n = i > 1 ? 6 : o + i; float d = (z - yerZ(float(n))) * 9., q = wk * exp(-d * d); t += q * uJ[k * 7 + n]; w += q; }
  }
  return t / w;
}
`;

const ISIK = /* glsl */`
uniform vec3 uGoz, uLamba, uLambaRenk, uLambaYon, uDelikRenk;
float siper(vec3 L) { float c = dot(-L, uLambaYon); return mix(.02, 1., smoothstep(.80, .985, c)); }   // siperli lamba: huzmesi masaya dönük, kenarı yumuşak
uniform float uBirlesik; uniform vec4 uOrnek;               // örnek başına titreme (dinlenme karesi)
uniform sampler2D uOda;
uniform highp sampler2DShadow uGolgeL, uGolgeD;
uniform mat4 uGolgeLM, uGolgeDM;
vec3 fresnel(vec3 f0, float c) { return f0 + (1. - f0) * pow(1. - c, 5.); }
float ggx(float nh, float a) { float d = nh * nh * (a * a - 1.) + 1.; return a * a / (PI * d * d); }
float gorunum(float nl, float nv, float a) { float k = a * .5; return .25 / ((nl * (1. - k) + k) * (nv * (1. - k) + k)); }
vec3 zarf(vec3 f0, float r, float nv) {                     // ortam yansımasının yaklaşık bütünleşimi
  vec4 q = r * vec4(-1., -.0275, -.572, .022) + vec4(1., .0425, 1.04, -.04);
  float a = min(q.x * q.x, exp2(-9.28 * nv)) * q.x + q.y; vec2 ab = vec2(-1.04, 1.04) * a + q.zw; return f0 * ab.x + ab.y;
}
vec3 oda(vec3 d, float ruf) { return textureLod(uOda, kuresel(d), ruf * 5.5).rgb; }
vec3 ortam(vec3 n) {                                        // düzgün, gölgesiz ortam ışınımı
  float y = .5 + .5 * n.y;
  vec3 c = mix(vec3(.026, .017, .010), vec3(.034, .031, .030), y);
  c += vec3(.060, .042, .026) * max(dot(n, normalize(vec3(-.80, .45, .35))) * .6 + .4, 0.);
  c += vec3(.052, .042, .031) * max(n.z * .8 + n.x * .35, 0.);                 // odanın önünden dönen zayıf dolgu
  c += vec3(.010, .014, .022) * max(dot(n, normalize(vec3(.6, .35, .75))), 0.);
  return c;
}
float golge(highp sampler2DShadow h, mat4 M, vec3 P, float r, float tur) {
  vec4 q = M * vec4(P, 1.); vec3 c = q.xyz / q.w * .5 + .5; if (c.x < 0. || c.x > 1. || c.y < 0. || c.y > 1.) return 1.;
  float t = 0., n = uBirlesik > .5 ? 9. : 4.;                 // örnek birikirken dört yeter
  for (int i = 0; i < 9; i++) { if (float(i) >= n) break; float a = float(i) * 2.39996 + tur * 6.2832, m = sqrt((float(i) + .5) / n) * r; t += texture(h, vec3(c.xy + vec2(cos(a), sin(a)) * m, c.z)); }
  return t / n;
}
`;

// ---- Katı yüzeyler ----------------------------------------------------------------
export const KATI_V = ORTAK + /* glsl */`
uniform mat4 uPV; uniform highp sampler2D uKose; uniform float uKoseVar;
in vec4 bilgi;
out vec3 vD, vN, vY, vNy; out vec2 vU; out vec4 vB; out float vAo; flat out float vK;
void main() {
  #ifdef USE_INSTANCING
  mat4 M = instanceMatrix;
  #else
  mat4 M = modelMatrix;
  #endif
  vec4 w = M * vec4(position, 1.);
  vD = w.xyz; vN = mat3(M) * normal; vY = position; vNy = normal; vU = uv; vB = bilgi; vK = float(gl_InstanceID);
  vAo = uKoseVar > .5 ? texelFetch(uKose, ivec2(gl_VertexID % 256, gl_VertexID / 256), 0).r : 1.;
  gl_Position = uPV * w;
}`;

export const KATI_F = ORTAK + TEZGAH + ISIK + /* glsl */`
layout(location = 0) out vec4 cSabit;                       // durağan ışık; a: masanın yansıtma payı
layout(location = 1) out vec4 cCanli;                       // camlardan gelen ışık (oran 1 iken)
in vec3 vD, vN, vY, vNy; in vec2 vU; in vec4 vB; in float vAo; flat in float vK;
uniform highp sampler2D uAynaD; uniform vec2 uYZ;
uniform sampler2D uAhsap, uAhsapK, uSivaK, uPirinc, uEtiket, uAyna, uZemin, uYay;
uniform vec2 uBoyut; uniform float uAynada, uSikis;

mat3 teget(vec3 N, vec3 p, vec2 uv) {
  vec3 dp1 = dFdx(p), dp2 = dFdy(p); vec2 d1 = dFdx(uv), d2 = dFdy(uv);
  vec3 a = cross(dp2, N), b = cross(N, dp1), T = a * d1.x + b * d2.x, B = a * d1.y + b * d2.y;
  float m = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-20)); return mat3(T * m, B * m, N);
}
// Bir yüzey noktasına bütün ışıklar
void aydinlat(vec3 P, vec3 N, vec3 V, vec3 alb, vec3 f0, float ruf, float ao, float lambaG, float delikG, out vec3 sabit, out vec3 canli) {
  float nv = clamp(abs(dot(N, V)), .02, 1.), a = max(ruf * ruf, .003);
  vec3 R = reflect(-V, N);
  sabit = alb * ortam(N) * ao;
  vec3 Ro = normalize(R + (P - vec3(0., .20, .95)) * vec3(.55, 1.7, .35));
  sabit += oda(Ro, ruf) * zarf(f0, ruf, nv) * mix(1., clamp(ao * 1.5 - .15, 0., 1.), .85);
  // lamba: küçük alan ışığı
  { vec3 L = uLamba - P; float d2 = dot(L, L), d = sqrt(d2); L /= d; float nl = dot(N, L);
    lambaG *= siper(L);
    if (nl > 0. && lambaG > 0.) { vec3 H = normalize(L + V); float a2 = min(a + .075 / d, 1.), nh = max(dot(N, H), 0.);
      vec3 F = fresnel(f0, max(dot(V, H), 0.));
      sabit += uLambaRenk / d2 * nl * lambaG * (alb / PI + F * ggx(nh, a2) * gorunum(nl, nv, a) * (a / a2)); } }
  // delikten gelen üç koni
  vec3 dl = P - vec3(0., EY, 0.); float rd2 = dot(dl, dl); vec3 ld = dl / sqrt(rd2); canli = vec3(0.);
  int yakin = 0; float en = -1.; for (int k = 0; k < 3; k++) { float c = dot(ld, uEksen[k]); if (c > en) { en = c; yakin = k; } }
  vec3 renk = uRenk[yakin];
  { float tn = sqrt(max(1. - en * en, 0.)) / max(en, .01), m = smoothstep(YAYIL * 1.04, YAYIL * .90, tn), nl = dot(N, -ld);
    if (m > 0. && nl > 0. && delikG > 0.) { vec3 H = normalize(V - ld); float nh = max(dot(N, H), 0.);
      sabit += uAcik[yakin] * mix(renk, uDelikRenk, .15) * 1.5 / (rd2 + .05) * m * nl * delikG * (alb / PI + fresnel(f0, max(dot(V, H), 0.)) * min(ggx(nh, min(a + .03, 1.)) * gorunum(nl, nv, a), 3.)); } }
  // yanan camların çevreye verdiği ışık
#if MALZEME == 2
  vec3 yy = texture(uYay, vec2(P.x / 3.6 + .5, P.z / 2.25)).rgb; canli = alb * 1.5 * (uAcik[0] * yy.r * uRenk[0] + uAcik[1] * yy.g * uRenk[1] + uAcik[2] * yy.b * uRenk[2]);
  canli *= mix(ao, 1., .3);
#else
  vec3 E = uEksen[yakin], Y = uYan[yakin], p = vec3(dot(P, Y), P.y - EY, dot(P, E)), n = vec3(dot(N, Y), N.y, dot(N, E)), r = vec3(dot(R, Y), R.y, dot(R, E));
  float yay = 0., ysm = 0.;
  for (int i = 0; i < 7; i++) {
    float z = yerZ(float(i)); vec2 h = i == 6 ? vec2(PX, PY) * .8 : vec2(CX, CY) * .8; float g = i == 6 ? .55 : 1.;
    vec3 q = vec3(clamp(p.xy, -h, h), z) - p; float d2 = dot(q, q) + .0006, d = sqrt(d2);
    vec3 qm = vec3(clamp(p.xy, -h, h) * .5, z) - p; float dm = length(qm);
    float alan = 4. * h.x * h.y, cy = abs(q.z) / d * .85 + .15;
    yay += g * max(dot(n, mix(q / d, qm / dm, .5)) * .85 + .15, 0.) * cy * alan / (PI * d2 + alan * 1.6);
    float t = (z - p.z) / (abs(r.z) < 1e-3 ? 1e-3 : r.z);
    if (t > 0.) { vec2 k = abs(p.xy + r.xy * t) - h; float yum = .008 + ruf * t * .9; vec2 e = smoothstep(yum, -yum, k); ysm += g * e.x * e.y * .5 / (1. + ruf * ruf * t * t * 90.); }
  }
  canli = uAcik[yakin] * renk * (alb * yay * 1.5 + zarf(f0, ruf, nv) * ysm * 1.15) * mix(ao, 1., .3);
#endif
}
vec3 cevizRengi(vec3 c, float ton) {                        // cilalanmış, yaşlı ceviz
  float l = parlak(c); l = pow(clamp(l * 2.05, 0., 1.6), 1.75);
  return mix(vec3(.0200, .0108, .0062), vec3(.150, .083, .045), clamp(l * .85, 0., 1.35)) * ton;
}
void main() {
  vec3 P = vD, V = normalize(uGoz - P), N = normalize(vN), alb, f0, sabit, canli; float ruf, ao = vAo, pay = 0.;
  float tur = serpme(gl_FragCoord.xy) + uOrnek.z;
#if MALZEME == 0
  // ahşap parça
  vec2 u = vU * vec2(1.35, 1.35) + vec2(vK * .37, vK * .23 + vB.z * .13);
  vec3 c = texture(uAhsap, u).rgb; vec4 kb = texture(uAhsapK, u);
  mat3 T = teget(N, P, vU); N = normalize(N + (T[0] * (kb.x - .5) + T[1] * (kb.y - .5)) * .55);
  alb = cevizRengi(c, .92); ruf = mix(.36, .56, kb.z); f0 = vec3(.045);
  alb *= mix(1., 1.35, vB.x); ruf -= vB.x * .08;
#elif MALZEME == 1
  // pirinç
  vec3 an = abs(vNy); vec2 u = an.x > an.y && an.x > an.z ? vY.zy : an.y > an.z ? vY.xz : vY.xy;
  u += vK * vec2(.31, .17); float kir = texture(uPirinc, u * 3.1).r, bulut = texture(uPirinc, u * .9 + .4).r;
  float eski = smoothstep(.15, .75, bulut * .7 + kir * .5 + (1. - ao) * .55);
  f0 = mix(vec3(.88, .62, .315), vec3(.46, .295, .145), eski * .72); ruf = mix(.23, .47, eski) + kir * .10; alb = vec3(.012, .007, .003) * eski;
  float ks = vB.x; ruf = mix(ruf, .19, ks * .8); f0 = mix(f0, vec3(.93, .72, .38), ks * .75);
  N = normalize(N + (vec3(kir, texture(uPirinc, u * 3.1 + .37).r, bulut) - vec3(.35)) * .07);
  int ds = int(vB.y + .5); float koyu = 0.;
  if (ds == 1) {                                            // tırtıl
    mat3 T = teget(N, P, vU); vec2 q = vec2(vU.x + vU.y, vU.x - vU.y) / .00135, f = fract(q) - .5, w = fwidth(q);
    float g = 1. - smoothstep(.25, .9, max(w.x, w.y)); vec2 e = clamp(f * 2.4, -1., 1.) * .62 * g;
    N = normalize(N + T[0] * (e.x + e.y) * .7 + T[1] * (e.x - e.y) * .7); ruf = mix(.52, .27, g); koyu = g * smoothstep(.33, .5, max(abs(f.x), abs(f.y))) * .6;
  } else if (ds == 2) {                                     // torna izi
    float w = fwidth(vU.y) / .00055, d = sin(vU.y / .00055 * 6.2832) * (1. - smoothstep(.2, .6, w)); mat3 T = teget(N, P, vU); N = normalize(N + T[1] * d * .10); ruf = max(ruf, .30);
  } else if (ds == 3) {                                     // cetvel
    float mm = vU.y * 1000., w = fwidth(mm), x = vU.x; float b1 = abs(fract(mm + .5) - .5), b5 = abs(fract(mm / 5. + .5) - .5) * 5., b10 = abs(fract(mm / 10. + .5) - .5) * 10.;
    float q = max(max(smoothstep(.12 + w, .12, b1) * step(x, .26) * clamp(1.2 - w, 0., 1.), smoothstep(.13 + w, .13, b5) * step(x, .38)), smoothstep(.15 + w, .15, b10) * step(x, .50));
    float on = floor(vU.y * 10. + .5); vec2 r = vec2((vU.y * 10. - on) * 100. / 15. + .5, 1. - (x - .50) / .46);
    if (r.x > 0. && r.x < 1. && r.y > 0. && r.y < 1.) q = max(q, texture(uEtiket, vec2((1. - r.y + mod(on, 10.)) / 10., .80 + .20 * r.x)).r);
    koyu = q * .92; ruf = max(ruf, .34);
  } else if (ds == 4) {                                     // etiket
    vec2 r = vU; float sat = vB.z, m = texture(uEtiket, vec2((vK + r.x) / 3., (sat + 1. - r.y) / 6. * .80), -.7).r; koyu = m * .94; ruf = mix(max(ruf, .33), .7, m);
  } else if (ds == 5) {                                     // vida yarığı
    float c = cos(vB.z), g = sin(vB.z), d = abs(vU.x * c + vU.y * g), w = fwidth(d); koyu = smoothstep(.13 + w, .13, d) * .93; ruf = .30;
  }
  else if (ds == 6) { f0 = vec3(.045); alb = vec3(.030, .010, .003); ruf = .07 + kir * .10; }   // kahverengi şişe camı
  else if (ds == 7) { f0 = vec3(.04); alb = vec3(.34, .29, .20) * (.7 + .5 * bulut); ruf = .7; }      // kâğıt etiket
  f0 *= 1. - koyu; alb *= 1. - koyu; ao *= 1. - koyu * .4;
#elif MALZEME == 2
  // masa: ceviz tahtalar
  float tahta = floor((P.z + .07) / .235), ic = fract((P.z + .07) / .235); vec2 u = vec2(P.x * .92 + karma(vec2(tahta, 3.)) * 7., P.z * .92 + karma(vec2(tahta, 9.)) * 3.);
  vec3 c = texture(uAhsap, u).rgb; vec4 kb = texture(uAhsapK, u); float w = fwidth(P.z) / .235, ar = min(ic, 1. - ic) * .235;
  float iz = texture(uPirinc, P.xz * .8).r;
  N = normalize(vec3((kb.x - .5) * .12, 1., (kb.y - .5) * .15 + (ic < .5 ? -1. : 1.) * smoothstep(.0028, .0, ar) * .25 * (1. - smoothstep(.002, .02, w))));
  alb = cevizRengi(c, 1.10 + .35 * karma(vec2(tahta, 5.))) * mix(.16, 1., smoothstep(.0006, .0026 + w * .15, ar));
  { float tz = texture(uPirinc, P.zx * vec2(1.9, .5) + .2).r, ince = texture(uAhsap, u * vec2(3.1, 2.7) + .4).g; alb *= .78 + .30 * tz + (ince - .45) * .9; iz = mix(iz, tz, .4); }
  ruf = mix(.30, .50, kb.z * .6 + iz * .5); f0 = vec3(.04);
  vec4 zm = texture(uZemin, vec2(P.x / 3.6 + .5, P.z / 2.25)); ao = zm.g;
#else
  // sıva duvar
  vec2 u = P.xy / 1.9 + vec2(.13, .41); vec4 kb = texture(uSivaK, u), kb2 = texture(uSivaK, u.yx * 2.3 + .3);
  N = normalize(vec3((kb.xy - .5) * .34 + (kb2.yx - .5) * .10, 1.));
  float lk = texture(uSivaK, P.xy / 2.3 + .2).a;
  alb = mix(vec3(.116, .102, .086), vec3(.255, .226, .190), lk * .75 + kb.z * .25); ruf = .85; f0 = vec3(.03);
  ao = mix(.35, 1., smoothstep(0., .22, P.y)) * mix(.72, 1., kb.z) * mix(1., .30, smoothstep(.35, 1.25, P.y));
#endif
#if MALZEME == 2
  float lg = zm.r, dg = zm.b;
#else
  float lg = golge(uGolgeL, uGolgeLM, P + vN * .0035 + normalize(uLamba - P) * .0045, .0014 + uOrnek.w, tur), dg = golge(uGolgeD, uGolgeDM, P + vN * .0025 - normalize(P - vec3(0., EY, 0.)) * .003, .0012, tur);
#endif
  { vec3 du = dFdx(N), dv = dFdy(N); float a2 = ruf * ruf; a2 = sqrt(a2 * a2 + min(.5 * (dot(du, du) + dot(dv, dv)), .16)); ruf = sqrt(a2); }   // ince pahlarda parıltı titremesin
  aydinlat(P, N, V, alb, f0, ruf, ao, lg, dg, sabit, canli);
#if MALZEME == 1
  { vec2 b = P.xy - vec2(0., EY); float d = length(b); if (P.z < .02 && d < .05) { vec3 L = vec3(-b, .010 - P.z + .004) ; float l2 = dot(L, L); sabit += f0 * vec3(1., .82, .58) * (.00034 / (l2 + .00005) * (max(dot(N, normalize(L)), 0.) + .10)); } }
#endif
#if MALZEME == 2
  { // düzlemsel yansıma: cilalı ama aşınmış yüzey
    float nv = clamp(V.y, .02, 1.); vec3 F = fresnel(vec3(.04), nv) * mix(1., .30, ruf) * .75; pay = F.x;
    vec2 e = gl_FragCoord.xy / uBoyut; e.y = 1. - e.y; float zm0 = 1. / gl_FragCoord.w, za = texture(uAynaD, e).r * 2. - 1.; za = 2. * uYZ.x * uYZ.y / (uYZ.y + uYZ.x - za * (uYZ.y - uYZ.x));
    float yol = clamp(za - zm0, .02, 1.6) / zm0, sac = yol * (.10 + .20 * ruf);                       // sekme yolu uzadıkça yansıma dağılır
    e += N.xz * vec2(.6, -.9) * yol * .25 + uOrnek.xy * vec2(.35, 1.) * sac * .55; float boy = float(textureSize(uAyna, 0).y), lod = log2(max(sac * boy * .22, 1.));
    vec3 y = vec3(0.); for (int i = -2; i <= 2; i++) { float t = float(i) * .45; y += min(textureLod(uAyna, e + vec2(0., t * sac * .42), lod).rgb, vec3(4.)) * exp(-t * t * 1.5); } y /= 3.0;
    sabit += y * F; }
#elif MALZEME == 3
  { // bilezikten saçılan ışık sıvayı yalar
    vec3 L = vec3(0., EY, .020) - P; float d2 = dot(L, L); L /= sqrt(d2);
    float rd = length(P.xy - vec2(0., EY)), an = atan(P.y - EY, P.x) / 6.2832;
    float isn = textureLod(uPirinc, vec2(an * 2., .13), 3.).r * .65 + textureLod(uPirinc, vec2(an * 5., .61), 2.).r * .5; isn = mix(1., smoothstep(.22, .62, isn) * 1.9 + .25, smoothstep(.05, .16, rd));
    sabit += alb * vec3(1., .80, .56) * isn * .030 / (d2 + .003) * max(dot(N, L) + .02, 0.);
    sabit += vec3(1., .84, .62) * 30. * smoothstep(DR * 1.02, DR * .85, rd); }
#endif
  if (uAynada > .5) pay = 0.;
#if MALZEME < 2
  sabit *= 1. - .62 * uSikis * vB.x * smoothstep(.5, 1.4, length(fwidth(P)) / .0011);       // hareket hâlinde pikselden ince pah noktalanmasın
#endif
  if (uBirlesik > .5) { sabit += canli * dalgaOrani(P); cSabit = vec4(sabit / (1. + uSikis * parlak(sabit)), pay); cCanli = vec4(0.); }   // sıkıştırma: parlak pahlar çoklu örneklemede basamak yapmasın, odak geçişi geri açar
  else { cSabit = vec4(sabit, pay); cCanli = vec4(canli, 1.); }
}`;

export const DERINLIK_F = /* glsl */`void main() {}`;
export const TAM_V = /* glsl */`out vec2 vUv; void main() { vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }`;

// ---- Hazırlık geçişleri -------------------------------------------------------------
export const KABARTMA_F = /* glsl */`
in vec2 vUv; out vec4 c; uniform sampler2D uKaynak, uEk; uniform float uGuc, uRenkli;
float h(vec2 u) { vec4 t = textureLod(uKaynak, u, 0.); return uRenkli > .5 ? dot(t.rgb, vec3(.3, .55, .15)) : t.r; }
void main() { vec2 p = 1. / vec2(textureSize(uKaynak, 0)); float x = 0., y = 0.;
  for (int i = -1; i <= 1; i++) { float w = i == 0 ? 2. : 1.; x += w * (h(vUv + p * vec2(-1.5, float(i))) - h(vUv + p * vec2(1.5, float(i)))); y += w * (h(vUv + p * vec2(float(i), -1.5)) - h(vUv + p * vec2(float(i), 1.5))); }
  c = vec4(vec2(x, y) * uGuc + .5, h(vUv), texture(uEk, vUv).r); }`;

// Odanın yansıma haritası: metal ve cam bunu görür
export const ODA_F = ORTAK + /* glsl */`
in vec2 vUv; out vec4 c; uniform vec3 uRenk[3], uEksen[3];
float kutu(vec2 p, vec2 m, vec2 h, float y) { vec2 d = abs(p - m) - h; return smoothstep(y, -y, max(d.x, d.y)); }
void main() {
  float a = (vUv.x - .5) * 2. * PI, t = vUv.y * PI; vec3 d = vec3(sin(a) * sin(t), cos(t), -cos(a) * sin(t));
  float y = d.y; vec3 k = mix(vec3(.018, .012, .008), vec3(.030, .023, .017), smoothstep(-.1, .9, y));
  vec3 lamba = normalize(vec3(-.86, .30, .22));
  k += vec3(.62, .37, .17) * exp(-(1. - dot(d, lamba)) * 9.) * .55;                 // lambanın aydınlattığı duvar
  k += vec3(1.5, .92, .44) * exp(-(1. - dot(d, lamba)) * 160.) * 2.2;
  float ufuk = smoothstep(.02, -.05, y); k = mix(k, vec3(.040, .021, .010) * (1. + 2.2 * max(-d.x, 0.)), ufuk * .9);   // ceviz masa
  if (d.z > .05) { vec2 q = d.xy / d.z; vec2 m = vec2(.95, .80);                      // arkadaki gece penceresi
    float p = kutu(q, m, vec2(.30, .46), .02) * (1. - kutu(q, m, vec2(.012, .5), .006)) * (1. - kutu(q, m + vec2(0., .14), vec2(.4, .012), .006)) * (1. - kutu(q, m - vec2(0., .17), vec2(.4, .012), .006));
    k += vec3(.42, .52, .66) * p * 1.5;
    k += vec3(.85, .60, .34) * kutu(q, vec2(-1.35, .45), vec2(.16, .80), .05) * 1.3; }     // aralık kapı
  k += vec3(.34, .22, .11) * exp(-pow((y - .62) * 7., 2.)) * smoothstep(-.4, 1., -d.x) * .5;  // tavan kirişi
  c = vec4(k, 1.); }`;

// Masaya düşen gölgeler: gölge haritalarını yüzey uzayında biriktirir (r lamba, g ortam, b delik)
export const ZEMIN_F = /* glsl */`
in vec2 vUv; out vec4 c; uniform highp sampler2DShadow uH; uniform mat4 uHM; uniform vec4 uKat;
void main() { vec3 P = vec3((vUv.x - .5) * 3.6, .0015, vUv.y * 2.25); vec4 q = uHM * vec4(P, 1.); vec3 s = q.xyz / q.w * .5 + .5;
  float g = s.x < 0. || s.x > 1. || s.y < 0. || s.y > 1. ? 1. : texture(uH, s); c = uKat * g; }`;
// Yanan camların masaya düşen ışığı: her kanal bir tezgâh, kurulumda bir kez pişer
export const YAY_F = ORTAK + /* glsl */`in vec2 vUv; out vec4 c; uniform vec3 uEksen[3], uYan[3];
void main() { vec3 P = vec3((vUv.x - .5) * 3.6, 0., vUv.y * 2.25), t = vec3(0.);
  for (int k = 0; k < 3; k++) { vec3 p = vec3(dot(P, uYan[k]), P.y - EY, dot(P, uEksen[k])); float yay = 0.;
    for (int i = 0; i < 7; i++) { float z = yerZ(float(i)); vec2 h = (i == 6 ? vec2(PX, PY) : vec2(CX, CY)) * .8; vec3 q = vec3(clamp(p.xy, -h, h) * .75, z) - p; float d2 = dot(q, q) + .0006, d = sqrt(d2), alan = 4. * h.x * h.y;
      yay += (i == 6 ? .55 : 1.) * (q.y / d * .85 + .15) * (abs(q.z) / d * .85 + .15) * alan / (PI * d2 + alan * 1.6); }
    t[k] = yay * smoothstep(-.25, .25, p.z); } c = vec4(t, 1.); }`;
export const KOSE_V = /* glsl */`
uniform highp sampler2DShadow uH; uniform mat4 uHM; uniform vec3 uYon; uniform mat4 uYer; uniform float uSat; out vec2 vG;
void main() { vec3 P = (uYer * vec4(position, 1.)).xyz, n = mat3(uYer) * normal; float c = max(dot(n, uYon), 0.);
  vec4 q = uHM * vec4(P + n * .0035, 1.); vec3 s = q.xyz / q.w * .5 + .5; float g = P.y + uYon.y < 0. ? 0. : texture(uH, s);
  vG = vec2(c * g, c); vec2 h = (vec2(gl_VertexID % 256, gl_VertexID / 256) + .5) / vec2(256., uSat) * 2. - 1.; gl_Position = vec4(h, 0., 1.); gl_PointSize = 1.; }`;
export const KOSE_F = /* glsl */`in vec2 vG; out vec4 c; void main() { c = vec4(vG, 0., 1.); }`;
export const KOSE_BOL_F = /* glsl */`out vec4 c; uniform sampler2D uT; void main() { vec4 t = texelFetch(uT, ivec2(gl_FragCoord.xy), 0); c = vec4(t.g > .02 ? t.r / t.g : .25); }`;

// ---- Işık hacmi ---------------------------------------------------------------------
export const HUZME_F = ORTAK + /* glsl */`
in vec2 vUv; out vec4 c;
uniform highp sampler2D uDerinlik; uniform highp sampler2DShadow uGolgeD; uniform sampler2D uNokta, uPirinc; uniform mat4 uGolgeDM, uPVt; uniform vec3 uGoz, uRenk[3], uEksen[3], uYan[3], uDelikRenk;
uniform float uParca[21], uZaman, uKar[21], uAcik[3]; uniform vec4 uOrnek; uniform vec4 uIzgara[3];
void main() {
  float d = texture(uDerinlik, vUv).r; vec4 h = uPVt * vec4(vec3(vUv, d) * 2. - 1., 1.); vec3 son = h.xyz / h.w, rd = son - uGoz; float tm = length(rd); rd /= tm;
  for (int k = 0; k < 3; k++) { float t = (PZ - dot(uGoz, uEksen[k])) / dot(rd, uEksen[k]); vec3 P = uGoz + rd * t; if (t > 0. && abs(dot(P, uYan[k])) < PX + .004 && abs(P.y - EY) < PY + .004) tm = min(tm, t); }   // buzlu camın arkası görünmez
  float j = fract(serpme(gl_FragCoord.xy) + uOrnek.z); vec3 top = vec3(0.);
  const float s0 = DR / YAYIL, c2 = 1. / (1. + YAYIL * YAYIL * 1.08);
  for (int k = 0; k < 3; k++) {
    vec3 a = uEksen[k], w = uGoz - (vec3(0., EY, 0.) - a * s0); float da = dot(rd, a), wa = dot(w, a);
    float A = da * da - c2, B = da * wa - c2 * dot(rd, w), C = wa * wa - c2 * dot(w, w), D = B * B - A * C; if (D <= 0.) continue;
    D = sqrt(D); float t0 = (-B - D) / A, t1 = (-B + D) / A; if (t0 > t1) { float g = t0; t0 = t1; t1 = g; }
    float z0 = wa + da * t0, z1 = wa + da * t1; if (z0 < 0. && z1 < 0.) continue;
    // eksen boyunca [delik, perde] dilimine kırp
    float ya = (s0 - wa) / da, yb = (s0 + PZ - .006 - wa) / da; if (A > 0.) { if (z0 < 0.) { t0 = t1; t1 = 1e3; } else if (z1 < 0.) { t1 = t0; t0 = 0.; } }
    t0 = max(t0, min(ya, yb)); t1 = min(t1, max(ya, yb)); t0 = max(t0, 0.); t1 = min(t1, tm); if (t1 <= t0) continue;
    float ct = dot(a, -rd), faz = .30 + 1.15 * pow(max(ct, 0.), 3.); vec3 kr = vec3(0.); float acik = uAcik[k]; if (acik < .02) continue; float dt = (t1 - t0) / float(ADIM);
    for (int i = 0; i < ADIM; i++) {
      vec3 P = uGoz + rd * (t0 + (float(i) + j) * dt); float z = dot(P, a); vec2 q = vec2(dot(P, uYan[k]), P.y - EY) / max(z + s0, .001);
      float rr = length(q) / YAYIL, prof = smoothstep(1.02, .80, rr) * (.72 + .28 * smoothstep(1., 0., rr));
      vec4 g = uGolgeDM * vec4(P, 1.); vec3 gs = g.xyz / g.w * .5 + .5; float gol = gs.x < 0. || gs.x > 1. || gs.y < 0. || gs.y > 1. ? 1. : texture(uGolgeD, gs);
      float n = floor((z - CZ0) / CZA + 1.); n = clamp(n, 0., 6.); int no = k * 7 + int(n); float guc = uParca[no], desen = 1.;
      if (n > .5) { float zi = CZ0 + CZA * (n - 1.); vec2 pc = q * zi, pk = vec2(pc.x, -pc.y) / uIzgara[k].z / uIzgara[k].xy + .5;   // ışık son camın deseninden geçti
        if (pk.x > 0. && pk.x < 1. && pk.y > 0. && pk.y < 1.) { vec2 rg = textureLod(uNokta, (vec2((n - 1.) * 52., float(k) * 32.) + pk * uIzgara[k].xy) / vec2(312., 96.), 1.6).rg; float v = mix(rg.g, rg.r, uKar[no - 1]); desen = .62 + 3.2 * v * v; } }
      float toz = .55 + .9 * texture(uPirinc, P.xy * .9 + vec2(uZaman * .004, uZaman * .0025)).r * texture(uPirinc, P.zy * 1.3 - vec2(uZaman * .003, .3)).r * 2.;
      float dus = 1. / (pow(z + .08, 1.75));
      kr += mix(uRenk[k], uDelikRenk, .02 + .85 * exp(-z * 9.)) * prof * mix(.06, 1., gol) * guc * desen * toz * dus;
    }
    top += kr * dt * faz * acik;
  }
  c = vec4(top * .62, 1.); }`;

// ---- Birleştirme: katı katman + ışık hacmi + masadaki canlı yansıma ---------------------
export const BIRLES_F = ORTAK + TEZGAH + /* glsl */`
in vec2 vUv; out vec4 c;
uniform sampler2D uSabit, uCanli, uOnceki, uHuzme, uYansi; uniform highp sampler2D uDerinlik; uniform mat4 uPVt; uniform vec4 uKaris; uniform vec2 uYariBoy;
void main() {
  float d = texture(uDerinlik, vUv).r; vec4 s = texture(uSabit, vUv); vec3 cl = texture(uCanli, vUv).rgb;
  s *= uKaris.x; vec4 h = uPVt * vec4(vec3(vUv, d) * 2. - 1., 1.); vec3 P = h.xyz / h.w;
  vec3 k = s.rgb; float pay = s.a;
  if (uKaris.z < .5) { k += cl * uKaris.x * dalgaOrani(P); if (uKaris.y < 1.) { vec4 o = texture(uOnceki, vUv); k = mix(o.rgb, k, uKaris.y); pay = mix(o.a, pay, uKaris.y); } }
  if (P.y < .004 && pay > .001) { vec2 e = vec2(vUv.x, 1. - vUv.y); vec3 y = vec3(0.); float j = serpme(gl_FragCoord.xy) - .5;
    for (int i = -3; i <= 3; i++) { float t = (float(i) + j) / 3.; y += textureLod(uYansi, e + vec2(t * .004 * (mod(float(i), 2.) * 2. - 1.), t * .034), 1.2).rgb * exp(-t * t * 1.6); }
    k += y / 4.3 * pay * 1.25; }
  // ışık hacmi yarım çözünürlükte; derinliğe uyan örnekler ağır basar
  vec2 p = vUv * uYariBoy - .5, f = fract(p), bir = 1. / uYariBoy, px = 1. / vec2(textureSize(uDerinlik, 0)); p = (floor(p) + .5) * bir; vec4 gz = vec4((1. - f.x) * (1. - f.y), f.x * (1. - f.y), (1. - f.x) * f.y, f.x * f.y);
  vec2 e1 = p + vec2(bir.x, 0.), e2 = p + vec2(0., bir.y), e3 = p + bir; mat4x3 H = mat4x3(textureLod(uHuzme, p, 0.).rgb, textureLod(uHuzme, e1, 0.).rgb, textureLod(uHuzme, e2, 0.).rgb, textureLod(uHuzme, e3, 0.).rgb);
  vec4 dz = vec4(texture(uDerinlik, p).r, texture(uDerinlik, e1).r, texture(uDerinlik, e2).r, texture(uDerinlik, e3).r); vec3 t = vec3(0.);
  #define ORT(dr) { vec4 w = gz * (1. / (1. + abs(dz - (dr)) * 4000.) + .002) + 1e-5; t += H * w / dot(w, vec4(1.)); }
  ORT(d) ORT(texture(uDerinlik, vUv + vec2(px.x, 0.)).r) ORT(texture(uDerinlik, vUv - vec2(px.x, 0.)).r) ORT(texture(uDerinlik, vUv + vec2(0., px.y)).r) ORT(texture(uDerinlik, vUv - vec2(0., px.y)).r)   // komşu derinlikler kenarı yumuşatır
  c = vec4(k + t * .2, 1.); }`;

// ---- Cam plakalar ve buzlu cam ----------------------------------------------------------
export const CAM_V = ORTAK + /* glsl */`
uniform mat4 uPV; uniform vec2 uBoyut; uniform vec4 uOdak; uniform vec3 uEksen[3], uYan[3]; in float kim; out vec3 vD; out vec2 vL; flat out ivec3 vK; flat out vec3 vN; flat out vec3 vKal;
void main() {
  int k = int(kim + .5) / 7, i = int(kim + .5) % 7, yuz = int(position.z + .5); vec2 h = i == 6 ? vec2(PX, PY) : vec2(CX, CY);
  float z = yerZ(float(i)) + (i == 6 ? .004 : 0.), ust = i == 6 ? h.y : h.y + .0062; vec2 l = vec2(position.x * h.x, position.y > 0. ? ust : -h.y);
  float eg = (karma(vec2(kim, 7.)) - .5) * .016, dz = l.x * eg, t = ${s(CAM.kalin)};
  if (yuz == 1) { l.y = ust; dz += position.y * t * .5; } else dz += t * .5;
  vD = uYan[k] * l.x + uEksen[k] * (z + dz) + vec3(0., EY + l.y, 0.); vL = yuz == 1 ? vec2(l.x, position.y) : l; vK = ivec3(k, i, yuz); vN = normalize(uEksen[k] - uYan[k] * eg);
  if (i == 6 && yuz == 1) vD = vec3(0., -9., 0.);
  gl_Position = uPV * vec4(vD, 1.);
  if (yuz == 1) { vec4 o = uPV * vec4(vD - uEksen[k] * position.y * t, 1.); vec2 f = (gl_Position.xy / gl_Position.w - o.xy / o.w) * uBoyut * .5; float b = length(f), yum = 1.3 + 1.5 * abs(dot(uOdak.xyz, vec3(gl_Position.xy / gl_Position.w, 1.)) - 1. / gl_Position.w) * uOdak.w * uBoyut.x; vKal = vec3(b, max(b, 1.) + 2. * yum, yum); gl_Position.xy += normalize(f + 1e-5) * (vKal.y - b) / uBoyut * gl_Position.w; } }`;

export const CAM_F = ORTAK + /* glsl */`
in vec3 vD; in vec2 vL; flat in ivec3 vK; flat in vec3 vN; flat in vec3 vKal; out vec4 c;
uniform highp sampler2D uDerinlik; uniform sampler2D uNokta, uCizik, uIz, uOda, uYazi0, uYazi1, uYazi2;
uniform vec3 uGoz, uRenk[3], uDelikRenk, uLamba, uLambaRenk; uniform float uJ[21], uKar[21], uVuru[21], uTers[3], uAcik[3], uKaba; uniform vec4 uIzgara[3], uOdak; uniform vec2 uBoyut; uniform mat4 uPV;
const vec2 HARITA = vec2(312., 96.);
float deger(vec2 rg, float k) { return mix(rg.g, rg.r, k); }
vec3 isi(vec3 renk, float v) { return mix(renk, vec3(1., .83, .60), smoothstep(.30, 1.05, v) * .82); }

// Izgara: hücre koordinatı (Lyra'nın altı bölgesi arasında boşluk vardır). z: geçerli mi
vec3 hucre(vec2 l, int k, int i, out vec2 bolge) {
  vec4 g = uIzgara[k]; bolge = vec2(9.);
  if (k == 1 && i == 0) g = vec4(32., 22., ${s(0.00663)}, 0.);
  vec2 p = vec2(l.x, -l.y) / g.z;
  if (g.w < .5) { p += g.xy * .5; return vec3(p, step(0., min(p.x, p.y)) * step(p.x, g.x) * step(p.y, g.y)); }
  vec2 ara = vec2(1.7), r = vec2(16., 12.), n = vec2(3., 2.); p += (n * r + (n - 1.) * ara) * .5; vec2 b = clamp(floor((p + ara * .5) / (r + ara)), vec2(0.), n - 1.), q = p - b * (r + ara);
  bolge = max(-q, q - r); return vec3(b * r + clamp(q, vec2(-.49), r + .49), step(-.02, min(q.x, q.y)) * step(q.x, r.x + .02) * step(q.y, r.y + .02));
}
vec2 noktalar(vec2 l, int k, int i, float kar, vec2 kok, float yum, vec2 fw) {   // x: yanan ışık, y: kazınmış çukur
  vec2 b; vec3 h = hucre(l, k, i, b); if (h.z < .5) return vec2(0.);
  vec2 id = floor(h.xy), f = h.xy - id - .5; float v = deger(texelFetch(uNokta, ivec2(kok + id), 0).rg, kar), e = pow(v, 2.7);
  float R = .31, w = max(max(fw.x, fw.y) * .75, yum), d = length(f), disk = smoothstep(R + w, R - w, d), enerji = R * R / (R * R + w * w * .30);
  float ort = smoothstep(.32, .75, w), yv = deger(textureLod(uNokta, (kok + h.xy) / HARITA, 0.).rg, kar);
  float cek = smoothstep(R * .75 + w, max(R * .75 - w, 0.), d);
  return vec2(mix(e * (disk * .55 + cek * .75) * enerji, pow(yv, 2.7) * .30, ort), mix(disk * enerji, .22, ort));
}
void main() {
  ivec2 db = textureSize(uDerinlik, 0); vec2 ek = gl_FragCoord.xy / uBoyut, pd = ek * vec2(db) - .5, fd = fract(pd); ivec2 pi = ivec2(floor(pd)); float zb = gl_FragCoord.z - 6e-6;
  #define GOR(x, y) step(zb, texelFetch(uDerinlik, clamp(pi + ivec2(x, y), ivec2(0), db - 1), 0).r)
  float gor = mix(mix(GOR(0, 0), GOR(1, 0), fd.x), mix(GOR(0, 1), GOR(1, 1), fd.x), fd.y);
  gor = (gor + GOR(-1, 0) + GOR(1, 0) + GOR(0, -1) + GOR(0, 1)) * .2; if (gor < .01) discard;      // kenar tek basamak kalmasın
  int k = vK.x, i = vK.y, no = k * 7 + i; vec3 V = normalize(uGoz - vD), renk = uRenk[k]; float kar = uKar[no], vuru = uVuru[no], z = yerZ(float(i));
  vec4 kl = uPV * vec4(vD, 1.); vec2 nd = kl.xy / kl.w; float odak = dot(uOdak.xyz, vec3(nd, 1.)), coc = abs(odak - 1. / kl.w) * uOdak.w * uBoyut.x;  // piksel
  if (coc > 2.) { float m = gor; vec2 kb = vec2(db) / uBoyut; for (int a = 0; a < 10; a++) { float w = float(a) * 2.39996 + serpme(gl_FragCoord.xy) * 6.28, g = sqrt((float(a) + .5) / 10.) * coc; m += step(zb, texelFetch(uDerinlik, clamp(ivec2((gl_FragCoord.xy + vec2(cos(w), sin(w)) * g) * kb), ivec2(0), db - 1), 0).r); }
    gor = m / 11.; if (vK.z == 0) { vec2 ky = i == 6 ? vec2(PX, PY) : vec2(CX, CY + .0062), pay = (ky - abs(vL)) / max(fwidth(vL), vec2(1e-6)); gor *= smoothstep(0., coc * 1.5, min(pay.x, vL.y > 0. ? pay.y : 1e3)); } }
  else if (vK.z == 0 && i < 6) gor *= smoothstep(0., 1.6, (CY + .0062 - vL.y) / max(fwidth(vL.y), 1e-6));
  if (i == 6 && uAcik[k] > .9) coc *= .45;
  vec2 q = vL / (z + DR / YAYIL); float isikli = smoothstep(1.02, .78, length(q) / YAYIL);
  vec2 kok = vec2(float(i) * 52., float(k) * 32.);
  if (vK.z == 1) {                                                                  // üst kenar: camın içinde toplanan ışık
    float px = abs(vL.y) * vKal.y * .5, kap = clamp((max(vKal.x, 1.) * .5 + vKal.z * .5 + .15 - px) / vKal.z, 0., 1.) * min(1., vKal.x * 1.3 / vKal.z);   // inceyken de toplam ışığı sabit kalan kapsama
     vec4 g = uIzgara[k]; float x = clamp(vL.x / (g.z * g.x) + .5, .02, .98);
    vec2 r0 = textureLod(uNokta, (kok + vec2(x * g.x, g.y * .15)) / HARITA, 1.5).rg, r1 = textureLod(uNokta, (kok + vec2(x * g.x, g.y * .5)) / HARITA, 2.5).rg; float v = deger(r0, kar) * .6 + deger(r1, kar) * .6;
    float pah = smoothstep(.45, .9, px / max(vKal.x * .5, .5)); vec3 ic = mix(renk, vec3(.80, .95, .86), .22) * (.16 + 3.2 * v * v) * (.55 + .45 * uJ[no]) * mix(.55, 1.5, pah);
    vec3 R = reflect(-V, vec3(0., 1., 0.)); ic += textureLod(uOda, kuresel(R), 1.5).rgb * (.06 + .94 * pow(1. - max(V.y, 0.), 5.)) * .8;
    vec3 L = normalize(uLamba - vD); ic += uLambaRenk * .012 * pow(max(dot(normalize(L + V), normalize(vec3(-.35, 1., .1))), 0.), 60.) * pah; 
    c = vec4(ic * 1.5 * uAcik[k], .80) * gor * kap; return; }
  vec3 N = dot(vN, V) < 0. ? -vN : vN; float nv = max(dot(N, V), .03), F = .04 + .96 * pow(1. - nv, 5.); vec3 R = reflect(-V, N);
  if (i == 6) {                                                                    // buzlu cam
    float a = uTers[k] * PI, cs = cos(a), sn = sin(a); vec2 l = mat2(cs, sn, -sn, cs) * vL * (1. + .36 * sn * sn), u = l / (2. * vec2(PX, PY)) + .5; u.y = 1. - u.y;
    vec2 dx = dFdx(u), dy = dFdy(u); float lod = log2(max(max(length(dx * vec2(1024., 758.)), length(dy * vec2(1024., 758.))), 1e-4)) - .55; lod = max(max(lod, log2(max(coc * max(length(dx * vec2(1024., 758.)), length(dy * vec2(1024., 758.))), .1)) - .7), 0.);
    #define YAZI(L) (k == 0 ? textureLod(uYazi0, u, L).r : k == 1 ? textureLod(uYazi1, u, L).r : textureLod(uYazi2, u, L).r)
    float y = YAZI(lod); if (coc > 1.) { vec2 u0 = u; for (int a = 0; a < 12; a++) { float w = float(a) * 2.39996, g = sqrt((float(a) + .5) / 12.) * coc; u = u0 + (dx * cos(w) + dy * sin(w)) * g; y += YAZI(lod); } y /= 13.; u = u0; }
    float h1 = YAZI(3.2), h2 = YAZI(5.2);
    float gren = texture(uIz, vL * 11.).r * .5 + texture(uCizik, vL * 6.3).r * .3; float kum = karma(floor(vL * 5200.)) * (1. - smoothstep(.3, 1., fwidth(vL.x) * 5200.));
    vec2 kp = vL / vec2(PX, PY); float vin = smoothstep(1.25, .25, length(kp * vec2(.92, .98)));
    vec2 pk = vec2(vL.x, -vL.y) * (yerZ(5.) / PZ) / (uIzgara[k].z * uIzgara[k].xy) + .5; float son = 0.;                  // son camın bulanık izdüşümü
    if (pk.x > 0. && pk.x < 1. && pk.y > 0. && pk.y < 1.) { vec2 rg = textureLod(uNokta, (vec2(5. * 52., float(k) * 32.) + clamp(pk, .06, .94) * uIzgara[k].xy) / HARITA, 2.6).rg; vec2 ke = smoothstep(vec2(0.), vec2(.22), min(pk, 1. - pk)); son = deger(rg, uKar[no - 1]); son *= son * ke.x * ke.y; }
    float sicak = exp(-dot(vL - vec2(.012, .008), vL - vec2(.012, .008)) * 120.), daire = smoothstep(.168, .098, length(vL)); vec3 ark = mix(renk, uDelikRenk, .02 + .16 * sicak) * (.007 + .034 * daire * daire * (.5 + .5 * vin) + .110 * sicak + son * .50) * (.55 + .45 * uJ[no]);   // delikten gelen ışık dairesi
    ark *= (.70 + .60 * gren) * (.86 + .28 * kum); ark += vec3(.0040, .0032, .0024);
    vec3 yz = vec3(1., .86, .66) * y * 1.75 + mix(renk, vec3(1., .8, .55), .30) * (h1 * .42 + h2 * .40); yz *= mix(.10, 1., smoothstep(.2, 1., uAcik[k])); if (uKaba > .5) yz *= .4; yz *= (.90 + .16 * kum) * (.80 + .20 * uJ[no]);
    vec3 L = normalize(uLamba - vD); vec3 yay = uLambaRenk / dot(uLamba - vD, uLamba - vD) * max(dot(vN, L), 0.) * .004;
    vec3 yans = uKaba > .5 ? vec3(0.) : textureLod(uOda, kuresel(R), 3.6).rgb * (F * .55 + .01);
    float ke = min(min(PX - abs(vL.x), PY - abs(vL.y)) / .010, 1.), px1 = fwidth(vL.x), kes = (PX - abs(vL.x)) + (PY - abs(vL.y)) - .021; gor *= smoothstep(-px1, px1, kes); ke = min(ke, clamp(kes / .006, 0., 1.) + .35);
    vec2 cr = abs(vL) - vec2(PX, PY) * vec2(.895, .885), m0 = abs(vL); float kal = .00028, py1 = fwidth(vL.y);                      // çerçeve çizgileri ve orta artı
    float cz = max(smoothstep(kal + px1, kal, abs(cr.x)) * min(1., kal * 2.4 / px1) * step(cr.y, 0.), smoothstep(kal + py1, kal, abs(cr.y)) * min(1., kal * 2.4 / py1) * step(cr.x, 0.));
    cz = max(cz, max(smoothstep(kal + px1, kal, m0.x) * min(1., kal * 2.4 / px1) * step(m0.y, .011), smoothstep(kal + py1, kal, m0.y) * min(1., kal * 2.4 / py1) * step(m0.x, .011)));
    ark = ark * (1. - .55 * cz) + mix(renk, uDelikRenk, .5) * cz * .035;
    c = vec4((ark + yz) * mix(.35, 1., smoothstep(0., 1., ke)) * uAcik[k] + yay + yans, .975) * gor; return; }
  // cam plaka
  float pitch = uIzgara[k].z; if (k == 1 && i == 0) pitch = ${s(0.00663)}; vec2 fw = fwidth(vL) / pitch; float yum = coc * max(fw.x, fw.y) * .5 * 1.1;
  vec2 n1 = noktalar(vL, k, i, kar, kok, yum, fw);
  vec3 kirik = refract(-V, N, .66); vec2 kay = vec2(dot(kirik, normalize(cross(vec3(0., 1., 0.), vN))), kirik.y) / max(abs(dot(kirik, N)), .3) * ${s(CAM.kalin * 2)};
  vec2 n2 = uKaba > .5 ? vec2(0.) : noktalar(vL + kay, k, i, kar, kok, yum + .10, fw);                                    // arka yüzden dönen zayıf ikinci görüntü
  vec2 bl; vec3 hc = hucre(vL, k, i, bl); vec4 g = uIzgara[k]; vec2 yk = clamp(hc.xy, vec2(.5), (k == 1 && i == 0 ? vec2(32., 22.) : g.xy) - .5);
  float hal = hc.z > .5 ? deger(textureLod(uNokta, (kok + yk) / HARITA, 1.3).rg, kar) : 0.; hal *= hal;
  float ciz = texture(uCizik, vL * 3.4 + float(no) * .37).r, iz = texture(uIz, vL * 2.6 + float(no) * .23).r, kn = smoothstep(.62, 1.04, max(abs(vL.x) / CX, abs(vL.y) / CY));
  float toz = ciz * .75 + iz * (.10 + .55 * kn) + smoothstep(.93, 1., texture(uCizik, vL * 9. + .31).r) * .5;
  float cizgi = 0.; if (g.w > .5 && i > 0) { float dk = abs(max(bl.x, bl.y) - .52), w = max(fw.x, fw.y); cizgi = smoothstep(.07 + w, .07, dk) * min(1., .16 / max(w, .16)); }  // uzman bölgelerinin kazınmış sınırı
  float J = uJ[no]; vec3 L = uLamba - vD; float ld = dot(L, L);
  vec3 ic = isi(renk, n1.x) * n1.x * (7.5 + 5.5 * vuru);
  ic += isi(renk, n2.x) * n2.x * .30; ic += renk * hal * hal * .9;
  ic += mix(renk, vec3(.95, .80, .62), .35) * (n1.y * .030 + cizgi * .035) * isikli + vec3(.012, .0085, .005) * (n1.y + cizgi);
  ic += (mix(renk, uDelikRenk, .25) * isikli * .055 * (.4 + .6 * J) + uLambaRenk / ld * .0009) * toz;
  ic *= uAcik[k]; vec3 yans = uKaba > .5 ? vec3(0.) : textureLod(uOda, kuresel(R), .8).rgb * min(F, .30) * 1.7 * mix(.12, 1., uAcik[k]); vec3 Hh = normalize(normalize(L) + V); if (uKaba < .5) yans += uLambaRenk / ld * F * pow(max(dot(N, Hh), 0.), 900.) * 8.;
  // çerçeveden taşan üst şerit: parlatılmış kenarın içten yansıttığı ışık
  float ser = smoothstep(CY + .0012, CY + .0030, vL.y); vec2 us = textureLod(uNokta, (kok + vec2(clamp(vL.x / (pitch * g.x) + .5, .02, .98) * g.x, g.y * .3)) / HARITA, 2.2).rg; float uv = deger(us, kar);
  ic += ser * uAcik[k] * mix(renk, vec3(.78, .95, .86), .18) * (.05 + 1.3 * uv * uv) * (.6 + .4 * J) * (.7 + .6 * ciz); yans *= 1. + ser * 1.5;
  c = vec4(ic + yans * (1. - .3 * toz), .045 + .10 * toz + .20 * n1.y) * gor; }`;

// ---- Toz zerreleri --------------------------------------------------------------------
export const TOZ_V = ORTAK + /* glsl */`
uniform mat4 uPV; uniform vec3 uGoz, uEksen[3], uYan[3], uRenk[3], uDelikRenk; uniform float uZaman, uParca[21], uAcik[3]; uniform vec2 uBoyut; uniform vec4 uOdak; uniform highp sampler2DShadow uGolgeD; uniform mat4 uGolgeDM; in vec4 tohum; out vec3 vC; out float vZ;
void main() {
  int k = int(tohum.w * 2.999); float z = mix(.05, PZ - .02, pow(tohum.x, .8)); float t = uZaman;
  float a = tohum.y * 6.2832 + sin(t * .05 + tohum.x * 40.) * .25, r = sqrt(tohum.z) * YAYIL * (z + .04);
  z = mod(z + t * .0028 * (tohum.y - .3), PZ); vec3 P = uEksen[k] * z + uYan[k] * (cos(a) * r + .010 * sin(t * .21 + tohum.y * 50.)) + vec3(0., EY + sin(a) * r + .012 * sin(t * .13 + tohum.z * 70.), 0.);
  gl_Position = uPV * vec4(P, 1.); vZ = gl_Position.z / gl_Position.w * .5 + .5;
  vec2 nd = gl_Position.xy / gl_Position.w; float coc = abs(dot(uOdak.xyz, vec3(nd, 1.)) - 1. / gl_Position.w) * uOdak.w * uBoyut.x, b = max(1.15 * uBoyut.y / 1000., .9), s = b + coc;
  float par = pow(fract(tohum.x * 91.7 + tohum.z * 13.1), 9.), ct = max(dot(uEksen[k], normalize(uGoz - P)), 0.);
  vec4 g = uGolgeDM * vec4(P, 1.); float gol = texture(uGolgeD, g.xyz / g.w * .5 + .5); int n = int(clamp(floor((z - CZ0) / CZA + 1.), 0., 6.));
  vC = uAcik[k] * mix(uRenk[k], uDelikRenk, .35) * (.03 + .8 * par) * (.35 + ct) * gol * uParca[k * 7 + n] / (z + .25) * (b * b) / (s * s) * .9; gl_PointSize = 2. * s + 1.;
}`;
export const TOZ_F = /* glsl */`in vec3 vC; in float vZ; out vec4 c; uniform highp sampler2D uDerinlik; uniform vec2 uBoyut;
void main() { if (texture(uDerinlik, gl_FragCoord.xy / uBoyut).r < vZ) discard; float d = length(gl_PointCoord - .5) * 2.; c = vec4(vC * smoothstep(1., .55, d), 0.); }`;

// ---- Mercek ve film ----------------------------------------------------------------------
export const ODAK_F = ORTAK + /* glsl */`
in vec2 vUv; out vec4 c; uniform sampler2D uRenkT; uniform highp sampler2D uDerinlik; uniform vec4 uOdak; uniform vec2 uBoyut, uYZ;
float cz(vec2 u) { float d = texture(uDerinlik, u).r * 2. - 1., z = 2. * uYZ.x * uYZ.y / (uYZ.y + uYZ.x - d * (uYZ.y - uYZ.x)); return (dot(uOdak.xyz, vec3(u * 2. - 1., 1.)) - 1. / z) * uOdak.w * uBoyut.x; }
vec4 ac(vec2 u) { vec4 t = texture(uRenkT, u); t.rgb /= max(1. - parlak(t.rgb), .08); return t; }                    // KATI_F'deki sıkıştırmanın tersi
void main() { float m = cz(vUv), am = min(abs(m), 26.); vec4 t = ac(vUv); float w = 1.; float tur = serpme(gl_FragCoord.xy) * 6.2832; float R = max(am, 1.);
  if (R > 1.2) for (int i = 0; i < 18; i++) { float a = float(i) * 2.39996 + tur, r = sqrt((float(i) + .5) / 18.) * R; vec2 u = vUv + vec2(cos(a), sin(a)) * r / uBoyut; float cn = cz(u), g = smoothstep(r - 1.5, r + .5, cn < m - 1. ? abs(cn) : max(abs(cn), am)); t += ac(u) * g; w += g; }
  c = t / w; }`;
export const EKLE_F = /* glsl */`in vec2 vUv; layout(location = 0) out vec4 c; layout(location = 1) out vec4 e; uniform sampler2D uA, uB; uniform float uKat; void main() { c = min(texture(uA, vUv), vec4(24.)) * uKat; e = min(texture(uB, vUv), vec4(24.)) * uKat; }`;
export const YERLES_F = /* glsl */`in vec2 vUv; layout(location = 0) out vec4 c; layout(location = 1) out vec4 e; uniform sampler2D uA, uB; uniform highp sampler2D uDerinlik; uniform float uKat; uniform vec4 uOdak; uniform vec2 uYZ;
void main() { float d = texture(uDerinlik, vUv).r, zf = 2. * uYZ.x * uYZ.y / (uYZ.y + uYZ.x - (d * 2. - 1.) * (uYZ.y - uYZ.x)); vec2 bb = vec2(textureSize(uA, 0)); float cc = abs(dot(uOdak.xyz, vec3(vUv * 2. - 1., 1.)) - 1. / zf) * uOdak.w * bb.x, yr = min(cc * .27, 5.);   // mercek örneklerinin arasını doldur
  c = texture(uA, vUv); e = texture(uB, vUv); if (yr > .45) { for (int i = 0; i < 10; i++) { float a = float(i) * 2.39996 + 1., q = sqrt((float(i) + .7) / 10.) * yr; vec2 o = vUv + vec2(cos(a), sin(a)) * q / bb; c += texture(uA, o); e += texture(uB, o); } c /= 11.; e /= 11.; } c *= uKat; e *= uKat; }`;
export const KUCULT_F = /* glsl */`in vec2 vUv; out vec4 c; uniform sampler2D uA; uniform float uIlk; void main() { vec2 p = .5 / vec2(textureSize(uA, 0));
  vec3 t = texture(uA, vUv).rgb * 4.; for (int i = 0; i < 4; i++) { vec2 o = vec2(i & 1, i >> 1) * 2. - 1.; t += texture(uA, vUv + o * p * 2.).rgb; } t /= 8.; if (uIlk > .5) t = t / (1. + dot(t, vec3(.06))); c = vec4(t, 1.); }`;
export const BUYUT_F = /* glsl */`in vec2 vUv; out vec4 c; uniform sampler2D uA; uniform float uKat; void main() { vec2 p = 1. / vec2(textureSize(uA, 0)); vec3 t = vec3(0.);
  for (int i = 0; i < 4; i++) { vec2 o = vec2(i & 1, i >> 1) * 2. - 1.; t += texture(uA, vUv + o * p * .5).rgb * 2. + texture(uA, vUv + (i < 2 ? vec2(o.x, 0.) : vec2(0., o.x)) * p).rgb; } c = vec4(t / 12. * uKat, 1.); }`;

export const FILM_F = ORTAK + /* glsl */`
in vec2 vUv; out vec4 c; uniform sampler2D uA, uIsima; uniform vec2 uBoyut; uniform float uPoz, uGren, uZaman, uTur;
vec3 egri(vec3 x) {                                         // AgX tabanı (Troy Sobotka / Benjamin Wrensch yaklaşımı), hafif sertleştirilmiş
  const mat3 G = mat3(.8424790622530940, .0423282422610123, .0423756549057051, .0784335999999992, .8784686364697720, .0784336000000000, .0792237451477643, .0791661274605434, .8791429737931040);
  const mat3 C = mat3(1.1968790051201700, -.0528968517574562, -.0529716355144438, -.0980208811401368, 1.1519031299041700, -.0980434501171241, -.0990297440797205, -.0989611768448433, 1.1510736726411600);
  x = G * max(x, vec3(0.)); x = clamp((log2(max(x, vec3(1e-10))) + 12.47393) / 16.5, 0., 1.);
  vec3 a = x * x, b = a * a; x = 15.5 * b * a - 40.14 * b * x + 31.96 * b - 6.868 * a * x + .4298 * a + .1191 * x - .00232;
  x = pow(max(x, vec3(0.)), vec3(1.34)) * 1.06; x = mix(vec3(dot(x, vec3(.2126, .7152, .0722))), x, 1.20);
  return max(C * x, vec3(0.)); }
void main() {
  vec3 k = texture(uA, vUv).rgb, b = texture(uIsima, vUv).rgb; k = mix(k, b, .055) + b * vec3(.030, .018, .010);
  vec2 q = (vUv - .5) * vec2(1., uBoyut.y / uBoyut.x * .9); k *= mix(1., .62, smoothstep(.18, .78, length(q)));
  k = egri(k * uPoz); k = k * (1. - vec3(.044, .047, .056)) + vec3(.044, .047, .056);   // hafif kalkık siyah
  vec2 g = floor(gl_FragCoord.xy); float t = fract(uTur * .618) * 61.; float n = karma(g / 611. + t) + karma(g / 733. + t + 3.7) - 1.; float l = parlak(k);
  k += n * uGren * mix(.55, 1., smoothstep(.0, .25, l)) * (1. - .6 * l);
  c = vec4(k, 1.); }`;
