import sys
from PIL import Image, ImageDraw
out = sys.argv[1]
for size in (16, 32, 48, 128):
    S = 512
    im = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    # page with folded corner
    x0, y0, x1, y1, f = 88, 40, 424, 472, 104
    d.rounded_rectangle((x0, y0, x1, y1), radius=40, fill=(217, 63, 43, 255))
    d.polygon([(x1 - f, y0), (x1, y0), (x1, y0 + f)], fill=(0, 0, 0, 0))
    d.polygon([(x1 - f, y0), (x1 - f, y0 + f), (x1, y0 + f)], fill=(245, 170, 160, 255))
    # text lines
    for i, w in enumerate((200, 236, 236, 160)):
        y = 220 + i * 56
        d.rounded_rectangle((148, y, 148 + w, y + 26), radius=13, fill=(255, 255, 255, 255))
    # pen nib accent
    d.polygon([(300, 420), (400, 320), (430, 350), (330, 450), (292, 458)], fill=(40, 40, 46, 255))
    im.resize((size, size), Image.LANCZOS).save(f"{out}/icon{size}.png")
