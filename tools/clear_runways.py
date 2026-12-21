"""Paint over the runways and helipad that are drawn into a map image, so the game can draw its own.

The cleared areas get the colour of the ground around them (a wide, smooth blend), plus a little
grain so they don't look flat. Used to turn the first five maps into runway-free backgrounds until
proper runway-free images exist.

  python3 tools/clear_runways.py SRC.jpg OUT.jpg "rw cx cy dx dy L w" ... "pad cx cy r"
"""
import sys
import numpy as np
import cv2

src = cv2.imread(sys.argv[1]).astype(np.float32)
H, W = src.shape[:2]
mask = np.zeros((H, W), np.uint8)
for spec in sys.argv[3:]:
    k, *v = spec.split(); v = list(map(float, v))
    if k == 'rw':
        cx, cy, dx, dy, L, w = v
        n = np.hypot(dx, dy); dx, dy = dx / n, dy / n
        L += 16; w += 14  # stripes, edge lines and shadow
        pts = np.array([[cx + dx * a * L - dy * b * w, cy + dy * a * L + dx * b * w] for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))], np.int32)
        cv2.fillPoly(mask, [pts], 255)
    else:
        cx, cy, r = v
        cv2.circle(mask, (int(cx), int(cy)), int(r + 18), 255, -1)
m = (mask > 0).astype(np.float32)

# Ground colour: normalized blur of everything outside the mask, at a few scales, coarse filling gaps.
# Sample only clean ground: away from the cleared area, and not grey (asphalt, shadows, outlines).
hsv = cv2.cvtColor(np.clip(src, 0, 255).astype(np.uint8), cv2.COLOR_BGR2HSV)
grey = (hsv[..., 1] < 70) & (hsv[..., 2] < 200)
ring = cv2.dilate(mask, np.ones((25, 25), np.uint8)) > 0
keep = (~ring & ~grey).astype(np.float32)
fill = np.zeros_like(src); got = np.zeros((H, W), np.float32)
for s in (9, 21, 45, 90):
    num = cv2.GaussianBlur(src * keep[..., None], (0, 0), s); den = cv2.GaussianBlur(keep, (0, 0), s)
    est = num / np.maximum(den, 1e-4)[..., None]
    use = (den > .25) & (got == 0)
    fill[use] = est[use]; got[use] = 1
fill[got == 0] = est[got == 0]
fill = cv2.GaussianBlur(fill, (0, 0), 4)

# A little grain, taken from the image's own texture.
GRAIN = 0  # above 0 gives the cleared ground a speckle
rng = np.random.default_rng(1)
noise = cv2.GaussianBlur(rng.normal(0, 1, (H, W)).astype(np.float32), (0, 0), 1.6)
noise = noise / noise.std() * 1.6
fill = fill * (1 + noise[..., None] / 100 * GRAIN)

soft = cv2.GaussianBlur(cv2.dilate(mask, np.ones((9, 9), np.uint8)).astype(np.float32) / 255, (0, 0), 3)[..., None]
out = src * (1 - soft) + fill * soft
cv2.imwrite(sys.argv[2], np.clip(out, 0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 92])
print('cleared', int(m.sum()), 'px')
