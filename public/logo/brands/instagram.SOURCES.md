# Instagram (multicolor glyph), scaled-down copies of the pack's PNG

- Files: instagram-glyph-gradient-128.png, -256.png, -512.png (used together as one srcset)
- Official page: https://www.meta.com/brand/resources/instagram/instagram-brand/
- Downloaded from: Meta Brand Resource Center, IG_brand_asset_pack_2023.zip (downloaded by Shivam in his browser on 2026-12-29, after accepting Meta's guidelines), file "01 Static Glyph/01 Gradient Glyph/Instagram_Glyph_Gradient.png", 5000 x 5000 RGBA, sha256 21f86b55f986848665ce54ab354ff6b43b7705e6c421d90c04369882b5956766. The original stays only in liffio-one-go-build/ui-polish/brand-packs/ (never committed).
- Why a scaled copy (Shivam's answer, R2-10, 29 Dec, case b): the pack has no vector gradient glyph. The .ai holds 0 vector paths and 1 embedded 2500 px image under one clip path (PyMuPDF get_drawings / get_images), and the pack's SVG is that PNG embedded (10.9 MB). So the PNG is scaled down only.
- Resize settings: Pillow, Image.BOX (area average: every output pixel is the plain mean of the source pixels it covers), proportions locked (square to square), no crop, recolour, effect or redraw; saved as PNG with lossless optimisation (optimize=True).
- Sizes and checks (mean colour of the opaque pixels, original [217.9, 80.0, 130.8]; mean absolute difference against the original, both brought to 1000 px):
  - 128 x 128: sha256 c122f9c5175db9f78359a8bb2699747ea8e9483d7c52b2892a1ce7470902a64c, mean abs difference 4.21/255
  - 256 x 256: sha256 ef54738b98acf1286e1738bb8383e66d50b4d855d13c8217ed2ee4f0296f1837, mean abs difference 2.22/255
  - 512 x 512: sha256 d404fe98603fa74f5bd266e4858d52a23b869e94589613475d5aefac059ef2e5, mean abs difference 1.02/255
- Date checked: 2026-12-29
- Allowed use: yes (Shivam, UI polish item 1 and R2-10).
- Rules followed: the glyph only, never the app-icon tile; colours as supplied; nothing on or touching it; plain white/light background only, no coloured tile behind it; clear space 1/4 of the glyph; never shown under 16 px; no partnership implied; Liffio's brand stays more prominent. Served with a long cache.
