"""Logo: iğne deliği halkası + BSCURE (Archivo geniş). Tek başına O da logodur: halka ve içindeki ışık noktası.

python araclar/logo.py → gorseller/logo.svg, gorseller/o.svg, gorseller/o-koyu.svg, sayfa/simge.svg
"""
from __future__ import annotations

import uharfbuzz as hb

from ciz import GORSEL, KOK

BOY = 140
YUKSEK = BOY * 0.686          # büyük harf yüksekliği
R, KALIN, ARA = YUKSEK * 0.525, YUKSEK * 0.172, 38


def yollar():
    yuz = hb.Face(hb.Blob.from_file_path(str(KOK / "araclar" / "yazitipi" / "Archivo.ttf")))
    f = hb.Font(yuz)
    f.set_variations({"wght": 560, "wdth": 125})
    o, x, d = BOY / yuz.upem, R * 2 + ARA, []
    n = lambda v: f"{v:.1f}".rstrip("0").rstrip(".")
    X, Y = (lambda v: n(x + v * o)), (lambda v: n(R + YUKSEK / 2 - v * o))
    ff = hb.DrawFuncs()
    ff.set_move_to_func(lambda a, b, _: d.append(f"M{X(a)} {Y(b)}"))
    ff.set_line_to_func(lambda a, b, _: d.append(f"L{X(a)} {Y(b)}"))
    ff.set_quadratic_to_func(lambda a, b, c, e, _: d.append(f"Q{X(a)} {Y(b)} {X(c)} {Y(e)}"))
    ff.set_cubic_to_func(lambda a, b, c, e, g, h, _: d.append(f"C{X(a)} {Y(b)} {X(c)} {Y(e)} {X(g)} {Y(h)}"))
    ff.set_close_path_func(lambda _: d.append("Z"))
    for harf in "BSCURE":
        t = hb.Buffer()
        t.add_str(harf)
        t.guess_segment_properties()
        hb.shape(f, t)
        f.draw_glyph(t.glyph_infos[0].codepoint, ff)
        x += t.glyph_positions[0].x_advance * o + ARA - 6
    return "".join(d), x - ARA + 6


if __name__ == "__main__":
    d, en = yollar()
    r = R - KALIN / 2
    ic = (f'<circle cx="{R:.1f}" cy="{R:.1f}" r="{r:.1f}" fill="none" stroke="currentColor" stroke-width="{KALIN:.1f}"/>'
          f'<path fill="currentColor" d="{d}"/>')
    s = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {en:.0f} {2 * R:.1f}" role="img" aria-label="Obscure">{ic}</svg>\n'
    (GORSEL / "logo.svg").write_text(s)
    isaret = lambda renk, m=0.0, k=1.0: (f'<circle cx="{m + R * k:.1f}" cy="{m + R * k:.1f}" r="{r * k:.1f}" fill="none" stroke="{renk}" stroke-width="{KALIN * k:.1f}"/>'
                                         f'<circle cx="{m + R * k:.1f}" cy="{m + R * k:.1f}" r="{(R - KALIN) * 0.46 * k:.1f}" fill="{renk}"/>')
    for dosya, renk in (("o", "#0b0b0d"), ("o-koyu", "#f4f4f5")):  # açık ve koyu zemin için
        (GORSEL / f"{dosya}.svg").write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {2 * R:.1f} {2 * R:.1f}" role="img" aria-label="Obscure logosu">{isaret(renk)}</svg>\n')
    k = 640 / (2 * R) * 0.74  # simge: sayfanın mavisinden 640 birimlik karede ortalı
    (KOK / "sayfa" / "simge.svg").write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 640"><rect width="640" height="640" rx="142" fill="#12304a"/>{isaret("#eef1ef", 320 - R * k, k)}</svg>\n')
    print(f"logo.svg {len(s)} bayt, {en:.0f} x {2 * R:.1f}, delik merkezi {R:.1f}, iç yarıçap {R - KALIN:.1f}")
