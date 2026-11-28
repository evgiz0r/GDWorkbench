# python3 tools/showcase_hero.py [--out showcase/img/hero_sign.png]
#   The showcase's top picture (Evgeni 2026-11-28: "something more interesting ... the person is saying demons chasing me
#   in the end ... from the wand there is lightning, and it points to a video"): the sign's human (lib/props.js "human")
#   with the Claude spark wand (lib/claude_icons.js badge), a speech bubble with his prompt, lightning from the wand to a
#   screen. The screen is left empty: showcase/index.html lays the gameplay clip (tools/showcase_clip.py) over it, at
#   SCREEN below in percent of the picture. Our own pixel art only.
import json, subprocess, sys, os, math, random
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
OUT = sys.argv[sys.argv.index("--out") + 1] if "--out" in sys.argv else os.path.join(ROOT, "showcase/img/hero_sign.png")  # page uses a .jpg of it
W, H = 1000, 1100
SCREEN = (60, 590, 940, 1085)   # x0, y0, x1, y1 (16:9 inside the frame)

g = json.loads(subprocess.check_output(["node", "-e", """
const P=require('./lib/props.js'), C=require('./lib/claude_icons.js');
const h=P.gridOf('human'), b=C.badge(24);
console.log(JSON.stringify({h:{w:h.w,h:h.h,c:h.c}, b:{w:b.w,h:b.h,c:b.c}}));"""], cwd=ROOT))
COL = {"outline": (14, 12, 20), "hair": (96, 56, 30), "skin": (255, 204, 160), "dark": (40, 30, 34), "roof": (120, 50, 40),
       "shirt": (255, 122, 48), "trousers": (40, 64, 150),
       "body": (217, 119, 87), "shade": (186, 92, 64), "mark": (252, 242, 226)}

im = Image.new("RGB", (W, H))
d = ImageDraw.Draw(im)
for y in range(H):   # night sky, a little warmer at the bottom
    t = y / H
    d.line([(0, y), (W, y)], fill=(int(24 + 40 * t), int(14 + 6 * t), int(40 + 20 * t)))
rnd = random.Random(7)
for _ in range(70):
    x, y = rnd.randrange(W), rnd.randrange(560)
    s = rnd.choice([2, 2, 3, 4]); d.rectangle([x, y, x + s, y + s], fill=(rnd.randrange(150, 255),) * 3)

def font(sz, bold=True):
    for f in ["/usr/share/fonts/opentype/inter/Inter-Bold.otf", "/usr/share/fonts/opentype/inter/Inter-ExtraBold.otf",
              "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"]:
        if os.path.exists(f): return ImageFont.truetype(f, sz)
    return ImageFont.load_default()

def grid(gr, x0, y0, s):
    for i, c in enumerate(gr["c"]):
        if c: x, y = i % gr["w"], i // gr["w"]; d.rectangle([x0 + x * s, y0 + y * s, x0 + x * s + s - 1, y0 + y * s + s - 1], fill=COL.get(c, (255, 0, 255)))

# the title, as on the in-game sign
def ctext(y, txt, f, fill):
    w = d.textlength(txt, font=f); d.text(((W - w) / 2, y), txt, font=f, fill=fill)
ctext(36, "made by evgiz0r", font(78), (255, 214, 92))
ctext(128, "with Claude", font(44), (236, 228, 246))

# ground blocks under the person
for i in range(4):
    x = 40 + i * 70; d.rectangle([x, 520, x + 66, 586], fill=(10, 8, 16), outline=(240, 236, 255), width=4)
# the person
S = 11; px, py = 70, 520 - 28 * S
grid(g["h"], px, py, S)
# the wand: from the right hand up to the badge
hand = (px + 15 * S, py + 15 * S)
bs = 4; bx, by = 300, 380; bc = (bx + 12 * bs, by + 12 * bs)
d.line([hand, bc], fill=(14, 12, 20), width=14); d.line([hand, bc], fill=(225, 225, 235), width=7)
d.rectangle([hand[0] - 14, hand[1] - 12, hand[0] + 10, hand[1] + 12], fill=(255, 204, 160), outline=(14, 12, 20), width=4)

# lightning from the badge to the screen's top edge, glowing
def bolt(p0, p1, rnd, n=9, jag=34):
    pts = [p0]
    for k in range(1, n):
        t = k / n; pts.append((p0[0] + (p1[0] - p0[0]) * t + rnd.uniform(-jag, jag), p0[1] + (p1[1] - p0[1]) * t + rnd.uniform(-jag * 0.4, jag * 0.4)))
    return pts + [p1]
glow = Image.new("RGBA", (W, H), (0, 0, 0, 0)); gd = ImageDraw.Draw(glow)
r2 = random.Random(3)
main = bolt(bc, (600, SCREEN[1] - 6), r2, 6, 30)
branches = [bolt(main[3], (main[3][0] + 150, main[3][1] + 40), r2, 4, 20), bolt(main[4], (main[4][0] - 110, main[6][1] + 90), r2, 4, 18),
            bolt(main[2], (main[2][0] + 170, main[5][1] - 30), r2, 4, 16)]
for pts, w in [(main, 30)] + [(b, 16) for b in branches]:
    gd.line(pts, fill=(255, 220, 120, 170), width=w, joint="curve")
glow = glow.filter(ImageFilter.GaussianBlur(14))
im.paste(glow, (0, 0), glow)
d = ImageDraw.Draw(im)
for pts, w in [(main, 9)] + [(b, 4) for b in branches]:
    d.line(pts, fill=(255, 246, 200), width=w, joint="curve")
for pts, w in [(main, 3)] + [(b, 2) for b in branches]:
    d.line(pts, fill=(255, 255, 255), width=w, joint="curve")
grid(g["b"], bx - bs, by - bs, bs)   # the spark badge over the bolt's start
for (sx, sy) in [(bx - 26, by + 10), (bx + 120, by - 4), (bx + 96, by + 110), (bx - 10, by + 96)]:
    d.rectangle([sx, sy, sx + 6, sy + 6], fill=(255, 246, 200))

# the speech bubble: his prompt
bb = (420, 214, 960, 420)
d.rounded_rectangle(bb, radius=34, fill=(250, 248, 255), outline=(14, 12, 20), width=6)
d.polygon([(424, 300), (424, 360), (250, 300)], fill=(250, 248, 255))   # the tail, to his mouth
d.line([(427, 300), (250, 300), (427, 360)], fill=(14, 12, 20), width=6)
f1 = font(35)
for i, line in enumerate(["\u201cThree demons chase me", "when I play, and a gate", "closes on them in the end\u201d"]):
    d.text((450, 232 + i * 46), line, font=f1, fill=(30, 20, 40))
d.text((450, 372), "his idea, after a few rounds with Claude", font=font(24), fill=(120, 110, 140))

# the screen frame (the clip is laid over it by the page)
x0, y0, x1, y1 = SCREEN
fr = Image.new("RGBA", (W, H), (0, 0, 0, 0)); fd = ImageDraw.Draw(fr)
fd.rounded_rectangle([x0 - 14, y0 - 14, x1 + 14, y1 + 14], radius=26, fill=(255, 200, 120, 120))
fr = fr.filter(ImageFilter.GaussianBlur(16)); im.paste(fr, (0, 0), fr)
d = ImageDraw.Draw(im)
d.rounded_rectangle([x0 - 10, y0 - 10, x1 + 10, y1 + 10], radius=22, fill=(20, 16, 30), outline=(255, 236, 200), width=5)
d.rectangle([x0, y0, x1, y1], fill=(0, 0, 0))
im.save(OUT)
print(OUT, "screen %:", [round(100 * v / (W if i % 2 == 0 else H), 3) for i, v in enumerate(SCREEN)])
