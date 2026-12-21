"""Rasterise Natural Earth 1:10m land and lakes into an equirectangular water mask.

White is water, black is land. North is up, longitude -180 at the left edge.
Download ne_10m_land.zip and ne_10m_lakes.zip from https://www.naturalearthdata.com/downloads/10m-physical-vectors/
Usage: python water_mask.py LAND.zip LAKES.zip OUT.webp [WIDTH]
"""
import io
import sys
import zipfile

import shapefile
from PIL import Image, ImageDraw

land_zip, lakes_zip, out = sys.argv[1:4]
width = int(sys.argv[4]) if len(sys.argv) > 4 else 4096
scale = 4  # supersampling for anti-aliased coastlines
W, H = width * scale, width * scale // 2


def reader(path):
    archive = zipfile.ZipFile(path)
    names = {n.rsplit('.', 1)[1].lower(): n for n in archive.namelist() if '.' in n}
    return shapefile.Reader(
        shp=io.BytesIO(archive.read(names['shp'])),
        shx=io.BytesIO(archive.read(names['shx'])),
        dbf=io.BytesIO(archive.read(names['dbf'])),
    )


def rings(shape):
    parts = list(shape.parts) + [len(shape.points)]
    for start, end in zip(parts, parts[1:]):
        yield [((lon + 180) / 360 * W, (90 - lat) / 180 * H) for lon, lat in shape.points[start:end]]


def is_clockwise(ring):
    # Shapefile outer rings are clockwise in lon/lat; y is flipped here, so the sign flips too.
    area = sum(x0 * y1 - x1 * y0 for (x0, y0), (x1, y1) in zip(ring, ring[1:] + ring[:1]))
    return area > 0


image = Image.new('L', (W, H), 255)
draw = ImageDraw.Draw(image)
for source, fill_outer, fill_hole in ((land_zip, 0, 255), (lakes_zip, 255, 0)):
    for shape in reader(source).iterShapes():
        for ring in rings(shape):
            if len(ring) > 2:
                draw.polygon(ring, fill=fill_outer if is_clockwise(ring) else fill_hole)

image = image.resize((width, width // 2), Image.Resampling.BOX)
image.save(out, 'WEBP', lossless=True, quality=100, method=6)
print(out, image.size, sum(1 for v in image.getdata() if v > 127) / (image.width * image.height))
