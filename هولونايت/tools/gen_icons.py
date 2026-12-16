# -*- coding: utf-8 -*-
"""يولّد أيقونات التطبيق (PWA) برسم بكسل أصلي 64×64 ثم تكبيرها NEAREST."""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "dist" / "assets" / "icons"
OUT.mkdir(parents=True, exist_ok=True)

CLEAR = (0, 0, 0, 0)


def draw_art():
    img = Image.new("RGBA", (64, 64), (7, 17, 32, 255))
    d = ImageDraw.Draw(img)
    # خلفية متدرّجة بحلقات داكنة
    for i, col in enumerate([(9, 23, 42), (11, 27, 48), (13, 31, 55)]):
        d.rounded_rectangle([3 + i * 4, 3 + i * 4, 60 - i * 4, 60 - i * 4], radius=12 - i, fill=col)
    # هالة الروح
    d.ellipse([8, 10, 46, 48], fill=(15, 42, 66))
    d.ellipse([12, 14, 42, 44], fill=(20, 58, 88))
    d.ellipse([15, 17, 39, 41], fill=(27, 82, 114))
    d.ellipse([19, 21, 35, 37], fill=(64, 150, 186))
    d.ellipse([23, 24, 31, 32], fill=(150, 225, 245))
    d.ellipse([25, 25, 28, 28], fill=(240, 252, 255))
    # أبواغ متطايرة
    for (x, y, c) in [(9, 12, (127, 224, 240)), (48, 10, (207, 227, 242)), (55, 22, (127, 224, 240)),
                      (12, 52, (159, 230, 242)), (20, 56, (207, 227, 242)), (58, 44, (111, 214, 234))]:
        d.point((x, y), fill=c)
    # عباءة الفارس
    d.polygon([(30, 45), (40, 58), (50, 45), (55, 60), (25, 60)], fill=(17, 27, 44, 255))
    d.polygon([(40, 46), (49, 48), (54, 60), (42, 60)], fill=(37, 52, 77, 255))
    # قرون القناع
    d.polygon([(33, 27), (28, 11), (38, 22)], fill=(240, 238, 230, 255))
    d.polygon([(47, 27), (52, 11), (42, 22)], fill=(240, 238, 230, 255))
    d.polygon([(34, 26), (31, 16), (37, 23)], fill=(207, 205, 196, 255))
    # الرأس/القناع
    d.ellipse([29, 21, 51, 49], fill=(240, 238, 230, 255))
    d.ellipse([31, 29, 49, 47], fill=(226, 224, 214, 255))
    d.ellipse([31, 23, 49, 45], fill=(240, 238, 230, 255))
    # العينان
    d.ellipse([34, 32, 38, 40], fill=(7, 11, 18, 255))
    d.ellipse([42, 32, 46, 40], fill=(7, 11, 18, 255))
    # لمعة خفيفة
    d.point((35, 33), fill=(90, 130, 160, 255))
    d.point((43, 33), fill=(90, 130, 160, 255))
    return img


def main():
    art = draw_art()
    # 512 و 192 من الرسم البكسلي مباشرة (8x و 3x)
    big = art.resize((512, 512), Image.NEAREST)
    small = art.resize((192, 192), Image.NEAREST)
    big.save(OUT / "icon-512.png", optimize=True)
    small.save(OUT / "icon-192.png", optimize=True)
    # نسخة maskable: هامش آمن 20%
    pad = Image.new("RGBA", (80, 80), (7, 17, 32, 255))
    pad.paste(art, (8, 8))
    pad.resize((512, 512), Image.NEAREST).save(OUT / "icon-maskable-512.png", optimize=True)
    # معاينة
    prev = Image.new("RGBA", (512 + 24 + 192 + 24 + 192, 512), (2, 5, 10, 255))
    prev.paste(big, (0, 0))
    prev.paste(pad.resize((192, 192), Image.NEAREST), (536, 160))
    prev.paste(small, (752, 160))
    prev.convert("RGB").save(ROOT / "tools" / "_preview_icons.png")
    print("icons written:", [p.name for p in sorted(OUT.glob('*.png'))])


if __name__ == "__main__":
    main()
