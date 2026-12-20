"""Cut sprites out of a sheet drawn on a flat magenta background.

Usage: python3 tools/cut_sprites.py assets/src/aircraft.jpg out_dir [min_area]

Writes one transparent PNG per item (numbered in reading order) and prints
their bounding boxes. Magenta is keyed out with a soft edge, and magenta
spill on edge pixels is removed by un-mixing the background colour.
"""
import sys, os
import numpy as np
from PIL import Image
from scipy import ndimage

KEY = np.array([255.0, 0.0, 255.0])


def key_alpha(rgb):
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    m = np.minimum(r, b) - g              # how "magenta" a pixel is
    return np.clip(1 - (m - 70) / 110, 0, 1)


def unmix(rgb, a):
    a3 = np.maximum(a, 1e-3)[..., None]
    out = np.clip((rgb - (1 - a3) * KEY) / a3, 0, 255)
    # remove leftover magenta cast: red and blue may not both exceed green by much
    g = out[..., 1]
    lim = g + 25
    both = (out[..., 0] > lim) & (out[..., 2] > lim)
    out[..., 0] = np.where(both, lim, out[..., 0])
    out[..., 2] = np.where(both, lim, out[..., 2])
    return out


def main(src, out_dir, min_area=400):
    img = np.asarray(Image.open(src).convert('RGB')).astype(float)
    a = key_alpha(img)
    mask = a > 0.5
    grown = ndimage.binary_dilation(mask, iterations=int(os.environ.get("GROW", 6)))
    lab, n = ndimage.label(grown)
    boxes = []
    for i, sl in enumerate(ndimage.find_objects(lab), 1):
        area = (lab[sl] == i).sum()
        if area >= min_area:
            boxes.append((sl, i))
    # reading order: rows (by centre y, 60px bands), then x
    boxes.sort(key=lambda t: (round((t[0][0].start + t[0][0].stop) / 2 / 60), t[0][1].start))
    os.makedirs(out_dir, exist_ok=True)
    rgb = unmix(img, a)
    for k, (sl, i) in enumerate(boxes):
        ys, xs = sl
        sub_a = a[sl] * (lab[sl] == i)
        sub_a[sub_a < 0.06] = 0
        rgba = np.dstack([rgb[sl], sub_a * 255]).astype(np.uint8)
        im = Image.fromarray(rgba, 'RGBA')
        bb = im.getbbox()
        im = im.crop(bb)
        name = f'{k:02d}.png'
        im.save(os.path.join(out_dir, name))
        print(name, xs.start, ys.start, im.size)


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 400)
