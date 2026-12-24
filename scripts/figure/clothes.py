"""What is added to the simulated clothes: the fur of the coat, the crimson edges and the buttons of the robe, the sash
wound around the waist and the boots.

Every part is a dict with "points", "faces", "normals", "uv" (metres of cloth) and, for fur, "hair": the way the hair
lies, as long as the hair is. Lengths are in metres, in the frame of the avatar (x left, y up, z forwards).
"""

import numpy as np

from .hands import noise
from .meshes import compact, cut_along, normals, smooth, subdivide, unit

WAIST = 1.075
CUFF_WIDTH = 0.042
# From here on along the arm the sleeves of the robe are made finer; it lies under the sleeve of the coat.
SLEEVE_FROM = 0.42
NECK_BAND = 0.021
# How wide the fur lies along the edge of the coat: a broad collar on the shoulders and the chest, narrower below.
FUR_WIDTH = {"collar": 0.108, "skirt": 0.045, "from": 1.02, "to": 1.36}
FUR_SLEEVE = 0.020
FUR_THICK = 0.015


def to_line(points: np.ndarray, line) -> np.ndarray:
    line = np.array(line, float)
    best = np.full(len(points), np.inf)
    for a, b in zip(line, line[1:]):
        way = b - a
        t = np.clip((points - a) @ way / (way @ way), 0, 1)
        best = np.minimum(best, np.linalg.norm(points - a - t[:, None] * way, axis=1))
    return best


def part(points, faces, uv, **more) -> dict:
    return {"points": points, "faces": faces, "normals": normals(points, faces), "uv": uv, **more}


def ways_of_the_cloth(points: np.ndarray, faces: np.ndarray, uv: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Which way the cloth runs in space, at each point, for a step aside and a step up on the flat piece."""
    p, q, r = (points[faces[:, k]] for k in range(3))
    a, b, c = (uv[faces[:, k]] for k in range(3))
    e1, e2, d1, d2 = q - p, r - p, b - a, c - a
    area = d1[:, 0] * d2[:, 1] - d2[:, 0] * d1[:, 1]
    area = np.where(np.abs(area) < 1e-12, 1e-12, area)[:, None]
    aside = (e1 * d2[:, 1:] - e2 * d1[:, 1:]) / area
    up = (e2 * d1[:, :1] - e1 * d2[:, :1]) / area
    out = [np.zeros_like(points), np.zeros_like(points)]
    for k in range(3):
        for store, value in zip(out, (aside, up)):
            np.add.at(store, faces[:, k], unit(value))
    return unit(out[0]), unit(out[1])


def mirrored(points: np.ndarray) -> np.ndarray:
    return np.stack([np.abs(points[:, 0]), points[:, 1]], 1)


def band(cloth: dict, field: np.ndarray, *, lift: float) -> dict:
    """A strip of another cloth sewn onto the clothes where `field` is above 0."""
    faces, _, (points, normal, uv) = cut_along(cloth["faces"], field, cloth["points"], cloth["normals"], cloth["uv"])
    return part(points + normal * lift, faces, uv)


def robe_edges(robe: dict, garment) -> dict:
    """The crimson band around the neck and at the wrists."""
    flat = mirrored(robe["uv"])
    front = to_line(flat, (*garment.neck_front, garment.top[0]))
    back = to_line(flat, (*garment.neck_back, garment.top[0]))
    neck = NECK_BAND - np.where(robe["side"] > 0.5, front, np.where(robe["side"] < -0.5, back, np.minimum(front, back)))
    end = robe["along"].max()
    cuff = robe["along"] - (end - CUFF_WIDTH)
    return band(robe, np.maximum(neck, cuff), lift=0.0022)


def spot_on_front(cloth: dict, x: float, y: float) -> tuple[np.ndarray, np.ndarray]:
    """Where a point of the flat front piece has come to lie, and which way the cloth looks there."""
    faces = cloth["faces"][(cloth["side"][cloth["faces"]] > 0.5).all(1)]
    a, b, c = (cloth["uv"][faces[:, k]] for k in range(3))
    q = np.array([x, y])
    d1, d2, e = b - a, c - a, q - a
    area = d1[:, 0] * d2[:, 1] - d2[:, 0] * d1[:, 1]
    s = (e[:, 0] * d2[:, 1] - d2[:, 0] * e[:, 1]) / area
    t = (d1[:, 0] * e[:, 1] - e[:, 0] * d1[:, 1]) / area
    best = np.argmax(np.minimum(np.minimum(s, t), 1 - s - t))
    face, weights = faces[best], np.array([1 - s[best] - t[best], s[best], t[best]])
    return weights @ cloth["points"][face], unit(weights @ cloth["normals"][face])


def tube(line: np.ndarray, radius, around: int = 8) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """A cord along a line of points."""
    way = unit(np.gradient(line, axis=0))
    side = unit(np.cross(way, [0.0, 0.0, 1.0]))
    up = np.cross(side, way)
    angle = np.linspace(0, 2 * np.pi, around + 1)
    radius = np.broadcast_to(radius, len(line))
    points = line[:, None] + (side[:, None] * np.cos(angle)[None, :, None] + up[:, None] * np.sin(angle)[None, :, None]) * radius[:, None, None]
    length = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))])
    uv = np.stack(np.broadcast_arrays(angle[None] * radius.mean(), length[:, None]), -1)
    return points.reshape(-1, 3), grid_faces(len(line), around + 1), uv.reshape(-1, 2)


def grid_faces(rows: int, columns: int) -> np.ndarray:
    index = np.arange(rows * columns).reshape(rows, columns)
    a, b, c, d = index[:-1, :-1].ravel(), index[:-1, 1:].ravel(), index[1:, 1:].ravel(), index[1:, :-1].ravel()
    return np.concatenate([np.stack([a, b, c], 1), np.stack([a, c, d], 1)])


def outwards(points: np.ndarray, faces: np.ndarray, middle: np.ndarray) -> np.ndarray:
    """The triangles turned so that they look away from the middle (one point, or one for each point)."""
    corner = points[faces]
    look = np.cross(corner[:, 1] - corner[:, 0], corner[:, 2] - corner[:, 0])
    inner = np.broadcast_to(middle, points.shape)[faces].mean(1)
    return faces[:, ::-1] if ((corner.mean(1) - inner) * look).sum() < 0 else faces


def together(pieces: list[tuple[np.ndarray, np.ndarray, np.ndarray]]) -> dict:
    points, faces, uv, count = [], [], [], 0
    for p, f, u in pieces:
        points.append(p)
        faces.append(f + count)
        uv.append(u)
        count += len(p)
    return part(np.concatenate(points), np.concatenate(faces), np.concatenate(uv))


def buttons(robe: dict) -> dict:
    """Small round buttons of gold thread down the chest, each with a cord to both sides."""
    pieces = []
    across, down = np.linspace(0, 2 * np.pi, 15), np.linspace(0, np.pi, 9)
    ball = np.stack([np.outer(np.sin(down), np.cos(across)), np.outer(np.cos(down), np.ones(15)), np.outer(np.sin(down), np.sin(across))], -1).reshape(-1, 3)
    ball_uv = np.stack(np.broadcast_arrays(across[None], down[:, None]), -1).reshape(-1, 2) * 0.006
    for y in np.arange(1.432, 1.13, -0.037):
        spot, look = spot_on_front(robe, 0.0, y)
        points = ball * 0.0062 + spot + look * 0.0052
        pieces.append((points, outwards(points, grid_faces(9, 15), points.mean(0)), ball_uv))
        for sign in (1, -1):
            line = []
            for x in np.linspace(0.002, 0.030, 9):
                place, normal = spot_on_front(robe, sign * x, y)
                line.append(place + normal * 0.0016)
            points, faces, uv = tube(np.array(line), np.interp(np.arange(9), [0, 6, 8], [0.0019, 0.0019, 0.0032]))
            pieces.append((points, outwards(points, faces, np.repeat(np.array(line), 9, axis=0)), uv))
    return together(pieces)


def fur_share(coat: dict, garment) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """How far each point of the coat lies from the edge, as a share of the width of the fur there; how broad the fur is
    there (0 on the skirt, 1 on the collar); and which points belong to the narrow fur of the sleeves."""
    flat = mirrored(coat["uv"])
    edge = (garment.top[0], *garment.front_edge)
    broad = smooth(FUR_WIDTH["from"], FUR_WIDTH["to"], flat[:, 1])
    width = FUR_WIDTH["skirt"] + (FUR_WIDTH["collar"] - FUR_WIDTH["skirt"]) * broad
    front, back = to_line(flat, edge), to_line(flat, (*garment.neck_back, garment.top[0]))
    away = np.where(coat["side"] > 0.5, front, np.where(coat["side"] < -0.5, back, np.minimum(front, back)))
    end = coat["along"].max()
    sleeve = np.where(coat["along"] > 0.4, end - coat["along"], np.inf)
    return np.minimum(away / width, sleeve / FUR_SLEEVE), broad, sleeve < FUR_SLEEVE


def fur(coat: dict, garment) -> dict:
    """The fur along the front edges and around the neck of the coat, and narrowly around its sleeves."""
    share, broad, on_sleeve = fur_share(coat, garment)
    thick = np.where(on_sleeve, 0.45, 0.6 + 0.4 * broad)
    aside, up = ways_of_the_cloth(coat["points"], coat["faces"], coat["uv"])
    # The hair lies away from the edge and hangs down.
    outward = np.sign(coat["uv"][:, :1]) * aside
    lie = unit(outward * np.where(on_sleeve, 0.0, 0.75)[:, None] - np.array([0, 0.65, 0]) + up * np.where(on_sleeve, -0.5, 0.0)[:, None])
    faces, _, (points, normal, uv, share, thick, lie) = cut_along(
        coat["faces"], 1 - share, coat["points"], coat["normals"], coat["uv"], share[:, None], thick[:, None], lie
    )
    # Finer than the cloth under it, so that it is round where it turns over the edge.
    faces, (points, normal, uv, share, thick, lie) = subdivide(faces, points, normal, uv, share, thick, lie)
    share, thick, normal = np.clip(share[:, 0], 0, 1), thick[:, 0], unit(normal)
    # The hairs lie in tufts, not all one way.
    lie = unit(unit(lie) + 0.35 * np.stack([noise(points + k * 0.37, 0.035) for k in range(3)], 1))
    rise = (1 - np.abs(2 * share - 1) ** 3.0) ** 0.5
    points = points + normal * (0.002 + FUR_THICK * thick * rise)[:, None] - lie * [1, 0, 1] * (0.007 * smooth(0.22, 0, share))[:, None]
    made = part(points, faces, uv)
    long = 0.55 + 0.45 * smooth(0, 0.35, share) - 0.25 * smooth(0.8, 1.0, share)
    made["hair"] = unit(made["normals"] * 0.55 + lie) * (0.026 * long * (0.55 + 0.45 * thick))[:, None]
    return made


def under_fur(coat: dict, garment) -> np.ndarray:
    """Points of the coat that lie well under its fur: they would only show as a red line at the edge."""
    return fur_share(coat, garment)[0] < 0.8


def sleeves(robe: dict) -> tuple[dict, np.ndarray]:
    """The sleeves of the robe below the coat, finer than the rest, their length pushed up in rings on the forearm.

    Also returns which triangles of the robe they replace.
    """
    taken = (robe["along"][robe["faces"]] > SLEEVE_FROM).all(1)
    faces, (points, uv, along) = compact(robe["faces"][taken], robe["points"], robe["uv"], robe["along"][:, None])
    for _ in range(2):
        faces, (points, uv, along) = subdivide(faces, points, uv, along)
    normal, along = normals(points, faces), along[:, 0]
    end = robe["along"].max()
    held = smooth(SLEEVE_FROM + 0.01, SLEEVE_FROM + 0.10, along) * smooth(end - CUFF_WIDTH + 0.002, end - CUFF_WIDTH - 0.02, along)
    # The rings are not even: they lean, run together and end.
    warp = noise(points, 0.055) * 1.5 + noise(points, 0.027) * 0.8
    ring = along / 0.0205 * 2 * np.pi + warp * 2.0
    fold = (0.5 + 0.5 * np.sin(ring + 0.5 * np.sin(ring))) ** 1.3
    size = 0.0062 * (0.65 + 0.5 * noise(points + 3.7, 0.04))
    points = points + normal * (held * (size * fold + 0.0012 * noise(points, 0.012)))[:, None]
    # Under the crimson of the wrist its own cloth would only show through.
    faces, _, (points, uv) = cut_along(faces, end - CUFF_WIDTH + 0.004 - along, points, uv)
    return part(points, faces, uv), taken


def chest(robe: dict) -> tuple[dict, np.ndarray]:
    """The part of the robe that shows between the edges of the coat, finer than the rest. Also returns which triangles it replaces."""
    here = (robe["side"] > -0.5) & (np.abs(robe["uv"][:, 0]) < 0.17) & (robe["along"] < 0.3)
    taken = here[robe["faces"]].all(1)
    faces, (points, uv) = compact(robe["faces"][taken], robe["points"], robe["uv"])
    faces, (points, uv) = subdivide(faces, points, uv)
    return part(points, faces, uv), taken


def around_the_waist(robe: dict, angle: np.ndarray, height: np.ndarray, middle: np.ndarray, reach: float = 0.022) -> np.ndarray:
    """How far the robe stands from the axis of the body, by angle, at the given heights."""
    near = np.abs(robe["points"][:, 1] - WAIST) < 0.09
    near &= robe["along"] < 0.3
    points = robe["points"][near]
    out = points[:, [0, 2]] - middle
    turn, size = np.arctan2(out[:, 1], out[:, 0]), np.linalg.norm(out, axis=1)
    slots = 72
    levels = np.linspace(WAIST - 0.075, WAIST + 0.075, 9)
    table = np.full((len(levels), slots), np.nan)
    slot = np.floor((turn / (2 * np.pi) % 1) * slots).astype(int) % slots
    for i, level in enumerate(levels):
        here = np.abs(points[:, 1] - level) < reach
        for s in range(slots):
            chosen = size[here & (slot == s)]
            table[i, s] = chosen.max() if len(chosen) else np.nan
        holes = np.isnan(table[i])
        table[i, holes] = np.interp(np.nonzero(holes)[0], np.nonzero(~holes)[0], table[i, ~holes], period=slots)
        table[i] = sum(np.roll(table[i], k) * w for k, w in zip(range(-2, 3), (0.1, 0.23, 0.34, 0.23, 0.1)))
    a = (angle / (2 * np.pi) % 1) * slots - 0.5
    low = np.floor(a).astype(int)
    share = a - low
    b = np.clip((height - levels[0]) / (levels[1] - levels[0]), 0, len(levels) - 1.001)
    row = np.floor(b).astype(int)
    part_of_row = b - row
    read = lambda r: table[r, low % slots] * (1 - share) + table[r, (low + 1) % slots] * share  # noqa: E731
    return read(row) * (1 - part_of_row) + read(row + 1) * part_of_row


def sash(robe: dict) -> dict:
    """A long white cloth wound around the waist in three turns, its end falling over the turns at the front."""
    middle = np.array([0.0, float(np.median(robe["points"][(np.abs(robe["points"][:, 1] - WAIST) < 0.02) & (robe["along"] < 0.3), 2]))])
    columns, rows = 220, 27
    angle, across = np.meshgrid(np.linspace(0, 2 * np.pi, columns), np.linspace(-1, 1, rows))
    half = 0.031 + 0.004 * np.sin(angle * 2 + 0.7) + 0.002 * np.sin(angle * 5)
    height = WAIST + across * half + 0.005 * np.sin(angle - 0.4)
    total = np.zeros_like(angle)
    # Each turn climbs or falls a little and lies over the one before.
    for i, (slope, offset, width) in enumerate(((0.35, -0.42, 0.62), (-0.40, 0.42, 0.60), (0.30, 0.02, 0.50))):
        place = (across - offset - slope * np.sin(angle + i * 2.1)) / width
        inside = np.abs(place) < 1
        swell = np.where(inside, np.clip(1 - np.abs(place) ** 2.6, 0, 1) ** 0.6, 0)
        fold = 0.5 + 0.5 * np.sin(place * np.pi * (2.3 + 0.5 * i) + 0.9 * np.sin(angle * 3 + i) + 0.5 * np.sin(angle * 7 + 2 * i))
        total = np.where(inside, np.maximum(total * 0.55, 0) + 0.0060 * swell + 0.0030 * fold * swell, total)
    tight = np.sqrt(np.clip(1 - np.abs(across) ** 5, 0, 1))
    size = around_the_waist(robe, angle, height, middle) - 0.004 + (0.004 + total) * tight
    points = np.stack([np.cos(angle) * size, height, middle[1] + np.sin(angle) * size], -1).reshape(-1, 3)
    uv = np.stack([angle * 0.17, across * 0.05], -1).reshape(-1, 2)
    faces = outwards(points, grid_faces(rows, columns), np.array([0, WAIST, middle[1]]))
    pieces = [(points, faces, uv)]

    # The end: drawn over the turns from above, it falls in folds and opens like a fan.
    for start, length, wide, lag in ((0.050, 0.27, 0.046, 0.0), (0.030, 0.20, 0.034, 1.7)):
        rows, columns = 44, 37
        along, aside = np.meshgrid(np.linspace(0, 1, rows), np.linspace(-1, 1, columns), indexing="ij")
        open_ = 0.012 + (wide - 0.012) * smooth(0.12, 1.0, along) ** 0.8
        x = start + aside * open_ + 0.012 * along * np.sin(along * 2.5 + lag)
        y = WAIST + 0.030 - along * length - 0.006 * np.cos(aside * 2.2) * along
        turn = np.arctan2(np.sqrt(np.maximum(0.13**2 - x**2, 1e-6)), x)
        base = around_the_waist(robe, turn, np.maximum(y, WAIST - 0.07), middle)
        front = middle[1] + np.sin(turn) * base
        over = 0.017 * smooth(0.27, 0.20, along) * smooth(-0.02, 0.05, along) + 0.004
        fold = np.sin(aside * np.pi * 2.6 + lag + 0.8 * np.sin(along * 3 + lag))
        z = front + over + (0.0025 + 0.0085 * smooth(0.2, 0.9, along)) * (0.5 + 0.5 * fold) + 0.004 * lag
        # Below the waist the robe goes outwards, and the cloth lies on it.
        z += 0.030 * smooth(WAIST - 0.05, WAIST - 0.26, y)
        points = np.stack([x, y, z], -1).reshape(-1, 3)
        faces = outwards(points, grid_faces(rows, columns), points - [0, 0, 1])
        pieces.append((points, faces, np.stack([aside * 0.05, along * length], -1).reshape(-1, 2)))
    return together(pieces)


def drape_over(end: dict, robe: dict, *, gap: float = 0.004) -> dict:
    """Pushes a hanging cloth forwards where the robe would show through it."""
    front = (robe["points"][:, 2] > 0) & (np.abs(robe["points"][:, 0]) < 0.16) & (robe["along"] < 0.3)
    cloth = robe["points"][front]
    points = end["points"].copy()
    hanging = (points[:, 2] > 0.05) & (points[:, 1] < WAIST - 0.03) & (np.abs(points[:, 0]) < 0.14)
    for i in np.nonzero(hanging)[0]:
        near = np.hypot(cloth[:, 0] - points[i, 0], cloth[:, 1] - points[i, 1]) < 0.012
        if near.any():
            points[i, 2] = max(points[i, 2], cloth[near, 2].max() + gap)
    return part(points, end["faces"], end["uv"])


def boots(body: np.ndarray) -> dict:
    """Soft boots with a slightly raised point; only their tips show below the robe."""
    pieces = []
    for sign in (1, -1):
        foot = body[(body[:, 1] < 0.10) & (body[:, 0] * sign > 0)]
        heel, toe = foot[:, 2].min() - 0.010, foot[:, 2].max() + 0.026
        ankle = foot[(foot[:, 2] < heel + 0.10)][:, 0].mean()
        front = foot[(foot[:, 2] > toe - 0.09)][:, 0].mean()
        rows, columns = 70, 40
        s, angle = np.meshgrid(np.linspace(0, 1, rows), np.linspace(0, 2 * np.pi, columns), indexing="ij")
        half = np.interp(s, [0, 0.03, 0.10, 0.25, 0.42, 0.62, 0.74, 0.86, 0.95, 0.985, 1], [0.004, 0.020, 0.033, 0.036, 0.036, 0.046, 0.049, 0.041, 0.022, 0.011, 0.001])
        top = np.interp(s, [0, 0.03, 0.10, 0.25, 0.42, 0.62, 0.74, 0.86, 0.95, 0.985, 1], [0.035, 0.075, 0.115, 0.125, 0.096, 0.066, 0.052, 0.041, 0.033, 0.030, 0.026])
        sole = 0.004 + 0.017 * smooth(0.80, 1.0, s) ** 1.6
        c, up = np.cos(angle), np.sin(angle)
        x = np.sign(c) * np.abs(c) ** 0.85 * half
        crease = 0.0012 * np.sin(s * 95 + 1.5 * c) * np.exp(-(((s - 0.52) / 0.07) ** 2))
        y = np.where(up > 0, sole + 0.012 + np.maximum(up, 0) ** 1.1 * (top - sole - 0.012) + crease, sole + 0.012 * (1 - np.abs(up) ** 0.35))
        z = heel + s * (toe - heel)
        middle = sign * abs(ankle) * (1 - s) + sign * abs(front) * s + sign * 0.004
        points = np.stack([middle + x, y, z], -1).reshape(-1, 3)
        axis = np.stack([middle, np.full_like(x, 0.03), z], -1).reshape(-1, 3)
        uv = np.stack([angle * 0.03, s * 0.28], -1).reshape(-1, 2)
        pieces.append((points, outwards(points, grid_faces(rows, columns), axis), uv))
    return together(pieces)


def without_hidden(piece: dict, seen: np.ndarray) -> dict:
    """The part without the triangles none of whose corners can be seen from anywhere."""
    faces = piece["faces"][seen[piece["faces"]].any(1)]
    names = [name for name in piece if name != "faces"]
    faces, values = compact(faces, *(piece[name] for name in names))
    return {"faces": faces, **dict(zip(names, values))}
