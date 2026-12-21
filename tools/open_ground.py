"""Work out where runways may go on a runway-free background: open ground, not water,
buildings, roads, town or forest. Writes one row of 0/1 per 16-pixel cell into js/ground.js,
which the game uses to place runways.

  python3 tools/open_ground.py key:assets/bg-key.jpg ... > js/ground.js
"""
import sys
import numpy as np
import cv2

CELL = 16
out = ['// Made by tools/open_ground.py: 1 = open ground where a runway may go, one character per 16-px cell.',
       'self.RR_GROUND = {']
for arg in sys.argv[1:]:
    key, path = arg.split(':', 1)
    img = cv2.imread(path); H, W = img.shape[:2]
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV); h, s, v = hsv[..., 0], hsv[..., 1].astype(int), hsv[..., 2].astype(int)
    water = (h > 85) & (h < 125) & (s > 60)
    grey = (s < 45) & (v < 215) & ~((v > 200))          # asphalt, aprons, roofs, rock
    snowy = (s < 40) & (v >= 215)                          # snow counts as open ground
    edges = cv2.Canny(cv2.GaussianBlur(img, (0, 0), 1.2), 60, 140) > 0
    dark = v < 95                                          # tree shadows, outlines
    bad = (water | grey | dark).astype(np.float32)
    ed = edges.astype(np.float32)
    rows = []
    for y in range(0, H, CELL):
        row = ''
        for x in range(0, W, CELL):
            # look at the cell plus a margin, so runways keep a little distance from things
            y0, y1, x0, x1 = max(0, y - 8), min(H, y + CELL + 8), max(0, x - 8), min(W, x + CELL + 8)
            ok = bad[y0:y1, x0:x1].mean() < .06 and ed[y0:y1, x0:x1].mean() < .035
            row += '1' if ok else '0'
        rows.append(row)
    g = np.array([[c == '1' for c in r] for r in rows], np.uint8)
    # drop small open specks
    n, lab, st, _ = cv2.connectedComponentsWithStats(g, connectivity=4)
    for i in range(1, n):
        if st[i, cv2.CC_STAT_AREA] < 25: g[lab == i] = 0
    rows = [''.join('1' if c else '0' for c in r) for r in g]
    out.append(f"  {key}: {rows!r},".replace("'", '"'))
    cv2.imwrite(f'/tmp/ground-{key}.png', cv2.addWeighted(img, .6, cv2.resize(np.dstack([g * 0, g * 255, g * 0]).astype(np.uint8), (W, H), interpolation=cv2.INTER_NEAREST), .4, 0)) if '--preview' in sys.argv else None
out.append('};')
print('\n'.join(out))
