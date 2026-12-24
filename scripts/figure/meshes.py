"""Work on triangle meshes with numpy: points (n, 3), triangles (m, 3) and any values that belong to the points."""

from concurrent.futures import ThreadPoolExecutor

import numpy as np


# Nothing is looked at from further below than this (the height of a direction of length 1).
LOWEST_LOOK = -0.3


def smooth(a, b, t):
    """0 below a, 1 above b (or the reverse when a > b), with a soft passage between."""
    t = np.clip((t - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def unit(vectors: np.ndarray) -> np.ndarray:
    return vectors / np.maximum(np.linalg.norm(vectors, axis=-1, keepdims=True), 1e-12)


def compact(faces: np.ndarray, *values: np.ndarray) -> tuple[np.ndarray, list[np.ndarray]]:
    """Only the points the triangles use, numbered anew."""
    used, numbered = np.unique(faces, return_inverse=True)
    return numbered.reshape(-1, 3), [value[used] for value in values]


def weld(points: np.ndarray, faces: np.ndarray, *values: np.ndarray, step: float = 1e-5) -> tuple[np.ndarray, np.ndarray, list[np.ndarray]]:
    """Joins points that lie on the same spot (a mesh is split where its picture is), and drops triangles without area."""
    _, first, numbered = np.unique(np.round(points / step).astype(np.int64), axis=0, return_index=True, return_inverse=True)
    faces = numbered.reshape(-1)[faces]
    whole = (faces[:, 0] != faces[:, 1]) & (faces[:, 1] != faces[:, 2]) & (faces[:, 2] != faces[:, 0])
    return points[first], faces[whole], [value[first] for value in values]


def normals(points: np.ndarray, faces: np.ndarray) -> np.ndarray:
    a, b, c = (points[faces[:, k]] for k in range(3))
    of_face = np.cross(b - a, c - a)
    out = np.zeros_like(points)
    for k in range(3):
        np.add.at(out, faces[:, k], of_face)
    return unit(out)


def subdivide(faces: np.ndarray, *values: np.ndarray) -> tuple[np.ndarray, list[np.ndarray]]:
    """One step of Loop's subdivision: each triangle becomes four and the surface becomes smoother."""
    count = len(values[0])
    edges = np.sort(np.concatenate([faces[:, [0, 1]], faces[:, [1, 2]], faces[:, [2, 0]]]), axis=1)
    opposite = np.concatenate([faces[:, 2], faces[:, 0], faces[:, 1]])
    unique, number, used = np.unique(edges, axis=0, return_inverse=True, return_counts=True)
    number = number.reshape(-1)
    border = used == 1
    a, b = unique.T
    on_border = np.zeros(count, bool)
    on_border[unique[border].reshape(-1)] = True
    neighbours = np.bincount(unique.reshape(-1), minlength=count)
    border_neighbours = np.maximum(np.bincount(unique[border].reshape(-1), minlength=count), 1)
    n = np.maximum(neighbours, 1)
    beta = (5 / 8 - (3 / 8 + np.cos(2 * np.pi / n) / 4) ** 2) / n
    made = []
    for value in values:
        value = value.reshape(count, -1)
        far = np.zeros((len(unique), value.shape[1]))
        np.add.at(far, number, value[opposite])
        middle = np.where(border[:, None], (value[a] + value[b]) / 2, (value[a] + value[b]) * 3 / 8 + far / 8)
        around = np.zeros_like(value, dtype=float)
        np.add.at(around, a, value[b])
        np.add.at(around, b, value[a])
        along = np.zeros_like(value, dtype=float)
        np.add.at(along, a[border], value[b[border]])
        np.add.at(along, b[border], value[a[border]])
        moved = value * (1 - n * beta)[:, None] + around * beta[:, None]
        edge = value * 0.75 + along / border_neighbours[:, None] * 0.25
        made.append(np.concatenate([np.where(on_border[:, None], edge, moved), middle]))
    ab, bc, ca = (count + number[k * len(faces) : (k + 1) * len(faces)] for k in range(3))
    f0, f1, f2 = faces.T
    split = np.concatenate([np.stack(t, 1) for t in ((f0, ab, ca), (ab, f1, bc), (ca, bc, f2), (ab, bc, ca))])
    return split, made


def cut_along(faces: np.ndarray, field: np.ndarray, *values: np.ndarray) -> tuple[np.ndarray, np.ndarray, list[np.ndarray]]:
    """Cuts the triangles where `field` is 0 and keeps the side where it is above, so that the edge is clean."""
    field = np.where(np.abs(field) < 1e-9, 1e-9, field)
    above = field > 0
    inside = above[faces].sum(1)
    kept = [faces[inside == 3]]
    new_values: list[list[np.ndarray]] = [[] for _ in values]
    new_field: list[np.ndarray] = []
    made: dict[tuple[int, int], int] = {}

    def between(i: int, j: int) -> int:
        key = (min(i, j), max(i, j))
        if key not in made:
            made[key] = len(field) + len(made)
            t = field[i] / (field[i] - field[j])
            new_field.append(np.array(0.0))
            for store, value in zip(new_values, values):
                store.append(value[i] * (1 - t) + value[j] * t)
        return made[key]

    extra = []
    for face in faces[(inside == 1) | (inside == 2)]:
        turn = next(k for k in range(3) if above[face[k]] != above[face[(k + 1) % 3]] and above[face[k]] != above[face[(k + 2) % 3]])
        p, q, r = (int(face[(turn + k) % 3]) for k in range(3))
        pq, pr = between(p, q), between(p, r)
        extra += [(p, pq, pr)] if above[p] else [(pq, q, r), (pq, r, pr)]
    if extra:
        kept.append(np.array(extra))
    joined = [np.concatenate([value, np.array(store).reshape(-1, *value.shape[1:])]) for value, store in zip(values, new_values)]
    field = np.concatenate([field, np.array(new_field, float).reshape(-1)])
    faces, (field, *joined) = compact(np.concatenate(kept), field, *joined)
    return faces, field, joined


def sphere(count: int) -> np.ndarray:
    """Evenly spread directions."""
    i = np.arange(count) + 0.5
    up = 1 - 2 * i / count
    turn = np.pi * (1 + 5**0.5) * i
    out = np.sqrt(1 - up * up)
    return np.stack([np.cos(turn) * out, up, np.sin(turn) * out], 1)


def seen_from_around(parts: list[tuple[np.ndarray, np.ndarray]], points: np.ndarray, facing: np.ndarray, *, directions: int = 160, cell: float = 0.005, slack: float = 0.007) -> tuple[np.ndarray, np.ndarray]:
    """How much of the light from all around reaches each point, 0 to 1, when `parts` (points, triangles) stand in its way.

    For every direction the parts are drawn into a grid as seen from there; a point that lies behind what the grid holds
    is in the shade of it. Also returns which points can be seen from anywhere at all.
    """
    samples = []
    for part, faces in parts:
        a, b, c = (part[faces[:, k]] for k in range(3))
        longest = np.sqrt(np.maximum(((b - a) ** 2).sum(1), np.maximum(((c - a) ** 2).sum(1), ((c - b) ** 2).sum(1))))
        steps = np.ceil(longest / (cell * 0.7)).astype(int)
        for n in np.unique(steps):
            chosen = steps == n
            for i in range(n + 1):
                for j in range(n + 1 - i):
                    u, v = i / max(n, 1), j / max(n, 1)
                    samples.append(a[chosen] * (1 - u - v) + b[chosen] * u + c[chosen] * v)
    cloud = np.unique(np.round(np.concatenate(samples) / (cell * 0.5)).astype(np.int32), axis=0) * (cell * 0.5)
    raised = points + facing * slack

    def look(direction: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
        side = unit(np.cross(direction, [0.0, 1.0, 0.0] if abs(direction[1]) < 0.9 else [1.0, 0.0, 0.0]))
        up = np.cross(side, direction)
        flat = np.stack([cloud @ side, cloud @ up], 1)
        low = flat.min(0) - 4 * cell
        across = np.floor((flat - low) / cell).astype(int)
        size = across.max(0) + 5
        near = np.full(size[0] * size[1], -1e9)
        np.maximum.at(near, across[:, 0] * size[1] + across[:, 1], cloud @ direction)
        spot = np.clip(np.floor((np.stack([raised @ side, raised @ up], 1) - low) / cell).astype(int), 0, size - 1)
        free = raised @ direction + slack >= near[spot[:, 0] * size[1] + spot[:, 1]]
        towards = np.maximum(facing @ direction, 0)
        # Light from above counts more than light from the floor; nobody looks at the figure from under the floor.
        weight = towards * (0.65 + 0.35 * direction[1])
        return weight * free, weight, free & (towards > 0) & (direction[1] > LOWEST_LOOK)

    lit, total, seen = np.zeros(len(points)), np.zeros(len(points)), np.zeros(len(points), bool)
    with ThreadPoolExecutor() as pool:
        for one_lit, one_total, one_seen in pool.map(look, sphere(directions)):
            lit += one_lit
            total += one_total
            seen |= one_seen
    return lit / np.maximum(total, 1e-9), seen
