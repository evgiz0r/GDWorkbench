# python3 tools/showcase_clip.py <gameplay frames dir> <ending frames dir> [--out showcase/img/hero_clip.mp4]
#   The showcase hero's looping clip (no music): a few s of Hellgate gameplay, a fade, the ending (demons chase, the gate
#   closes), then "Thanks for playing!". Frames come from shoot.js, e.g.
#     node tools/shoot.js levels/gdlm_44_hellgate.gdlvl --at 40.00,40.05,...,43.95 --out <gameplay dir>   (80 frames)
#     node tools/shoot.js levels/gdlm_44_hellgate_ending.gdlvl --at 4.00,4.05,...,14.80 --out <ending dir>  (217 frames)
#   Laid over the screen of tools/showcase_hero.py's picture by showcase/index.html.
import sys, os, glob, subprocess, tempfile
from PIL import Image, ImageDraw, ImageFont
a, b = sys.argv[1], sys.argv[2]
OUT = sys.argv[sys.argv.index("--out") + 1] if "--out" in sys.argv else "showcase/img/hero_clip.mp4"
W, H = 800, 450
tmp = tempfile.mkdtemp(); n = 0
def save(im):
    global n; im.save(f"{tmp}/f{n:04d}.png"); n += 1
ga, gb = sorted(glob.glob(a + "/*.png")), sorted(glob.glob(b + "/*.png"))
last = None
for i, f in enumerate(ga + gb):
    im = Image.open(f).convert("RGB").resize((W, H), Image.LANCZOS)
    if i == len(ga):
        for k in range(4): save(Image.blend(last, Image.new("RGB", (W, H)), (k + 1) / 5))
    save(im); last = im
fp = next((p for p in ["/usr/share/fonts/opentype/inter/Inter-ExtraBold.otf", "/usr/share/fonts/opentype/inter/Inter-Bold.otf",
                       "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"] if os.path.exists(p)), None)
F = ImageFont.truetype(fp, 64) if fp else ImageFont.load_default()
for k in range(36):
    al = min(1, k / 8)
    im = Image.blend(last, Image.new("RGB", (W, H)), 0.55 * al).convert("RGBA")
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    t = "Thanks for playing!"; w = d.textlength(t, font=F)
    d.text(((W - w) / 2 + 3, H / 2 - 37), t, font=F, fill=(0, 0, 0, int(255 * al)))
    d.text(((W - w) / 2, H / 2 - 40), t, font=F, fill=(255, 214, 92, int(255 * al)))
    im.alpha_composite(lay); save(im.convert("RGB"))
subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-framerate", "20", "-i", f"{tmp}/f%04d.png", "-c:v", "libx264", "-pix_fmt",
                "yuv420p", "-crf", "28", "-preset", "slow", "-movflags", "+faststart", "-an", OUT], check=True)
print(OUT, n, "frames")
