"""The hands of the figure: those of the avatar, made finer, with tendons, creases and nails, and a picture of their own.

In the avatar's own picture a hand is 80 texels long. Here both hands share a picture of their own, a quarter of a
millimetre to the texel: the back of the hand in its upper half, the palm in the lower one, laid out as seen from above
with the arm spread. Everything on the skin is placed by the joints of the fingers. Lengths are in metres.
"""

import numpy as np

from .meshes import normals, smooth, subdivide, unit, weld

PICTURE = 1024
# The part of the level arm the picture covers: along the arm, and from front to back.
ALONG = (0.655, 0.920)
DEPTH = (-0.113, 0.0195)
# How much of the forearm is kept above the wrist: it goes into the sleeve.
FOREARM_KEPT = 0.06
# Where the last joint of the thumb lies in the picture, seen from its nail and from its pad.
THUMB_PLACE = ((0.035, 0.512), (0.268, 0.512))
FINGERS = ("Thumb", "Index", "Middle", "Ring", "Pinky")
# Which way the nails look with the palm down: the thumb lies on its side.
NAIL_SIDE = {"Thumb": (0.0, 0.80, 0.60)}
NAIL_SIZE = {"Thumb": (0.0145, 0.0072), "Index": (0.0118, 0.0057), "Middle": (0.0122, 0.0060), "Ring": (0.0116, 0.0056), "Pinky": (0.0096, 0.0046)}

SKIN = np.array([0.72, 0.48, 0.36])


def hash3(cell: np.ndarray) -> np.ndarray:
    value = np.sin(cell @ np.array([127.1, 311.7, 74.7])) * 43758.5453
    return value - np.floor(value)


def noise(points: np.ndarray, scale: float) -> np.ndarray:
    """Soft noise from -1 to 1 whose lumps are `scale` metres wide."""
    q = points / scale
    base = np.floor(q)
    t = q - base
    t = t * t * (3 - 2 * t)
    out = np.zeros(points.shape[:-1])
    for corner in np.ndindex(2, 2, 2):
        weight = np.prod(np.where(np.array(corner) == 1, t, 1 - t), axis=-1)
        out += weight * hash3(base + corner)
    return out * 2 - 1


def to_segment(points: np.ndarray, a: np.ndarray, b: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Distance of the points to the line from a to b, and how far along it they lie (0 to 1)."""
    way = b - a
    t = np.clip((points - a) @ way / (way @ way), 0, 1)
    return np.linalg.norm(points - a - t[..., None] * way, axis=-1), t


class Hand:
    """The left hand on the level arm, palm down. The right hand is described by the same places, mirrored."""

    def __init__(self, joints: dict[str, np.ndarray], points: np.ndarray, share: np.ndarray, names: list[str]):
        self.wrist = joints["LeftHand"]
        self.fingers = {}
        for finger in FINGERS:
            line = [joints[f"LeftHand{finger}{k}"] for k in (1, 2, 3)]
            way = unit(line[2] - line[1])
            tip_bones = [names.index(f"LeftHand{finger}{k}") for k in (3, 4) if f"LeftHand{finger}{k}" in names]
            of_tip = points[share[:, tip_bones].sum(1) > 0.6]
            tip = line[2] + way * ((of_tip - line[2]) @ way).max()
            up = np.array(NAIL_SIDE.get(finger, (0.0, 1.0, 0.0)))
            up = unit(up - way * (up @ way))
            aside = np.cross(way, up)
            # The joints do not lie in the middle of the finger; the nail does.
            for across in (up, aside):
                reach = (of_tip - tip) @ across
                tip = tip + across * (reach.max() + reach.min()) / 2
            self.fingers[finger] = {"joints": line, "tip": tip, "way": way, "up": up, "aside": aside, "thick": ((of_tip - tip) @ up).max()}

    def nail(self, points: np.ndarray, finger: str) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
        """Place on the nail (-1 at the cuticle to 1 at the end; -1 to 1 across), and how much the skin there looks the nail's way."""
        f = self.fingers[finger]
        length, half = NAIL_SIZE[finger]
        rel = points - f["tip"]
        along = (rel @ f["way"] + 0.0021 + length / 2) / (length / 2)
        aside = (rel @ f["aside"]) / half
        return along, aside, rel @ f["up"]

    def nail_shape(self, points: np.ndarray, finger: str) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
        """Distance to the edge of the nail in metres (positive inside it), and the place on it."""
        along, aside, up = self.nail(points, finger)
        length, half = NAIL_SIZE[finger]
        # Round at the cuticle, nearly straight at the end.
        power = np.where(along < 0, 2.3, 4.0)
        reach = (np.abs(along) ** power + np.abs(aside) ** power) ** (1 / power)
        distance = (1 - reach) * half
        # It lies on the back of the finger and ends before the finger turns down at the tip.
        return np.minimum(distance, up - 0.12 * self.fingers[finger]["thick"]), along, aside, up

    def relief(self, p: np.ndarray, back: np.ndarray) -> np.ndarray:
        """Large forms of the back of the hand, in metres: tendons, knuckles and veins. `back` is 1 on the back, 0 on the palm."""
        height = np.zeros(p.shape[:-1])
        for finger in FINGERS[1:]:
            f = self.fingers[finger]
            knuckle = f["joints"][0]
            start = self.wrist + (knuckle - self.wrist) * np.array([0.12, 1, 0.45])
            flat = np.array([1.0, 0.0, 1.0])
            distance, t = to_segment(p * flat, start * flat, knuckle * flat)
            height += back * 0.0011 * np.exp(-((distance / 0.0030) ** 2)) * smooth(0.05, 0.45, t) * smooth(1.0, 0.86, t)
            around = np.linalg.norm((p - knuckle) * flat, axis=-1)
            height += back * 0.0013 * np.exp(-((around / 0.0075) ** 2))
            # Between the knuckles the skin sinks in.
            for k in (1, 2):
                bend = np.abs((p - f["joints"][k]) @ f["way"])
                near = np.linalg.norm(p - f["joints"][k], axis=-1) < 0.016
                height += np.where(near, back * (0.0005 if k == 1 else 0.0003) * np.exp(-((bend / 0.0045) ** 2)), 0)
        for line, size in self.veins():
            for a, b in zip(line, line[1:]):
                distance, _ = to_segment(p[..., [0, 2]], a, b)
                height = np.maximum(height, height * 0.7 + back * size * np.exp(-((distance / 0.0017) ** 2)))
        return height

    def veins(self):
        """Lines of the veins on the back of the hand as (x, z), and how high they stand."""
        x0, z0 = self.wrist[0], self.wrist[2]
        knuckle = {finger: self.fingers[finger]["joints"][0] for finger in FINGERS}
        between = lambda a, b: (knuckle[a][[0, 2]] + knuckle[b][[0, 2]]) / 2  # noqa: E731
        fork = np.array([x0 + 0.043, z0 - 0.002])
        yield [np.array([x0 - 0.05, z0 + 0.012]), np.array([x0 - 0.005, z0 + 0.010]), np.array([x0 + 0.022, z0 + 0.004]), fork], 0.0008
        yield [fork, np.array([x0 + 0.062, z0 + 0.008]), between("Index", "Middle") - [0.012, 0]], 0.0007
        yield [fork, np.array([x0 + 0.060, z0 - 0.012]), between("Middle", "Ring") - [0.010, 0]], 0.0007
        yield [np.array([x0 + 0.004, z0 - 0.022]), np.array([x0 + 0.034, z0 - 0.024]), np.array([x0 + 0.056, z0 - 0.027]), between("Ring", "Pinky") - [0.012, 0]], 0.0007
        yield [np.array([x0 + 0.034, z0 - 0.024]), np.array([x0 + 0.046, z0 - 0.014]), np.array([x0 + 0.060, z0 - 0.012])], 0.0005

    def creases(self, p: np.ndarray, back: np.ndarray) -> np.ndarray:
        """How deep the folded skin at the joints and the lines of the palm go in, 0 to 1."""
        deep = np.zeros(p.shape[:-1])
        wave = noise(p, 0.006) * 0.0009 + noise(p, 0.0021) * 0.0003
        for index, finger in enumerate(FINGERS):
            f = self.fingers[finger]
            for k in (1, 2):
                joint = f["joints"][k]
                rel = p - joint
                near = smooth(0.0125, 0.0085, np.abs(rel @ f["aside"])) * (np.abs(rel @ f["up"]) < 0.014)
                bend = rel @ f["way"] + wave
                on_back = rel @ f["up"] > -0.002
                # On the back several fine folds, curved around the knuckle; on the palm one or two deep lines.
                curve = bend + np.sign(bend) * ((rel @ f["aside"]) / 0.008) ** 2 * 0.0012
                width = 0.0052 if k == 1 else 0.0033
                folds = (0.5 + 0.5 * np.cos(curve / (0.00165 if k == 1 else 0.0014) * 2 * np.pi)) ** 3 * np.exp(-((bend / width) ** 2))
                line = np.exp(-((bend / 0.00055) ** 2)) + (0.7 * np.exp(-(((bend - 0.0022) / 0.0005) ** 2)) if k == 1 else 0)
                deep = np.maximum(deep, near * np.where(on_back, folds * 0.7, line * 0.75))
            if index:
                root = f["joints"][0] + f["way"] * 0.021
                rel = p - root
                near = smooth(0.0125, 0.0085, np.abs(rel @ f["aside"])) * (np.abs(rel @ f["up"]) < 0.014) * (back < 0.5)
                deep = np.maximum(deep, near * 0.7 * np.exp(-(((rel @ f["way"] + wave) / 0.0006) ** 2)))
        x, z = self.wrist[0], self.wrist[2]
        palm = [
            [(x + 0.083, z + 0.024), (x + 0.060, z + 0.016), (x + 0.036, z + 0.004), (x + 0.012, z + 0.002)],
            [(x + 0.081, z + 0.026), (x + 0.068, z + 0.008), (x + 0.056, z - 0.012), (x + 0.046, z - 0.034)],
            [(x + 0.091, z + 0.010), (x + 0.081, z - 0.004), (x + 0.074, z - 0.022), (x + 0.071, z - 0.040)],
        ]
        for line in palm:
            for a, b in zip(line, line[1:]):
                distance, _ = to_segment(p[..., [0, 2]] + wave[..., None], np.array(a), np.array(b))
                deep = np.maximum(deep, (back < 0.5) * (0.55 + 0.25 * noise(p, 0.009)) * np.exp(-((distance / 0.0008) ** 2)))
        for offset in (0.0, -0.0045):
            deep = np.maximum(deep, (back < 0.5) * 0.35 * np.exp(-(((p[..., 0] - x - offset + wave * 2) / 0.0007) ** 2)))
        return deep

    def fine_height(self, p: np.ndarray, back: np.ndarray) -> np.ndarray:
        """The relief of the picture, in metres: folds, the grain of the skin and the nails."""
        grain = noise(p, 0.0011) * 0.000030 + noise(p, 0.0005) * 0.000022
        height = grain - self.creases(p, back) * 0.00034 + noise(p, 0.004) * 0.00005
        for finger in FINGERS:
            inside, _, aside, _ = self.nail_shape(p, finger)
            plate = smooth(-0.0001, 0.0003, inside)
            groove = np.exp(-(((inside + 0.0003) / 0.0004) ** 2)) * 0.00030
            fold = np.exp(-(((inside + 0.0016) / 0.0009) ** 2)) * 0.00025
            height = np.where(inside > -0.005, (height + fold) * (1 - plate) + plate * (0.00012 + 0.00001 * np.cos(aside * 16)) - groove, height)
        return height

    def colours(self, p: np.ndarray, back: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
        """Colour of the skin (as seen on a screen, 0 to 1) and its roughness."""
        base = np.broadcast_to(SKIN, (*p.shape[:-1], 3)).copy()
        red = np.array([1.05, 0.83, 0.80])
        base *= 1 + 0.035 * noise(p, 0.012)[..., None] + 0.03 * noise(p, 0.0035)[..., None] + 0.02 * noise(p, 0.0009)[..., None]
        blush = 0.30 * (1 - back) + 0.18 * smooth(0.1, 0.8, noise(p, 0.007))
        for finger in FINGERS:
            f = self.fingers[finger]
            blush = np.maximum(blush, 0.85 * smooth(0.020, 0.003, np.linalg.norm(p - f["tip"], axis=-1)))
            for k, joint in enumerate(f["joints"]):
                blush = np.maximum(blush, (0.75 if k == 1 else 0.55) * back * np.exp(-((np.linalg.norm(p - joint, axis=-1) / 0.0105) ** 2)))
        base *= 1 + (red - 1) * blush[..., None]
        base *= (1 + 0.05 * (1 - back))[..., None]
        for line, _ in self.veins():
            for a, b in zip(line, line[1:]):
                distance, _ = to_segment(p[..., [0, 2]], a, b)
                base *= 1 - (back * 0.045 * np.exp(-((distance / 0.0026) ** 2)))[..., None] * np.array([1.0, 0.45, 0.25])
        base *= 1 - self.creases(p, back)[..., None] * np.array([0.17, 0.24, 0.25])
        rough = 0.56 + 0.06 * noise(p, 0.004) - 0.05 * back
        for finger in FINGERS:
            inside, along, aside, _ = self.nail_shape(p, finger)
            length, _ = NAIL_SIZE[finger]
            plate = smooth(-0.0001, 0.00025, inside)[..., None]
            nail = np.array([0.80, 0.56, 0.47]) * (1 + 0.03 * np.cos(aside * 14))[..., None]
            moon = smooth(-0.62, -0.72, along + 0.18 * aside**2) * 0.45
            nail = nail + (np.array([0.88, 0.74, 0.67]) - nail) * moon[..., None]
            end = smooth(1 - 0.0011 / (length / 2), 1 - 0.0008 / (length / 2), along + 0.05 * aside**2)
            nail = nail + (np.array([0.89, 0.82, 0.72]) - nail) * end[..., None]
            edge = np.exp(-(((inside + 0.0002) / 0.00035) ** 2))[..., None]
            base = base * (1 - plate) + nail * plate
            base = base * (1 - edge * np.array([0.30, 0.42, 0.42]))
            rough = rough * (1 - plate[..., 0]) + 0.30 * plate[..., 0]
        return np.clip(base, 0, 1), np.clip(rough, 0.05, 1)


def lay_out(hand: Hand, faces: np.ndarray, place: np.ndarray, of_thumb: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Spreads the skin over the picture. Returns the triangles with points of their own on each piece, the number of the
    place each of these points comes from, and where it lies in the picture (0 to 1).

    The back of the hand fills the upper half and the palm the lower one, as seen from above and below. The thumb lies on
    its side, so its last joint is seen from its own nail and pad and lies between the two.
    """
    count = len(place)
    a, b, c = (place[faces[:, k]] for k in range(3))
    outward = np.cross(b - a, c - a)
    thumb = hand.fingers["Thumb"]
    on_thumb = of_thumb[faces].all(1)
    piece = np.where(on_thumb, np.where(outward @ thumb["up"] >= 0, 2, 3), np.where(outward[:, 1] >= 0, 0, 1))
    u = (place[:, 0] - ALONG[0]) / (ALONG[1] - ALONG[0])
    v = (place[:, 2] - DEPTH[0]) / (DEPTH[1] - DEPTH[0])
    whole = ALONG[1] - ALONG[0]
    rel = place - thumb["joints"][1]
    t, w = rel @ thumb["way"] / whole, rel @ thumb["aside"] / whole
    pieces = [(u, 0.005 + 0.49 * v), (u, 0.505 + 0.49 * v), (THUMB_PLACE[0][0] + t, THUMB_PLACE[0][1] + w), (THUMB_PLACE[1][0] + t, THUMB_PLACE[1][1] + w)]
    uv = np.concatenate([np.stack(place_in, 1) for place_in in pieces])
    used, numbered = np.unique(faces + piece[:, None] * count, return_inverse=True)
    return numbered.reshape(-1, 3), used % count, uv[used]


def rasterize(faces: np.ndarray, uv: np.ndarray, *values: np.ndarray) -> tuple[np.ndarray, list[np.ndarray]]:
    """For each texel, the values of the points interpolated over the triangle that covers it, and where there is one."""
    size = PICTURE
    covered = np.zeros((size, size), bool)
    out = [np.zeros((size, size, value.shape[1])) for value in values]
    corners = uv[faces] * size - 0.5
    for face, (p, q, r) in zip(faces, corners):
        low = np.maximum(np.floor(np.minimum(np.minimum(p, q), r)).astype(int), 0)
        high = np.minimum(np.ceil(np.maximum(np.maximum(p, q), r)).astype(int), size - 1)
        area = (q[0] - p[0]) * (r[1] - p[1]) - (r[0] - p[0]) * (q[1] - p[1])
        if abs(area) < 1e-9 or (high < low).any():
            continue
        x, y = np.meshgrid(np.arange(low[0], high[0] + 1), np.arange(low[1], high[1] + 1))
        s = ((x - p[0]) * (r[1] - p[1]) - (r[0] - p[0]) * (y - p[1])) / area
        t = ((q[0] - p[0]) * (y - p[1]) - (x - p[0]) * (q[1] - p[1])) / area
        inside = (s >= -0.02) & (t >= -0.02) & (s + t <= 1.02)
        covered[y[inside], x[inside]] = True
        for store, value in zip(out, values):
            a, b, c = value[face]
            store[y[inside], x[inside]] = a + s[inside][:, None] * (b - a) + t[inside][:, None] * (c - a)
    return covered, out


def spread(covered: np.ndarray, *pictures: np.ndarray, steps: int = 10) -> list[np.ndarray]:
    """Carries the edge of what is painted outwards, so that no edge shows when the picture is drawn small."""
    pictures = [picture.copy() for picture in pictures]
    covered = covered.copy()
    for _ in range(steps):
        for axis, move in ((0, 1), (0, -1), (1, 1), (1, -1)):
            shifted = np.roll(covered, move, axis)
            fresh = shifted & ~covered
            for picture in pictures:
                picture[fresh] = np.roll(picture, move, axis)[fresh]
            covered = covered | fresh
    return pictures


def paint(hand: Hand, faces: np.ndarray, uv: np.ndarray, rest: np.ndarray, normal: np.ndarray) -> dict[str, np.ndarray]:
    """The pictures of the skin: colour, roughness and relief (a normal map), as arrays from 0 to 1."""
    covered, (p, n) = rasterize(faces, uv, rest, normal)
    p, n = p[covered], unit(n[covered])
    back = smooth(-0.35, 0.35, n[:, 1])
    colour, rough = hand.colours(p, back)
    # The directions in which the picture runs over the skin: u along the arm, v from the back of the arm to its front.
    rows = np.nonzero(covered)
    of_thumb = np.zeros(len(p), bool)
    for u, v in THUMB_PLACE:
        of_thumb |= (np.abs(rows[0] / PICTURE - v) < 0.075) & (rows[1] / PICTURE > u - 0.02) & (rows[1] / PICTURE < u + 0.215)
    thumb = hand.fingers["Thumb"]
    along, aside = (np.where(of_thumb[:, None], own, level) for own, level in ((thumb["way"], [1.0, 0, 0]), (thumb["aside"], [0, 0, 1.0])))
    along, aside = (unit(way - n * (n * way).sum(1, keepdims=True)) for way in (along, aside))
    step = 0.00012
    here = hand.fine_height(p, back)
    slope = np.stack([(hand.fine_height(p + way * step, back) - here) / step for way in (along, aside)], 1)
    # v grows downwards in the picture, and so does the green of the map turn.
    bump = unit(np.concatenate([-slope[:, :1], slope[:, 1:], np.ones((len(p), 1))], 1))
    made = {}
    for name, values, ground in (("colour", colour, SKIN), ("rough", rough[:, None], [0.55]), ("bump", bump * 0.5 + 0.5, [0.5, 0.5, 1.0])):
        picture = np.broadcast_to(np.array(ground, float), (PICTURE, PICTURE, len(ground))).copy()
        picture[covered] = values
        made[name] = spread(covered, picture)[0]
    return made


def make(rest: np.ndarray, faces: np.ndarray, share: np.ndarray, names: list[str], joints: dict[str, np.ndarray], moves: np.ndarray, *, finer: int = 2):
    """Both hands in the pose of the figure, and their pictures.

    `rest`, `faces` and `share` are the whole avatar with its arms spread and how much each point follows each bone;
    `moves` is how the bones have moved. Returns {side: (points, triangles, normals, uv)} and the pictures.
    """
    hand = Hand(joints, rest, share, names)
    made = {}
    pictures = None
    for side, sign in (("left", 1), ("right", -1)):
        of_arm = share[:, [i for i, name in enumerate(names) if name.startswith(f"{side.title()}Hand") or name == f"{side.title()}ForeArm"]].sum(1) > 0.5
        kept = of_arm & (rest[:, 0] * sign > hand.wrist[0] - FOREARM_KEPT)
        points, triangles, (weights,) = weld(rest, faces[kept[faces].all(1)], share)
        used, numbered = np.unique(triangles, return_inverse=True)
        triangles, points, weights = numbered.reshape(-1, 3), points[used], weights[used]
        for _ in range(finer):
            triangles, (points, weights) = subdivide(triangles, points, weights)
        normal = normals(points, triangles)
        # Places on the skin are those of the left hand.
        place, outward = points * [sign, 1, 1], normal * [sign, 1, 1]
        back = smooth(-0.1, 0.5, outward[:, 1])
        points = points + normal * hand.relief(place, back)[:, None]
        for finger in FINGERS:
            # The nail is flat and stands a little out of the finger.
            inside, _, _, _ = hand.nail_shape(place, finger)
            points = points + normal * (0.00022 * smooth(-0.0002, 0.0008, inside))[:, None]
        place = points * [sign, 1, 1]
        normal = normals(points, triangles)
        oriented = triangles if sign == 1 else triangles[:, ::-1]
        thumb = [i for i, name in enumerate(names) if name in (f"{side.title()}HandThumb2", f"{side.title()}HandThumb3", f"{side.title()}HandThumb4")]
        divided, source, uv = lay_out(hand, oriented, place, weights[:, thumb].sum(1) > 0.5)
        if pictures is None:
            pictures = paint(hand, divided, uv, place[source], normal[source])
        if sign == -1:
            divided = divided[:, ::-1]
        turned = np.einsum("vb,bij->vij", weights / weights.sum(1, keepdims=True), moves)
        posed = np.einsum("vij,vj->vi", turned[:, :3, :3], points) + turned[:, :3, 3]
        final = normals(posed, triangles)
        made[side] = (posed[source], divided, final[source], uv)
    return made, pictures
