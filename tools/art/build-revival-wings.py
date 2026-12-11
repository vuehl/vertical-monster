"""Paint the revival GIF's moving silhouettes in the arena's brass and steel palette."""
from pathlib import Path
from math import hypot, pi, sin

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageOps


ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "resources/art/revival/复活.gif"
OUTPUT = ROOT / "resources/public/assets/vfx/revival-wings.webp"
TILE = 288
# Root, leading tip and width of the right wing, traced in the fixed cell.
# The last three exposures dissolve into the shafts and ground sparks.
WING_POSES = [
    ((153, 157), (187, 81), 69), ((158, 152), (234, 90), 39),
    ((159, 150), (236, 79), 36), ((159, 149), (242, 79), 34),
    ((160, 150), (248, 78), 31), ((162, 150), (246, 84), 24),
    ((165, 151), (246, 88), 19), ((170, 152), (244, 97), 15),
    ((177, 154), (239, 107), 11), ((180, 155), (235, 122), 7),
]


def coverage(light, lo, hi):
    return light.point(lambda v: min(255, max(0, round(255 * (v - lo) / (hi - lo)))))


def paint_feathers(tile, mask, frame):
    if frame >= len(WING_POSES):
        return tile
    root, tip, width = WING_POSES[frame]
    dx, dy = tip[0] - root[0], tip[1] - root[1]
    length = hypot(dx, dy)
    detail = Image.new("RGBA", (TILE * 2, TILE * 2))
    pen = ImageDraw.Draw(detail)

    def stroke(points, pigment):
        right = [(2 * (root[0] + dx*u - dy/length * width*v),
                  2 * (root[1] + dy*u + dx/length * width*v)) for u, v in points]
        pen.polygon(right, fill=pigment)
        pen.polygon([(2*TILE-x, y) for x, y in right], fill=pigment)

    # Six overlapping flight feathers, each with a curved spine, a brass
    # shadow face and an ivory bevel drawn like the arena's painted trim.
    for i, end_v in reversed(list(enumerate((.93, .96, .86, .70, .42, .02)))):
        start_u, end_u = .08 + .075*i, .36 + .128*i
        start_v = .10 - .045*i
        upper, spine, lower = [], [], []
        for step in range(21):
            t = step/20
            u = start_u + (end_u-start_u)*t
            curve = sin(pi*t)
            v = start_v + (end_v-start_v)*t - .33*curve
            half = (.14 + .013*i) * curve**.75
            upper.append((u, v-half))
            spine.append((u, v-.09*half))
            lower.append((u, v+half))
        stroke(upper+lower[::-1], "#89643e")
        stroke(upper+spine[::-1], "#e8bd73" if i%2 else "#f2cf89")
        stroke(spine[:15]+[(u, v+.040) for u,v in reversed(spine[2:15])], "#ffedbd")

    detail = detail.resize(tile.size, Image.Resampling.LANCZOS)
    detail.putalpha(ImageChops.multiply(detail.getchannel("A"), mask))
    return Image.alpha_composite(tile, detail)


def paint_frame(tile, frame):
    red, green, blue = tile.split()
    energy = ImageChops.lighter(red, ImageChops.lighter(green, blue))
    # Broad shapes survive the portrait camera. A narrow transition on each
    # painted colour step antialiases the feather edges without a neon bloom.
    light = Image.blend(ImageOps.grayscale(tile), energy, .35).filter(ImageFilter.GaussianBlur(1.0))
    body = coverage(light, 24, 73)
    paint = Image.new("RGB", tile.size, "#896643")
    for threshold, pigment in ((71, "#b28a50"), (111, "#d2a75f"), (157, "#e9c27c"),
                               (196, "#f4d99d"), (230, "#fff0cd")):
        paint.paste(pigment, (0, 0, *tile.size), coverage(light, threshold - 3, threshold + 3))

    # Cool steel reflections pick out the two vertical shafts from the warm wings.
    steel = ImageChops.subtract(blue, red).filter(ImageFilter.GaussianBlur(.8))
    paint.paste("#99b7bd", (0, 0, *tile.size), coverage(steel, 15, 64))
    painted = paint.convert("RGBA")
    painted.putalpha(body)
    painted = paint_feathers(painted, body, frame)

    # A warm ink keyline defines the outer silhouette over light or dark steel.
    ink = Image.new("RGBA", tile.size, "#4e4137")
    ink.putalpha(body.filter(ImageFilter.MaxFilter(5)).point(lambda v: round(v * .86)))
    return Image.alpha_composite(ink, painted)


def main():
    atlas = Image.new("RGBA", (4 * TILE, 4 * TILE))
    with Image.open(SOURCE) as clip:
        assert clip.n_frames == 13
        for index in range(clip.n_frames):
            clip.seek(index)
            assert clip.info["duration"] == 80
            # One fixed square keeps the feather tips and shafts registered.
            # The centre of the ground flare is (367, 450) in the recording.
            tile = clip.convert("RGB").crop((7, -18, 727, 702))
            tile = tile.resize((TILE, TILE), Image.Resampling.LANCZOS)
            atlas.paste(paint_frame(tile, index), (index % 4 * TILE, index // 4 * TILE))
    atlas.save(OUTPUT, quality=92, method=6)


if __name__ == "__main__":
    main()
