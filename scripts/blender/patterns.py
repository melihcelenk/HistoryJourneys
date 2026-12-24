"""The cut of the sultan's clothes: flat pieces of cloth, as a tailor would lay them out.

Lengths are in metres, on the avatar with its arms held out aslant: x runs from the middle of the body to the side, y is
the height. The sleeves are drawn along a level arm and turned down with it (`arm`). A garment is a front and a back piece of the same outline, sewn along the shoulder, the sleeve and the side. Only
the right half (x >= 0) is written; the other is its mirror image. The cut follows Ottoman kaftans, which are made of
straight pieces and widen from the waist to the hem.
"""

import math
from dataclasses import dataclass, field


# Where the arm turns, and how far it hangs down while the clothes are put on. Cut for a sloping arm, the cloth has little
# to spare under the armpit once the arm is lowered.
SHOULDER = (0.204, 1.508)
SLOPE = math.radians(38)


def arm(x: float, y: float) -> tuple[float, float]:
    """A point drawn on the level arm, turned down with the arm."""
    dx, dy = x - SHOULDER[0], y - SHOULDER[1]
    c, s = math.cos(SLOPE), math.sin(SLOPE)
    return SHOULDER[0] + dx * c + dy * s, SHOULDER[1] - dx * s + dy * c


def on_level_arm(x: float, y: float) -> tuple[float, float]:
    """The reverse of `arm`, for the half with x >= 0."""
    dx, dy = x - SHOULDER[0], y - SHOULDER[1]
    c, s = math.cos(SLOPE), math.sin(SLOPE)
    return SHOULDER[0] + dx * c - dy * s, SHOULDER[1] + dx * s + dy * c


@dataclass(frozen=True)
class Garment:
    name: str
    # The seam from the neck along the shoulder and the top of the sleeve to the cuff.
    top: tuple[tuple[float, float], ...]
    # The seam from the cuff under the arm and down the side to the hem.
    under: tuple[tuple[float, float], ...]
    # The hem from the side to the middle.
    hem: tuple[tuple[float, float], ...]
    # The neckline from the middle to where the shoulder seam begins, on the back and on the front.
    neck_back: tuple[tuple[float, float], ...]
    neck_front: tuple[tuple[float, float], ...]
    # A coat is open: its front edge runs from the neckline to the hem at this distance from the middle.
    front_edge: tuple[tuple[float, float], ...] = ()
    # Cloth longer than the arm: beyond `from_x` the sleeve is `factor` times as long as the arm it is pushed up on.
    gathered: tuple[float, float] = (10.0, 1.0)
    # From here on along the level arm the sleeve is drawn in to the wrist and held there; none for an open sleeve.
    cuff_from: float = 10.0
    # A coat hangs from the neck: its neckline is held there, as the weight of a fur collar holds it.
    held_at_neck: bool = False
    # How deep the garment stands from front to back before it falls onto the body.
    depth: float = 0.17
    settings: dict = field(default_factory=dict)


ENTARI = Garment(
    name="entari",
    top=((0.074, 1.572), (0.13, 1.562), (0.195, 1.556), arm(0.30, 1.556), arm(0.46, 1.552), arm(0.745, 1.550)),
    under=(arm(0.745, 1.465), arm(0.46, 1.425), arm(0.33, 1.405), (0.238, 1.29), (0.228, 1.19), (0.226, 1.08), (0.28, 0.90), (0.44, 0.42), (0.555, 0.10)),
    hem=((0.40, 0.066), (0.20, 0.050), (0.0, 0.045)),
    neck_back=((0.0, 1.548), (0.04, 1.553)),
    neck_front=((0.0, 1.462), (0.034, 1.51)),
    gathered=(0.45, 1.8),
    cuff_from=0.705,
    settings={"mass": 0.15, "tension": 18.0, "compression": 12.0, "shear": 6.0, "bending": 0.25},
)

KAFTAN = Garment(
    name="kaftan",
    top=((0.088, 1.586), (0.15, 1.578), (0.21, 1.572), arm(0.30, 1.570), arm(0.50, 1.558)),
    under=(arm(0.50, 1.378), arm(0.36, 1.380), (0.286, 1.235), (0.286, 1.08), (0.345, 0.90), (0.52, 0.42), (0.635, 0.135)),
    hem=((0.42, 0.084), (0.20, 0.067), (0.0, 0.064)),
    neck_back=((0.0, 1.556), (0.050, 1.562)),
    neck_front=(),
    front_edge=((0.086, 1.50), (0.079, 1.40), (0.069, 1.20), (0.064, 1.00), (0.066, 0.60), (0.074, 0.067)),
    depth=0.20,
    held_at_neck=True,
    settings={"mass": 0.3, "tension": 25.0, "compression": 20.0, "shear": 12.0, "bending": 0.8},
)
