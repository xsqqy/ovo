from PIL import Image, ImageDraw
import os

OUT = r'D:\projects\ovo\assets'
sizes = [
    ('splash-1179x2556.png', 1179, 2556),
    ('splash-1290x2796.png', 1290, 2796),
    ('splash-1170x2532.png', 1170, 2532),
    ('splash-1125x2436.png', 1125, 2436),
    ('splash-750x1334.png', 750, 1334),
]

for name, w, h in sizes:
    # vertical gradient dark splash, faint glow at center
    img = Image.new('RGB', (w, h), (6, 6, 14))
    d = ImageDraw.Draw(img)
    cx, cy = w // 2, int(h * 0.42)
    maxr = int(min(w, h) * 0.55)
    for r in range(maxr, 0, -6):
        t = 1 - (r / maxr)
        # blend toward rgb(22,22,34)
        col = (int(6 + 16 * t * t), int(6 + 16 * t * t), int(14 + 20 * t * t))
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=col)
    # thin baseline glow near bottom, like home indicator area
    img.save(os.path.join(OUT, name), optimize=True)
    print(name, os.path.getsize(os.path.join(OUT, name)))
