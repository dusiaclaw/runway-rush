"""Swap which end of a runway planes land from, in a map image.

Mirrors the two end sections of a runway through its centre, so the arrow
moves to the other end, then paints over any dash fragment left at the cut.
Prints the new landing data (centre, direction, touchdown) for js/game.js.

  python3 tools/swap_runway_ends.py SRC.jpg OUT.jpg
"""
import sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd

src = np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype(float)
out = src.copy()
H, W, _ = src.shape
yy, xx = np.mgrid[0:H, 0:W]
r, g, b = src[..., 0], src[..., 1], src[..., 2]

def bilinear(img, x, y):
    x0 = np.clip(np.floor(x).astype(int), 0, W - 2); y0 = np.clip(np.floor(y).astype(int), 0, H - 2)
    fx = (x - x0)[..., None]; fy = (y - y0)[..., None]
    return img[y0, x0] * (1 - fx) * (1 - fy) + img[y0, x0 + 1] * fx * (1 - fy) + img[y0 + 1, x0] * (1 - fx) * fy + img[y0 + 1, x0 + 1] * fx * fy

# Runways as measured on Sunny Isle: rough centre, landing direction (towards the old far end),
# colour mask, the end-section range to swap, half width to swap, arrow position, touchdown inset.
RUNWAYS = {
    'red': dict(c=(691, 364), d=(-0.857, 0.516), mask=(r > 205) & (g > 60) & (g < 122) & (b < 125) & (r - g > 105),
                t=(232, 326), u=23, arrow=(910, 232), half=330, td=21),
    'yellow': dict(c=(402, 268), d=(0.503, 0.864), mask=(r > 200) & (g > 165) & (b < 100) & (g < 225),
                   t=(100, 162), u=16, arrow=(341, 160), half=157, td=32),
}
for name, R in RUNWAYS.items():
    d = np.array(R['d']) / np.hypot(*R['d']); n = np.array([-d[1], d[0]]); c0 = np.array(R['c'], float)
    T0 = (xx - c0[0]) * d[0] + (yy - c0[1]) * d[1]; U0 = (xx - c0[0]) * n[0] + (yy - c0[1]) * n[1]
    # stripe bars only: inside the runway, at the ends, away from the arrow
    m = R['mask'] & (np.abs(U0) < R['u'] + 4) & (np.abs(T0) > R['t'][0] * .9) & (np.abs(T0) < R['t'][1] + 10)
    m &= ~((np.abs(xx - R['arrow'][0]) < 20) & (np.abs(yy - R['arrow'][1]) < 20))
    t = T0[m]; u = U0[m]
    lo, hi = t[t < 0].mean(), t[t > 0].mean()
    c = c0 + d * (lo + hi) / 2 + n * u.mean()
    s = (hi - lo) / 2                                   # centre to stripe-bar centre
    T = (xx - c[0]) * d[0] + (yy - c[1]) * d[1]; U = (xx - c[0]) * n[0] + (yy - c[1]) * n[1]
    sel = (np.abs(T) >= R['t'][0]) & (np.abs(T) <= R['t'][1]) & (np.abs(U) <= R['u'])
    out[sel] = bilinear(src, 2 * c[0] - xx[sel], 2 * c[1] - yy[sel])
    # a centre-line dash cut by the section edge can leave a sliver at either end
    for sign in (-1, 1):
        zone = (sign * T > R['t'][0] - 10) & (sign * T < R['t'][0] + 22) & (np.abs(U) < 9)
        ref = (sign * T > R['t'][0] - 30) & (sign * T < R['t'][0] - 14) & (np.abs(U) < 9) & (out.sum(-1) < 330)
        sliver = zone & (out.sum(-1) > 330)
        if 0 < sliver.sum() < 140 and ref.sum():
            fix = nd.binary_dilation(sliver, iterations=2) & zone
            out[fix] = np.median(out[ref], axis=0)
    nd_ = -d                                            # new landing direction
    entry = c + d * s                                   # stripe bars at the new entry end
    td = entry + nd_ * R['td']
    print(f"{name}: cx {c[0]:.0f}, cy {c[1]:.0f}, dx {nd_[0]:.3f}, dy {nd_[1]:.3f}, L {R['half']}, tx {td[0]:.0f}, ty {td[1]:.0f}  (stripes at ±{s:.1f})")
Image.fromarray(out.clip(0, 255).astype('uint8')).save(sys.argv[2], quality=92)
