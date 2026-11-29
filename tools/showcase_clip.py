# python3 tools/showcase_clip.py <frames dir> [<frames dir> ...] [--out showcase/img/hero_clip.mp4]
#   The showcase hero's looping clip (no music): the folders' frames in order (a fade through black between folders), then
#   "Thanks for playing!". Today (Evgeni 2026-11-28: "use our actual generators ... they chase forever"): GDLM 80, a typebuild
#   level from song 191.4 s with tools/chaseover.js's chasers, then the gate closing from the ending with jumps:
#     node tools/shoot.js levels/gdlm_80_hellgate_chase_chase.gdlvl --at 2.00,2.05,...,21.00 --out <a>        (381 frames)
#     node tools/hellgate_ending.js --play; node tools/shoot.js levels/gdlm_44_hellgate_ending_play.gdlvl --at 11.50,...,14.80 --out <b>
#     python3 tools/showcase_clip.py <a> <b>
#   Laid over the screen of tools/showcase_hero.py's picture by showcase/index.html.
import sys, os, glob, subprocess, tempfile
from PIL import Image, ImageDraw, ImageFont
dirs = [x for i, x in enumerate(sys.argv[1:]) if not x.startswith("--") and (i == 0 or sys.argv[i] != "--out")]
OUT = sys.argv[sys.argv.index("--out") + 1] if "--out" in sys.argv else "showcase/img/hero_clip.mp4"
W, H = 800, 450
tmp = tempfile.mkdtemp(); n = 0
def save(im):
    global n; im.save(f"{tmp}/f{n:04d}.png"); n += 1
last = None
for j, dr in enumerate(dirs):
    for i, f in enumerate(sorted(glob.glob(dr + "/*.png"))):
        im = Image.open(f).convert("RGB").resize((W, H), Image.LANCZOS)
        if j and not i:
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
