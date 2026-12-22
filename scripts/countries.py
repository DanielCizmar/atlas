"""Extract country names and outlines from Natural Earth 1:50m countries.

Writes rows of [name, rings]. Each ring is a flat list of longitude and latitude steps in
hundredths of a degree, starting from 0, 0.
Download ne_50m_admin_0_countries.zip from https://www.naturalearthdata.com/downloads/50m-cultural-vectors/
Usage: python countries.py COUNTRIES.zip OUT.json
"""
import json
import struct
import sys
import zipfile

TOLERANCE = 0.03  # degrees, about one pixel at the closest zoom
# Shorter or current forms of Natural Earth's NAME_EN.
SHORT = {
    "People's Republic of China": 'China',
    'United States of America': 'United States',
    'Democratic Republic of the Congo': 'DR Congo',
    'Republic of the Congo': 'Congo',
    'Federated States of Micronesia': 'Micronesia',
    'Turkish Republic of Northern Cyprus': 'Northern Cyprus',
    'Czech Republic': 'Czechia',
    'East Timor': 'Timor-Leste',
    'The Bahamas': 'Bahamas',
    'The Gambia': 'Gambia',
}


def names(table):
    count, header, size = struct.unpack('<IHH', table[4:12])
    offset, at = 1, 32
    while table[at : at + 11].split(b'\0')[0] != b'NAME_EN':
        offset += table[at + 16]
        at += 32
    length = table[at + 16]
    for index in range(count):
        start = header + index * size + offset
        yield table[start : start + length].decode('utf-8').strip('\0 ')


def outlines(shapes):
    at = 100
    while at < len(shapes):
        length = struct.unpack('>i', shapes[at + 4 : at + 8])[0] * 2
        body = shapes[at + 8 : at + 8 + length]
        parts, points = struct.unpack('<2i', body[36:44])
        starts = [*struct.unpack(f'<{parts}i', body[44 : 44 + 4 * parts]), points]
        flat = struct.unpack(f'<{points * 2}d', body[44 + 4 * parts : 44 + 4 * parts + 16 * points])
        pairs = list(zip(flat[::2], flat[1::2]))
        yield [pairs[a:b] for a, b in zip(starts, starts[1:])]
        at += 8 + length


def simplify(ring):
    """Douglas-Peucker. The ring is closed, so it is split at the point farthest from its start."""

    def distance(p, a, b):
        dx, dy = b[0] - a[0], b[1] - a[1]
        square = dx * dx + dy * dy
        t = max(0, min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / square)) if square else 0
        return ((p[0] - a[0] - t * dx) ** 2 + (p[1] - a[1] - t * dy) ** 2) ** 0.5

    far = max(range(len(ring)), key=lambda i: distance(ring[i], ring[0], ring[0]))
    keep, stack = {0, far}, [(0, far), (far, len(ring) - 1)]
    while stack:
        first, last = stack.pop()
        if last - first < 2:
            continue
        middle = max(range(first + 1, last), key=lambda i: distance(ring[i], ring[first], ring[last]))
        if distance(ring[middle], ring[first], ring[last]) > TOLERANCE:
            keep.add(middle)
            stack += [(first, middle), (middle, last)]
    # Keep tiny islands as they are, rather than collapsing them to a line.
    return [ring[i] for i in sorted(keep)] if len(keep) > 3 else ring[:-1]


def encode(ring):
    steps, x, y = [], 0, 0
    for longitude, latitude in ring:
        nx, ny = round(longitude * 100), round(latitude * 100)
        if steps and (nx, ny) == (x, y):
            continue
        steps += [nx - x, ny - y]
        x, y = nx, ny
    return steps


source, out = sys.argv[1:3]
archive = zipfile.ZipFile(source)
files = {name.rsplit('.', 1)[-1]: name for name in archive.namelist()}
rows = []
for name, rings in zip(names(archive.read(files['dbf'])), outlines(archive.read(files['shp'])), strict=True):
    # An uninhabited area claimed by two countries, not a country.
    if name == 'Siachen Glacier':
        continue
    encoded = [steps for steps in (encode(simplify(ring)) for ring in rings) if len(steps) > 4]
    if encoded:
        rows.append([SHORT.get(name, name), encoded])
    else:
        print('Too small:', ascii(name))
rows.sort()
with open(out, 'w', encoding='utf-8', newline='\n') as file:
    file.write('[\n' + ',\n'.join(json.dumps(r, ensure_ascii=False, separators=(',', ':')) for r in rows) + '\n]\n')
print(len(rows), 'countries', sum(len(s) for _, rings in rows for s in rings) // 2, 'points')
