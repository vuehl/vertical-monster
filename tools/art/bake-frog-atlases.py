# /// script
# requires-python = ">=3.12"
# dependencies = ["Pillow==13.0.0", "numpy==2.5.5", "opencv-python-headless==5.1.0.95"]
# ///
"""Rebuild from the lossless master with uv run tools/art/bake-frog-atlases.py."""
import json
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image


ROOT = Path(__file__).resolve().parents[2] / 'resources'
ART = ROOT / 'art/jizhiwa'
GLYPHS = ROOT / 'public/assets/glyphs'
MASTER = ART / 'boss-turnaround.webp'
POSE = 256
TILE = 616
FLOW_TILE = 32
FLOW_GAIN = 320  # encoded byte units per full-frame displacement
FRAMES = 8 + 8 + 39  # charge, slam and crawl, per direction
PAW_KEYS, PAW_COLUMNS, PAW_WIDTH, PAW_HEIGHT = 4, 5, 96, 72
VIEWS = [(1, 0), (2, 0), (2, 1), (2, 2), (1, 2), (0, 2), (0, 1), (0, 0)]


def save_lossless(image, path):
    image.save(path, 'WEBP', lossless=True, method=6, exact=True)
    with Image.open(path) as decoded:
        if decoded.size != image.size or decoded.convert(image.mode).tobytes() != image.tobytes():
            raise ValueError(f'Lossless round-trip failed for {path}')


def cut_view(master, col, row):
    # Several tails cross the nominal thirds. All cuts run through empty gutters.
    xs, ys = (0, 1450, 2618, 4096), (0, 1340, 2640, 4096)
    rgb = np.asarray(master.crop((xs[col], ys[row], xs[col+1], ys[row+1])))
    mark = (rgb.max(axis=2) > 5).astype(np.uint8)
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (17, 17))
    closed = cv2.morphologyEx(mark, cv2.MORPH_CLOSE, kernel)
    contours, _ = cv2.findContours(closed, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    outline = max(contours, key=cv2.contourArea)
    if cv2.contourArea(outline) < 500_000:
        raise ValueError(f'Incomplete silhouette at {col}, {row}')
    # Keep the black ink within the contour, including pupils and seams.
    alpha = np.zeros(mark.shape, np.uint8)
    cv2.drawContours(alpha, [outline], -1, 255, cv2.FILLED)
    alpha = cv2.dilate(alpha, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))
    alpha = cv2.GaussianBlur(alpha, (5, 5), .8)
    image = Image.fromarray(np.dstack((rgb, alpha)))
    return image.crop(image.getbbox())


def cel(sheet, col, row):
    return sheet.crop((col*POSE, row*POSE, (col+1)*POSE, (row+1)*POSE))


def measure(image):
    alpha = np.asarray(image.getchannel('A'))
    y, x = np.where(alpha >= 128)
    left = max(0, min(x.min(), POSE-1-x.max())-3)
    top, bottom = max(0, y.min()-3), min(POSE, y.max()+4)
    width, height = POSE-2*left, bottom-top
    foot, pad = x[y >= y.max()-POSE/8], x[y >= y.max()-POSE/32]
    def center(cols):
        return (cols.min()+cols.max()+1)/(2*POSE)-.5
    metrics = [width/POSE, height/POSE, (bottom-y.max()-.5)/height,
               center(foot), (foot.max()-foot.min()+1)/POSE, center(pad)]
    return image.crop((left, top, POSE-left, bottom)), [round(float(v), 5) for v in metrics]


def motion_reference(crop):
    # A neutral background makes the silhouette as trackable as the ink inside it.
    gray = np.array(Image.composite(crop.convert('L'), Image.new('L', crop.size, 118),
                                    crop.getchannel('A')).resize((160, 160), Image.Resampling.LANCZOS))
    return gray


def paw_keys(references):
    # The turn sheet shows planted feet. Keep a few real views of the lifted
    # soles for pixels that cannot be obtained by warping a planted drawing.
    lower = [cv2.resize(ref[64:], (32, 20)).astype(np.float32) for ref in references]
    keys = [0]
    errors = np.full(len(lower), np.inf)
    for _ in range(PAW_KEYS):
        errors = np.minimum(errors, [np.mean((p-lower[keys[-1]])**2) for p in lower])
        keys.append(16+int(np.argmax(errors[16:])))
    return keys, [int(np.argmin([np.mean((p-lower[k])**2) for k in keys])) for p in lower]


def offsets(flow, target, source):
    delta = flow.calc(target, source, None)
    small = cv2.resize(delta, (FLOW_TILE, FLOW_TILE), interpolation=cv2.INTER_AREA)
    return np.clip(np.rint(128 + small*(FLOW_GAIN/target.shape[0])), 0, 255).astype(np.uint8)


def silhouette(crop):
    # A signed distance survives linear filtering on a small grid. Use the
    # original cel to cut away the planted leg when the animated paw lifts.
    alpha = crop.getchannel('A').resize((160, 160), Image.Resampling.LANCZOS)
    mask = (np.asarray(alpha) >= 128).astype(np.uint8)
    inside = cv2.distanceTransform(mask, cv2.DIST_L2, 5)
    outside = cv2.distanceTransform(1-mask, cv2.DIST_L2, 5)
    edge = cv2.resize(inside-outside, (FLOW_TILE, FLOW_TILE), interpolation=cv2.INTER_AREA)
    edge = np.clip(7.5 + edge, 0, 15)
    # The silhouette correction is for the legs. Keep the head's painted
    # outline at its native atlas resolution throughout every pose.
    edge[:10] = 15
    edge[10:14] = np.maximum(edge[10:14], np.array([14, 11, 7, 3])[:, None])
    return np.rint(edge).astype(np.uint8)


def build():
    if len(sys.argv) > 1:
        with Image.open(sys.argv[1]) as original:
            if original.size != (4096, 4096) or original.mode != 'RGB':
                raise ValueError('Expected the original 4096 × 4096 RGB turn sheet')
            save_lossless(original, MASTER)
    master = Image.open(MASTER).convert('RGB')
    attacks = Image.open(ART / 'jizhiwa-boss.webp').convert('RGBA')
    walks = [Image.open(ART / name).convert('RGBA') for name in
             ('jizhiwa-boss-walk.webp', 'jizhiwa-boss-walk-2.webp')]
    paint = Image.new('RGBA', (3*TILE, 3*TILE))
    motion = np.full((16*FLOW_TILE, FRAMES*FLOW_TILE, 3), (128, 128, 0), np.uint8)
    cv2.setNumThreads(1)
    flow = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
    views = []
    for direction, (col, row) in enumerate(VIEWS):
        art = cut_view(master, col, row)
        poses = [cel(attacks, i, r) for r in (direction, direction+8) for i in range(8)]
        poses += [cel(walks[direction//4], i%13, direction%4*3+i//13) for i in range(39)]
        crops, frames = zip(*(measure(pose) for pose in poses))
        neutral = crops[0]
        refs = [motion_reference(crop) for crop in crops]
        keys, nearest = paw_keys(refs)
        # Each raised sole is on one side of the drawing. Give its ink the
        # whole patch resolution and keep the planted side in the HD view.
        right_paw = []
        for k in keys:
            change = cv2.absdiff(refs[k], refs[0])[80:]
            right_paw.append(change[:, 80:].sum() > change[:, :80].sum())
        scale = (TILE-4)/max(neutral.size)
        w, h = (round(n*scale) for n in neutral.size)
        x, y = direction%3*TILE+2, direction//3*TILE+2
        l, t, r, b = neutral.getchannel('A').point(lambda a: 255 if a >= 128 else 0).getbbox()
        art.thumbnail((round((r-l)*scale), round((b-t)*scale)), Image.Resampling.LANCZOS)
        paint.paste(art, (x+round((l+r)*scale/2-art.width/2), y+round(b*scale)-art.height))
        if direction == 0:
            front = Image.new('RGBA', (192, 192))
            portrait = art.copy()
            portrait.thumbnail((178, 178), Image.Resampling.LANCZOS)
            front.paste(portrait, ((192-portrait.width)//2, (192-portrait.height)//2))
        yy, xx = np.indices(refs[0].shape, np.float32)
        gx, gy = xx*(FLOW_TILE-1)/159, yy*(FLOW_TILE-1)/159
        for i, sample in enumerate(refs):
            if i == 0:
                continue
            start, col = direction*FLOW_TILE, slice(i*FLOW_TILE, (i+1)*FLOW_TILE)
            tile = motion[start:start+FLOW_TILE, col]
            tile[:, :, :2] = offsets(flow, sample, refs[0])
            tile[:, :, 2] = silhouette(crops[i])
            key = nearest[i] if i >= 16 else 0
            if key:
                # All texels of this frame share the high nibble, so the signed
                # distance in the low nibble still interpolates across texels.
                tile[:, :, 2] += 16*(key+(PAW_KEYS if right_paw[key] else 0))
                other = motion[start+8*FLOW_TILE:start+9*FLOW_TILE, col]
                other[:, :, :2] = offsets(flow, sample, refs[keys[key]])
                # Blend in the recovered sole only where the turn sheet cannot
                # reproduce the recorded pose. The rest keeps the HD painting.
                delta = cv2.remap(tile[:, :, :2].astype(np.float32), gx, gy, cv2.INTER_LINEAR)
                delta = (delta-128)*(sample.shape[0]/FLOW_GAIN)
                warped = cv2.remap(refs[0], xx+delta[:, :, 0], yy+delta[:, :, 1],
                                   cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
                lowpass = lambda img: cv2.GaussianBlur(img, (11, 11), 2.5)
                error = cv2.absdiff(lowpass(warped), lowpass(sample)).astype(np.float32)
                weight = cv2.dilate(np.clip((error-10)/20, 0, 1), np.ones((9, 9), np.uint8))
                weight *= np.clip((yy/159-.42)/.13, 0, 1)
                other[:, :, 2] = np.rint(255*cv2.resize(weight, (FLOW_TILE, FLOW_TILE),
                                                        interpolation=cv2.INTER_AREA))
                # Unused motion bytes beyond the filter footprint compress to a constant.
                halo = cv2.dilate(other[:, :, 2], np.ones((3, 3), np.uint8))
                other[halo == 0, :2] = 128
        for k, index in enumerate(keys[1:]):
            slot = direction*PAW_KEYS+k
            px = 2*TILE+2+(slot%PAW_COLUMNS)*(PAW_WIDTH+4)
            py = 2*TILE+2+(slot//PAW_COLUMNS)*(PAW_HEIGHT+4)
            crop = crops[index]
            left = .36 if right_paw[k+1] else 0
            region = (left*crop.width, .375*crop.height, (left+.64)*crop.width, crop.height)
            patch = crop.resize((PAW_WIDTH, PAW_HEIGHT), Image.Resampling.LANCZOS, box=region)
            paint.paste(patch, (px, py))
        views.append({'rect': [x, y, w, h], 'frames': frames})
    save_lossless(paint, GLYPHS / 'jizhiwa-boss.webp')
    save_lossless(Image.fromarray(motion), GLYPHS / 'jizhiwa-motion.webp')
    # The last portrait belongs to the frog. Replace just its square.
    portrait_path = GLYPHS / 'monster-portraits.webp'
    portraits = Image.open(portrait_path).convert('RGBA')
    portraits.paste(front, (portraits.width-192, 0))
    save_lossless(portraits, portrait_path)
    metadata = {'size': paint.width, 'flowTile': FLOW_TILE, 'flowGain': FLOW_GAIN,
                'paws': [PAW_KEYS, PAW_COLUMNS, PAW_WIDTH, PAW_HEIGHT], 'views': views}
    (ROOT / 'public/config/jizhiwa-frames.json').write_text(
        json.dumps(metadata, separators=(',', ':'))+'\n', encoding='utf-8')


if __name__ == '__main__':
    build()
