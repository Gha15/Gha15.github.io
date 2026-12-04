"""Draws the thumbnails of the nine chapter games (Banana Catch ... Path Runner) with Pillow. Run: python3 tools/make-chapter-art.py"""
from PIL import Image, ImageDraw
import math, os
OUT = os.path.join(os.path.dirname(__file__), '..', 'arcade', 'img')
def grad(w, h, a, b):
    im = Image.new('RGB', (w, h)); d = ImageDraw.Draw(im)
    for y in range(h):
        t = y / h; d.line([(0, y), (w, y)], fill=tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3)))
    return im
def sprite(name, fn):
    im = Image.new('RGBA', (256, 256), (0, 0, 0, 0)); fn(ImageDraw.Draw(im)); im.save(os.path.join(OUT, 'cg_%s.png' % name))
def bg(name, a, b):
    grad(320, 200, a, b).save(os.path.join(OUT, 'cg_%s_bg.jpg' % name), quality=88)
def banana(d):
    d.polygon([(40,110),(70,190),(150,215),(215,150),(235,80),(215,130),(160,170),(100,165)], fill='#facc15', outline='#a16207'); d.rectangle((228,64,242,84), fill='#713f12')
def pizza(d):
    d.ellipse((24,24,232,232), fill='#d97706'); d.ellipse((38,38,218,218), fill='#fbbf24')
    for i in range(6):
        a = i * math.pi / 3; d.line((128,128,128+90*math.cos(a),128+90*math.sin(a)), fill='#b45309', width=4)
    for x, y in [(160,100),(90,150),(110,80),(150,170),(80,100)]: d.ellipse((x-14,y-14,x+14,y+14), fill='#dc2626')
def till(d):
    d.rounded_rectangle((30,120,226,220), 14, fill='#e2e8f0', outline='#475569', width=4); d.rounded_rectangle((60,40,196,110), 10, fill='#0f172a')
    d.text((100,62), '12.50', fill='#4ade80'); [d.rounded_rectangle((50+i*42,140,82+i*42,168), 6, fill='#94a3b8') for i in range(4)]
def thermo(d):
    d.rounded_rectangle((104,20,152,190), 24, fill='#f8fafc', outline='#334155', width=4); d.ellipse((84,170,172,250), fill='#f8fafc', outline='#334155', width=4)
    d.ellipse((98,184,158,244), fill='#dc2626'); d.rectangle((120,80,136,200), fill='#dc2626')
def scale(d):
    d.polygon([(128,70),(96,220),(160,220)], fill='#1e1b4b'); d.line((40,90,216,70), fill='#fbbf24', width=10)
    for x, y in [(40,90),(216,70)]: d.line((x,y,x-28,y+70), fill='#e2e8f0', width=3); d.line((x,y,x+28,y+70), fill='#e2e8f0', width=3); d.rounded_rectangle((x-44,y+66,x+44,y+82), 8, fill='#38bdf8')
def grid(d):
    d.rectangle((20,40,236,216), fill='#ecfccb')
    for i in range(7): d.line((20+i*36,40,20+i*36,216), fill='#65a30d', width=2)
    for j in range(5): d.line((20,40+j*44,236,40+j*44), fill='#65a30d', width=2)
    d.rectangle((56,84,164,172), fill='#ea580c', outline='#9a3412', width=4)
def lava(d):
    d.polygon([(0,180),(70,40),(130,180)], fill='#7f1d1d'); d.rectangle((0,180,256,256), fill='#ea580c')
    for x in (50,128,206): d.polygon([(x-40,190),(x-30,150),(x,138),(x+30,146),(x+42,190),(x+30,206),(x-30,206)], fill='#44403c', outline='#1c1917')
    d.ellipse((112,92,144,124), fill='#fbbf24')
def space(d):
    d.polygon([(60,70),(120,40),(190,70),(210,130),(160,190),(90,180),(40,130)], fill='#78716c', outline='#44403c'); d.polygon([(200,170),(226,236),(200,226),(174,236)], fill='#e2e8f0')
def path(d):
    d.rectangle((0,150,256,210), fill='#ca8a04'); d.rounded_rectangle((170,70,226,210), 12, fill='#7c3aed'); d.rounded_rectangle((184,92,212,210), 8, fill='#4c1d95')
    d.ellipse((60,60,100,100), fill='#f97316'); d.rounded_rectangle((64,100,96,150), 10, fill='#0ea5e9'); d.line((72,150,56,200), fill='#0f172a', width=8); d.line((90,150,108,196), fill='#0f172a', width=8)
for n, fn, a, b in [('banana',banana,(6,95,70),(52,211,153)),('pizza',pizza,(124,45,18),(253,186,116)),('till',till,(19,78,74),(94,234,212)),('thermo',thermo,(12,74,110),(186,230,253)),('scale',scale,(49,46,129),(165,180,252)),('grid',grid,(54,83,20),(190,242,100)),('lava',lava,(69,10,10),(249,115,22)),('space',space,(2,6,23),(49,46,129)),('path',path,(30,58,138),(147,197,253))]:
    sprite(n, fn); bg(n, a, b)
