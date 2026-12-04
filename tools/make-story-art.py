"""Draws the art for the Matix story games (matix-topicgames.js / matix-runner.js) with Pillow,
so the games show Matix's own pictures instead of emojis.
usage: python3 tools/make-story-art.py   ->  arcade/img/story/<name>.png  (384 x 384)
Every sprite is drawn at 1536 px with a dark outline, flat colour, a soft shadow side and a highlight,
then downsampled so edges stay smooth. The app gets these files through tools/sync-arcade.sh."""
import math, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'arcade', 'img', 'story')
os.makedirs(OUT, exist_ok=True)
K = 12; S = 128 * K; OUTPX = 384
OL = (31, 26, 58, 255)   # outline colour
LW = 5 * K // 2          # outline width


def hexc(h, a=255):
    h = h.lstrip('#'); return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4)) + (a,)
def mix(a, b, t): return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(4))
def dark(c, t=.28): return mix(c, (0, 0, 0, c[3]), t)
def light(c, t=.45): return mix(c, (255, 255, 255, c[3]), t)
def P(v): return v * S / 100  # percent -> pixels


class Art:
    def __init__(self):
        self.im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); self.d = ImageDraw.Draw(self.im)
    # ---- primitives (coordinates in percent of the sprite) ----
    def ell(self, x0, y0, x1, y1, c, shade=True, ol=True):
        c = hexc(c) if isinstance(c, str) else c; b = [P(x0), P(y0), P(x1), P(y1)]
        self.d.ellipse(b, fill=c, outline=OL if ol else None, width=LW if ol else 0)
        if shade:
            w, h = b[2] - b[0], b[3] - b[1]
            self.d.chord([b[0] + LW, b[1] + LW, b[2] - LW, b[3] - LW], 20, 160, fill=dark(c, .18))
            self.d.ellipse([b[0] + w * .2, b[1] + h * .14, b[0] + w * .45, b[1] + h * .32], fill=light(c, .55))
    def poly(self, pts, c, shade=False, ol=True):
        c = hexc(c) if isinstance(c, str) else c; q = [(P(x), P(y)) for x, y in pts]
        self.d.polygon(q, fill=c, outline=OL if ol else None, width=LW if ol else 0)
    def rect(self, x0, y0, x1, y1, c, r=4, ol=True, shade=True):
        c = hexc(c) if isinstance(c, str) else c; b = [P(x0), P(y0), P(x1), P(y1)]
        self.d.rounded_rectangle(b, radius=P(r), fill=c, outline=OL if ol else None, width=LW if ol else 0)
        if shade and b[3] - b[1] > P(8):
            self.d.rounded_rectangle([b[0] + LW, b[3] - (b[3] - b[1]) * .3, b[2] - LW, b[3] - LW], radius=P(r) * .6, fill=dark(c, .16))
            self.d.rounded_rectangle([b[0] + LW * 2, b[1] + LW * 2, b[0] + (b[2] - b[0]) * .4, b[1] + LW * 3.4], radius=LW, fill=light(c, .5))
    def line(self, pts, c='#1f1a3a', w=3):
        c = hexc(c) if isinstance(c, str) else c
        self.d.line([(P(x), P(y)) for x, y in pts], fill=c, width=int(w * K), joint='curve')
    def arc(self, x0, y0, x1, y1, a0, a1, c, w=3):
        self.d.arc([P(x0), P(y0), P(x1), P(y1)], a0, a1, fill=hexc(c), width=int(w * K))
    def eyes(self, x, y, gap=10, r=4, look=1):
        for dx in (-gap / 2, gap / 2):
            self.ell(x + dx - r, y - r, x + dx + r, y + r, '#ffffff', shade=False)
            self.ell(x + dx - r * .5 + look, y - r * .45, x + dx + r * .5 + look, y + r * .55, '#1f1a3a', shade=False, ol=False)
    def smile(self, x, y, w=10, c='#1f1a3a'):
        self.arc(x - w / 2, y - w / 3, x + w / 2, y + w / 3, 20, 160, c, 2.4)
    def save(self, name):
        sh = Image.new('RGBA', (S, S), (0, 0, 0, 0))
        sh.paste((0, 0, 0, 70), (0, 0), self.im.split()[3]); sh = sh.filter(ImageFilter.GaussianBlur(K * 3))
        base = Image.new('RGBA', (S, S), (0, 0, 0, 0)); base.alpha_composite(sh, (K * 2, K * 4)); base.alpha_composite(self.im)
        # soft light from the top left: brighten that side, deepen the far side (only inside the sprite)
        a = np.array(base).astype(np.float32); yy, xx = np.mgrid[0:S, 0:S] / S
        f = 1.12 - .26 * np.clip((xx * .45 + yy * .75), 0, 1.2)
        a[..., :3] = np.clip(a[..., :3] * f[..., None], 0, 255)
        base = Image.fromarray(a.astype(np.uint8), 'RGBA')
        base.resize((OUTPX, OUTPX), Image.LANCZOS).save(os.path.join(OUT, name + '.png'), optimize=True)


SPRITES = {}
def sprite(name):
    def wrap(f): SPRITES[name] = f; return f
    return wrap

# ------------------------------------------------------------------ sky & nature
@sprite('sun')
def _(a):
    for i in range(12):
        t = i * math.pi / 6; a.poly([(50 + 30 * math.cos(t - .16), 50 + 30 * math.sin(t - .16)), (50 + 46 * math.cos(t), 50 + 46 * math.sin(t)), (50 + 30 * math.cos(t + .16), 50 + 30 * math.sin(t + .16))], '#fb923c')
    a.ell(22, 22, 78, 78, '#fde047'); a.eyes(50, 46, 16, 4); a.smile(50, 58, 16)
@sprite('cloud')
def _(a):
    a.ell(8, 40, 46, 76, '#f1f5f9'); a.ell(30, 24, 72, 70, '#ffffff'); a.ell(54, 38, 92, 76, '#f1f5f9'); a.rect(16, 54, 84, 76, '#f8fafc', r=10, ol=False, shade=False)
@sprite('storm')
def _(a):
    a.ell(8, 22, 46, 58, '#64748b'); a.ell(30, 8, 72, 52, '#94a3b8'); a.ell(54, 20, 92, 58, '#64748b')
    a.poly([(52, 50), (36, 76), (50, 76), (42, 96), (66, 66), (52, 66), (60, 50)], '#facc15')
@sprite('bolt')
def _(a): a.poly([(60, 4), (22, 56), (46, 56), (36, 96), (80, 40), (54, 40), (66, 4)], '#facc15')
@sprite('snow')
def _(a):
    for i in range(6):
        t = i * math.pi / 3; x, y = 50 + 42 * math.cos(t), 50 + 42 * math.sin(t)
        a.line([(50, 50), (x, y)], '#e0f2fe', 7); a.line([(50, 50), (x, y)], '#38bdf8', 3)
    a.ell(40, 40, 60, 60, '#e0f2fe')
@sprite('wind')
def _(a):
    for y, w in ((30, 70), (50, 84), (70, 60)):
        a.line([(10, y), (w, y)], '#e0f2fe', 9); a.arc(w - 12, y - 14, w + 6, y + 2, 270, 90, '#e0f2fe', 9)
@sprite('moon')
def _(a):
    a.ell(14, 10, 90, 86, '#fde68a'); a.ell(36, 2, 104, 72, (0, 0, 0, 0), shade=False, ol=False)
    a.d.ellipse([P(36), P(2), P(104), P(72)], fill=(0, 0, 0, 0)); a.ell(30, 50, 40, 60, '#fcd34d', shade=False, ol=False); a.ell(22, 30, 30, 38, '#fcd34d', shade=False, ol=False)
@sprite('volcano')
def _(a):
    a.poly([(4, 94), (36, 30), (64, 30), (96, 94)], '#78350f'); a.poly([(36, 30), (64, 30), (58, 44), (50, 38), (42, 46)], '#f97316')
    a.ell(36, 6, 54, 24, '#9ca3af', shade=False); a.ell(48, 0, 70, 20, '#d1d5db', shade=False)
@sprite('thermo')
def _(a):
    a.rect(40, 4, 60, 74, '#f8fafc', r=10); a.ell(30, 62, 70, 98, '#ef4444'); a.rect(46, 30, 54, 72, '#ef4444', r=3, ol=False, shade=False)
@sprite('tree')
def _(a):
    a.rect(42, 58, 58, 96, '#92400e', r=3); a.ell(14, 10, 86, 70, '#22c55e'); a.ell(24, 30, 54, 56, '#16a34a', shade=False, ol=False)
@sprite('palm')
def _(a):
    a.poly([(46, 96), (52, 36), (60, 36), (58, 96)], '#a16207')
    for x, y in ((14, 40), (30, 18), (70, 16), (88, 38), (56, 8)):
        a.poly([(55, 34), (x, y), ((x + 55) / 2, (y + 34) / 2 + 8)], '#16a34a')
    a.ell(48, 30, 58, 40, '#78350f', shade=False); a.ell(56, 32, 66, 42, '#78350f', shade=False)
@sprite('leaf')
def _(a): a.poly([(14, 86), (20, 40), (50, 12), (86, 14), (80, 54), (52, 82)], '#22c55e'); a.line([(16, 86), (78, 20)], '#15803d', 3)
@sprite('mountain')
def _(a):
    a.poly([(2, 94), (40, 20), (60, 52), (72, 36), (98, 94)], '#64748b'); a.poly([(40, 20), (52, 44), (44, 40), (34, 48), (30, 40)], '#f8fafc', ol=False)
    a.poly([(72, 36), (80, 52), (66, 50)], '#f8fafc', ol=False)
@sprite('island')
def _(a):
    a.ell(4, 70, 96, 96, '#38bdf8', shade=False); a.ell(14, 60, 86, 86, '#fde68a'); a.poly([(48, 70), (52, 26), (58, 26), (56, 70)], '#a16207')
    for x, y in ((24, 30), (36, 12), (74, 12), (86, 30)): a.poly([(55, 26), (x, y), ((x + 55) / 2, (y + 26) / 2 + 7)], '#16a34a')
@sprite('ice')
def _(a): a.rect(12, 18, 88, 88, '#bae6fd', r=10); a.poly([(24, 30), (40, 30), (28, 50)], '#f0f9ff', ol=False)
@sprite('rock')
def _(a): a.poly([(6, 86), (14, 46), (36, 22), (66, 20), (90, 46), (94, 86)], '#78716c'); a.poly([(36, 22), (50, 40), (30, 52), (14, 46)], '#a8a29e', ol=False)
@sprite('planet')
def _(a):
    a.ell(22, 22, 78, 78, '#a78bfa'); a.d.ellipse([P(2), P(40), P(98), P(62)], outline=hexc('#fbbf24'), width=int(4 * K))
@sprite('fire')
def _(a): a.poly([(50, 4), (80, 46), (84, 72), (68, 94), (32, 94), (16, 72), (24, 44), (36, 54)], '#f97316'); a.poly([(50, 40), (66, 68), (58, 90), (42, 90), (34, 70)], '#fde047', ol=False)
@sprite('sparkle')
def _(a):
    for cx, cy, r in ((44, 50, 40), (80, 22, 16), (82, 80, 12)):
        a.poly([(cx, cy - r), (cx + r * .25, cy - r * .25), (cx + r, cy), (cx + r * .25, cy + r * .25), (cx, cy + r), (cx - r * .25, cy + r * .25), (cx - r, cy), (cx - r * .25, cy - r * .25)], '#fde047')
@sprite('star')
def _(a):
    pts = []
    for i in range(10):
        r = 46 if i % 2 == 0 else 20; t = -math.pi / 2 + i * math.pi / 5; pts.append((50 + r * math.cos(t), 52 + r * math.sin(t)))
    a.poly(pts, '#facc15'); a.eyes(50, 50, 12, 3.4); a.smile(50, 60, 10)
@sprite('snowman')
def _(a): a.ell(22, 46, 78, 98, '#f8fafc'); a.ell(30, 10, 70, 52, '#ffffff'); a.eyes(50, 28, 12, 3); a.poly([(50, 36), (66, 40), (50, 42)], '#f97316')
@sprite('comet')
def _(a):
    a.poly([(60, 40), (4, 8), (40, 52), (2, 70), (56, 64)], '#fb923c', ol=False); a.ell(46, 30, 96, 80, '#78716c'); a.ell(60, 44, 70, 54, '#57534e', shade=False, ol=False)

# ------------------------------------------------------------------ food
@sprite('tomato')
def _(a): a.ell(10, 20, 90, 94, '#ef4444'); a.poly([(50, 22), (36, 10), (48, 16), (56, 4), (58, 16), (70, 12)], '#16a34a')
@sprite('banana')
def _(a):
    a.d.chord([P(4), P(-30), P(96), P(86)], 20, 160, fill=hexc('#facc15'), outline=OL, width=LW)
    a.d.chord([P(18), P(-30), P(82), P(60)], 20, 160, fill=(0, 0, 0, 0)); a.rect(84, 32, 94, 44, '#713f12', r=2, shade=False)
@sprite('apple')
def _(a): a.ell(10, 22, 90, 96, '#dc2626'); a.rect(48, 6, 54, 26, '#713f12', r=2, shade=False); a.poly([(54, 18), (76, 6), (70, 22)], '#16a34a')
@sprite('pizza')
def _(a):
    a.poly([(50, 96), (6, 14), (94, 14)], '#fbbf24'); a.rect(4, 6, 96, 20, '#d97706', r=7)
    for x, y in ((40, 34), (62, 40), (50, 62)): a.ell(x - 7, y - 7, x + 7, y + 7, '#dc2626', shade=False)
@sprite('choc')
def _(a):
    a.rect(16, 8, 84, 92, '#7c2d12', r=6)
    for i in range(3):
        for j in range(2): a.rect(24 + j * 28, 16 + i * 26, 46 + j * 28, 36 + i * 26, '#9a3412', r=3, shade=False)
@sprite('bread')
def _(a):
    a.d.rounded_rectangle([P(4), P(36), P(96), P(70)], radius=P(17), fill=hexc('#d97706'), outline=OL, width=LW)
    for x in (24, 44, 64): a.line([(x, 42), (x + 10, 62)], '#fde68a', 3)
@sprite('milk')
def _(a): a.rect(24, 24, 76, 94, '#f8fafc', r=5); a.poly([(24, 24), (36, 6), (64, 6), (76, 24)], '#e2e8f0'); a.rect(30, 46, 70, 70, '#38bdf8', r=3, shade=False)
@sprite('juice')
def _(a): a.rect(22, 20, 78, 94, '#f97316', r=6); a.line([(60, 20), (70, 2)], '#f8fafc', 4); a.ell(36, 44, 62, 70, '#fde047', shade=False)
@sprite('cheese')
def _(a):
    a.poly([(6, 80), (94, 80), (94, 44), (20, 26)], '#facc15')
    for x, y, r in ((36, 58, 6), (66, 64, 5), (76, 50, 4)): a.ell(x - r, y - r, x + r, y + r, '#ca8a04', shade=False, ol=False)
@sprite('olive')
def _(a): a.ell(20, 16, 80, 90, '#4d7c0f'); a.ell(40, 40, 60, 64, '#1c1917', shade=False)

# ------------------------------------------------------------------ objects
@sprite('balloon')
def _(a): a.line([(50, 70), (46, 98)], '#475569', 2); a.ell(18, 4, 82, 76, '#ef4444'); a.poly([(44, 74), (56, 74), (50, 82)], '#b91c1c')
@sprite('rod')
def _(a): a.line([(10, 94), (80, 8)], '#92400e', 6); a.line([(80, 8), (86, 70)], '#cbd5e1', 2); a.ell(80, 66, 92, 80, '#ef4444', shade=False)
@sprite('gamepad')
def _(a):
    a.rect(6, 30, 94, 76, '#6d28d9', r=18); a.rect(20, 48, 40, 56, '#f8fafc', r=2, shade=False); a.rect(26, 42, 34, 62, '#f8fafc', r=2, shade=False)
    a.ell(64, 40, 74, 50, '#22c55e', shade=False); a.ell(74, 52, 84, 62, '#ef4444', shade=False)
@sprite('trophy')
def _(a):
    a.arc(4, 18, 34, 54, 90, 270, '#ca8a04', 6); a.arc(66, 18, 96, 54, 270, 90, '#ca8a04', 6)
    a.d.chord([P(20), P(-6), P(80), P(66)], 0, 180, fill=hexc('#facc15'), outline=OL, width=LW); a.rect(44, 62, 56, 78, '#ca8a04', r=2, shade=False); a.rect(28, 78, 72, 94, '#92400e', r=3)
@sprite('crane')
def _(a):
    a.rect(26, 14, 36, 94, '#f59e0b', r=1, shade=False); a.rect(10, 10, 94, 18, '#f59e0b', r=2, shade=False); a.line([(80, 18), (80, 56)], '#334155', 2)
    a.rect(70, 56, 90, 70, '#64748b', r=2); a.rect(14, 88, 50, 96, '#334155', r=2, shade=False)
@sprite('city')
def _(a):
    for x0, h, c in ((4, 48, '#6366f1'), (30, 76, '#8b5cf6'), (60, 60, '#0ea5e9'), (80, 40, '#14b8a6')):
        a.rect(x0, 96 - h, x0 + 22, 96, c, r=2)
        for y in range(int(100 - h), 92, 10): a.rect(x0 + 5, y, x0 + 9, y + 4, '#fde68a', r=1, ol=False, shade=False); a.rect(x0 + 13, y, x0 + 17, y + 4, '#fde68a', r=1, ol=False, shade=False)
@sprite('temple')
def _(a):
    a.poly([(4, 34), (50, 6), (96, 34)], '#e2e8f0'); a.rect(8, 34, 92, 42, '#cbd5e1', r=1, shade=False)
    for x in (14, 34, 54, 74): a.rect(x, 44, x + 12, 84, '#f1f5f9', r=1, shade=False)
    a.rect(4, 84, 96, 94, '#cbd5e1', r=1, shade=False)
@sprite('house')
def _(a): a.rect(16, 44, 84, 94, '#fde68a', r=3); a.poly([(6, 48), (50, 8), (94, 48)], '#ef4444'); a.rect(42, 62, 58, 94, '#92400e', r=2, shade=False); a.rect(22, 54, 36, 68, '#7dd3fc', r=2, shade=False)
@sprite('office')
def _(a):
    a.rect(20, 6, 80, 96, '#64748b', r=3)
    for y in range(14, 86, 14):
        for x in (28, 46, 62): a.rect(x, y, x + 10, y + 8, '#bae6fd', r=1, ol=False, shade=False)
@sprite('shop')
def _(a):
    a.rect(10, 40, 90, 94, '#f8fafc', r=3)
    for i in range(5): a.rect(6 + i * 18, 22, 24 + i * 18, 42, '#ef4444' if i % 2 == 0 else '#f8fafc', r=3, shade=False)
    a.rect(20, 56, 46, 94, '#7dd3fc', r=2, shade=False); a.rect(56, 56, 80, 76, '#7dd3fc', r=2, shade=False)
@sprite('pirateflag')
def _(a):
    a.rect(8, 6, 14, 96, '#78350f', r=2, shade=False); a.rect(14, 10, 92, 58, '#111827', r=2, shade=False)
    a.ell(42, 18, 62, 38, '#f8fafc', shade=False); a.line([(36, 42), (68, 54)], '#f8fafc', 4); a.line([(36, 54), (68, 42)], '#f8fafc', 4)
@sprite('tag')
def _(a): a.poly([(10, 40), (40, 10), (90, 10), (90, 60), (60, 90)], '#f59e0b'); a.ell(66, 20, 80, 34, '#fef3c7', shade=False)
@sprite('crown')
def _(a):
    a.poly([(8, 80), (8, 26), (30, 50), (50, 16), (70, 50), (92, 26), (92, 80)], '#facc15')
    for x in (26, 50, 74): a.ell(x - 6, 62, x + 6, 74, '#ef4444', shade=False)
@sprite('boom')
def _(a):
    pts = [];
    for i in range(16):
        r = 48 if i % 2 == 0 else 26; t = i * math.pi / 8; pts.append((50 + r * math.cos(t), 50 + r * math.sin(t)))
    a.poly(pts, '#f97316'); pts2 = [(50 + (p[0] - 50) * .55, 50 + (p[1] - 50) * .55) for p in pts]; a.poly(pts2, '#fde047', ol=False)
@sprite('hundred')
def _(a): a.rect(6, 22, 94, 78, '#ef4444', r=14); a.line([(20, 38), (24, 34), (24, 64)], '#ffffff', 5); a.ell(32, 34, 52, 64, '#ffffff', shade=False); a.ell(58, 34, 78, 64, '#ffffff', shade=False); a.ell(38, 40, 46, 58, '#ef4444', shade=False, ol=False); a.ell(64, 40, 72, 58, '#ef4444', shade=False, ol=False)
@sprite('moneybag')
def _(a): a.ell(10, 30, 90, 98, '#ca8a04'); a.poly([(36, 34), (28, 8), (50, 18), (72, 8), (64, 34)], '#a16207'); a.rect(40, 50, 60, 82, '#fde68a', r=3, shade=False); a.line([(50, 46), (50, 86)], '#a16207', 3)
@sprite('chart')
def _(a):
    a.rect(6, 6, 94, 94, '#f8fafc', r=6, shade=False)
    for x, h, c in ((16, 40, '#6366f1'), (38, 62, '#22c55e'), (60, 28, '#f59e0b')): a.rect(x, 86 - h, x + 16, 86, c, r=2, shade=False)
@sprite('ruler')
def _(a):
    a.poly([(8, 70), (70, 8), (92, 30), (30, 92)], '#facc15')
    for i in range(1, 8): x, y = 8 + i * 7.8 + 4, 70 - i * 7.8 + 4; a.line([(x, y), (x + 6, y + 6)], '#1f1a3a', 2)
@sprite('setsquare')
def _(a): a.poly([(10, 92), (10, 8), (92, 92)], '#38bdf8'); a.poly([(24, 78), (24, 44), (58, 78)], '#e0f2fe')
@sprite('notebook')
def _(a): a.rect(18, 6, 86, 94, '#22c55e', r=5); a.rect(18, 6, 30, 94, '#15803d', r=3, shade=False); a.rect(42, 22, 76, 36, '#f8fafc', r=2, shade=False)
@sprite('magnifier')
def _(a): a.line([(62, 62), (92, 92)], '#78350f', 12); a.ell(10, 10, 70, 70, '#bae6fd'); a.ell(18, 18, 62, 62, '#e0f2fe', shade=False)
@sprite('lock')
def _(a): a.arc(24, 6, 76, 60, 180, 360, '#94a3b8', 9); a.rect(14, 40, 86, 94, '#facc15', r=8); a.ell(42, 56, 58, 72, '#78350f', shade=False); a.rect(46, 66, 54, 82, '#78350f', r=1, shade=False)
@sprite('numbers')
def _(a):
    a.rect(4, 14, 96, 86, '#3b82f6', r=10); a.line([(18, 38), (24, 34), (24, 66)], '#ffffff', 5)
    a.arc(36, 32, 56, 52, 180, 30, '#ffffff', 5); a.line([(54, 46), (38, 66), (58, 66)], '#ffffff', 5); a.arc(66, 32, 84, 50, 200, 90, '#ffffff', 5); a.arc(66, 48, 84, 68, 270, 160, '#ffffff', 5)
@sprite('crystal')
def _(a): a.rect(24, 76, 76, 94, '#7c3aed', r=4); a.ell(14, 6, 86, 80, '#c4b5fd'); a.ell(30, 24, 56, 50, '#ede9fe', shade=False, ol=False)
@sprite('triangle')
def _(a): a.poly([(50, 8), (94, 88), (6, 88)], '#ef4444')
@sprite('crayon')
def _(a): a.poly([(10, 90), (18, 66), (70, 14), (86, 30), (34, 82)], '#ec4899'); a.poly([(10, 90), (18, 66), (34, 82)], '#fbcfe8')
@sprite('key')
def _(a): a.ell(6, 6, 46, 46, '#facc15'); a.ell(18, 18, 34, 34, (0, 0, 0, 0), shade=False); a.line([(38, 38), (90, 90)], '#ca8a04', 9); a.line([(70, 70), (80, 60)], '#ca8a04', 8); a.line([(82, 82), (92, 72)], '#ca8a04', 8)
@sprite('moai')
def _(a): a.rect(22, 6, 78, 96, '#78716c', r=12); a.rect(28, 30, 46, 40, '#44403c', r=2, shade=False); a.rect(54, 30, 72, 40, '#44403c', r=2, shade=False); a.poly([(46, 40), (54, 40), (58, 66), (42, 66)], '#a8a29e'); a.rect(36, 74, 64, 82, '#44403c', r=2, shade=False)
@sprite('rocket')
def _(a):
    a.poly([(24, 66), (10, 88), (30, 80)], '#ef4444'); a.poly([(76, 66), (90, 88), (70, 80)], '#ef4444'); a.poly([(36, 84), (50, 100), (64, 84)], '#f97316', ol=False)
    a.d.ellipse([P(28), P(4), P(72), P(90)], fill=hexc('#f1f5f9'), outline=OL, width=LW); a.ell(40, 30, 60, 50, '#38bdf8'); a.poly([(30, 22), (50, 2), (70, 22)], '#ef4444')
@sprite('flag')
def _(a): a.rect(14, 6, 20, 96, '#475569', r=2, shade=False); a.poly([(20, 10), (88, 26), (20, 46)], '#ef4444')
@sprite('cart')
def _(a):
    a.poly([(10, 20), (22, 20), (30, 66), (80, 66), (90, 32), (26, 32)], '#94a3b8'); a.ell(28, 72, 44, 88, '#334155', shade=False); a.ell(66, 72, 82, 88, '#334155', shade=False)
@sprite('shield')
def _(a): a.poly([(50, 4), (90, 18), (86, 60), (50, 96), (14, 60), (10, 18)], '#3b82f6'); a.poly([(50, 18), (76, 28), (72, 58), (50, 82)], '#93c5fd', ol=False)
@sprite('satellite')
def _(a):
    a.rect(4, 36, 30, 62, '#3b82f6', r=2); a.rect(70, 36, 96, 62, '#3b82f6', r=2); a.line([(30, 49), (70, 49)], '#94a3b8', 4)
    a.rect(38, 30, 62, 68, '#e2e8f0', r=5); a.line([(50, 30), (50, 12)], '#94a3b8', 3); a.ell(44, 6, 56, 18, '#ef4444', shade=False)
@sprite('bluesquare')
def _(a): a.rect(12, 12, 88, 88, '#3b82f6', r=8)
@sprite('puzzle')
def _(a): a.rect(14, 24, 76, 86, '#22c55e', r=4); a.ell(36, 6, 54, 30, '#22c55e', shade=False); a.ell(68, 44, 92, 62, '#22c55e', shade=False)
@sprite('basket')
def _(a):
    a.arc(16, 6, 84, 70, 180, 360, '#92400e', 7); a.poly([(6, 44), (94, 44), (82, 94), (18, 94)], '#d97706')
    for x in (30, 50, 70): a.line([(x, 46), (x - 2, 92)], '#92400e', 3)
    a.line([(10, 64), (90, 64)], '#92400e', 3)
@sprite('receipt')
def _(a):
    a.poly([(20, 4), (80, 4), (80, 96), (70, 90), (60, 96), (50, 90), (40, 96), (30, 90), (20, 96)], '#f8fafc')
    for y in (20, 34, 48, 62): a.line([(30, y), (70, y)], '#94a3b8', 3)
@sprite('scale')
def _(a):
    a.rect(46, 18, 54, 86, '#94a3b8', r=2, shade=False); a.rect(26, 84, 74, 94, '#64748b', r=3, shade=False); a.line([(10, 24), (90, 24)], '#ca8a04', 6)
    for x in (18, 82): a.line([(x, 24), (x - 12, 56)], '#475569', 2); a.line([(x, 24), (x + 12, 56)], '#475569', 2); a.d.chord([P(x - 16), P(44), P(x + 16), P(70)], 0, 180, fill=hexc('#facc15'), outline=OL, width=LW)
@sprite('stopwatch')
def _(a): a.rect(42, 2, 58, 14, '#64748b', r=2, shade=False); a.ell(10, 12, 90, 94, '#f8fafc'); a.line([(50, 54), (50, 28)], '#ef4444', 4); a.line([(50, 54), (68, 60)], '#1f1a3a', 4)
@sprite('scissors')
def _(a): a.line([(30, 70), (80, 10)], '#94a3b8', 8); a.line([(70, 70), (20, 10)], '#cbd5e1', 8); a.ell(12, 62, 40, 92, '#ef4444'); a.ell(60, 62, 88, 92, '#ef4444'); a.ell(20, 70, 32, 84, (0, 0, 0, 0), shade=False); a.ell(68, 70, 80, 84, (0, 0, 0, 0), shade=False)
@sprite('ring')
def _(a): a.d.ellipse([P(8), P(8), P(92), P(92)], outline=hexc('#f59e0b'), width=int(14 * K)); a.d.ellipse([P(8), P(8), P(92), P(92)], outline=OL, width=LW)
@sprite('pearl')
def _(a): a.ell(16, 16, 84, 84, '#f8fafc')
@sprite('fuel')
def _(a): a.rect(14, 14, 66, 94, '#ef4444', r=6); a.rect(24, 24, 56, 46, '#fef2f2', r=3, shade=False); a.line([(66, 30), (84, 40), (84, 76)], '#1f1a3a', 5)
@sprite('heart')
def _(a): a.ell(8, 14, 54, 58, '#ef4444', shade=False); a.ell(46, 14, 92, 58, '#ef4444', shade=False); a.poly([(10, 42), (50, 92), (90, 42)], '#ef4444', ol=False); a.ell(18, 22, 34, 36, '#fca5a5', shade=False, ol=False)
@sprite('heartoff')
def _(a): a.ell(8, 14, 54, 58, '#e5e7eb', shade=False); a.ell(46, 14, 92, 58, '#e5e7eb', shade=False); a.poly([(10, 42), (50, 92), (90, 42)], '#e5e7eb', ol=False)
@sprite('heartbreak')
def _(a): SPRITES['heart'](a); a.line([(50, 18), (42, 40), (56, 54), (46, 80)], '#1f1a3a', 4)
@sprite('ok')
def _(a): a.ell(6, 6, 94, 94, '#22c55e'); a.line([(28, 52), (44, 68), (74, 34)], '#ffffff', 9)
@sprite('no')
def _(a): a.ell(6, 6, 94, 94, '#ef4444'); a.line([(32, 32), (68, 68)], '#ffffff', 9); a.line([(68, 32), (32, 68)], '#ffffff', 9)

# ------------------------------------------------------------------ characters
def face(a, c, x0=14, y0=14, x1=86, y1=86): a.ell(x0, y0, x1, y1, c); a.eyes(50, 46, 20, 6); a.smile(50, 64, 18)
@sprite('dragon')
def _(a):
    a.poly([(20, 40), (4, 18), (30, 30)], '#16a34a'); a.poly([(80, 40), (96, 18), (70, 30)], '#16a34a'); face(a, '#22c55e')
    a.ell(36, 62, 46, 70, '#15803d', shade=False); a.ell(54, 62, 64, 70, '#15803d', shade=False)
@sprite('snake')
def _(a): a.arc(10, 40, 90, 96, 180, 360, '#16a34a', 14); a.ell(56, 8, 96, 46, '#22c55e'); a.eyes(76, 24, 12, 4); a.line([(92, 34), (100, 38)], '#ef4444', 2)
@sprite('monkey')
def _(a): a.ell(2, 32, 26, 56, '#92400e'); a.ell(74, 32, 98, 56, '#92400e'); a.ell(14, 12, 86, 88, '#92400e'); a.ell(26, 34, 74, 84, '#fcd9b6', shade=False); a.eyes(50, 50, 18, 5); a.smile(50, 68, 16)
@sprite('fish')
def _(a): a.poly([(70, 50), (98, 26), (98, 74)], '#2563eb'); a.ell(4, 22, 78, 78, '#3b82f6'); a.eyes(28, 44, 0.1, 6); a.arc(14, 50, 30, 62, 0, 120, '#1f1a3a', 2)
@sprite('tropfish')
def _(a): a.poly([(70, 50), (98, 26), (98, 74)], '#ea580c'); a.ell(4, 20, 78, 80, '#f97316'); a.rect(38, 22, 46, 78, '#ffffff', r=3, ol=False, shade=False); a.eyes(24, 44, 0.1, 6)
@sprite('penguin')
def _(a): a.ell(16, 8, 84, 96, '#1e293b'); a.ell(28, 36, 72, 94, '#f8fafc', shade=False); a.eyes(50, 30, 16, 5); a.poly([(42, 40), (58, 40), (50, 50)], '#f97316'); a.ell(28, 88, 46, 98, '#f97316', shade=False); a.ell(54, 88, 72, 98, '#f97316', shade=False)
@sprite('chef')
def _(a):
    a.ell(20, 2, 48, 30, '#f8fafc'); a.ell(36, -2, 66, 26, '#ffffff'); a.ell(54, 2, 82, 30, '#f8fafc'); a.rect(26, 18, 74, 34, '#ffffff', r=3, shade=False)
    face(a, '#fcd9b6', 20, 28, 80, 96); a.arc(34, 64, 50, 76, 200, 340, '#78350f', 4); a.arc(50, 64, 66, 76, 200, 340, '#78350f', 4)
@sprite('ogre')
def _(a): a.poly([(24, 30), (18, 4), (38, 22)], '#f8fafc'); a.poly([(76, 30), (82, 4), (62, 22)], '#f8fafc'); face(a, '#dc2626'); a.poly([(36, 70), (42, 80), (48, 70)], '#ffffff'); a.poly([(52, 70), (58, 80), (64, 70)], '#ffffff')
@sprite('alien')
def _(a):
    a.rect(10, 26, 90, 80, '#a855f7', r=12); a.rect(2, 44, 14, 66, '#a855f7', r=4); a.rect(86, 44, 98, 66, '#a855f7', r=4)
    a.rect(22, 80, 34, 94, '#a855f7', r=2, shade=False); a.rect(66, 80, 78, 94, '#a855f7', r=2, shade=False); a.eyes(50, 50, 26, 8)
@sprite('rich')
def _(a): face(a, '#facc15'); a.rect(30, 38, 44, 52, '#16a34a', r=2, shade=False); a.rect(56, 38, 70, 52, '#16a34a', r=2, shade=False)
@sprite('robot')
def _(a): a.line([(50, 18), (50, 4)], '#64748b', 3); a.ell(44, 0, 56, 10, '#ef4444', shade=False); a.rect(14, 18, 86, 84, '#94a3b8', r=12); a.rect(24, 34, 76, 58, '#1e293b', r=6, shade=False); a.ell(32, 40, 44, 52, '#22d3ee', shade=False); a.ell(56, 40, 68, 52, '#22d3ee', shade=False); a.rect(34, 66, 66, 74, '#475569', r=2, shade=False)
@sprite('cold')
def _(a): face(a, '#60a5fa'); a.ell(30, 6, 44, 20, '#e0f2fe', shade=False); a.rect(30, 62, 70, 70, '#f8fafc', r=2, shade=False)
@sprite('bat')
def _(a): a.poly([(50, 40), (4, 20), (14, 46), (2, 60), (24, 56), (34, 70)], '#4c1d95'); a.poly([(50, 40), (96, 20), (86, 46), (98, 60), (76, 56), (66, 70)], '#4c1d95'); a.ell(34, 30, 66, 70, '#6d28d9'); a.eyes(50, 46, 10, 3.4)
@sprite('owl')
def _(a): a.poly([(20, 22), (24, 4), (36, 18)], '#7c3aed'); a.poly([(80, 22), (76, 4), (64, 18)], '#7c3aed'); a.ell(12, 10, 88, 96, '#8b5cf6'); a.ell(26, 46, 74, 92, '#ddd6fe', shade=False); a.eyes(50, 34, 26, 10); a.poly([(44, 46), (56, 46), (50, 56)], '#f59e0b')
@sprite('gorilla')
def _(a): a.ell(6, 8, 94, 96, '#44403c'); a.ell(24, 40, 76, 90, '#78716c', shade=False); a.eyes(50, 34, 20, 5); a.ell(40, 56, 60, 68, '#292524', shade=False); a.smile(50, 78, 20, '#ffffff')
@sprite('parrot')
def _(a): a.ell(18, 20, 78, 96, '#ef4444'); a.poly([(30, 60), (6, 96), (40, 80)], '#3b82f6'); a.ell(28, 6, 76, 50, '#ef4444'); a.eyes(56, 26, 0.1, 6); a.poly([(68, 26), (90, 32), (72, 46)], '#facc15')
@sprite('person')
def _(a): a.rect(28, 44, 72, 96, '#3b82f6', r=14); a.ell(30, 4, 70, 44, '#fcd9b6'); a.d.chord([P(30), P(2), P(70), P(34)], 180, 360, fill=hexc('#78350f'), outline=OL, width=LW); a.eyes(50, 26, 14, 3.4)
@sprite('mayor')
def _(a): a.rect(26, 44, 74, 96, '#1e293b', r=12); a.poly([(46, 46), (54, 46), (52, 76), (48, 76)], '#ef4444'); a.ell(30, 6, 70, 46, '#fcd9b6'); a.eyes(50, 28, 14, 3.4); a.smile(50, 36, 12)
@sprite('wizard')
def _(a):
    a.ell(22, 30, 78, 86, '#fcd9b6'); a.poly([(26, 70), (74, 70), (50, 100)], '#f8fafc'); a.eyes(50, 52, 16, 4)
    a.poly([(10, 38), (90, 38), (54, 0)], '#4c1d95'); a.rect(8, 34, 92, 42, '#6d28d9', r=3, shade=False); a.poly([(58, 14), (62, 20), (56, 20)], '#fde047', ol=False)
@sprite('skier')
def _(a):
    a.line([(4, 88), (96, 70)], '#ef4444', 5); a.rect(32, 30, 66, 70, '#0ea5e9', r=10); a.ell(36, 4, 64, 32, '#fcd9b6'); a.rect(34, 2, 66, 14, '#ef4444', r=5, shade=False)
    a.line([(40, 70), (34, 84)], '#1e293b', 6); a.line([(58, 70), (64, 80)], '#1e293b', 6); a.line([(30, 40), (14, 80)], '#64748b', 3); a.line([(68, 40), (84, 74)], '#64748b', 3)


if __name__ == '__main__':
    for n, f in SPRITES.items():
        a = Art(); f(a); a.save(n)
    print(len(SPRITES), 'sprites ->', os.path.normpath(OUT))
