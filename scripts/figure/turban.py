"""The turban of the portrait of 1480: long muslin wound many times around a red cap, each turn gathered in fine pleats.

The cloth is described by its height over a smooth body: every turn is a band around the head, tilted this way or that, laid
over the turns before it. The large rolls go into the mesh, the pleats into a normal map and the shade between them into
a picture. Lengths are in metres, in the frame of the avatar (x left, y up, z forwards). Only numpy is needed.
"""

import numpy as np

# The smooth body: its middle and half-sizes, and how far it leans back (the nape is lower than the forehead).
MIDDLE = np.array([0.0, 1.826, -0.018])
HALF = np.array([0.150, 0.098, 0.168])
LEAN = 0.20
# Where the cloth meets the head: half-width and half-depth of the hole, and its height under the middle.
HOLE = np.array([0.079, 0.100])
HOLE_DEPTH = 0.060
MESH = (200, 104)
PICTURE = (2048, 1024)
TURNS = 15
THICK = 0.0135
SEED = 1480


def smooth(a, b, t):
    t = np.clip((t - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def smooth_body(around, along):
    """Points of the smooth body. `along` runs from the middle of the top (0) over the bulge to the hole for the head (1)."""
    turn = 0.80
    over = np.clip(along / turn, 0, 1)
    angle = over * np.pi * 0.80
    out, up = np.sin(angle) ** 0.86, np.cos(angle)
    x, z = np.cos(around), np.sin(around)
    points = np.stack([x * out * HALF[0], up * HALF[1], z * out * HALF[2]], -1)
    # From the bulge the cloth turns under and in to the head.
    under = smooth(0, 1, np.clip((along - turn) / (1 - turn), 0, 1))
    hole = np.stack([x * HOLE[0], np.full_like(x, -HOLE_DEPTH), z * HOLE[1]], -1)
    bow = np.sin(np.pi * np.clip((along - turn) / (1 - turn), 0, 1)) * 0.012
    points = points * (1 - under[..., None]) + hole * under[..., None]
    points[..., 1] -= bow
    return points


def lean(points):
    c, s = np.cos(LEAN), np.sin(LEAN)
    y, z = points[..., 1], points[..., 2]
    return np.stack([points[..., 0], y * c + z * s, z * c - y * s], -1)


def height(points):
    """How high the wound cloth stands over the smooth body, m, and how deep in a crease a point lies (0 to 1)."""
    random = np.random.default_rng(SEED)
    way = points / HALF
    way = way / np.linalg.norm(way, axis=-1, keepdims=True)
    x, y, z = np.moveaxis(way, -1, 0)
    around = np.arctan2(z, x)
    wander = 0.05 * np.sin(2 * around + 0.6) + 0.03 * np.sin(5 * around + 2.0 * y)
    total = np.zeros(x.shape)
    crease = np.zeros(x.shape)
    under = np.zeros(x.shape)
    for i in range(TURNS):
        share = i / (TURNS - 1)
        # The first turns lie flat and high, the last ones cross on the forehead, falling to one side and then to the other.
        side = 1 if i % 2 else -1
        tilt = side * (0.30 + 0.32 * share) + random.uniform(-0.10, 0.10)
        front = random.uniform(-0.16, 0.20)
        normal = np.array([np.sin(tilt), np.cos(tilt) * np.cos(front), np.sin(front)])
        normal /= np.linalg.norm(normal)
        level = (0.62 - 1.22 * ((i * 0.618) % 1.0)) * 0.72
        width = random.uniform(0.30, 0.42)
        across = (np.arcsin(np.clip(way @ normal, -1, 1)) - level + wander * (0.6 + 0.4 * side)) / width
        inside = np.abs(across) < 1
        along = np.arctan2(way @ np.cross(normal, [0.0, 0.0, 1.0]), z - (way @ normal) * normal[2])
        # The turn swells in its middle and ends in a folded edge; the pleats run along it, drawing together and apart.
        swell = np.where(inside, np.clip(1 - np.abs(across) ** 3.2, 0, 1) ** 0.75, 0)
        gathered = across * (1 + 0.22 * np.sin(along * 1.0 + i)) + 0.10 * np.sin(along * 2.0 + i * 1.7)
        count = random.uniform(1.8, 3.4)
        wave = gathered * count * np.pi + random.uniform(0, 6) + 1.1 * np.sin(along * 3.0 + i) + 0.7 * np.sin(along * 7.0 + 2.6 * i + across * 2)
        # A pleat rises slowly and falls sharply, as folded cloth does.
        saw = 0.5 + 0.5 * np.sin(wave + 0.65 * np.sin(wave))
        fine = 0.5 + 0.5 * np.sin(gathered * count * 2.3 * np.pi + 1.3 * np.sin(along * 4.0 + 2 * i))
        # A pleat does not run all the way around: it opens out and another one begins.
        deep = 0.5 + 0.5 * np.sin(along * 2.5 + i * 2.1 + 2.2 * across)
        pleats = (0.34 * saw * deep + 0.09 * fine * (1.2 - deep)) * smooth(1.0, 0.75, np.abs(across))
        laid = under * 0.8 + THICK * (0.72 * swell + pleats)
        crease = np.where(inside, (1 - saw) * deep * 0.65 + 0.12 * (1 - fine) + smooth(0.80, 1.0, np.abs(across)) * 0.35, crease)
        # Beside the edge of a turn its shadow lies on the cloth below.
        near = np.where(inside, 0, smooth(1.22, 1.0, np.abs(across)))
        crease = np.maximum(crease, near * 0.62)
        total = np.where(inside, laid, total)
        # A turn hides the pleats below it; only their mass lifts the next one.
        under = under * 0.72 + THICK * 0.72 * np.where(inside, np.clip(1 - np.abs(across) ** 3.2, 0, 1), 0)
    return total, np.clip(crease, 0, 1)


def surface(columns, rows):
    around, along = np.meshgrid(np.linspace(0, 2 * np.pi, columns), np.linspace(0, 1, rows))
    base = smooth_body(around, along)
    step = 1e-3
    da = smooth_body(around + step, along) - smooth_body(around - step, along)
    dl = smooth_body(around, np.clip(along + step, 0, 1)) - smooth_body(around, np.clip(along - step, 0, 1))
    normal = np.cross(da, dl)
    size = np.linalg.norm(normal, axis=-1, keepdims=True)
    normal = np.where(size > 1e-12, normal / np.maximum(size, 1e-12), [0.0, 1.0, 0.0])
    outward = np.sign((normal * (base / HALF)).sum(-1, keepdims=True).mean())
    normal = normal * outward
    raised, crease = height(base)
    # Where the cloth lies tight against the head it cannot swell.
    raised = raised * smooth(1.0, 0.86, along)
    return base, normal, raised, crease


def soft(raised):
    """The part of the relief that is as large as the triangles of the mesh; the normal map carries the rest."""
    rows, columns = raised.shape
    return blur(raised, columns / MESH[0], rows / MESH[1])


def mesh():
    """Points, triangles and picture coordinates of the wound cloth."""
    columns, rows = MESH
    base, normal, _, _ = surface(columns, rows)
    # Read from the soft relief: the edges of the turns are finer than the mesh and would come out as teeth.
    fine = soft(surface(*PICTURE)[2])
    across, down = np.meshgrid(np.linspace(0, PICTURE[0] - 1, columns).round().astype(int), np.linspace(0, PICTURE[1] - 1, rows).round().astype(int))
    raised = fine[down, across]
    points = lean(base + normal * raised[..., None]) + MIDDLE
    u, v = np.meshgrid(np.linspace(0, 1, columns), np.linspace(0, 1, rows))
    index = np.arange(columns * rows).reshape(rows, columns)
    a, b, c, d = index[:-1, :-1], index[:-1, 1:], index[1:, 1:], index[1:, :-1]
    faces = np.concatenate([np.stack([a, b, c], -1).reshape(-1, 3), np.stack([a, c, d], -1).reshape(-1, 3)])
    return points.reshape(-1, 3), faces, np.stack([u, v], -1).reshape(-1, 2)


def pictures():
    """The shade of the cloth (0 to 1) and its normal map (tangent space, y up), as arrays with values from 0 to 1."""
    columns, rows = PICTURE
    base, normal, raised, crease = surface(columns, rows)
    full = base + normal * raised[..., None]
    detail = raised - soft(raised)
    along_u = np.linalg.norm(np.gradient(full, axis=1), axis=-1) + 1e-6
    along_v = np.linalg.norm(np.gradient(full, axis=0), axis=-1) + 1e-6
    slope_u = np.gradient(detail, axis=1) / np.maximum(along_u, 2e-4)
    slope_v = np.gradient(detail, axis=0) / np.maximum(along_v, 2e-4)
    bump = np.stack([-slope_u, slope_v, np.ones_like(detail)], -1)
    bump /= np.linalg.norm(bump, axis=-1, keepdims=True)
    shade = 1 - 0.62 * blur(crease, 1.6, 1.6) ** 1.2
    return shade, bump * 0.5 + 0.5


def cap():
    """The red cap the turban is wound around: ribbed felt, its round top standing out of the cloth."""
    columns, rows = 128, 30
    around, along = np.meshgrid(np.linspace(0, 2 * np.pi, columns), np.linspace(0, 1, rows))
    out = 0.066 * (1 - along**2.4) ** 0.62
    rib = 1 + 0.05 * (np.abs(np.sin(around * 8)) ** 0.7 - 0.6) * smooth(1.0, 0.75, along)
    points = np.stack([np.cos(around) * out * rib, 0.058 + 0.118 * along, np.sin(around) * out * rib], -1)
    index = np.arange(columns * rows).reshape(rows, columns)
    a, b, c, d = index[:-1, :-1], index[:-1, 1:], index[1:, 1:], index[1:, :-1]
    faces = np.concatenate([np.stack([a, c, b], -1).reshape(-1, 3), np.stack([a, d, c], -1).reshape(-1, 3)])
    uv = np.stack([around * 0.06, along * 0.12], -1)
    return (lean(points) + MIDDLE).reshape(-1, 3), faces, uv.reshape(-1, 2)


def blur(picture, across, down):
    """A soft blur, going round at the sides."""
    for axis, radius in ((1, across), (0, down)):
        reach = max(1, int(round(radius * 1.5)))
        weights = np.exp(-0.5 * (np.arange(-reach, reach + 1) / max(radius * 0.6, 0.5)) ** 2)
        weights /= weights.sum()
        out = np.zeros_like(picture)
        for offset, weight in zip(range(-reach, reach + 1), weights):
            if axis == 1:
                out += weight * np.roll(picture, offset, axis=1)
            else:
                out += weight * picture[np.clip(np.arange(picture.shape[0]) - offset, 0, picture.shape[0] - 1)]
        picture = out
    return picture
