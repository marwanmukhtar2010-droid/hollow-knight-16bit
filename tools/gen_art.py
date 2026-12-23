# -*- coding: utf-8 -*-
"""
مولّد الأصول البكسلية الأصلية لمشروع «هولو نايت 16-بت».
يرسم كل شيء برمجياً (لا توجد أي أصول مسحوبة من اللعبة الأصلية).
المخرجات: dist/assets/core/*.png و dist/assets/areas/*/*.png
"""

import os
import random
import math
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_CORE = os.path.join(ROOT, "dist", "assets", "core")
OUT_TEST = os.path.join(ROOT, "dist", "assets", "areas", "test")
OUT_GREEN = os.path.join(ROOT, "dist", "assets", "areas", "greenpath")
OUT_DIRT = os.path.join(ROOT, "dist", "assets", "areas", "dirtmouth")
OUT_CROSS = os.path.join(ROOT, "dist", "assets", "areas", "crossroads")
OUT_FUNGAL = os.path.join(ROOT, "dist", "assets", "areas", "fungal")
OUT_FOG = os.path.join(ROOT, "dist", "assets", "areas", "fogcanyon")
OUT_CITY = os.path.join(ROOT, "dist", "assets", "areas", "city")
OUT_CRYSTAL = os.path.join(ROOT, "dist", "assets", "areas", "crystal")
for d in (
    OUT_CORE,
    OUT_TEST,
    OUT_GREEN,
    OUT_DIRT,
    OUT_CROSS,
    OUT_FUNGAL,
    OUT_FOG,
    OUT_CITY,
    OUT_CRYSTAL,
):
    os.makedirs(d, exist_ok=True)


def rgba(hexstr, a=255):
    hexstr = hexstr.lstrip("#")
    return (int(hexstr[0:2], 16), int(hexstr[2:4], 16), int(hexstr[4:6], 16), a)


def save(img, folder, name):
    path = os.path.join(folder, name)
    img.save(path)
    print("wrote", os.path.relpath(path, ROOT), img.size)


# ---------------------------------------------------------------------------
# 1) الفارس (Knight) — شيت 8 أعمدة × 4 صفوف، خلية 32×40
# ---------------------------------------------------------------------------
MASK = rgba("#f2f0e8")
MASK_SH = rgba("#c4c1b7")
MASK_DK = rgba("#8f8d86")
CLOAK = rgba("#1e2737")
CLOAK_HI = rgba("#344660")
CLOAK_DK = rgba("#121824")
LEG = rgba("#0f141e")
EYE = rgba("#080b12")


def knight_frame(kind="idle", i=0):
    img = Image.new("RGBA", (32, 40), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    cx = 16
    bob = 0
    sway = 0
    head_dx = 0
    head_dy = 0
    cloak_mode = "normal"
    legs_mode = "stand"
    leg_phase = 0

    if kind == "idle":
        bob = [0, 0, 1, 0][i % 4]
        sway = [0, 1, 0, -1][i % 4]
        head_dy = [0, 0, 1, 0][i % 4]
    elif kind == "run":
        leg_phase = [0, 1, 2, 1, 0, -1][i % 6]
        bob = [0, -1, 0, 0, 0, -1][i % 6]
        sway = [1, 0, -1, -1, 0, 1][i % 6]
        legs_mode = "run"
        cloak_mode = "run"
        head_dx = 1
    elif kind == "jump":
        bob = -1
        legs_mode = "tuck"
        cloak_mode = "narrow"
        head_dy = -1
    elif kind == "fall":
        bob = 0
        legs_mode = "spread"
        cloak_mode = "flare"
        head_dy = 1
    elif kind == "dash":
        bob = 0
        legs_mode = "trail"
        cloak_mode = "dash"
        head_dx = 2
        head_dy = 0
    elif kind == "hurt":
        head_dx = -1
        head_dy = 1
        legs_mode = "spread"
        cloak_mode = "flare"
    elif kind == "focus":
        bob = [0, 1][i % 2]
        sway = 0
        legs_mode = "stand"
        cloak_mode = "narrow"
        head_dy = [0, 1][i % 2]
    elif kind == "cast":
        head_dx = 1
        cloak_mode = "cast"
        legs_mode = "stand"

    # Legs first (under cloak)
    if legs_mode == "stand":
        d.rectangle([12, 34, 15, 38], fill=LEG)
        d.rectangle([18, 34, 21, 38], fill=LEG)
        d.point((12, 38), fill=rgba("#2b3549"))
        d.point((21, 38), fill=rgba("#2b3549"))
    elif legs_mode == "run":
        off = leg_phase
        # front/back legs alternate
        d.rectangle([12 + off, 34, 15 + off, 38], fill=LEG)
        d.rectangle([18 - off, 34, 21 - off, 38], fill=LEG)
        d.rectangle(
            [12 + off, 38, 15 + off + (1 if off > 0 else 0), 38], fill=rgba("#2b3549")
        )
    elif legs_mode == "tuck":
        d.rectangle([12, 33, 15, 36], fill=LEG)
        d.rectangle([18, 33, 21, 36], fill=LEG)
    elif legs_mode == "spread":
        d.rectangle([11, 34, 14, 38], fill=LEG)
        d.rectangle([19, 34, 22, 38], fill=LEG)
    elif legs_mode == "trail":
        d.rectangle([10, 33, 14, 36], fill=LEG)
        d.rectangle([19, 34, 22, 37], fill=LEG)

    # Cloak polygon
    by = bob
    if cloak_mode == "normal":
        pts = [
            (11, 20 + by),
            (6 + sway, 32 + by),
            (9, 36 + by),
            (11, 34 + by),
            (14, 37 + by),
            (16, 35 + by),
            (18, 37 + by),
            (21, 34 + by),
            (23, 36 + by),
            (26 + sway, 32 + by),
            (21, 20 + by),
        ]
    elif cloak_mode == "run":
        pts = [
            (11, 20 + by),
            (5 + sway, 31 + by),
            (8, 35 + by),
            (11, 33 + by),
            (14, 36 + by),
            (16, 34 + by),
            (18, 36 + by),
            (21, 33 + by),
            (24, 35 + by),
            (27 + sway, 31 + by),
            (21, 20 + by),
        ]
    elif cloak_mode == "narrow":
        pts = [
            (11, 20 + by),
            (8, 30 + by),
            (10, 34 + by),
            (12, 33 + by),
            (15, 36 + by),
            (17, 33 + by),
            (20, 34 + by),
            (22, 30 + by),
            (21, 20 + by),
        ]
    elif cloak_mode == "flare":
        pts = [
            (11, 20 + by),
            (4, 30 + by),
            (7, 35 + by),
            (10, 33 + by),
            (14, 37 + by),
            (16, 34 + by),
            (18, 37 + by),
            (22, 33 + by),
            (25, 35 + by),
            (28, 30 + by),
            (21, 20 + by),
        ]
    elif cloak_mode == "dash":
        pts = [
            (11, 20),
            (2, 29),
            (4, 32),
            (2, 34),
            (9, 35),
            (13, 36),
            (18, 35),
            (23, 33),
            (26, 30),
            (21, 20),
        ]
    elif cloak_mode == "cast":
        pts = [
            (11, 20 + by),
            (6, 32 + by),
            (9, 36 + by),
            (11, 34 + by),
            (14, 37 + by),
            (16, 35 + by),
            (18, 37 + by),
            (21, 34 + by),
            (23, 36 + by),
            (26, 31 + by),
            (27, 28 + by),
            (22, 27 + by),
            (21, 20 + by),
        ]
    else:
        pts = []
    if pts:
        d.polygon(pts, fill=CLOAK)

    # Cloak highlights & shadow
    if cloak_mode not in ("dash",):
        d.polygon(
            [(19, 21 + by), (24, 31 + by), (21, 34 + by), (17, 24 + by)], fill=CLOAK_HI
        )
        d.polygon(
            [(11, 21 + by), (7, 31 + by), (9, 34 + by), (13, 24 + by)], fill=CLOAK_DK
        )
        if cloak_mode == "cast":
            d.rectangle([25, 26 + by, 28, 28 + by], fill=MASK_SH)
            d.point((29, 27 + by), fill=MASK)
    else:
        d.polygon([(17, 22), (22, 31), (25, 29), (20, 21)], fill=CLOAK_HI)
        d.line([(5, 30), (11, 24)], fill=rgba("#33445f"))
    # tattered bottom hints
    for px, py in ((10, 33 + by), (16, 34 + by), (22, 33 + by)):
        if 0 <= px < 32 and 0 <= py < 40:
            d.point((px, py), fill=CLOAK_HI if cloak_mode != "normal" else CLOAK)

    # Head / mask
    hx = cx + head_dx
    hy = 14 + head_dy
    # Horns
    left_horn = [
        (hx - 6, hy - 3),
        (hx - 7, hy - 8),
        (hx - 5, hy - 11),
        (hx - 3, hy - 11),
        (hx - 3, hy - 7),
        (hx - 2, hy - 4),
    ]
    right_horn = [
        (hx + 6, hy - 3),
        (hx + 7, hy - 8),
        (hx + 5, hy - 11),
        (hx + 3, hy - 11),
        (hx + 3, hy - 7),
        (hx + 2, hy - 4),
    ]
    d.polygon(left_horn, fill=MASK)
    d.polygon(right_horn, fill=MASK)
    d.line([(hx - 5, hy - 11), (hx - 7, hy - 8)], fill=MASK_SH)
    d.line([(hx + 5, hy - 11), (hx + 7, hy - 8)], fill=MASK_SH)
    # Mask shape (rounded)
    d.ellipse([hx - 7, hy - 6, hx + 7, hy + 6], fill=MASK)
    d.rectangle([hx - 6, hy + 4, hx + 6, hy + 7], fill=MASK)
    d.rounded_rectangle([hx - 7, hy - 2, hx + 7, hy + 7], radius=3, fill=MASK)
    # Chin shade and lower outline
    d.line([(hx - 5, hy + 7), (hx + 5, hy + 7)], fill=MASK_SH)
    d.line([(hx - 7, hy + 1), (hx - 7, hy + 4)], fill=MASK_SH)
    d.line([(hx + 7, hy + 1), (hx + 7, hy + 4)], fill=MASK_DK)
    # Eyes
    d.ellipse([hx - 5, hy - 2, hx - 2, hy + 3], fill=EYE)
    d.ellipse([hx + 2, hy - 2, hx + 5, hy + 3], fill=EYE)
    # tiny glint
    d.point((hx - 4, hy - 1), fill=rgba("#3b4a63"))
    d.point((hx + 3, hy - 1), fill=rgba("#3b4a63"))

    # Focus glow hint on chest
    if kind == "focus":
        g = [rgba("#6fd6ea", 200), rgba("#bff4ff", 230)][i % 2]
        d.point((16, 26 + bob), fill=g)
        d.point((15, 27 + bob), fill=g)
        d.point((17, 27 + bob), fill=g)
    if kind == "dash":
        # speed lines behind
        d.line([(3, 24), (8, 24)], fill=rgba("#9fe6f2", 170))
        d.line([(1, 28), (7, 28)], fill=rgba("#5f9fb5", 150))
        d.line([(4, 32), (9, 32)], fill=rgba("#9fe6f2", 110))
    return img


def gen_knight():
    cols, rows = 8, 4
    cw, ch = 32, 40
    sheet = Image.new("RGBA", (cols * cw, rows * ch), (0, 0, 0, 0))
    frames = {}
    layout = [
        # (row, col, kind, index)
        (0, 0, "idle", 0),
        (0, 1, "idle", 1),
        (0, 2, "idle", 2),
        (0, 3, "idle", 3),
        (1, 0, "run", 0),
        (1, 1, "run", 1),
        (1, 2, "run", 2),
        (1, 3, "run", 3),
        (1, 4, "run", 4),
        (1, 5, "run", 5),
        (2, 0, "jump", 0),
        (2, 1, "fall", 0),
        (2, 2, "dash", 0),
        (2, 3, "hurt", 0),
        (2, 4, "focus", 0),
        (2, 5, "focus", 1),
        (2, 6, "cast", 0),
        (2, 7, "cast", 1),
    ]
    for r, c, kind, i in layout:
        sheet.paste(knight_frame(kind, i), (c * cw, r * ch))
    save(sheet, OUT_CORE, "knight.png")


# ---------------------------------------------------------------------------
# 2) الأعداء — 4 أعمدة × 2 صفوف، خلية 24×24
# ---------------------------------------------------------------------------
def crawler_frame(i):
    img = Image.new("RGBA", (24, 24), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    shell = rgba("#b9c5d2")
    shell_sh = rgba("#7f91a6")
    shell_dk = rgba("#4d5f78")
    under = rgba("#263246")
    leg = rgba("#151c29")
    # legs
    off = [0, 1][i % 2]
    for k, lx in enumerate((6, 10, 15)):
        d.line([(lx, 18), (lx - 2 + (off if k % 2 == 0 else 1 - off), 22)], fill=leg)
        d.line(
            [(lx + 1, 18), (lx + 3 - (off if k % 2 == 0 else 1 - off), 22)], fill=leg
        )
    # body / shell
    d.ellipse([4, 10, 19, 20], fill=shell_sh)
    d.ellipse([5, 9, 18, 18], fill=shell)
    d.ellipse([7, 9, 15, 14], fill=rgba("#d7e0ea"))
    # shell plates
    d.arc([6, 10, 18, 19], 200, 340, fill=shell_dk, width=1)
    d.line([(9, 10), (9, 17)], fill=shell_sh)
    d.line([(13, 10), (13, 17)], fill=shell_sh)
    # underside
    d.rectangle([6, 18, 17, 19], fill=under)
    # head bump (facing right)
    d.ellipse([16, 12, 21, 18], fill=shell_sh)
    d.ellipse([17, 13, 21, 17], fill=shell_dk)
    # eye glow
    d.rectangle([19, 14, 20, 15], fill=rgba("#ffb454"))
    d.point((19, 14), fill=rgba("#ffe2a8"))
    return img


def flyer_frame(i):
    img = Image.new("RGBA", (24, 24), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    wing_l = rgba("#bfe2e6", 215)
    wing_l2 = rgba("#86bfc9", 220)
    body = rgba("#2f777c")
    body_hi = rgba("#55a4a4")
    glow = rgba("#9cf0da")
    eye = rgba("#ffcf6b")
    if i % 2 == 0:  # wings up
        wl = [(11, 11), (4, 4), (2, 8), (7, 12)]
        wr = [(13, 11), (20, 4), (22, 8), (17, 12)]
    else:  # wings down
        wl = [(11, 12), (3, 13), (5, 18), (10, 16)]
        wr = [(13, 12), (21, 13), (19, 18), (14, 16)]
    d.polygon(wl, fill=wing_l)
    d.polygon(wr, fill=wing_l)
    d.line([wl[0], wl[2]], fill=wing_l2)
    d.line([wr[0], wr[2]], fill=wing_l2)
    # body
    d.ellipse([9, 9, 15, 17], fill=body)
    d.ellipse([10, 9, 13, 12], fill=body_hi)
    # glowing abdomen
    d.rectangle([11, 15, 13, 18], fill=glow)
    d.point((12, 19), fill=glow)
    # head & eye
    d.ellipse([10, 8, 14, 12], fill=rgba("#1e4550"))
    d.point((11, 10), fill=eye)
    d.point((13, 10), fill=eye)
    return img


def armored_frame(i):
    img = Image.new("RGBA", (24, 24), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    plate = rgba("#8fa3b8")
    plate_dk = rgba("#54687f")
    trim = rgba("#e8d9a8")
    off = [0, 1][i % 2]
    for lx in (7, 12, 16):
        d.line([(lx, 19), (lx - 1 + off, 23)], fill=rgba("#151c29"))
    d.rounded_rectangle([5, 7, 19, 20], radius=5, fill=plate)
    d.rounded_rectangle([6, 8, 18, 15], radius=4, fill=rgba("#b7c8d8"))
    d.rectangle([5, 14, 19, 16], fill=plate_dk)
    for px in (10, 14):
        d.rectangle([px, 16, px + 1, 18], fill=trim)
    d.rectangle([17, 11, 19, 13], fill=rgba("#ffb454"))
    d.arc([7, 8, 17, 18], 180, 360, fill=trim, width=1)
    return img


def hopper_frame(i):
    img = Image.new("RGBA", (24, 24), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    body = rgba("#7fa86b")
    hi = rgba("#b9d6a0")
    dk = rgba("#3f5c36")
    crouch = 2 if i % 2 == 0 else 0
    d.ellipse([5, 11 + crouch, 19, 20], fill=dk)
    d.ellipse([6, 10 + crouch, 18, 19], fill=body)
    d.ellipse([8, 10 + crouch, 15, 15], fill=hi)
    d.line([(4, 18), (2, 22)], fill=dk, width=2)
    d.line([(19, 18), (22, 21)], fill=dk, width=2)
    d.point((18, 13 + crouch), fill=rgba("#ffe28a"))
    d.rectangle([17, 12 + crouch, 18, 13 + crouch], fill=rgba("#ffe28a"))
    return img


def spitter_frame(i):
    img = Image.new("RGBA", (24, 24), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    stalk = rgba("#6fae7e")
    bulb = rgba("#c97b9a")
    bulb_hi = rgba("#f0b7cc")
    mouth = rgba("#5b2438")
    sway = [-1, 1][i % 2]
    d.polygon([(9, 23), (12, 12), (15, 23)], fill=stalk)
    d.line([(12, 20), (8, 14)], fill=stalk)
    d.line([(12, 20), (16, 15)], fill=stalk)
    d.ellipse([7 + sway, 5, 17 + sway, 14], fill=bulb)
    d.ellipse([9 + sway, 6, 14 + sway, 10], fill=bulb_hi)
    d.ellipse([13 + sway, 10, 18 + sway, 13], fill=mouth)
    d.point((14 + sway, 11), fill=rgba("#ffd9e6"))
    return img


def lobber_frame(i):
    img = Image.new("RGBA", (24, 24), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    body = rgba("#b0764a")
    hi = rgba("#d8a878")
    dk = rgba("#6e4526")
    puff = [0, 1][i % 2]
    d.ellipse([6, 12, 18, 21], fill=dk)
    d.ellipse([7, 11, 17, 20], fill=body)
    d.ellipse([9, 11, 14, 15], fill=hi)
    d.arc([8, 6 - puff, 16, 14 - puff], 180, 360, fill=hi, width=2)
    d.point((16, 8 - puff), fill=rgba("#ffd58a"))
    d.point((10, 16), fill=rgba("#2b1c10"))
    d.point((14, 16), fill=rgba("#2b1c10"))
    return img


def floater_frame(i):
    img = Image.new("RGBA", (24, 24), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    dome = rgba("#a8c8e8", 220)
    dome_hi = rgba("#e2f0ff", 230)
    tent = rgba("#6f9fd8")
    sway = [-1, 1][i % 2]
    d.pieslice([4, 4, 20, 20], 180, 360, fill=dome)
    d.pieslice([7, 6, 17, 18], 180, 360, fill=dome_hi)
    for tx in (8, 12, 16):
        d.line([(tx, 13), (tx + sway, 20)], fill=tent, width=1)
    d.point((10, 10), fill=rgba("#16283f"))
    d.point((14, 10), fill=rgba("#16283f"))
    return img


def bomber_frame(i):
    img = Image.new("RGBA", (24, 24), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    body = rgba("#c2553a")
    hi = rgba("#e88a6c")
    dk = rgba("#6e2a1c")
    leg = [0, 1][i % 2]
    d.line([(9, 19), (8 - leg, 23)], fill=dk)
    d.line([(15, 19), (16 + leg, 23)], fill=dk)
    d.ellipse([6, 9, 18, 20], fill=body)
    d.ellipse([8, 10, 15, 16], fill=hi)
    d.rectangle([10, 5, 14, 9], fill=dk)
    d.point((12, 4), fill=rgba("#ffd58a"))
    d.rectangle([10, 13, 11, 14], fill=rgba("#fff3cf"))
    d.rectangle([14, 13, 15, 14], fill=rgba("#fff3cf"))
    return img


def sniper_frame(i):
    img = Image.new("RGBA", (24, 24), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    body = rgba("#5a6e8a")
    hi = rgba("#93a9c4")
    dk = rgba("#2c3a4e")
    d.polygon([(8, 23), (12, 10), (16, 23)], fill=dk)
    d.ellipse([7, 5, 17, 15], fill=body)
    d.ellipse([9, 6, 15, 11], fill=hi)
    d.line([(15, 10), (22, 8 + (1 if i else 0))], fill=rgba("#e8d9a8"), width=2)
    d.point((11, 9), fill=rgba("#ffcf6b"))
    d.point((14, 9), fill=rgba("#ffcf6b"))
    return img


def charger_frame(i):
    img = Image.new("RGBA", (24, 24), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    body = rgba("#e8a8c8")
    hi = rgba("#ffd3e8")
    dk = rgba("#8a4a6e")
    leg = [0, 1][i % 2]
    d.line([(8, 19), (7 - leg, 23)], fill=dk)
    d.line([(16, 19), (17 + leg, 23)], fill=dk)
    d.ellipse([4, 9, 20, 20], fill=body)
    d.ellipse([7, 10, 16, 16], fill=hi)
    d.polygon([(17, 11), (22, 13), (17, 15)], fill=dk)
    d.point((16, 13), fill=rgba("#ffffff"))
    d.polygon([(10, 8), (12, 3), (14, 8)], fill=hi)
    return img


def gen_enemies():
    sheet = Image.new("RGBA", (96, 168), (0, 0, 0, 0))
    for i in range(2):
        sheet.paste(crawler_frame(i), (i * 24, 0))
        sheet.paste(flyer_frame(i), (i * 24, 24))
        sheet.paste(armored_frame(i), (i * 24, 48))
        sheet.paste(hopper_frame(i), (i * 24, 72))
        sheet.paste(spitter_frame(i), ((2 + i) * 24, 72))
        sheet.paste(lobber_frame(i), (i * 24, 96))
        sheet.paste(floater_frame(i), ((2 + i) * 24, 96))
        sheet.paste(bomber_frame(i), (i * 24, 120))
        sheet.paste(sniper_frame(i), ((2 + i) * 24, 120))
        sheet.paste(charger_frame(i), (i * 24, 144))
    save(sheet, OUT_CORE, "enemies.png")


# ---------------------------------------------------------------------------
# 3) مؤثرات الضرب (FX) — 3 أعمدة × 3 صفوف، خلية 48×48
# ---------------------------------------------------------------------------
def slash_frames(direction):
    frames = []
    for f in range(3):
        img = Image.new("RGBA", (48, 48), (0, 0, 0, 0))
        d = ImageDraw.Draw(img)
        if direction == "side":
            pad = [7, 2, -3][f]
            bbox = [6 + pad, 8 + pad, 42 - pad, 40 - pad]
            a0, a1 = [-48, -64, -78][f], [48, 64, 78][f]
        elif direction == "up":
            pad = [6, 1, -4][f]
            bbox = [8 + pad, 4 + pad, 40 - pad, 36 - pad]
            a0, a1 = [205, 195, 185][f], [335, 345, 355][f]
        else:
            pad = [6, 1, -4][f]
            bbox = [8 + pad, 12 + pad, 40 - pad, 44 - pad]
            a0, a1 = [25, 15, 5][f], [155, 165, 175][f]
        alpha_outer = [220, 160, 95][f]
        alpha_inner = [255, 210, 120][f]
        w_outer = [5, 4, 3][f]
        w_inner = [2, 2, 1][f]
        d.arc(bbox, a0, a1, fill=rgba("#7fe0f0", alpha_outer), width=w_outer)
        d.arc(bbox, a0 + 4, a1 - 4, fill=rgba("#f4fbff", alpha_inner), width=w_inner)
        frames.append(img)
    return frames


def gen_fx():
    sheet = Image.new("RGBA", (144, 144), (0, 0, 0, 0))
    for row, direction in enumerate(("side", "up", "down")):
        for col, fr in enumerate(slash_frames(direction)):
            sheet.paste(fr, (col * 48, row * 48))
    save(sheet, OUT_CORE, "fx.png")


# ---------------------------------------------------------------------------
# 4) العناصر البيئية (Props) — 4 خلايا 32×48
# ---------------------------------------------------------------------------
def prop_bench():
    img = Image.new("RGBA", (32, 48), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    iron = rgba("#5e7189")
    hi = rgba("#a9bccf")
    dk = rgba("#2f3f55")
    seat = rgba("#3d5b68")
    # legs
    for lx in (4, 24):
        d.rectangle([lx, 31, lx + 3, 45], fill=dk)
        d.rectangle([lx, 33, lx + 1, 44], fill=iron)
        d.rectangle([lx - 1, 44, lx + 4, 45], fill=dk)
    # backrest
    d.rectangle([5, 20, 26, 23], fill=iron)
    d.rectangle([5, 20, 26, 20], fill=hi)
    d.rectangle([7, 24, 9, 29], fill=dk)
    d.rectangle([22, 24, 24, 29], fill=dk)
    for bx in (10, 15, 20):
        d.line([(bx, 22), (bx, 29)], fill=dk)
    # decorative curls
    d.arc([2, 18, 10, 26], 120, 300, fill=iron, width=2)
    d.arc([21, 18, 29, 26], 240, 60, fill=iron, width=2)
    # seat
    d.rectangle([2, 29, 29, 33], fill=iron)
    d.rectangle([3, 29, 28, 30], fill=hi)
    d.rectangle([4, 31, 27, 33], fill=seat)
    d.rectangle([4, 33, 27, 34], fill=dk)
    # armrests
    d.rectangle([1, 27, 3, 31], fill=hi)
    d.rectangle([28, 27, 30, 31], fill=hi)
    return img


def prop_gate():
    img = Image.new("RGBA", (32, 48), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    stone = rgba("#5b708a")
    stone_hi = rgba("#8fa6bd")
    stone_dk = rgba("#2b3c52")
    # outer arch stone
    d.rectangle([2, 8, 29, 47], fill=stone_dk)
    d.rectangle([4, 6, 27, 47], fill=stone)
    # carve inner opening
    d.rectangle([7, 13, 24, 47], fill=(0, 0, 0, 0))
    d.pieslice([7, 8, 24, 24], 180, 360, fill=(0, 0, 0, 0))
    # arch highlight stones
    d.arc([4, 6, 27, 26], 180, 360, fill=stone_hi, width=2)
    d.line([(4, 16), (4, 47)], fill=stone_hi)
    d.line([(27, 16), (27, 47)], fill=stone_dk)
    # stone block lines
    for yy in (20, 30, 40):
        d.line([(2, yy), (6, yy)], fill=stone_dk)
        d.line([(25, yy + 2), (29, yy + 2)], fill=stone_dk)
    # portal glow (pixel swirl)
    for yy in range(13, 47):
        t = (yy - 13) / 33.0
        w = int(2 + 6 * math.sin((t * 2.6 + 0.2) * math.pi) ** 2)
        col = rgba("#4fc7d9", 150)
        if 12 - w < 12:
            d.point((12 - w, yy), fill=col)
            d.point((19 + w, yy), fill=col)
    d.ellipse([11, 17, 20, 40], fill=rgba("#2e8ea6", 120))
    d.ellipse([13, 21, 18, 36], fill=rgba("#7fe6f2", 150))
    d.ellipse([14, 25, 17, 32], fill=rgba("#e8fbff", 200))
    # sparkles
    for sx, sy in ((10, 22), (22, 30), (12, 38), (21, 18), (15, 15)):
        d.point((sx, sy), fill=rgba("#d8f7ff", 230))
    # keystone
    d.polygon([(13, 3), (19, 3), (20, 9), (12, 9)], fill=stone_hi)
    d.line([(12, 9), (20, 9)], fill=stone_dk)
    return img


def prop_sign():
    img = Image.new("RGBA", (32, 48), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    wood = rgba("#8a6a45")
    wood_dk = rgba("#4b3624")
    wood_hi = rgba("#b38e61")
    # post
    d.rectangle([14, 28, 17, 46], fill=wood_dk)
    d.rectangle([15, 28, 16, 45], fill=wood)
    # board
    d.rectangle([7, 14, 24, 30], fill=wood_dk)
    d.rectangle([8, 15, 23, 29], fill=wood)
    d.line([(8, 15), (23, 15)], fill=wood_hi)
    d.line([(8, 15), (8, 29)], fill=wood_hi)
    # scribble lines
    for yy, ln in ((19, 12), (22, 9), (25, 11)):
        d.line([(10, yy), (10 + ln, yy)], fill=rgba("#3a2a1b"))
    # little nail marks
    d.point((9, 17), fill=wood_dk)
    d.point((22, 17), fill=wood_dk)
    # moss tuft
    d.line([(7, 30), (9, 32)], fill=rgba("#5e8a5e"))
    return img


def prop_lamp():
    img = Image.new("RGBA", (32, 48), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    iron = rgba("#3b4a60")
    hi = rgba("#7387a0")
    # pole
    d.rectangle([15, 16, 17, 45], fill=iron)
    d.rectangle([15, 16, 15, 45], fill=hi)
    d.rectangle([12, 44, 20, 46], fill=rgba("#263246"))
    # curved top
    d.arc([11, 8, 21, 20], 180, 360, fill=iron, width=2)
    # lantern cage
    d.rectangle([10, 13, 22, 15], fill=iron)
    d.rectangle([10, 24, 22, 26], fill=iron)
    d.line([(10, 15), (10, 24)], fill=iron)
    d.line([(22, 15), (22, 24)], fill=iron)
    # glow halo
    d.ellipse([7, 11, 25, 29], fill=rgba("#f2b35c", 45))
    d.rectangle([12, 16, 20, 23], fill=rgba("#f2b35c", 200))
    d.rectangle([13, 17, 19, 22], fill=rgba("#ffe2a8", 235))
    d.rectangle([15, 18, 17, 21], fill=rgba("#fff8e6", 255))
    return img


def prop_chest():
    img = Image.new("RGBA", (32, 48), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    wood = rgba("#7a5a38")
    wood_hi = rgba("#a8834f")
    iron = rgba("#39485e")
    glow = rgba("#ffd58a")
    d.rectangle([4, 26, 28, 44], fill=wood)
    d.arc([4, 14, 28, 30], 180, 360, fill=wood_hi, width=3)
    d.rectangle([4, 26, 28, 29], fill=wood_hi)
    for bx in (8, 22):
        d.rectangle([bx, 18, bx + 3, 44], fill=iron)
    d.rectangle([14, 30, 18, 36], fill=iron)
    d.point((16, 33), fill=glow)
    d.rectangle([2, 43, 30, 45], fill=rgba("#3d2c19"))
    return img


def prop_grub():
    img = Image.new("RGBA", (32, 48), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    body = rgba("#e8e3d3")
    hi = rgba("#fffdf2")
    dk = rgba("#a9a37f")
    d.ellipse([9, 24, 23, 38], fill=dk)
    d.ellipse([10, 23, 22, 37], fill=body)
    for yy in (27, 31, 34):
        d.arc([11, yy - 3, 21, yy + 3], 0, 180, fill=dk, width=1)
    d.ellipse([12, 25, 15, 28], fill=hi)
    d.point((14, 30), fill=rgba("#151a24"))
    d.point((18, 30), fill=rgba("#151a24"))
    d.line([(10, 20), (8, 14)], fill=dk)
    d.line([(22, 20), (24, 14)], fill=dk)
    d.point((8, 14), fill=hi)
    d.point((24, 14), fill=hi)
    return img


def prop_stag():
    img = Image.new("RGBA", (32, 48), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    wood = rgba("#6e5136")
    wood_dk = rgba("#3d2c19")
    bell = rgba("#ffd58a")
    hi = rgba("#c8a878")
    d.rectangle([14, 20, 18, 46], fill=wood_dk)
    d.rectangle([15, 20, 17, 46], fill=wood)
    d.rectangle([4, 16, 28, 20], fill=wood)
    d.rectangle([4, 16, 28, 17], fill=hi)
    for bx in (9, 16, 23):
        d.line([(bx, 20), (bx, 24)], fill=wood_dk)
        d.ellipse([bx - 3, 24, bx + 3, 31], fill=bell)
        d.point((bx, 27), fill=wood_dk)
    d.line([(16, 16), (10, 6)], fill=hi, width=2)
    d.line([(10, 6), (7, 9)], fill=hi, width=1)
    d.line([(10, 6), (13, 4)], fill=hi, width=1)
    d.line([(16, 16), (22, 6)], fill=hi, width=2)
    d.line([(22, 6), (25, 9)], fill=hi, width=1)
    d.line([(22, 6), (19, 4)], fill=hi, width=1)
    return img


def gen_props():
    sheet = Image.new("RGBA", (224, 48), (0, 0, 0, 0))
    for i, fn in enumerate(
        (prop_bench, prop_gate, prop_sign, prop_lamp, prop_chest, prop_grub, prop_stag)
    ):
        sheet.paste(fn(), (i * 32, 0))
    save(sheet, OUT_CORE, "props.png")


# ---------------------------------------------------------------------------
# 5) البلاطات (Tiles) — 4 بلاطات 16×16 في صف واحد (64×16)
# ---------------------------------------------------------------------------
def make_tiles(pal, seed, kind):
    rnd = random.Random(seed)
    img = Image.new("RGBA", (96, 16), (0, 0, 0, 0))

    # ---- tile 0: ground top ----
    t0 = Image.new("RGBA", (16, 16), pal["body"])
    d = ImageDraw.Draw(t0)
    d.rectangle([0, 0, 15, 0], fill=pal["top_hi"])
    d.rectangle([0, 1, 15, 2], fill=pal["top_mid"])
    # irregular lip
    for x in range(16):
        if rnd.random() < 0.35:
            d.point((x, 2), fill=pal["body"])
        if rnd.random() < 0.3:
            d.point((x, 3), fill=pal["top_mid"])
    # texture blotches
    for _ in range(5):
        bx = rnd.randint(1, 11)
        by = rnd.randint(5, 12)
        bw = rnd.randint(2, 4)
        bh = rnd.randint(1, 2)
        d.rectangle([bx, by, bx + bw, by + bh], fill=pal["body_dark"])
    for _ in range(6):
        d.point((rnd.randint(0, 15), rnd.randint(4, 14)), fill=pal["speck"])
    # crack
    cx = rnd.randint(4, 10)
    d.line([(cx, 4), (cx + 1, 7), (cx, 9), (cx + 2, 12)], fill=pal["shadow"])
    d.rectangle([0, 14, 15, 15], fill=pal["deep"])
    # accent tuft
    ax = rnd.randint(2, 12)
    if kind == "test":
        d.point((ax, 1), fill=pal["accent"])
        d.point((ax + 1, 1), fill=pal["accent"])
        d.point((ax, 0), fill=pal["top_hi"])
    else:
        d.line([(ax, 1), (ax, 3)], fill=pal["accent"])
        d.line([(ax + 2, 1), (ax + 2, 2)], fill=pal["accent"])
    # side edges darker
    d.line([(0, 3), (0, 13)], fill=pal["body_dark"])
    d.line([(15, 3), (15, 13)], fill=pal["body_dark"])
    img.paste(t0, (0, 0))

    # ---- tile 1: ground fill ----
    t1 = Image.new("RGBA", (16, 16), pal["body_dark"])
    d = ImageDraw.Draw(t1)
    d.rectangle([0, 0, 15, 0], fill=pal["deep"])
    for _ in range(6):
        bx = rnd.randint(0, 11)
        by = rnd.randint(2, 12)
        bw = rnd.randint(2, 5)
        bh = rnd.randint(1, 2)
        d.rectangle([bx, by, bx + bw, by + bh], fill=pal["body"])
    for _ in range(7):
        d.point((rnd.randint(0, 15), rnd.randint(1, 14)), fill=pal["speck"])
    # cracks
    cx = rnd.randint(2, 12)
    d.line([(cx, 2), (cx - 1, 6), (cx + 1, 9)], fill=pal["shadow"])
    d.line([(cx + 5, 8), (cx + 6, 13)], fill=pal["shadow"])
    d.line([(0, 15), (15, 15)], fill=pal["deep"])
    d.line([(15, 0), (15, 15)], fill=pal["shadow"])
    # moss dots for green
    if kind == "green":
        for _ in range(4):
            d.point((rnd.randint(1, 14), rnd.randint(2, 13)), fill=pal["top_mid"])
    img.paste(t1, (16, 0))

    # ---- tile 2: one-way platform ----
    t2 = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    d = ImageDraw.Draw(t2)
    d.rectangle([0, 0, 15, 0], fill=pal["top_hi"])
    d.rectangle([0, 1, 15, 2], fill=pal["top_mid"])
    d.rectangle([0, 3, 15, 4], fill=pal["body"])
    d.rectangle([0, 5, 15, 5], fill=pal["body_dark"])
    d.rectangle([0, 6, 15, 6], fill=pal["deep"])
    # hanging brackets
    for bx in (1, 12):
        d.rectangle([bx, 6, bx + 2, 8], fill=pal["body_dark"])
        d.point((bx, 9), fill=pal["deep"])
    # rivets / moss
    for rx in (4, 10):
        d.point((rx, 2), fill=pal["accent"] if kind == "green" else pal["top_hi"])
    if kind == "green":
        d.point((6, 1), fill=pal["accent"])
        d.line([(3, 6), (3, 8)], fill=pal["top_mid"])
    img.paste(t2, (32, 0))

    # ---- tile 3: spikes / thorns ----
    t3 = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    d = ImageDraw.Draw(t3)
    sp = pal["spikes"]
    peaks = [(3, 4), (8, 2), (13, 4)]
    for px, py in peaks:
        d.polygon([(px, py), (px - 2, 14), (px + 2, 14)], fill=sp["mid"])
        d.line([(px, py), (px - 1, 12)], fill=sp["tip"])
        d.point((px, py), fill=sp["tip"])
        d.line([(px + 1, 9), (px + 2, 14)], fill=sp["base"])
    d.rectangle([0, 13, 15, 15], fill=sp["base"])
    d.line([(0, 13), (15, 13)], fill=sp["mid"])
    for rx in (2, 7, 11):
        d.point((rx, 14), fill=sp["tip"])
    img.paste(t3, (48, 0))

    # ---- tile 4: جدار قابل للكسر ----
    t4 = Image.new("RGBA", (16, 16), pal["body"])
    d = ImageDraw.Draw(t4)
    d.rectangle([0, 0, 15, 0], fill=pal["top_hi"])
    d.rectangle([0, 1, 15, 2], fill=pal["body_dark"])
    for _ in range(4):
        bx = rnd.randint(1, 10)
        by = rnd.randint(4, 11)
        d.rectangle([bx, by, bx + rnd.randint(2, 4), by + 1], fill=pal["body_dark"])
    # شقوق مميزة
    d.line([(3, 3), (7, 7), (6, 11), (9, 14)], fill=pal["accent"])
    d.line([(12, 2), (10, 6), (12, 10)], fill=pal["shadow"])
    d.line([(0, 15), (15, 15)], fill=pal["deep"])
    img.paste(t4, (64, 0))

    # ---- tile 5: حمض ----
    t5 = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    d = ImageDraw.Draw(t5)
    d.rectangle([0, 4, 15, 15], fill=rgba("#4d7a2e"))
    d.rectangle([0, 4, 15, 6], fill=rgba("#8fce54"))
    d.rectangle([0, 4, 15, 4], fill=rgba("#c8f28a"))
    for _ in range(5):
        bx = rnd.randint(1, 13)
        d.ellipse(
            [bx, 8 + rnd.randint(0, 4), bx + 2, 10 + rnd.randint(0, 4)],
            fill=rgba("#b7e878"),
        )
    for _ in range(4):
        d.point((rnd.randint(0, 15), rnd.randint(5, 14)), fill=rgba("#e4ffb0"))
    img.paste(t5, (80, 0))
    return img


PAL_TEST = {
    "top_hi": rgba("#b5c8da"),
    "top_mid": rgba("#8398b2"),
    "body": rgba("#536780"),
    "body_dark": rgba("#3a4c64"),
    "deep": rgba("#27374c"),
    "shadow": rgba("#182534"),
    "speck": rgba("#6a829d"),
    "accent": rgba("#f0b85a"),
    "spikes": {"tip": rgba("#e4edf6"), "mid": rgba("#7f95b0"), "base": rgba("#3b4c63")},
}
PAL_GREEN = {
    "top_hi": rgba("#bde281"),
    "top_mid": rgba("#82b95c"),
    "body": rgba("#4c8758"),
    "body_dark": rgba("#356849"),
    "deep": rgba("#234b3a"),
    "shadow": rgba("#153325"),
    "speck": rgba("#6fa76b"),
    "accent": rgba("#f3a7c8"),
    "spikes": {"tip": rgba("#f3d7c6"), "mid": rgba("#b8624a"), "base": rgba("#5b3529")},
}


PAL_DIRT = {
    "top_hi": rgba("#cbb99a"),
    "top_mid": rgba("#9c8a6b"),
    "body": rgba("#6f6152"),
    "body_dark": rgba("#51463a"),
    "deep": rgba("#38302a"),
    "shadow": rgba("#241f1a"),
    "speck": rgba("#857563"),
    "accent": rgba("#f0b85a"),
    "spikes": {"tip": rgba("#e9e2d0"), "mid": rgba("#9b8a72"), "base": rgba("#57493a")},
}
PAL_CROSS = {
    "top_hi": rgba("#aebfd6"),
    "top_mid": rgba("#7d93b2"),
    "body": rgba("#4f6682"),
    "body_dark": rgba("#374c64"),
    "deep": rgba("#26374c"),
    "shadow": rgba("#182534"),
    "speck": rgba("#5f7a9c"),
    "accent": rgba("#8fe6f2"),
    "spikes": {"tip": rgba("#e4edf6"), "mid": rgba("#7f95b0"), "base": rgba("#3b4c63")},
}


PAL_FUNGAL = {
    "top_hi": rgba("#c8b8e8"),
    "top_mid": rgba("#9678b8"),
    "body": rgba("#5c4a78"),
    "body_dark": rgba("#453a5c"),
    "deep": rgba("#322a44"),
    "shadow": rgba("#201a30"),
    "speck": rgba("#7a639e"),
    "accent": rgba("#f0a8c8"),
    "spikes": {"tip": rgba("#f0d7e8"), "mid": rgba("#a87aa8"), "base": rgba("#5c405e")},
}
PAL_FOG = {
    "top_hi": rgba("#a8d8c8"),
    "top_mid": rgba("#6fa898"),
    "body": rgba("#466e66"),
    "body_dark": rgba("#33524c"),
    "deep": rgba("#233a36"),
    "shadow": rgba("#152522"),
    "speck": rgba("#5d8a7e"),
    "accent": rgba("#ffe28a"),
    "spikes": {"tip": rgba("#e4f2e8"), "mid": rgba("#7fa89a"), "base": rgba("#40594f")},
}
PAL_CITY = {
    "top_hi": rgba("#c8d4e8"),
    "top_mid": rgba("#8fa4c0"),
    "body": rgba("#5c7492"),
    "body_dark": rgba("#425670"),
    "deep": rgba("#2f4057"),
    "shadow": rgba("#1d2a3a"),
    "speck": rgba("#7590b0"),
    "accent": rgba("#8fe6f2"),
    "spikes": {"tip": rgba("#eef4ff"), "mid": rgba("#93a9c4"), "base": rgba("#46586e")},
}
PAL_CRYSTAL = {
    "top_hi": rgba("#ffd3e8"),
    "top_mid": rgba("#e88ab8"),
    "body": rgba("#9a5480"),
    "body_dark": rgba("#7a4066"),
    "deep": rgba("#572c4a"),
    "shadow": rgba("#3a1e32"),
    "speck": rgba("#c474a4"),
    "accent": rgba("#c8f28a"),
    "spikes": {"tip": rgba("#ffeaf6"), "mid": rgba("#d88ab8"), "base": rgba("#7a4a6e")},
}


def gen_tiles():
    save(make_tiles(PAL_TEST, 11, "test"), OUT_TEST, "tiles.png")
    save(make_tiles(PAL_GREEN, 29, "green"), OUT_GREEN, "tiles.png")
    save(make_tiles(PAL_DIRT, 41, "test"), OUT_DIRT, "tiles.png")
    save(make_tiles(PAL_CROSS, 53, "test"), OUT_CROSS, "tiles.png")
    save(make_tiles(PAL_FUNGAL, 71, "green"), OUT_FUNGAL, "tiles.png")
    save(make_tiles(PAL_FOG, 83, "green"), OUT_FOG, "tiles.png")
    save(make_tiles(PAL_CITY, 97, "test"), OUT_CITY, "tiles.png")
    save(make_tiles(PAL_CRYSTAL, 109, "test"), OUT_CRYSTAL, "tiles.png")


# ---------------------------------------------------------------------------
# 6) خلفيات Parallax — 480×270 لكل طبقة، قابلة للتكرار أفقيًا
# ---------------------------------------------------------------------------
W, H = 480, 270


def wrap_x(draw_fn, x, w=W):
    """يرسم الشكل عند x ثم يعيده عند x±w لضمان التكرار الأفقي."""
    for dx in (-w, 0, w):
        draw_fn(x + dx)


def gen_bg_test_far(out=None):
    out = out or OUT_TEST
    rnd = random.Random(101)
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    # distant cavern wall silhouettes
    for layer, (col, base) in enumerate(
        ((rgba("#101d33"), 190), (rgba("#0d182b"), 214))
    ):
        # rolling top silhouette (stalactite-like hanging masses)
        pts = [(0, H)]
        x = 0
        y = base - 90 + layer * 18
        pts.append((0, 90 + layer * 30))
        while x < W:
            w = rnd.randint(36, 70)
            top = rnd.randint(10 + layer * 25, 90 + layer * 30)
            bot = rnd.randint(96 + layer * 22, 150 + layer * 22)
            mid = x + w // 2
            pts += [(x, top), (mid, bot), (x + w, top - rnd.randint(0, 8))]
            x += w
        pts.append((W, 90 + layer * 30))
        pts.append((W, H))
        wrap_x(lambda ox: d.polygon([(px + ox, py) for px, py in pts], fill=col), 0)
    # hanging stalactites
    for _ in range(26):
        sx = rnd.randint(0, W - 1)
        sw = rnd.randint(4, 10)
        sl = rnd.randint(18, 62)
        col = rgba("#142339", 230)
        wrap_x(
            lambda ox, sx=sx, sw=sw, sl=sl: d.polygon(
                [(sx + ox - sw, 0), (sx + ox + sw, 0), (sx + ox, sl)], fill=col
            ),
            0,
        )
    # distant glowing spores / crystals
    for _ in range(46):
        gx = rnd.randint(0, W - 1)
        gy = rnd.randint(40, 230)
        c = rnd.choice(
            [rgba("#2f5d7a", 190), rgba("#3f7896", 170), rgba("#26506b", 200)]
        )
        wrap_x(lambda ox, gx=gx, gy=gy, c=c: d.point((gx + ox, gy), fill=c), 0)
        if rnd.random() < 0.25:
            wrap_x(
                lambda ox, gx=gx, gy=gy, c=c: d.rectangle(
                    [gx + ox, gy, gx + ox, gy + 2], fill=c
                ),
                0,
            )
    save(img, out, "bg_far.png")


def gen_bg_test_mid(out=None):
    out = out or OUT_TEST
    rnd = random.Random(202)
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    col = rgba("#1a2c46")
    col_hi = rgba("#243a59")
    # big pillars
    for px in (60, 250, 410):
        w = rnd.randint(26, 40)
        h_top = rnd.randint(10, 40)
        top = h_top

        def pillar(ox, px=px, w=w, top=top):
            d.rectangle([px + ox, top, px + ox + w, H], fill=col)
            d.rectangle([px + ox, top, px + ox + w // 3, H], fill=col_hi)
            # capital
            d.rectangle([px + ox - 6, top, px + ox + w + 6, top + 8], fill=col)
            d.rectangle([px + ox - 3, top + 8, px + ox + w + 3, top + 12], fill=col_hi)
            # broken edges
            d.rectangle([px + ox - 6, top, px + ox - 2, top + 22], fill=col)

        wrap_x(pillar, 0)
    # ruined arches
    for ax in (140, 330):

        def arch(ox, ax=ax):
            d.arc([ax - 46 + ox, 40, ax + 46 + ox, 150], 180, 360, fill=col, width=10)
            d.line([(ax - 46 + ox, 90), (ax - 46 + ox, 170)], fill=col, width=10)
            d.line([(ax + 46 + ox, 90), (ax + 46 + ox, 150)], fill=col, width=10)
            d.arc([ax - 38 + ox, 46, ax + 38 + ox, 134], 190, 280, fill=col_hi, width=2)

        wrap_x(arch, 0)
    # hanging chains / vines
    for cx in (110, 205, 300, 455):
        ln = rnd.randint(30, 80)

        def chain(ox, cx=cx, ln=ln):
            for yy in range(0, ln, 6):
                d.rectangle([cx + ox, yy, cx + ox + 1, yy + 3], fill=rgba("#2c4767"))

        wrap_x(chain, 0)
    # lantern glows
    for lx, ly in ((70, 96), (260, 70), (418, 108)):
        for r, a in ((16, 18), (9, 32), (4, 70)):

            def glow(ox, lx=lx, ly=ly, r=r, a=a):
                d.ellipse(
                    [lx - r + ox, ly - r, lx + r + ox, ly + r], fill=rgba("#f2b35c", a)
                )

            wrap_x(glow, 0)

        def lamp(ox, lx=lx, ly=ly):
            d.rectangle(
                [lx - 2 + ox, ly - 3, lx + 2 + ox, ly + 3], fill=rgba("#ffdca0", 235)
            )
            d.rectangle(
                [lx - 3 + ox, ly - 4, lx + 3 + ox, ly - 3], fill=rgba("#35496a")
            )
            d.line([(lx + ox, ly - 12), (lx + ox, ly - 4)], fill=rgba("#35496a"))

        wrap_x(lamp, 0)
    save(img, out, "bg_mid.png")


def leaf_polygon(cx, cy, length, angle, width):
    pts = []
    tipx = cx + math.cos(angle) * length
    tipy = cy + math.sin(angle) * length
    nx, ny = -math.sin(angle), math.cos(angle)
    pts.append((cx, cy))
    for t in (0.25, 0.5, 0.75):
        m = math.sin(t * math.pi) * width
        px = cx + math.cos(angle) * length * t
        py = cy + math.sin(angle) * length * t
        pts.append((px + nx * m / 2, py + ny * m / 2))
    pts.append((tipx, tipy))
    for t in (0.75, 0.5, 0.25):
        m = math.sin(t * math.pi) * width
        px = cx + math.cos(angle) * length * t
        py = cy + math.sin(angle) * length * t
        pts.append((px - nx * m / 2, py - ny * m / 2))
    return pts


def gen_bg_green_far():
    rnd = random.Random(303)
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    # massive distant leaves
    for _ in range(26):
        cx = rnd.randint(0, W - 1)
        cy = rnd.randint(40, 240)
        length = rnd.randint(70, 150)
        angle = rnd.uniform(-1.2, 1.2) + (0 if rnd.random() < 0.5 else math.pi)
        width = rnd.randint(26, 54)
        col = rnd.choice([rgba("#0e2c2a"), rgba("#123630"), rgba("#0c2526")])
        poly = leaf_polygon(cx, cy, length, angle, width)
        wrap_x(
            lambda ox, poly=poly, col=col: d.polygon(
                [(px + ox, py) for px, py in poly], fill=col
            ),
            0,
        )
    # curved vine strokes
    for _ in range(8):
        vx = rnd.randint(0, W - 1)
        amp = rnd.randint(20, 50)
        ph = rnd.uniform(0, 6.28)

        def vine(ox, vx=vx, amp=amp, ph=ph):
            pts = [
                (vx + ox + math.sin(yy / 34.0 + ph) * amp * 0.3, yy)
                for yy in range(0, H, 6)
            ]
            d.line(pts, fill=rgba("#164039"), width=rnd.choice([2, 3]))

        wrap_x(vine, 0)
    # glowing spores
    for _ in range(54):
        gx = rnd.randint(0, W - 1)
        gy = rnd.randint(30, 240)
        c = rnd.choice(
            [rgba("#7fe3c9", 150), rgba("#e6a6c8", 150), rgba("#a7d98a", 130)]
        )
        wrap_x(lambda ox, gx=gx, gy=gy, c=c: d.point((gx + ox, gy), fill=c), 0)
    save(img, OUT_GREEN, "bg_far.png")


def gen_bg_green_mid():
    rnd = random.Random(404)
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    # tree trunks
    for tx in (40, 190, 360):
        tw = rnd.randint(22, 32)

        def trunk(ox, tx=tx, tw=tw):
            d.polygon(
                [
                    (tx - tw // 2 + ox, H),
                    (tx - tw // 2 + 8 + ox, 60),
                    (tx + ox - 2, 30),
                    (tx + ox + 4, 30),
                    (tx + tw // 2 - 6 + ox, 60),
                    (tx + tw // 2 + ox, H),
                ],
                fill=rgba("#1c4a3f"),
            )
            d.line(
                [(tx - tw // 4 + ox, 70), (tx - tw // 3 + ox, H)], fill=rgba("#256050")
            )
            d.line(
                [(tx + tw // 4 + ox, 90), (tx + tw // 3 + ox, H)], fill=rgba("#143a33")
            )
            # root flare
            d.polygon(
                [
                    (tx - tw // 2 + ox, H),
                    (tx - tw + ox, H),
                    (tx - tw // 2 + 4 + ox, H - 22),
                ],
                fill=rgba("#1c4a3f"),
            )
            d.polygon(
                [
                    (tx + tw // 2 + ox, H),
                    (tx + tw + ox, H),
                    (tx + tw // 2 - 4 + ox, H - 22),
                ],
                fill=rgba("#1c4a3f"),
            )

        wrap_x(trunk, 0)
    # big foreground leaves
    for _ in range(18):
        cx = rnd.randint(0, W - 1)
        cy = rnd.randint(0, 120)
        length = rnd.randint(50, 100)
        angle = rnd.uniform(-0.4, 1.8)
        if rnd.random() < 0.5:
            angle = math.pi - angle
        width = rnd.randint(18, 34)
        col = rnd.choice([rgba("#1f5a45"), rgba("#27684f"), rgba("#184a3c")])
        poly = leaf_polygon(cx, cy, length, angle, width)
        wrap_x(
            lambda ox, poly=poly, col=col: d.polygon(
                [(px + ox, py) for px, py in poly], fill=col
            ),
            0,
        )
        midx = cx + math.cos(angle) * length * 0.8
        midy = cy + math.sin(angle) * length * 0.8
        wrap_x(
            lambda ox, cx=cx, cy=cy, midx=midx, midy=midy: d.line(
                [(cx + ox, cy), (midx + ox, midy)], fill=rgba("#3a8a63")
            ),
            0,
        )
    # pink blossoms
    for _ in range(22):
        bx = rnd.randint(0, W - 1)
        by = rnd.randint(20, 170)
        c = rnd.choice(
            [rgba("#f3a7c8", 230), rgba("#ffd0e2", 220), rgba("#e58bb4", 220)]
        )
        wrap_x(
            lambda ox, bx=bx, by=by, c=c: (
                d.rectangle([bx - 1 + ox, by, bx + 1 + ox, by + 1], fill=c),
                d.point((bx + ox, by - 1), fill=c),
            ),
            0,
        )
    save(img, OUT_GREEN, "bg_mid.png")


def gen_bg_dirt_far():
    rnd = random.Random(707)
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    for _ in range(40):
        gx, gy = rnd.randint(0, W - 1), rnd.randint(20, 150)
        c = rnd.choice([rgba("#3a3f4d", 160), rgba("#464a55", 140)])
        wrap_x(lambda ox, gx=gx, gy=gy, c=c: d.point((gx + ox, gy), fill=c), 0)

    def roofs(ox):
        x = -10
        while x < W:
            w = rnd.randint(46, 84)
            h = rnd.randint(58, 108)
            base = 232
            d.rectangle([x + ox, base - h, x + w + ox, base], fill=rgba("#232936"))
            d.polygon(
                [
                    (x - 4 + ox, base - h),
                    (x + w // 2 + ox, base - h - 18),
                    (x + w + 4 + ox, base - h),
                ],
                fill=rgba("#1a2029"),
            )
            x += w + 8

    wrap_x(roofs, 0)
    save(img, OUT_DIRT, "bg_far.png")


def gen_bg_dirt_mid():
    rnd = random.Random(808)
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    for hx in (30, 210, 380):
        w = rnd.randint(84, 110)
        h = rnd.randint(90, 130)
        base = 252

        def house(ox, hx=hx, w=w, h=h, base=base):
            d.rectangle([hx + ox, base - h, hx + w + ox, base], fill=rgba("#171d29"))
            d.polygon(
                [
                    (hx - 8 + ox, base - h),
                    (hx + w // 2 + ox, base - h - 26),
                    (hx + w + 8 + ox, base - h),
                ],
                fill=rgba("#11161f"),
            )
            d.rectangle(
                [hx + w // 2 - 9 + ox, base - 34, hx + w // 2 + 9 + ox, base],
                fill=rgba("#0b0f16"),
            )
            for wy in range(base - h + 14, base - 44, 24):
                for wx in (hx + 14, hx + w - 26):
                    d.rectangle(
                        [wx + ox, wy, wx + 12 + ox, wy + 14], fill=rgba("#f2b35c", 150)
                    )

        wrap_x(house, 0)
    for lx in (120, 300, 460):

        def lamp(ox, lx=lx):
            d.rectangle([lx + ox, 168, lx + 2 + ox, 252], fill=rgba("#0d1219"))
            d.ellipse([lx - 6 + ox, 156, lx + 10 + ox, 172], fill=rgba("#f2b35c", 60))
            d.rectangle([lx - 2 + ox, 160, lx + 4 + ox, 168], fill=rgba("#ffdca0", 220))

        wrap_x(lamp, 0)
    save(img, OUT_DIRT, "bg_mid.png")


# ---------------------------------------------------------------------------
# 7) الزعماء — خلية 48×48، 6 أعمدة × 2 صفوف (إطار لكل زعيم ×2)
# ---------------------------------------------------------------------------
def boss_frame(idx, i):
    img = Image.new("RGBA", (48, 48), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    bob = [0, 1][i % 2]
    if idx == 0:  # الفارس الزائف: مدرّع ضخم بمطرقة
        d.ellipse([12, 16 + bob, 36, 42], fill=rgba("#8fa3b8"))
        d.ellipse([15, 18 + bob, 33, 32], fill=rgba("#b9c8d8"))
        d.rectangle([16, 6 + bob, 32, 18 + bob], fill=rgba("#6d8299"))
        d.rectangle([20, 12 + bob, 28, 14 + bob], fill=rgba("#ffb454"))
        d.line([(34, 20 + bob), (44, 10 + bob)], fill=rgba("#7a5a38"), width=3)
        d.rectangle([38, 4 + bob, 47, 13 + bob], fill=rgba("#54687f"))
    elif idx == 1:  # أم الجروز: ذبابة ضخمة
        for sgn in (-1, 1):
            pts = [
                (24, 20),
                (24 + sgn * 20, 6 + bob),
                (24 + sgn * 22, 16),
                (24 + sgn * 8, 24),
            ]
            d.polygon(pts, fill=rgba("#bfe2e6", 200))
        d.ellipse([14, 14 + bob, 34, 36], fill=rgba("#2f777c"))
        d.ellipse([18, 16 + bob, 30, 26], fill=rgba("#55a4a4"))
        d.rectangle([21, 30 + bob, 27, 38 + bob], fill=rgba("#9cf0da"))
        d.point((20, 18 + bob), fill=rgba("#ffcf6b"))
        d.point((28, 18 + bob), fill=rgba("#ffcf6b"))
    elif idx == 2:  # المفترس الكئيب: وحش أرضي
        d.ellipse([8, 22 + bob, 40, 44], fill=rgba("#5c6e4e"))
        d.ellipse([11, 24 + bob, 37, 38], fill=rgba("#7fa86b"))
        d.ellipse([14, 16 + bob, 34, 30], fill=rgba("#8fb77c"))
        d.point((20, 20 + bob), fill=rgba("#ffd9e6"))
        d.point((28, 20 + bob), fill=rgba("#ffd9e6"))
        d.arc([18, 26 + bob, 30, 34 + bob], 20, 160, fill=rgba("#2e3d26"), width=2)
        for lx in (12, 34):
            d.line([(lx, 40), (lx - 3, 46)], fill=rgba("#3f5c36"), width=3)
    elif idx == 3:  # ملك الذباب المنتقم: ذبابة حمراء متوجة
        for sgn in (-1, 1):
            pts = [
                (24, 18),
                (24 + sgn * 18, 4 + bob),
                (24 + sgn * 18, 14),
                (24 + sgn * 7, 22),
            ]
            d.polygon(pts, fill=rgba("#e8b7b0", 210))
        d.ellipse([16, 14 + bob, 32, 34], fill=rgba("#9a4a3a"))
        d.ellipse([19, 16 + bob, 29, 24], fill=rgba("#c46a52"))
        for tx in (19, 24, 29):
            d.polygon(
                [(tx - 2, 12 + bob), (tx, 6 + bob), (tx + 2, 12 + bob)],
                fill=rgba("#ffd58a"),
            )
        d.point((21, 19 + bob), fill=rgba("#ffe28a"))
        d.point((27, 19 + bob), fill=rgba("#ffe28a"))
    elif idx == 4:  # هورنت: نحيفة حمراء برمح وخيوط
        d.polygon(
            [(20, 16 + bob), (16, 38), (28, 38), (26, 16 + bob)], fill=rgba("#7e2430")
        )
        d.ellipse([19, 6 + bob, 29, 17 + bob], fill=rgba("#a83a44"))
        d.point((22, 11 + bob), fill=rgba("#ffd9e6"))
        d.point((26, 11 + bob), fill=rgba("#ffd9e6"))
        d.line([(28, 22 + bob), (44, 14 + bob)], fill=rgba("#e8e3d3"), width=2)
        d.line([(20, 18 + bob), (6, 8 + bob)], fill=rgba("#d8c9a8"), width=1)
        d.line([(6, 8 + bob), (10, 26 + bob)], fill=rgba("#d8c9a8"), width=1)
    elif idx == 5:  # حامل الطحالب الضخم: خنفساء مدرعة خضراء
        d.ellipse([6, 18 + bob, 42, 42], fill=rgba("#4c6e46"))
        d.ellipse([10, 20 + bob, 38, 36], fill=rgba("#6fa05e"))
        d.arc([12, 20 + bob, 36, 38 + bob], 180, 360, fill=rgba("#3f5c36"), width=2)
        d.ellipse([36, 22 + bob, 45, 32 + bob], fill=rgba("#5c8452"))
        d.point((41, 26 + bob), fill=rgba("#ffb454"))
        for lx in (12, 24, 36):
            d.line([(lx, 38), (lx - 2, 45)], fill=rgba("#2e4429"), width=3)
        d.point((16, 22 + bob), fill=rgba("#b9d6a0"))
        d.point((26, 21 + bob), fill=rgba("#b9d6a0"))
    elif idx == 6:  # سيدة السرعوف: نحيلة بمخالب
        d.polygon(
            [(21, 18 + bob), (17, 40), (29, 40), (27, 18 + bob)], fill=rgba("#6e3a2a")
        )
        d.ellipse([20, 7 + bob, 28, 18 + bob], fill=rgba("#a86444"))
        d.point((22, 12 + bob), fill=rgba("#ffd9e6"))
        d.point((26, 12 + bob), fill=rgba("#ffd9e6"))
        d.line([(27, 24 + bob), (40, 14 + bob)], fill=rgba("#e8e3d3"), width=2)
        d.line([(40, 14 + bob), (44, 20 + bob)], fill=rgba("#e8e3d3"), width=2)
        d.line([(21, 24 + bob), (8, 16 + bob)], fill=rgba("#c8b898"), width=1)
        d.arc([4, 6 + bob, 16, 18 + bob], 90, 270, fill=rgba("#e8d9a8"), width=2)
    elif idx == 7:  # أومو: قنديل ضخم
        d.pieslice([8, 6 + bob, 40, 40 + bob], 180, 360, fill=rgba("#7fb6d9", 225))
        d.pieslice([13, 10 + bob, 35, 36 + bob], 180, 360, fill=rgba("#bfe2f2", 230))
        for tx in (15, 21, 27, 33):
            d.line([(tx, 26 + bob), (tx - 2, 44)], fill=rgba("#6f9fd8"), width=2)
        d.point((20, 16 + bob), fill=rgba("#16283f"))
        d.point((28, 16 + bob), fill=rgba("#16283f"))
    elif idx == 8:  # سيد الروح: كرة روحية بأجنحة
        d.ellipse([14, 10 + bob, 34, 34], fill=rgba("#bfe2f2", 200))
        d.ellipse([18, 14 + bob, 30, 28], fill=rgba("#e8f6ff", 230))
        for sgn in (-1, 1):
            pts = [
                (18 if sgn < 0 else 30, 16 + bob),
                (24 + sgn * 20, 4 + bob),
                (24 + sgn * 16, 18 + bob),
            ]
            d.polygon(pts, fill=rgba("#7fd6ea", 150))
        d.point((21, 20 + bob), fill=rgba("#2f6f8a"))
        d.point((27, 20 + bob), fill=rgba("#2f6f8a"))
    elif idx == 9:  # محارب الروح: فارس أبيض شبحي
        d.polygon(
            [(19, 18 + bob), (15, 42), (31, 42), (28, 18 + bob)], fill=rgba("#cfe3f2")
        )
        d.ellipse([19, 6 + bob, 29, 18 + bob], fill=rgba("#eef6fb"))
        d.point((22, 12 + bob), fill=rgba("#2f6f8a"))
        d.point((26, 12 + bob), fill=rgba("#2f6f8a"))
        d.line([(28, 24 + bob), (42, 16 + bob)], fill=rgba("#9fe6f2"), width=2)
        d.line([(20, 20 + bob), (10, 28 + bob)], fill=rgba("#7fd6ea"), width=1)
    elif idx == 10:  # فارس الحراس: خوذة مستديرة
        d.ellipse([12, 14 + bob, 36, 40], fill=rgba("#8fa3b8"))
        d.rectangle([17, 8 + bob, 31, 18 + bob], fill=rgba("#b9c8d8"))
        d.rectangle([20, 14 + bob, 28, 16 + bob], fill=rgba("#16283f"))
        d.line([(32, 22 + bob), (42, 12 + bob)], fill=rgba("#e8e3d3"), width=2)
        d.arc([18, 18 + bob, 30, 28 + bob], 0, 180, fill=rgba("#54687f"), width=2)
    elif idx == 11:  # الجامع: حامل جرار
        d.polygon(
            [(20, 20 + bob), (16, 44), (30, 44), (28, 20 + bob)], fill=rgba("#3a4a63")
        )
        d.ellipse([20, 8 + bob, 29, 19 + bob], fill=rgba("#a9bccf"))
        d.point((23, 13 + bob), fill=rgba("#ffd58a"))
        d.point((26, 13 + bob), fill=rgba("#ffd58a"))
        d.ellipse([6, 26 + bob, 18, 40 + bob], outline=rgba("#e8d9a8"), width=2)
        d.ellipse([30, 26 + bob, 42, 40 + bob], outline=rgba("#e8d9a8"), width=2)
    elif idx == 12:  # حارس الكريستال: جسم كريستالي وردي
        d.polygon(
            [(24, 4 + bob), (34, 22 + bob), (30, 44), (18, 44), (14, 22 + bob)],
            fill=rgba("#c86a9a"),
        )
        d.polygon(
            [(24, 8 + bob), (29, 22 + bob), (26, 38), (21, 22 + bob)],
            fill=rgba("#f0a8c8"),
        )
        d.point((21, 20 + bob), fill=rgba("#ffffff"))
        d.point((27, 20 + bob), fill=rgba("#ffffff"))
        d.line([(14, 24 + bob), (4, 16 + bob)], fill=rgba("#f0b7d4"), width=2)
        d.line([(34, 24 + bob), (44, 16 + bob)], fill=rgba("#f0b7d4"), width=2)
    else:  # الحارس الغاضب: كريستال أكثر توهجًا
        d.polygon(
            [(24, 2 + bob), (35, 22 + bob), (31, 46), (17, 46), (13, 22 + bob)],
            fill=rgba("#e85a8a"),
        )
        d.polygon(
            [(24, 6 + bob), (30, 22 + bob), (27, 40), (20, 22 + bob)],
            fill=rgba("#ffb7d4"),
        )
        d.point((20, 18 + bob), fill=rgba("#ffffff"))
        d.point((28, 18 + bob), fill=rgba("#ffffff"))
        d.line([(13, 22 + bob), (2, 12 + bob)], fill=rgba("#ffd3e8"), width=3)
        d.line([(35, 22 + bob), (46, 12 + bob)], fill=rgba("#ffd3e8"), width=3)
    return img


def gen_bosses():
    sheet = Image.new("RGBA", (288, 144), (0, 0, 0, 0))
    for n in range(28):
        idx = n // 2
        i = n % 2
        sheet.paste(boss_frame(idx, i), ((n % 6) * 48, (n // 6) * 48))
    save(sheet, OUT_CORE, "bosses.png")


def gen_charm_icons():
    sheet = Image.new("RGBA", (352, 16), (0, 0, 0, 0))
    cols = [
        "#8fe6f2",
        "#ffd58a",
        "#b9c8d8",
        "#ff8a8a",
        "#7fe0f0",
        "#a7d98a",
        "#f3a7c8",
        "#cfe3f2",
        "#e8d9a8",
        "#9fe6f2",
        "#b7e878",
        "#f0b7d4",
        "#ffb454",
        "#7fd6ea",
        "#d8c9a8",
        "#ff9a6c",
        "#c8a8e8",
        "#8fe6c8",
        "#ffd3e8",
        "#a8c8ff",
        "#f2d38a",
        "#e8e3d3",
    ]
    for idx in range(22):
        cell = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
        d = ImageDraw.Draw(cell)
        c = rgba(cols[idx])
        cx, cy = 8, 8
        if idx % 3 == 0:
            d.ellipse([cx - 5, cy - 5, cx + 5, cy + 5], outline=c, width=2)
            d.point((cx, cy), fill=c)
        elif idx % 3 == 1:
            d.line([(cx - 5, cy + 5), (cx, cy - 6), (cx + 5, cy + 5)], fill=c, width=2)
            d.line([(cx, cy - 6), (cx, cy + 4)], fill=c)
        else:
            d.rectangle([cx - 4, cy - 4, cx + 4, cy + 4], outline=c, width=2)
            d.point((cx, cy - 6), fill=c)
            d.point((cx - 6, cy), fill=c)
            d.point((cx + 6, cy), fill=c)
        sheet.paste(cell, (idx * 16, 0))
    save(sheet, OUT_CORE, "charms.png")


def gen_bgs():
    gen_bg_test_far()
    gen_bg_test_mid()
    gen_bg_green_far()
    gen_bg_green_mid()
    gen_bg_dirt_far()
    gen_bg_dirt_mid()
    gen_bg_test_far(OUT_CROSS)
    gen_bg_test_mid(OUT_CROSS)
    # خلفيات المناطق الجديدة: مشتقة من نفس المولّدات ببذور مختلفة عبر إعادة التوجيه
    gen_bg_test_far(OUT_FOG)
    gen_bg_test_mid(OUT_FOG)
    gen_bg_test_far(OUT_CITY)
    gen_bg_test_mid(OUT_CITY)
    gen_bg_test_far(OUT_CRYSTAL)
    gen_bg_green_mid()
    import shutil

    for name in ("bg_far.png", "bg_mid.png"):
        shutil.copyfile(os.path.join(OUT_GREEN, name), os.path.join(OUT_FUNGAL, name))
        shutil.copyfile(
            os.path.join(OUT_CRYSTAL, "bg_far.png"),
            os.path.join(OUT_CRYSTAL, "bg_far.png"),
        ) if False else None
    shutil.copyfile(
        os.path.join(OUT_GREEN, "bg_mid.png"), os.path.join(OUT_CRYSTAL, "bg_mid.png")
    )


def main():
    gen_knight()
    gen_enemies()
    gen_fx()
    gen_props()
    gen_bosses()
    gen_charm_icons()
    gen_tiles()
    gen_bgs()
    print("done.")


if __name__ == "__main__":
    main()
