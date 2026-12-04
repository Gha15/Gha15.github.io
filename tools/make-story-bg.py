#!/usr/bin/env python3
"""Paints the high-resolution backgrounds of the Matix story games (matix-topicgames.js).
Each scene is drawn twice, natively, so nothing is ever stretched or blurry:
   arcade/img/story/bg/<scene>_w.webp  2560 x 1440  (wide screens)
   arcade/img/story/bg/<scene>_p.webp  1440 x 2560  (phones)
Everything is drawn at 2x and downsampled. usage: python3 tools/make-story-bg.py [scene ...]  (needs Pillow + numpy)
The app gets these files through tools/sync-arcade.sh."""
import math, os, random, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'arcade', 'img', 'story', 'bg')
SHAPES = {'w': (2560, 1440), 'p': (1440, 2560)}
SS = 2


def hx(h, a=255):
    if not isinstance(h, str): return tuple(h) if len(h) == 4 else tuple(h) + (a,)
    h = h.lstrip('#'); return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4)) + (a,)
def mixc(a, b, t):
    a, b = hx(a), hx(b); return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(4))


class Sc:
    def __init__(s, W, H, seed):
        s.W, s.H = W * SS, H * SS; s.u = min(s.W, s.H) / 1000; s.r = random.Random(seed)
        s.port = H > W; s.im = Image.new('RGBA', (s.W, s.H), (0, 0, 0, 255))
    # fractions -> pixels
    def X(s, f): return f * s.W
    def Y(s, f): return f * s.H
    def U(s, v): return v * s.u
    def layer(s): L = Image.new('RGBA', (s.W, s.H), (0, 0, 0, 0)); return L, ImageDraw.Draw(L)
    def comp(s, L, blur=0):
        if blur: L = L.filter(ImageFilter.GaussianBlur(blur))
        s.im.alpha_composite(L)

    def grad_img(s, stops, y0, y1):
        """vertical gradient (RGBA image of the full canvas) between rows y0..y1 (pixels)"""
        ys = np.clip((np.arange(s.H) - y0) / max(1, y1 - y0), 0, 1)
        ts = [t for t, _ in stops]; cs = np.array([hx(c) for _, c in stops], dtype=float)
        col = np.stack([np.interp(ys, ts, cs[:, i]) for i in range(4)], axis=1)
        arr = np.repeat(col[:, None, :], s.W, axis=1).astype(np.uint8)
        return Image.fromarray(arr, 'RGBA')

    def sky(s, stops, y0=0, y1=1):
        g = s.grad_img(stops, s.Y(y0), s.Y(y1)); a, b = int(s.Y(y0)), min(s.H, int(math.ceil(s.Y(y1))) + 1)
        s.im.alpha_composite(g.crop((0, a, s.W, b)), (0, a))

    def fill(s, draw_fn, stops, y0, y1, blur=0):
        """draw a shape into a mask, then fill it with a vertical gradient (y0..y1 in fractions)"""
        m = Image.new('L', (s.W, s.H), 0); draw_fn(ImageDraw.Draw(m))
        if blur: m = m.filter(ImageFilter.GaussianBlur(blur))
        g = s.grad_img(stops, s.Y(y0), s.Y(y1)); a = np.array(g); a[..., 3] = (a[..., 3].astype(int) * np.array(m) // 255)
        s.im.alpha_composite(Image.fromarray(a, 'RGBA'))

    def glow(s, x, y, r, col, a=1.0, p=2.0):
        col = hx(col); x0, y0, x1, y1 = int(max(0, x - r)), int(max(0, y - r)), int(min(s.W, x + r)), int(min(s.H, y + r))
        if x1 <= x0 or y1 <= y0: return
        yy, xx = np.mgrid[y0:y1, x0:x1]; d = np.sqrt((xx - x) ** 2 + (yy - y) ** 2) / r
        al = (np.clip(1 - d, 0, 1) ** p * a * col[3]).astype(np.uint8)
        arr = np.zeros((y1 - y0, x1 - x0, 4), np.uint8); arr[..., 0], arr[..., 1], arr[..., 2], arr[..., 3] = col[0], col[1], col[2], al
        s.im.alpha_composite(Image.fromarray(arr, 'RGBA'), (x0, y0))

    def ridge_pts(s, base, amp, seed, waves=4, jag=0.0):
        r = random.Random(seed); ph = [r.uniform(0, 6.28) for _ in range(waves)]; fr = [r.uniform(.6, 1.4) * (i + 1) for i in range(waves)]
        pts = []
        n = 240
        for i in range(n + 1):
            x = i / n; v = sum(math.sin(x * 6.28 * fr[k] * (1.3 if s.port else 2) / 2 + ph[k]) / (k + 1) for k in range(waves))
            if jag: v += r.uniform(-jag, jag)
            pts.append((s.X(x), s.Y(base) - v * s.U(amp)))
        return pts

    def ridge(s, base, amp, stops, seed, waves=4, jag=0.0, bottom=1.0):
        pts = s.ridge_pts(base, amp, seed, waves, jag)
        top = min(p[1] for p in pts) / s.H
        s.fill(lambda d: d.polygon(pts + [(s.W, s.Y(bottom) + 4), (0, s.Y(bottom) + 4)], fill=255), stops, top, bottom)
        return pts

    def y_at(s, pts, x):
        i = min(len(pts) - 1, max(0, int(x / s.W * (len(pts) - 1)))); return pts[i][1]

    # ---------- props ----------
    def cloud(s, x, y, w, col='#ffffff', shade=None, alpha=255):
        col = hx(col, alpha); shade = hx(shade or mixc(col, '#8ea3c8', .35), alpha)
        L, d = s.layer(); r = s.r
        blobs = [(x + w * dx, y + w * dy, w * rr) for dx, dy, rr in
                 [(-.32, .05, .2), (-.12, -.08, .27), (.12, -.12, .3), (.32, 0, .22), (0, .06, .25), (-.45, .1, .14), (.45, .1, .14)]]
        for bx, by, br in blobs: d.ellipse([bx - br, by - br + w * .05, bx + br, by + br + w * .05], fill=shade)
        for bx, by, br in blobs: d.ellipse([bx - br * .96, by - br * .98, bx + br * .96, by + br * .9], fill=col)
        hl = hx(mixc(col, '#ffffff', .6), alpha)
        for bx, by, br in blobs[1:3]: d.ellipse([bx - br * .55, by - br * .8, bx + br * .2, by - br * .25], fill=hl)
        s.comp(L, blur=s.U(1.2))

    def stars(s, n, y1=1.0, col='#ffffff', big=0.04):
        L, d = s.layer(); r = s.r
        for _ in range(n):
            x, y = r.uniform(0, s.W), r.uniform(0, s.Y(y1)) ** 1.0; rr = s.U(r.choice([.8, 1, 1.2, 1.6, 2.2])); a = r.randint(120, 255)
            d.ellipse([x - rr, y - rr, x + rr, y + rr], fill=hx(col, a))
            if r.random() < big:
                l = s.U(r.uniform(7, 14)); c = hx(col, 230)
                d.polygon([(x - l, y), (x, y - rr * .9), (x + l, y), (x, y + rr * .9)], fill=c)
                d.polygon([(x, y - l), (x + rr * .9, y), (x, y + l), (x - rr * .9, y)], fill=c)
        s.comp(L)

    def pine(s, d, x, yb, h, col, snow=None, trunk=None):
        w = h * .42
        if trunk: d.rectangle([x - w * .08, yb - h * .14, x + w * .08, yb], fill=hx(trunk))
        for i, (t0, t1, ww) in enumerate([(.1, .5, 1), (.3, .72, .78), (.5, 1, .55)]):
            y0, y1 = yb - h * t1, yb - h * t0 - h * .06
            d.polygon([(x, y0), (x + w * ww / 2, y1), (x - w * ww / 2, y1)], fill=hx(col))
            if snow:
                d.polygon([(x, y0), (x + w * ww * .18, y0 + (y1 - y0) * .38), (x + w * ww * .05, y0 + (y1 - y0) * .32),
                           (x - w * ww * .1, y0 + (y1 - y0) * .42), (x - w * ww * .2, y0 + (y1 - y0) * .36)], fill=hx(snow))

    def roundtree(s, d, x, yb, h, col, trunk='#5b3a24'):
        col = hx(col); w = h * .62
        d.polygon([(x - h * .035, yb), (x + h * .035, yb), (x + h * .02, yb - h * .5), (x - h * .02, yb - h * .5)], fill=hx(trunk))
        for dx, dy, rr in [(-.22, .52, .24), (.22, .52, .24), (0, .66, .3), (-.12, .78, .22), (.14, .8, .2)]:
            d.ellipse([x + dx * w - rr * w, yb - dy * h - rr * w, x + dx * w + rr * w, yb - dy * h + rr * w], fill=col)
        hl = mixc(col, '#ffffff', .18)
        for dx, dy, rr in [(-.18, .74, .12), (.06, .86, .1)]:
            d.ellipse([x + dx * w - rr * w, yb - dy * h - rr * w, x + dx * w + rr * w, yb - dy * h + rr * w], fill=hl)

    def palm(s, d, x, yb, h, trunk='#8b5a2b', leaf='#2f9e44', lean=.18):
        pts = []
        for i in range(21):
            t = i / 20; pts.append((x + math.sin(t * 1.4) * h * lean, yb - t * h))
        for i in range(20):
            (ax, ay), (bx, by) = pts[i], pts[i + 1]; ww = h * (.05 - .018 * i / 20)
            d.line([(ax, ay), (bx, by)], fill=hx(trunk), width=int(ww * 2))
            if i % 2 == 0: d.line([(ax - ww, ay), (ax + ww, ay)], fill=hx(mixc(trunk, '#000000', .3)), width=max(2, int(ww * .25)))
        tx, ty = pts[-1]; lc = hx(leaf); dk = hx(mixc(leaf, '#000000', .3))
        for ang in (-170, -140, -105, -70, -35, -10, 200):
            a = math.radians(ang); L = h * .5
            ex, ey = tx + math.cos(a) * L, ty + math.sin(a) * L * .55 + L * .25
            mx, my = tx + math.cos(a) * L * .5, ty + math.sin(a) * L * .4 - L * .08
            nx, ny = -(ey - ty), (ex - tx); nl = math.hypot(nx, ny) or 1; nx, ny = nx / nl * h * .07, ny / nl * h * .07
            d.polygon([(tx, ty), (mx + nx, my + ny), (ex, ey), (mx - nx, my - ny)], fill=lc)
            d.line([(tx, ty), (mx, my), (ex, ey)], fill=dk, width=max(2, int(h * .01)))
        for k in (-1, 1): d.ellipse([tx + k * h * .03 - h * .03, ty - h * .0, tx + k * h * .03 + h * .03, ty + h * .06], fill=hx('#6b4423'))

    def vignette(s, k=.35):
        a = np.array(s.im).astype(np.float32)
        yy, xx = np.mgrid[0:s.H, 0:s.W]; d = np.sqrt(((xx / s.W) - .5) ** 2 + ((yy / s.H) - .5) ** 2) / .707
        f = 1 - k * np.clip(d - .35, 0, 1) ** 1.5 / (.65 ** 1.5)
        a[..., :3] *= f[..., None]; s.im = Image.fromarray(a.clip(0, 255).astype(np.uint8), 'RGBA')

    def save(s, path, w, h):
        s.im.convert('RGB').resize((w, h), Image.LANCZOS).save(path, 'WEBP', quality=84, method=6)


# ================= scenes =================
def jungle(s):
    s.sky([(0, '#0f766e'), (.55, '#7dd3a8'), (1, '#e9f7c9')], 0, .7)
    sx, sy = s.X(.72), s.Y(.2)
    s.glow(sx, sy, s.U(520), '#fff6c2', .55); s.glow(sx, sy, s.U(130), '#fffbe0', 1, 1.2)
    L, d = s.layer()
    for i in range(9):
        a = math.radians(70 + i * 9); l = s.U(1600)
        d.polygon([(sx, sy), (sx + math.cos(a - .03) * l, sy + math.sin(a - .03) * l), (sx + math.cos(a + .03) * l, sy + math.sin(a + .03) * l)], fill=(255, 250, 210, 26))
    s.comp(L, blur=s.U(10))
    s.ridge(.5, 60, [(0, '#5aa889'), (1, '#88c9a5')], 1, jag=0)
    s.ridge(.58, 50, [(0, '#3f8f6b'), (1, '#5aa889')], 2)
    p3 = s.ridge(.68, 45, [(0, '#2a7a4f'), (1, '#1d5e3c')], 3)
    L, d = s.layer()
    for i in range(7 if s.port else 11):
        x = s.X((i + s.r.uniform(.1, .9)) / (7 if s.port else 11)); s.palm(d, x, s.y_at(p3, x) + s.U(20), s.U(s.r.uniform(170, 260)), '#7a5230', '#1f7a43', s.r.uniform(-.25, .25))
    s.comp(L)
    p4 = s.ridge(.82, 30, [(0, '#1a6b3a'), (1, '#0d3f22')], 4)
    L, d = s.layer()
    for i in range(6):
        x = s.X(s.r.uniform(0, 1)); s.roundtree(d, x, s.y_at(p4, x) + s.U(30), s.U(s.r.uniform(160, 240)), '#1f8a46')
    s.comp(L)
    # big leaves in the corners
    L, d = s.layer()
    for cx, cy, flip in [(0, 1, 1), (1, 1, -1), (0, 0, 1), (1, 0, -1)]:
        for k in range(5):
            a = math.radians((-80 + k * 22) if cy == 1 else (10 + k * 20)); ln = s.U(s.r.uniform(240, 340))
            bx, by = s.X(cx), s.Y(cy); ex, ey = bx + flip * math.cos(a) * ln, by + math.sin(a) * ln
            nx, ny = -(ey - by) / ln * s.U(50), (ex - bx) / ln * s.U(50); mx, my = (bx + ex) / 2, (by + ey) / 2
            d.polygon([(bx, by), (mx + nx, my + ny), (ex, ey), (mx - nx, my - ny)], fill=hx(['#14532d', '#166534', '#15803d'][k % 3]))
            d.line([(bx, by), (ex, ey)], fill=hx('#0b3b20'), width=int(s.U(4)))
    # vines
    for i in range(6):
        x = s.X(s.r.uniform(.02, .98)); ln = s.Y(s.r.uniform(.08, .22)); pts = [(x + math.sin(t / 6) * s.U(10), t / 20 * ln) for t in range(21)]
        d.line(pts, fill=hx('#14532d'), width=int(s.U(5)))
        for j in range(2, 21, 3): px, py = pts[j]; d.ellipse([px - s.U(12), py - s.U(6), px + s.U(12), py + s.U(6)], fill=hx('#16a34a'))
    s.comp(L)
    for _ in range(40):
        x, y = s.X(s.r.random()), s.Y(s.r.uniform(.3, .95)); s.glow(x, y, s.U(s.r.uniform(10, 22)), '#f7ffb0', .8, 1.5)
    s.vignette(.3)


def kitchen(s):
    s.sky([(0, '#fde9c8'), (1, '#f6d3a1')], 0, .62)
    L, d = s.layer(); th, tw = s.U(46), s.U(92); y = 0; row = 0
    while y < s.Y(.62):
        x = -(tw / 2 if row % 2 else 0)
        while x < s.W:
            d.rounded_rectangle([x + s.U(3), y + s.U(3), x + tw - s.U(3), y + th - s.U(3)], radius=s.U(6), fill=(255, 250, 240, 120), outline=(214, 170, 120, 140), width=int(s.U(2)))
            x += tw
        y += th; row += 1
    s.comp(L)
    # window
    wx0, wx1, wy0, wy1 = s.X(.08), s.X(.08) + s.U(330), s.Y(.08), s.Y(.08) + s.U(300)
    s.fill(lambda d: d.rectangle([wx0, wy0, wx1, wy1], fill=255), [(0, '#7cc4f5'), (1, '#d8f0ff')], wy0 / s.H, wy1 / s.H)
    L, d = s.layer()
    d.ellipse([wx0 + s.U(40), wy1 - s.U(110), wx0 + s.U(200), wy1 + s.U(40)], fill=hx('#7cc48a')); d.ellipse([wx0 + s.U(150), wy1 - s.U(90), wx1 + s.U(60), wy1 + s.U(60)], fill=hx('#5fb36e'))
    d.rectangle([wx1, wy0, wx1 + s.U(60), wy1], fill=(0, 0, 0, 0))
    s.comp(L)
    L, d = s.layer()
    d.rectangle([wx0, wy1, s.W, s.H], fill=(0, 0, 0, 0))
    fw = int(s.U(18)); d.rectangle([wx0, wy0, wx1, wy1], outline=hx('#8b5a2b'), width=fw)
    d.line([((wx0 + wx1) / 2, wy0), ((wx0 + wx1) / 2, wy1)], fill=hx('#8b5a2b'), width=fw); d.line([(wx0, (wy0 + wy1) / 2), (wx1, (wy0 + wy1) / 2)], fill=hx('#8b5a2b'), width=fw)
    d.rectangle([wx0 - s.U(20), wy1, wx1 + s.U(20), wy1 + s.U(24)], fill=hx('#a0522d'))
    s.comp(L)
    s.glow(wx0 + s.U(165), wy0 + s.U(150), s.U(520), '#fff3c4', .35)
    # shelf with jars
    sy = s.Y(.3); sx0 = s.X(.5) if not s.port else s.X(.08); sx1 = s.W - s.U(40)
    L, d = s.layer()
    d.rectangle([sx0, sy, sx1, sy + s.U(20)], fill=hx('#9a5b2e')); d.rectangle([sx0, sy + s.U(20), sx1, sy + s.U(28)], fill=hx('#6b3d1e'))
    x = sx0 + s.U(30); cols = ['#ef4444', '#f59e0b', '#22c55e', '#e11d48', '#a16207', '#16a34a']
    i = 0
    while x < sx1 - s.U(120):
        w, h = s.U(s.r.uniform(70, 100)), s.U(s.r.uniform(90, 150))
        d.rounded_rectangle([x, sy - h, x + w, sy], radius=s.U(14), fill=(220, 240, 255, 170), outline=hx('#94a3b8'), width=int(s.U(3)))
        d.rounded_rectangle([x + s.U(6), sy - h * .62, x + w - s.U(6), sy - s.U(5)], radius=s.U(10), fill=hx(cols[i % 6]))
        d.rounded_rectangle([x - s.U(4), sy - h - s.U(16), x + w + s.U(4), sy - h + s.U(4)], radius=s.U(6), fill=hx('#b45309'))
        d.rectangle([x + s.U(10), sy - h + s.U(12), x + s.U(18), sy - s.U(14)], fill=(255, 255, 255, 120))
        x += w + s.U(s.r.uniform(26, 50)); i += 1
    s.comp(L)
    # hanging utensils
    L, d = s.layer(); ux = s.X(.5) if s.port else s.X(.3)
    d.line([(ux - s.U(160), s.Y(.44)), (ux + s.U(160), s.Y(.44))], fill=hx('#64748b'), width=int(s.U(8)))
    for k, kind in enumerate(['spoon', 'whisk', 'pan', 'spoon']):
        x = ux - s.U(120) + k * s.U(80); y = s.Y(.44)
        d.line([(x, y), (x, y + s.U(70))], fill=hx('#78350f'), width=int(s.U(10)))
        if kind == 'spoon': d.ellipse([x - s.U(18), y + s.U(66), x + s.U(18), y + s.U(112)], fill=hx('#a16207'))
        elif kind == 'whisk':
            for j in range(-2, 3): d.arc([x - s.U(6 + abs(j) * 6), y + s.U(60), x + s.U(6 + abs(j) * 6), y + s.U(130)], 0, 360, fill=hx('#cbd5e1'), width=int(s.U(3)))
        else: d.ellipse([x - s.U(34), y + s.U(66), x + s.U(34), y + s.U(134)], fill=hx('#334155')); d.ellipse([x - s.U(24), y + s.U(76), x + s.U(24), y + s.U(124)], fill=hx('#475569'))
    s.comp(L)
    # table
    ty = s.Y(.62)
    s.sky([(0, '#c98a4b'), (1, '#8a5428')], .62, 1)
    L, d = s.layer(); pl = s.U(120); y = ty
    while y < s.H:
        d.line([(0, y), (s.W, y)], fill=hx('#6b3d1e', 200), width=int(s.U(5)))
        for _ in range(int(s.W / s.U(160))):
            x = s.r.uniform(0, s.W); ww = s.U(s.r.uniform(80, 260)); yy = y + s.r.uniform(.2, .8) * pl
            d.arc([x - ww, yy - s.U(10), x + ww, yy + s.U(10)], 190, 350, fill=hx('#7a4a22', 90), width=int(s.U(3)))
        y += pl
    d.rectangle([0, ty, s.W, ty + s.U(22)], fill=hx('#e3a96a')); d.rectangle([0, ty + s.U(22), s.W, ty + s.U(30)], fill=hx('#7a4a22', 160))
    s.comp(L)
    # red and white tablecloth runner
    L, d = s.layer(); cy0, cy1 = ty + s.U(70), s.H - s.U(40) if s.port else s.H - s.U(20); cx0, cx1 = s.X(.1), s.X(.9); sq = s.U(60)
    d.rounded_rectangle([cx0, cy0, cx1, cy1], radius=s.U(18), fill=hx('#fff7ed'))
    yy, k = cy0, 0
    while yy < cy1:
        xx = cx0 + (sq if k % 2 else 0)
        while xx < cx1: d.rectangle([xx, yy, min(cx1, xx + sq), min(cy1, yy + sq)], fill=hx('#dc2626', 220)); xx += sq * 2
        yy += sq; k += 1
    m = Image.new('L', (s.W, s.H), 0); ImageDraw.Draw(m).rounded_rectangle([cx0, cy0, cx1, cy1], radius=s.U(18), fill=255)
    L.putalpha(Image.fromarray(np.minimum(np.array(L.split()[3]), np.array(m))))
    sh, _ = s.layer(); ImageDraw.Draw(sh).rounded_rectangle([cx0 + s.U(10), cy0 + s.U(18), cx1 + s.U(10), cy1 + s.U(18)], radius=s.U(18), fill=(60, 30, 10, 110))
    s.comp(sh, blur=s.U(14)); s.comp(L)
    s.vignette(.32)


def market(s):
    s.sky([(0, '#7dd3fc'), (1, '#e0f2fe')], 0, .55)
    s.cloud(s.X(.2), s.Y(.16), s.U(260)); s.cloud(s.X(.75), s.Y(.12), s.U(200))
    # houses in the back
    L, d = s.layer(); x = -s.U(40); cols = ['#fca5a5', '#fde68a', '#a7f3d0', '#c4b5fd', '#fdba74', '#93c5fd']; i = 0
    while x < s.W:
        w, h = s.U(s.r.uniform(170, 260)), s.Y(s.r.uniform(.2, .3)); yb = s.Y(.56); c = cols[i % 6]
        d.rectangle([x, yb - h, x + w, yb], fill=hx(c)); d.polygon([(x - s.U(14), yb - h), (x + w / 2, yb - h - s.U(80)), (x + w + s.U(14), yb - h)], fill=hx(mixc(c, '#7c2d12', .45)))
        for wy in range(2):
            for wx in range(2):
                ax = x + w * (.2 + wx * .38); ay = yb - h + s.U(40) + wy * s.U(90)
                if ay + s.U(55) < yb - s.U(10): d.rounded_rectangle([ax, ay, ax + w * .24, ay + s.U(55)], radius=s.U(6), fill=hx('#1e3a8a', 200))
        x += w + s.U(10); i += 1
    s.comp(L)
    s.sky([(0, '#d6b98c'), (1, '#b08a5a')], .56, 1)
    # stalls: two awnings at top
    L, d = s.layer(); aw = s.U(110); ah = s.Y(.12) if not s.port else s.Y(.09)
    for k, x in enumerate(np.arange(0, s.W + aw, aw)):
        c = '#e11d48' if k % 2 == 0 else '#fff7ed'
        d.rectangle([x, 0, x + aw, ah], fill=hx(c)); d.pieslice([x, ah - aw / 2, x + aw, ah + aw / 2], 0, 180, fill=hx(c))
    d.rectangle([0, 0, s.W, s.U(24)], fill=hx('#9f1239'))
    s.comp(L)
    sh, d = s.layer()
    for k, x in enumerate(np.arange(0, s.W + aw, aw)): d.pieslice([x, ah - aw / 2 + s.U(14), x + aw, ah + aw / 2 + s.U(14)], 0, 180, fill=(0, 0, 0, 70))
    s.comp(sh, blur=s.U(8))
    # bunting
    L, d = s.layer(); by = ah + s.U(110); fl = ['#f43f5e', '#f59e0b', '#22c55e', '#3b82f6', '#a855f7']
    pts = [(s.X(t / 40), by + math.sin(t / 40 * math.pi * (2 if s.port else 3)) ** 2 * s.U(40)) for t in range(41)]
    d.line(pts, fill=hx('#7c2d12'), width=int(s.U(4)))
    for t in range(0, 40, 2):
        (ax, ay), (bx, bb) = pts[t], pts[t + 1]; d.polygon([(ax, ay), (bx, bb), ((ax + bx) / 2, (ay + bb) / 2 + s.U(60))], fill=hx(fl[t // 2 % 5]))
    s.comp(L)
    # counter with crates of fruit
    cy = s.Y(.72)
    s.fill(lambda d: d.rectangle([0, cy, s.W, s.H], fill=255), [(0, '#a16207'), (1, '#6b3d1e')], .72, 1)
    L, d = s.layer()
    d.rectangle([0, cy - s.U(20), s.W, cy + s.U(8)], fill=hx('#d4a056'))
    for y in np.arange(cy + s.U(70), s.H, s.U(70)): d.line([(0, y), (s.W, y)], fill=hx('#5b3416', 180), width=int(s.U(4)))
    fruits = [('#ef4444', '#b91c1c'), ('#f97316', '#c2410c'), ('#facc15', '#ca8a04'), ('#84cc16', '#4d7c0f'), ('#a855f7', '#7e22ce')]
    cw = s.U(260); n = int(s.W // (cw + s.U(30))); x0 = (s.W - n * (cw + s.U(30)) + s.U(30)) / 2
    for k in range(n):
        x = x0 + k * (cw + s.U(30)); fc, fd = fruits[k % 5]; fr = s.U(30)
        for row in range(3):
            for j in range(4 - row % 2):
                fx = x + s.U(36) + j * fr * 1.9 + (fr if row % 2 else 0); fy = cy - s.U(36) - row * fr * 1.2
                d.ellipse([fx - fr, fy - fr, fx + fr, fy + fr], fill=hx(fc), outline=hx(fd), width=int(s.U(3)))
                d.ellipse([fx - fr * .5, fy - fr * .6, fx - fr * .05, fy - fr * .2], fill=(255, 255, 255, 140))
        d.rectangle([x, cy - s.U(40), x + cw, cy + s.U(30)], fill=hx('#c2843d'), outline=hx('#7c4a1e'), width=int(s.U(4)))
        d.line([(x, cy - s.U(5)), (x + cw, cy - s.U(5))], fill=hx('#7c4a1e'), width=int(s.U(3)))
        d.rounded_rectangle([x + cw * .3, cy - s.U(2), x + cw * .7, cy + s.U(24)], radius=s.U(5), fill=hx('#fffbeb'))
    s.comp(L)
    s.vignette(.3)


def arctic(s):
    s.sky([(0, '#071330'), (.5, '#1e3a7a'), (1, '#7fb7e0')], 0, .62)
    s.stars(260, .45)
    L, d = s.layer()
    for k, (c, yb) in enumerate([('#34d399', .14), ('#22d3ee', .2), ('#a78bfa', .1)]):
        pts = [(s.X(t / 60), s.Y(yb) + math.sin(t / 60 * 7 + k) * s.U(60) + math.sin(t / 60 * 17 + k * 2) * s.U(20)) for t in range(61)]
        for j in range(14): d.line([(x, y + j * s.U(14)) for x, y in pts], fill=hx(c, 70 - j * 5), width=int(s.U(16)))
    s.comp(L, blur=s.U(18))
    for k, (base, amp, c1, c2) in enumerate([(.42, 150, '#9fb8d8', '#c9d9ee'), (.52, 120, '#7d9cc4', '#b3c8e2')]):
        pts = s.ridge_pts(base, amp, 10 + k, waves=3, jag=.08 * (k + 1))
        s.fill(lambda d: d.polygon(pts + [(s.W, s.H), (0, s.H)], fill=255), [(0, c1), (1, c2)], base - .15, base + .2)
        snow = [(x, y + s.U(5)) for x, y in pts]
        L, d = s.layer()
        top = min(p[1] for p in pts)
        cap = [(x, y) for x, y in snow]; lower = [(x, min(y + s.U(60) + s.U(30) * math.sin(x / s.U(40)), max(y, top + s.U(150)))) for x, y in reversed(snow)]
        d.polygon(cap + lower, fill=(250, 253, 255, 235))
        s.comp(L)
    p3 = s.ridge(.66, 40, [(0, '#f1f7ff'), (1, '#d5e5f5')], 13)
    L, d = s.layer()
    for i in range(10 if s.port else 18):
        x = s.X(s.r.uniform(0, 1)); s.pine(d, x, s.y_at(p3, x) + s.U(40), s.U(s.r.uniform(150, 230)), '#1f4d4a', '#f8fbff', '#3f2a1a')
    s.comp(L)
    p4 = s.ridge(.84, 25, [(0, '#ffffff'), (1, '#dce9f6')], 14)
    L, d = s.layer()
    for x in (s.X(.04), s.X(.96)): s.pine(d, x, s.y_at(p4, x) + s.U(60), s.U(420), '#173f3c', '#ffffff', '#3f2a1a')
    for _ in range(9):
        x = s.X(s.r.random()); y = s.y_at(p4, x) + s.U(s.r.uniform(30, 160)); w = s.U(s.r.uniform(60, 140))
        d.ellipse([x - w, y - w * .25, x + w, y + w * .25], fill=(196, 216, 238, 160))
    s.comp(L)
    L, d = s.layer()
    for _ in range(420):
        x, y, r = s.X(s.r.random()), s.Y(s.r.random()), s.U(s.r.uniform(2, 6)); d.ellipse([x - r, y - r, x + r, y + r], fill=(255, 255, 255, s.r.randint(140, 230)))
    s.comp(L, blur=s.U(1))
    s.vignette(.28)


def haunted(s):
    s.sky([(0, '#0d0620'), (.6, '#3b1d5e'), (1, '#6b3a7a')], 0, .75)
    s.stars(300, .6)
    mx, my = s.X(.72 if not s.port else .66), s.Y(.18); mr = s.U(140)
    s.glow(mx, my, mr * 5, '#e9d5ff', .35); s.glow(mx, my, mr * 1.8, '#fef3c7', .5)
    s.fill(lambda d: d.ellipse([mx - mr, my - mr, mx + mr, my + mr], fill=255), [(0, '#fffbeb'), (1, '#fde68a')], (my - mr) / s.H, (my + mr) / s.H)
    L, d = s.layer()
    for cx, cy, cr in [(-.3, -.2, .22), (.25, .1, .16), (-.05, .4, .12), (.4, -.35, .1)]:
        d.ellipse([mx + cx * mr - cr * mr, my + cy * mr - cr * mr, mx + cx * mr + cr * mr, my + cy * mr + cr * mr], fill=(214, 180, 110, 120))
    s.comp(L)
    s.cloud(mx - s.U(180), my + s.U(110), s.U(260), '#4c2f6e', '#2e1a47', 220)
    s.ridge(.62, 60, [(0, '#2a1846'), (1, '#3b2160')], 21)
    # the haunted house
    L, d = s.layer(); hx0 = s.X(.08 if not s.port else .1); hb = s.Y(.7); hw = s.U(420); dk = hx('#140a24')
    d.rectangle([hx0, hb - s.U(300), hx0 + hw, hb], fill=dk)
    d.polygon([(hx0 - s.U(30), hb - s.U(300)), (hx0 + hw / 2, hb - s.U(470)), (hx0 + hw + s.U(30), hb - s.U(300))], fill=dk)
    d.rectangle([hx0 + hw * .7, hb - s.U(520), hx0 + hw * .92, hb - s.U(300)], fill=dk)
    d.polygon([(hx0 + hw * .66, hb - s.U(520)), (hx0 + hw * .81, hb - s.U(640)), (hx0 + hw * .96, hb - s.U(520))], fill=dk)
    d.rectangle([hx0 + hw * .1, hb - s.U(420), hx0 + hw * .22, hb - s.U(330)], fill=dk)
    s.comp(L)
    for wx, wy in [(.2, 230), (.55, 230), (.2, 120), (.55, 120), (.78, 450)]:
        x, y = hx0 + hw * wx, hb - s.U(wy); s.glow(x + s.U(30), y + s.U(35), s.U(90), '#fbbf24', .45)
        L, d = s.layer(); d.rectangle([x, y, x + s.U(60), y + s.U(70)], fill=hx('#fcd34d')); d.line([(x + s.U(30), y), (x + s.U(30), y + s.U(70))], fill=dk, width=int(s.U(6))); d.line([(x, y + s.U(35)), (x + s.U(60), y + s.U(35))], fill=dk, width=int(s.U(6))); s.comp(L)
    p2 = s.ridge(.78, 40, [(0, '#1d1033'), (1, '#120822')], 22)
    L, d = s.layer()
    def deadtree(x, yb, h):
        def br(x, y, a, l, w, n):
            ex, ey = x + math.cos(a) * l, y + math.sin(a) * l; d.line([(x, y), (ex, ey)], fill=hx('#0a0514'), width=max(2, int(w)))
            if n: br(ex, ey, a - s.r.uniform(.3, .6), l * .7, w * .65, n - 1); br(ex, ey, a + s.r.uniform(.3, .6), l * .7, w * .65, n - 1)
        br(x, yb, -math.pi / 2, h * .4, s.U(26), 5)
    deadtree(s.X(.88), s.y_at(p2, s.X(.88)) + s.U(20), s.U(560)); deadtree(s.X(.5), s.y_at(p2, s.X(.5)) + s.U(20), s.U(300))
    for i in range(6):
        x = s.X(.3 + i * .1); y = s.y_at(p2, x) + s.U(60)
        if i % 2: d.rectangle([x - s.U(10), y - s.U(90), x + s.U(10), y], fill=hx('#2a1a40')); d.rectangle([x - s.U(36), y - s.U(70), x + s.U(36), y - s.U(52)], fill=hx('#2a1a40'))
        else: d.rounded_rectangle([x - s.U(34), y - s.U(80), x + s.U(34), y + s.U(10)], radius=s.U(30), fill=hx('#2a1a40'))
    for _ in range(14):
        x, y, w = s.X(s.r.random()), s.Y(s.r.uniform(.08, .5)), s.U(s.r.uniform(20, 44))
        d.polygon([(x - w, y - w * .2), (x - w * .5, y - w * .05), (x - w * .25, y - w * .3), (x, y), (x + w * .25, y - w * .3), (x + w * .5, y - w * .05), (x + w, y - w * .2), (x + w * .5, y + w * .25), (x, y + w * .1), (x - w * .5, y + w * .25)], fill=hx('#0a0514'))
    s.comp(L)
    L, d = s.layer()
    for k in range(5):
        y = s.Y(.74 + k * .05); d.ellipse([s.X(-.2 + (k % 2) * .3), y - s.U(40), s.X(.8 + (k % 2) * .3), y + s.U(40)], fill=(190, 160, 230, 50))
    s.comp(L, blur=s.U(30))
    s.vignette(.4)


def city(s):
    s.sky([(0, '#1e1b4b'), (.45, '#7c3aed'), (.75, '#f472b6'), (1, '#fdba74')], 0, .62)
    s.stars(120, .3)
    s.glow(s.X(.5), s.Y(.6), s.U(700), '#fde68a', .35)
    for k, (yb, c, lit) in enumerate([(.6, '#4c3a8a', 0), (.66, '#2e2566', .25), (.74, '#1a1640', .45)]):
        L, d = s.layer(); x = -s.U(20); wins = []
        while x < s.W:
            w = s.U(s.r.uniform(90, 200)); h = s.Y(s.r.uniform(.12, .32)) * (1.2 - k * .2); yt = s.Y(yb) - h
            d.rectangle([x, yt, x + w, s.Y(1)], fill=hx(c))
            if s.r.random() < .3: d.rectangle([x + w * .4, yt - s.U(50), x + w * .46, yt], fill=hx(c))
            if lit:
                for wy in np.arange(yt + s.U(20), s.Y(yb) - s.U(10), s.U(36)):
                    for wx in np.arange(x + s.U(14), x + w - s.U(24), s.U(30)):
                        if s.r.random() < lit: d.rectangle([wx, wy, wx + s.U(14), wy + s.U(18)], fill=hx(s.r.choice(['#fde68a', '#fcd34d', '#fef9c3', '#a5f3fc'])))
            x += w + s.U(s.r.uniform(4, 20))
        s.comp(L)
    ry = s.Y(.8)
    s.fill(lambda d: d.rectangle([0, ry - s.U(30), s.W, ry], fill=255), [(0, '#9ca3af'), (1, '#6b7280')], (ry - s.U(30)) / s.H, ry / s.H)
    s.sky([(0, '#374151'), (1, '#1f2937')], .8, 1)
    L, d = s.layer()
    for x in np.arange(0, s.W, s.U(180)): d.rectangle([x, s.Y(.9) - s.U(6), x + s.U(100), s.Y(.9) + s.U(6)], fill=hx('#facc15'))
    d.rectangle([0, ry, s.W, ry + s.U(8)], fill=hx('#e5e7eb'))
    s.comp(L)
    for x in np.arange(s.X(.1), s.W, s.U(520)):
        L, d = s.layer(); d.rectangle([x - s.U(6), ry - s.U(260), x + s.U(6), ry - s.U(10)], fill=hx('#111827')); d.line([(x, ry - s.U(260)), (x + s.U(50), ry - s.U(260))], fill=hx('#111827'), width=int(s.U(10)))
        d.ellipse([x + s.U(34), ry - s.U(268), x + s.U(74), ry - s.U(244)], fill=hx('#fef3c7')); s.comp(L)
        s.glow(x + s.U(54), ry - s.U(250), s.U(160), '#fde68a', .5)
    s.vignette(.35)


def volcano(s):
    s.sky([(0, '#1c0507'), (.5, '#7f1d1d'), (1, '#f97316')], 0, .7)
    s.ridge(.55, 70, [(0, '#4a1f1f'), (1, '#6b2a20')], 31)
    vx = s.X(.55 if not s.port else .5); vy = s.Y(.32); vw = s.U(820 if not s.port else 700)
    cone = [(vx - s.U(70), vy), (vx + s.U(70), vy), (vx + vw * .7, s.Y(.78)), (vx - vw * .7, s.Y(.78))]
    s.fill(lambda d: d.polygon(cone, fill=255), [(0, '#3b1a14'), (1, '#1a0b08')], vy / s.H, .78)
    L, d = s.layer(); d.polygon([(vx, vy), (vx + s.U(70), vy), (vx + vw * .7, s.Y(.78)), (vx + vw * .15, s.Y(.78))], fill=(0, 0, 0, 70)); s.comp(L)
    s.glow(vx, vy, s.U(420), '#fb923c', .8); s.glow(vx, vy, s.U(140), '#fde047', 1, 1.2)
    for k in range(7):
        r = s.r; x, y = vx + r.uniform(-1, 1) * s.U(140), vy - s.U(40) - k * s.U(70); w = s.U(160 + k * 40)
        s.cloud(x, y - s.U(40), w, mixc('#57534e', '#a8a29e', k / 8), '#292524', 220 - k * 18)
    L, d = s.layer()
    for k, side in enumerate([-1, 1, -.4]):
        pts = []; x, y = vx + side * s.U(40), vy
        for t in range(30):
            pts.append((x, y)); y += s.U(14); x += side * s.U(8) + math.sin(t * .7 + k) * s.U(10)
        d.line(pts, fill=hx('#f97316'), width=int(s.U(26))); d.line(pts, fill=hx('#fde047'), width=int(s.U(9)))
    s.comp(L)
    L2, d2 = s.layer()
    for k, side in enumerate([-1, 1, -.4]): pass
    p2 = s.ridge(.82, 30, [(0, '#2a120d'), (1, '#120604')], 33)
    L, d = s.layer()
    for _ in range(14):
        x = s.X(s.r.random()); y = s.y_at(p2, x) + s.U(s.r.uniform(30, 200)); w = s.U(s.r.uniform(60, 160))
        d.polygon([(x - w, y), (x - w * .6, y - w * .6), (x + w * .1, y - w * .8), (x + w * .8, y - w * .4), (x + w, y)], fill=hx('#1c0a06'))
        d.line([(x - w * .6, y - w * .6), (x + w * .1, y - w * .8), (x + w * .8, y - w * .4)], fill=hx('#7c2d12'), width=int(s.U(5)))
    s.comp(L)
    L, d = s.layer(); y = s.Y(.93)
    d.line([(s.X(t / 40), y + math.sin(t * .8) * s.U(24)) for t in range(41)], fill=hx('#f97316'), width=int(s.U(40)))
    d.line([(s.X(t / 40), y + math.sin(t * .8) * s.U(24)) for t in range(41)], fill=hx('#fde047'), width=int(s.U(12)))
    s.comp(L)
    s.glow(s.X(.5), s.Y(1.05), s.U(900), '#f97316', .45)
    for _ in range(70):
        s.glow(s.X(s.r.random()), s.Y(s.r.uniform(.05, .9)), s.U(s.r.uniform(6, 14)), '#fdba74', .9, 1.2)
    s.vignette(.4)


def space(s):
    s.sky([(0, '#05031a'), (.5, '#0b0b33'), (1, '#120a2e')], 0, 1)
    L, d = s.layer()
    for c, x, y, r in [('#7c3aed', .25, .3, 420), ('#db2777', .7, .65, 380), ('#0891b2', .55, .2, 300), ('#4f46e5', .2, .8, 360), ('#c026d3', .85, .25, 260)]:
        d.ellipse([s.X(x) - s.U(r), s.Y(y) - s.U(r) * .7, s.X(x) + s.U(r), s.Y(y) + s.U(r) * .7], fill=hx(c, 70))
    s.comp(L, blur=s.U(120))
    s.stars(900, 1.0, big=.03)
    s.stars(80, 1.0, '#c7d2fe', big=.2)
    # ringed planet (always round)
    px, py, pr = s.X(.8 if not s.port else .72), s.Y(.24 if not s.port else .16), s.U(190)
    s.glow(px, py, pr * 1.8, '#fb923c', .3)
    L, d = s.layer(); rb = [px - pr * 2.0, py - pr * .45, px + pr * 2.0, py + pr * .45]
    d.arc(rb, 180, 360, fill=hx('#fcd34d', 230), width=int(s.U(26))); d.arc([rb[0] + s.U(30), rb[1] + s.U(10), rb[2] - s.U(30), rb[3] - s.U(10)], 180, 360, fill=hx('#f59e0b', 200), width=int(s.U(12)))
    s.comp(L)
    s.fill(lambda d: d.ellipse([px - pr, py - pr, px + pr, py + pr], fill=255), [(0, '#fdba74'), (.5, '#f97316'), (1, '#9a3412')], (py - pr) / s.H, (py + pr) / s.H)
    L, d = s.layer()
    for k, (y, w) in enumerate([(-.5, .1), (-.15, .14), (.25, .1), (.55, .08)]):
        d.chord([px - pr, py + y * pr - w * pr, px + pr, py + y * pr + w * pr], 0, 360, fill=hx('#c2410c', 90))
    d.ellipse([px - pr * .7, py - pr * .8, px - pr * .1, py - pr * .45], fill=(255, 255, 255, 60))
    m = Image.new('L', (s.W, s.H), 0); ImageDraw.Draw(m).ellipse([px - pr, py - pr, px + pr, py + pr], fill=255)
    L.putalpha(Image.fromarray(np.minimum(np.array(L.split()[3]), np.array(m)))); s.comp(L)
    L, d = s.layer(); sh = Image.new('L', (s.W, s.H), 0); ImageDraw.Draw(sh).ellipse([px - pr * .7, py - pr * .7, px + pr * 1.5, py + pr * 1.5], fill=120)
    sh = Image.fromarray(np.minimum(np.array(sh), np.array(m))); L.paste((20, 5, 30, 255), (0, 0), sh); s.comp(L, blur=s.U(20))
    L, d = s.layer()
    d.arc(rb, 0, 180, fill=hx('#fcd34d', 240), width=int(s.U(26))); d.arc([rb[0] + s.U(30), rb[1] + s.U(10), rb[2] - s.U(30), rb[3] - s.U(10)], 0, 180, fill=hx('#f59e0b', 210), width=int(s.U(12)))
    s.comp(L)
    # small moon
    mx, my, mr = s.X(.14), s.Y(.78 if not s.port else .86), s.U(80)
    s.fill(lambda d: d.ellipse([mx - mr, my - mr, mx + mr, my + mr], fill=255), [(0, '#e2e8f0'), (1, '#64748b')], (my - mr) / s.H, (my + mr) / s.H)
    L, d = s.layer()
    for cx, cy, cr in [(-.3, -.2, .2), (.3, .2, .16), (.1, -.45, .1)]: d.ellipse([mx + cx * mr - cr * mr, my + cy * mr - cr * mr, mx + cx * mr + cr * mr, my + cy * mr + cr * mr], fill=(71, 85, 105, 160))
    s.comp(L)
    # galaxy
    gx, gy = s.X(.3), s.Y(.22 if not s.port else .32)
    L, d = s.layer()
    for k in range(260):
        t = k / 260 * 12; r = s.U(10 + t * 14)
        for arm in (0, math.pi):
            x = gx + math.cos(t + arm) * r * 1.6; y = gy + math.sin(t + arm) * r * .6; rr = s.U(2.6)
            d.ellipse([x - rr, y - rr, x + rr, y + rr], fill=(220, 200, 255, 150))
    s.comp(L, blur=s.U(2)); s.glow(gx, gy, s.U(60), '#f5f3ff', .9)
    s.vignette(.3)


def party(s):
    s.sky([(0, '#38bdf8'), (.6, '#bae6fd'), (.85, '#f0f9ff'), (1, '#f0f9ff')], 0, .85)
    sx, sy = s.X(.84), s.Y(.12)
    L, d = s.layer()
    for i in range(16):
        a = i * math.pi / 8; l = s.U(900)
        d.polygon([(sx, sy), (sx + math.cos(a - .07) * l, sy + math.sin(a - .07) * l), (sx + math.cos(a + .07) * l, sy + math.sin(a + .07) * l)], fill=(255, 255, 255, 34))
    s.comp(L, blur=s.U(6))
    s.glow(sx, sy, s.U(300), '#fef9c3', .7); s.glow(sx, sy, s.U(110), '#fde047', 1, .6)
    for x, y, w in [(.18, .14, 300), (.5, .26, 220), (.78, .38, 260), (.3, .45, 180)]: s.cloud(s.X(x), s.Y(y), s.U(w))
    s.ridge(.72, 50, [(0, '#86efac'), (1, '#4ade80')], 41)
    p2 = s.ridge(.8, 40, [(0, '#4ade80'), (1, '#16a34a')], 42)
    L, d = s.layer()
    for i in range(5 if s.port else 8):
        x = s.X((i + .5) / (5 if s.port else 8)); y = s.y_at(p2, x) + s.U(10); c = ['#fca5a5', '#fde68a', '#c4b5fd', '#fdba74'][i % 4]
        d.rectangle([x - s.U(40), y - s.U(60), x + s.U(40), y], fill=hx(c)); d.polygon([(x - s.U(52), y - s.U(60)), (x, y - s.U(110)), (x + s.U(52), y - s.U(60))], fill=hx('#b91c1c'))
        d.rectangle([x - s.U(10), y - s.U(32), x + s.U(10), y], fill=hx('#7c2d12'))
    s.comp(L)
    p3 = s.ridge(.9, 25, [(0, '#22c55e'), (1, '#15803d')], 43)
    L, d = s.layer()
    for _ in range(60):
        x = s.X(s.r.random()); y = s.y_at(p3, x) + s.U(s.r.uniform(20, 200)); c = s.r.choice(['#fef08a', '#fbcfe8', '#ffffff', '#c4b5fd'])
        for k in range(5):
            a = k * 1.256; d.ellipse([x + math.cos(a) * s.U(8) - s.U(6), y + math.sin(a) * s.U(8) - s.U(6), x + math.cos(a) * s.U(8) + s.U(6), y + math.sin(a) * s.U(8) + s.U(6)], fill=hx(c))
        d.ellipse([x - s.U(5), y - s.U(5), x + s.U(5), y + s.U(5)], fill=hx('#f59e0b'))
    by = s.U(60); fl = ['#f43f5e', '#f59e0b', '#22c55e', '#3b82f6', '#a855f7']
    pts = [(s.X(t / 40), by + math.sin(t / 40 * math.pi) * s.U(90)) for t in range(41)]
    d.line(pts, fill=hx('#475569'), width=int(s.U(4)))
    for t in range(0, 40, 2):
        (ax, ay), (bx, bb) = pts[t], pts[t + 1]; d.polygon([(ax, ay), (bx, bb), ((ax + bx) / 2, (ay + bb) / 2 + s.U(64))], fill=hx(fl[t // 2 % 5]))
    for _ in range(80):
        x, y = s.X(s.r.random()), s.Y(s.r.uniform(.12, .7)); a = s.r.uniform(0, 3.14); l = s.U(10)
        d.polygon([(x + math.cos(a) * l, y + math.sin(a) * l), (x + math.cos(a + 1.9) * l * .5, y + math.sin(a + 1.9) * l * .5), (x - math.cos(a) * l, y - math.sin(a) * l), (x - math.cos(a + 1.9) * l * .5, y - math.sin(a + 1.9) * l * .5)], fill=hx(s.r.choice(fl), 220))
    s.comp(L)
    s.vignette(.2)


def ocean(s):
    sea = .3
    s.sky([(0, '#38bdf8'), (1, '#e0f7ff')], 0, sea)
    s.glow(s.X(.2), s.Y(.08), s.U(240), '#fef9c3', .8); s.glow(s.X(.2), s.Y(.08), s.U(70), '#fffbeb', 1, .6)
    s.cloud(s.X(.6), s.Y(.1), s.U(240)); s.cloud(s.X(.9), s.Y(.18), s.U(160))
    s.sky([(0, '#22d3ee'), (.25, '#0e7490'), (.7, '#0c4a6e'), (1, '#082f49')], sea, 1)
    L, d = s.layer()
    for k in range(9):
        x = s.X(k / 8 + s.r.uniform(-.05, .05)); w = s.U(s.r.uniform(40, 120))
        d.polygon([(x - w, s.Y(sea)), (x + w, s.Y(sea)), (x + w * 3 + s.U(200), s.Y(.95)), (x - w + s.U(100), s.Y(.95))], fill=(200, 250, 255, 40))
    s.comp(L, blur=s.U(30))
    L, d = s.layer()
    wave = [(s.X(t / 80), s.Y(sea) + math.sin(t * .9) * s.U(8)) for t in range(81)]
    d.line(wave, fill=hx('#e0fbff'), width=int(s.U(10)))
    for _ in range(40):
        x, y = s.X(s.r.random()), s.Y(sea + s.r.uniform(.01, .06)); w = s.U(s.r.uniform(20, 60)); d.line([(x - w, y), (x + w, y)], fill=(255, 255, 255, 120), width=int(s.U(3)))
    s.comp(L)
    # sand floor
    p = s.ridge(.9, 30, [(0, '#e7c98f'), (1, '#b8925a')], 51)
    L, d = s.layer()
    for i in range(14 if s.port else 22):
        x = s.X(s.r.random()); yb = s.y_at(p, x) + s.U(30); h = s.U(s.r.uniform(160, 380)); c = s.r.choice(['#15803d', '#16a34a', '#0f766e', '#65a30d'])
        pts = [(x + math.sin(t / 3 + i) * s.U(18), yb - t / 12 * h) for t in range(13)]
        d.line(pts, fill=hx(c), width=int(s.U(16)), joint='curve')
        for j in range(2, 12, 2): px, py = pts[j]; d.ellipse([px - s.U(22), py - s.U(8), px + s.U(4), py + s.U(8)], fill=hx(c))
    for i in range(6):
        x = s.X(s.r.random()); y = s.y_at(p, x) + s.U(40); w = s.U(s.r.uniform(50, 110))
        d.ellipse([x - w, y - w * .6, x + w, y + w * .3], fill=hx('#57534e')); d.ellipse([x - w * .6, y - w * .5, x, y - w * .2], fill=hx('#78716c'))
    for i in range(5):
        x = s.X(s.r.random()); y = s.y_at(p, x) + s.U(s.r.uniform(40, 120)); c = s.r.choice(['#fb7185', '#f472b6', '#fb923c'])
        for k in range(5):
            a = -math.pi / 2 + k * 1.256; d.line([(x, y), (x + math.cos(a) * s.U(28), y + math.sin(a) * s.U(28))], fill=hx(c), width=int(s.U(12)))
    s.comp(L)
    L, d = s.layer()
    for _ in range(70):
        x, y, r = s.X(s.r.random()), s.Y(s.r.uniform(sea + .05, .9)), s.U(s.r.uniform(4, 14))
        d.ellipse([x - r, y - r, x + r, y + r], outline=(220, 250, 255, 150), width=max(2, int(s.U(2)))); d.ellipse([x - r * .5, y - r * .6, x - r * .1, y - r * .2], fill=(255, 255, 255, 170))
    s.comp(L)
    s.vignette(.3)


def island(s):
    hz = .5
    s.sky([(0, '#0ea5e9'), (.7, '#7dd3fc'), (1, '#e0f2fe')], 0, hz)
    s.glow(s.X(.8), s.Y(.12), s.U(300), '#fef9c3', .7); s.glow(s.X(.8), s.Y(.12), s.U(90), '#fffbeb', 1, .6)
    for x, y, w in [(.16, .12, 280), (.42, .24, 190), (.6, .07, 150)]: s.cloud(s.X(x), s.Y(y), s.U(w))
    s.sky([(0, '#67e8f9'), (.3, '#06b6d4'), (1, '#0e7490')], hz, 1)
    L, d = s.layer()
    d.ellipse([s.X(.05), s.Y(hz) - s.U(40), s.X(.3), s.Y(hz) + s.U(20)], fill=hx('#5b8f7b')); d.ellipse([s.X(.62), s.Y(hz) - s.U(30), s.X(.78), s.Y(hz) + s.U(20)], fill=hx('#6fa18b'))
    d.rectangle([0, s.Y(hz), s.W, s.Y(hz) + s.U(30)], fill=(0, 0, 0, 0))
    # a sailing ship far away
    bx, by = s.X(.4), s.Y(hz) + s.U(6)
    d.polygon([(bx - s.U(60), by - s.U(20)), (bx + s.U(60), by - s.U(20)), (bx + s.U(44), by), (bx - s.U(44), by)], fill=hx('#7c2d12'))
    d.line([(bx, by - s.U(20)), (bx, by - s.U(130))], fill=hx('#451a03'), width=int(s.U(5)))
    d.polygon([(bx + s.U(4), by - s.U(125)), (bx + s.U(60), by - s.U(40)), (bx + s.U(4), by - s.U(40))], fill=hx('#fff7ed')); d.polygon([(bx - s.U(4), by - s.U(110)), (bx - s.U(50), by - s.U(40)), (bx - s.U(4), by - s.U(40))], fill=hx('#fde68a'))
    s.comp(L)
    L, d = s.layer()
    for _ in range(140):
        x, y = s.X(s.r.random()), s.Y(s.r.uniform(hz + .01, 1)); w = s.U(s.r.uniform(14, 60)) * (y / s.H)
        d.line([(x - w, y), (x + w, y)], fill=(255, 255, 255, s.r.randint(60, 150)), width=max(2, int(s.U(3))))
    s.comp(L)
    # the island
    ix = s.X(.7 if not s.port else .62); iy = s.Y(hz + .16); iw = s.U(560)
    L, d = s.layer(); d.ellipse([ix - iw * 1.1, iy - s.U(50), ix + iw * 1.1, iy + s.U(90)], fill=(160, 240, 250, 160)); s.comp(L, blur=s.U(10))
    s.fill(lambda d: d.chord([ix - iw, iy - s.U(150), ix + iw, iy + s.U(130)], 180, 360, fill=255), [(0, '#fde68a'), (1, '#e7b965')], (iy - s.U(150)) / s.H, iy / s.H)
    L, d = s.layer()
    s.palm(d, ix - s.U(120), iy - s.U(80), s.U(380), lean=-.25); s.palm(d, ix + s.U(60), iy - s.U(110), s.U(460), lean=.15); s.palm(d, ix + s.U(260), iy - s.U(50), s.U(300), lean=.3)
    d.rounded_rectangle([ix - s.U(330), iy - s.U(70), ix - s.U(240), iy - s.U(10)], radius=s.U(8), fill=hx('#92400e'), outline=hx('#451a03'), width=int(s.U(4)))
    d.rectangle([ix - s.U(330), iy - s.U(46), ix - s.U(240), iy - s.U(38)], fill=hx('#facc15'))
    s.comp(L)
    s.vignette(.25)


def lab(s):
    s.sky([(0, '#0b1026'), (.7, '#141c3d'), (1, '#1c2752')], 0, .7)
    L, d = s.layer(); pw = s.U(240); ph = s.U(200)
    for x in np.arange(0, s.W, pw):
        for y in np.arange(0, s.Y(.7), ph):
            d.rounded_rectangle([x + s.U(6), y + s.U(6), x + pw - s.U(6), y + ph - s.U(6)], radius=s.U(10), fill=(30, 41, 82, 255), outline=(52, 66, 122, 255), width=int(s.U(3)))
            for cx, cy in [(.08, .1), (.92, .1), (.08, .9), (.92, .9)]: d.ellipse([x + pw * cx - s.U(5), y + ph * cy - s.U(5), x + pw * cx + s.U(5), y + ph * cy + s.U(5)], fill=(70, 86, 150, 255))
    s.comp(L)
    G, g = s.layer()
    for _ in range(26):
        x, y = s.X(s.r.random()), s.Y(s.r.uniform(.02, .66)); pts = [(x, y)]
        for k in range(5):
            if k % 2: y += s.U(s.r.choice([-1, 1]) * s.r.uniform(40, 120))
            else: x += s.U(s.r.choice([-1, 1]) * s.r.uniform(60, 200))
            pts.append((x, y))
        c = s.r.choice(['#22d3ee', '#a78bfa', '#34d399'])
        g.line(pts, fill=hx(c), width=int(s.U(5)), joint='curve'); g.ellipse([x - s.U(10), y - s.U(10), x + s.U(10), y + s.U(10)], fill=hx(c))
    s.comp(G.copy(), blur=s.U(14)); s.comp(G)
    # monitors
    n = 2 if s.port else 3
    for k in range(n):
        mx = s.X((k + .5) / n); my = s.Y(.2 if not s.port else .14); mw, mh = s.U(330), s.U(200)
        L, d = s.layer(); d.rounded_rectangle([mx - mw / 2 - s.U(14), my - mh / 2 - s.U(14), mx + mw / 2 + s.U(14), my + mh / 2 + s.U(14)], radius=s.U(16), fill=hx('#0f172a'), outline=hx('#475569'), width=int(s.U(4)))
        d.rectangle([mx - mw / 2, my - mh / 2, mx + mw / 2, my + mh / 2], fill=hx('#052e2b'))
        for gx in np.arange(mx - mw / 2, mx + mw / 2, s.U(30)): d.line([(gx, my - mh / 2), (gx, my + mh / 2)], fill=hx('#0f5f55'), width=max(1, int(s.U(1.5))))
        for gy in np.arange(my - mh / 2, my + mh / 2, s.U(30)): d.line([(mx - mw / 2, gy), (mx + mw / 2, gy)], fill=hx('#0f5f55'), width=max(1, int(s.U(1.5))))
        if k % 3 == 0: d.line([(mx - mw / 2 + t * mw / 30, my + math.sin(t * .6) * mh * .3) for t in range(31)], fill=hx('#4ade80'), width=int(s.U(5)))
        elif k % 3 == 1:
            for j in range(7): h = mh * s.r.uniform(.2, .8); d.rectangle([mx - mw / 2 + s.U(20) + j * s.U(44), my + mh / 2 - h, mx - mw / 2 + s.U(46) + j * s.U(44), my + mh / 2 - s.U(4)], fill=hx('#22d3ee'))
        else: d.ellipse([mx - s.U(70), my - s.U(70), mx + s.U(70), my + s.U(70)], outline=hx('#f472b6'), width=int(s.U(6))); d.line([(mx, my), (mx + s.U(50), my - s.U(48))], fill=hx('#f472b6'), width=int(s.U(6)))
        s.comp(L); s.glow(mx, my, s.U(300), '#22d3ee', .15)
    # floor with a glowing grid
    fy = s.Y(.7)
    s.sky([(0, '#111735'), (1, '#05070f')], .7, 1)
    L, d = s.layer(); vx = s.X(.5)
    for k in range(-14, 15): d.line([(vx + k * s.U(30), fy), (vx + k * s.U(260), s.H)], fill=(34, 211, 238, 110), width=int(s.U(3)))
    for k in range(10):
        y = fy + (s.H - fy) * (k / 10) ** 1.8; d.line([(0, y), (s.W, y)], fill=(34, 211, 238, 110), width=int(s.U(3)))
    s.comp(L); s.comp(L, blur=s.U(8))
    L, d = s.layer(); d.rectangle([0, fy - s.U(10), s.W, fy + s.U(4)], fill=hx('#22d3ee')); s.comp(L, blur=s.U(6)); s.comp(L)
    for x in np.arange(s.X(.15), s.W, s.U(500)): s.glow(x, s.U(10), s.U(260), '#e0f2fe', .3)
    s.vignette(.4)


def forest(s):
    s.sky([(0, '#0b1a3a'), (.6, '#1d4e6e'), (1, '#4f8aa0')], 0, .7)
    s.stars(300, .55)
    mx, my, mr = s.X(.25), s.Y(.16), s.U(110)
    s.glow(mx, my, mr * 5, '#cfe8ff', .35); s.glow(mx, my, mr * 1.6, '#f8fbff', .6)
    s.fill(lambda d: d.ellipse([mx - mr, my - mr, mx + mr, my + mr], fill=255), [(0, '#ffffff'), (1, '#dbeafe')], (my - mr) / s.H, (my + mr) / s.H)
    L, d = s.layer()
    for cx, cy, cr in [(-.3, -.2, .2), (.28, .18, .15), (.05, .45, .1)]: d.ellipse([mx + cx * mr - cr * mr, my + cy * mr - cr * mr, mx + cx * mr + cr * mr, my + cy * mr + cr * mr], fill=(148, 163, 184, 90))
    s.comp(L)
    for k, (yb, c, n, hmin, hmax) in enumerate([(.5, '#2f5f78', 40, 140, 220), (.6, '#244b62', 30, 180, 280), (.72, '#17364a', 22, 240, 360), (.88, '#0c2030', 12, 380, 520)]):
        s.fill(lambda d: d.rectangle([0, s.Y(yb) - s.U(20), s.W, s.H], fill=255), [(0, c), (1, c)], 0, 1)
        L, d = s.layer(); cnt = int(n * (.6 if s.port else 1))
        for i in range(cnt):
            x = s.X((i + s.r.uniform(-.3, .3)) / max(1, cnt - 1)); s.pine(d, x, s.Y(yb), s.U(s.r.uniform(hmin, hmax)), c)
        s.comp(L)
        if k < 3:
            M, m = s.layer(); m.ellipse([s.X(-.2), s.Y(yb) - s.U(50), s.X(1.2), s.Y(yb) + s.U(60)], fill=(190, 220, 240, 60)); s.comp(M, blur=s.U(40))
    for _ in range(45):
        s.glow(s.X(s.r.random()), s.Y(s.r.uniform(.45, .95)), s.U(s.r.uniform(10, 20)), '#d9f99d', .9, 1.4)
    s.vignette(.35)


SCENES = dict(jungle=jungle, kitchen=kitchen, market=market, arctic=arctic, haunted=haunted, city=city, volcano=volcano,
              space=space, party=party, ocean=ocean, island=island, lab=lab, forest=forest)

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    names = sys.argv[1:] or list(SCENES)
    for name in names:
        for k, (w, h) in SHAPES.items():
            sc = Sc(w, h, sum(map(ord, name)) * 7 + ord(k)); SCENES[name](sc)
            sc.save(os.path.join(OUT, '%s_%s.webp' % (name, k)), w, h)
        print(name)
