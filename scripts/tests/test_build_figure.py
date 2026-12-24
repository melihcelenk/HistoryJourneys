"""Tests of scripts/build-figure.py and its parts. Run with: python -m unittest discover scripts/tests"""

import sys
import unittest
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from blender.patterns import ENTARI, KAFTAN, arm, on_level_arm  # noqa: E402
from figure import clothes, hands, turban  # noqa: E402
from figure.glb import Glb, GlbWriter  # noqa: E402
from figure.meshes import compact, cut_along, normals, seen_from_around, subdivide, weld  # noqa: E402


def flat_sheet(cells: int = 4) -> tuple[np.ndarray, np.ndarray]:
    """A square of one metre in the plane of x and y, looking towards +z."""
    x, y = np.meshgrid(np.linspace(0, 1, cells + 1), np.linspace(0, 1, cells + 1))
    return np.stack([x, y, np.zeros_like(x)], -1).reshape(-1, 3), clothes.grid_faces(cells + 1, cells + 1)


def area(points: np.ndarray, faces: np.ndarray) -> float:
    a, b, c = (points[faces[:, k]] for k in range(3))
    return float(np.linalg.norm(np.cross(b - a, c - a), axis=1).sum() / 2)


class MeshTest(unittest.TestCase):
    def test_subdividing_makes_four_triangles_of_one_and_keeps_a_flat_sheet_flat(self):
        points, faces = flat_sheet()
        finer, (moved,) = subdivide(faces, points)
        self.assertEqual(len(finer), 4 * len(faces))
        np.testing.assert_allclose(moved[:, 2], 0, atol=1e-12)
        self.assertTrue((normals(moved, finer)[:, 2] > 0.99).all())

    def test_cutting_leaves_a_clean_edge_and_the_right_area(self):
        points, faces = flat_sheet()
        cut, _, (kept,) = cut_along(faces, points[:, 0] - 0.37, points)
        self.assertAlmostEqual(kept[:, 0].min(), 0.37)
        self.assertAlmostEqual(area(kept, cut), 0.63)
        self.assertTrue((normals(kept, cut)[:, 2] > 0.99).all())

    def test_welding_joins_a_mesh_that_was_split_for_its_picture(self):
        points, faces = flat_sheet()
        split = points[faces].reshape(-1, 3)
        joined, joined_faces, _ = weld(split, np.arange(len(split)).reshape(-1, 3))
        self.assertEqual(len(joined), len(points))
        self.assertAlmostEqual(area(joined, joined_faces), 1)

    def test_a_point_under_a_roof_gets_less_light_than_one_in_the_open(self):
        x, z = np.meshgrid(np.linspace(-0.2, 0.2, 9), np.linspace(-0.2, 0.2, 9))
        roof = np.stack([x, np.full_like(x, 0.1), z], -1).reshape(-1, 3)
        subjects = np.array([[0.0, 0, 0], [2.0, 0, 0]])
        light, seen = seen_from_around([(roof, clothes.grid_faces(9, 9))], subjects, np.array([[0, 1.0, 0], [0, 1.0, 0]]))
        self.assertLess(light[0], 0.4)
        self.assertAlmostEqual(light[1], 1)
        self.assertTrue(seen.all())

    def test_what_is_closed_in_on_all_sides_is_not_seen(self):
        around, down = np.meshgrid(np.linspace(0, 2 * np.pi, 40), np.linspace(0, np.pi, 20))
        ball = np.stack([np.sin(down) * np.cos(around), np.cos(down), np.sin(down) * np.sin(around)], -1).reshape(-1, 3) * 0.1
        _, seen = seen_from_around([(ball, clothes.grid_faces(20, 40))], np.zeros((1, 3)), np.array([[0, 0, 1.0]]))
        self.assertFalse(seen.any())


class PatternTest(unittest.TestCase):
    def test_a_point_on_the_sloping_arm_is_found_again_on_the_level_one(self):
        np.testing.assert_allclose(on_level_arm(*arm(0.61, 1.49)), (0.61, 1.49))

    def test_the_coat_is_wider_than_the_robe_at_the_hem_and_shorter_in_the_sleeve(self):
        self.assertGreater(max(x for x, _ in KAFTAN.under), max(x for x, _ in ENTARI.under))
        self.assertLess(on_level_arm(*KAFTAN.top[-1])[0], on_level_arm(*ENTARI.top[-1])[0])


class TurbanTest(unittest.TestCase):
    def test_it_is_wound_wider_than_a_head_and_the_cap_stands_out_of_it(self):
        points, faces, uv = turban.mesh()
        self.assertGreater(np.ptp(points[:, 0]), 0.28)
        self.assertEqual(len(points), len(uv))
        self.assertLess(faces.max(), len(points))
        self.assertGreater(turban.cap()[0][:, 1].max(), points[:, 1].max() + 0.02)


class HandTest(unittest.TestCase):
    def setUp(self):
        names, joints = ["LeftHand"], {"LeftHand": np.array([0.726, 1.508, -0.05])}
        points, owner = [], []
        for i, finger in enumerate(hands.FINGERS):
            for k in (1, 2, 3):
                name = f"LeftHand{finger}{k}"
                joints[name] = np.array([0.79 + 0.03 * k, 1.5, -0.02 * i])
                names.append(name)
            # The last joint: a finger 16 mm thick and 25 mm long.
            for x in np.linspace(0, 0.025, 6):
                for turn in np.linspace(0, 2 * np.pi, 16, endpoint=False):
                    points.append(joints[name] + [x, 0.008 * np.sin(turn), 0.008 * np.cos(turn)])
                    owner.append(len(names) - 1)
        self.hand = hands.Hand(joints, np.array(points), np.eye(len(names))[owner], names)

    def test_the_nail_lies_on_the_back_of_the_finger_near_its_end(self):
        for finger in hands.FINGERS[1:]:
            tip = self.hand.fingers[finger]["tip"]
            on_top, below, behind = tip + [-0.007, 0.008, 0], tip + [-0.007, -0.008, 0], tip + [-0.022, 0.008, 0]
            inside = self.hand.nail_shape(np.array([on_top, below, behind]), finger)[0]
            self.assertGreater(inside[0], 0, finger)
            self.assertLess(inside[1], 0, finger)
            self.assertLess(inside[2], 0, finger)

    def test_a_nail_is_lighter_and_smoother_than_the_skin_around_it(self):
        tip = self.hand.fingers["Middle"]["tip"]
        colour, rough = self.hand.colours(np.array([tip + [-0.007, 0.008, 0], tip + [-0.018, 0.008, 0]]), np.ones(2))
        self.assertGreater(colour[0].mean(), colour[1].mean())
        self.assertLess(rough[0], rough[1])


class GlbTest(unittest.TestCase):
    def test_what_is_written_can_be_read_again(self):
        points, faces = flat_sheet()
        writer = GlbWriter()
        made = {"points": points, "faces": faces, "normals": normals(points, faces), "uv": points[:, :2], "shade": points[:, 0], "hair": points}
        writer.mesh("sheet", made, writer.material("cloth"))
        glb = Glb(writer.bytes())
        attributes = glb.json["meshes"][0]["primitives"][0]["attributes"]
        np.testing.assert_allclose(glb.accessor(attributes["POSITION"]), points, atol=1e-6)
        np.testing.assert_allclose(glb.accessor(attributes["COLOR_0"])[:, 0] / 255, points[:, 0], atol=0.003)
        self.assertEqual(attributes["_HAIR"], attributes["COLOR_0"] + 1)

    def test_only_the_points_in_use_are_kept(self):
        faces, (values,) = compact(np.array([[5, 2, 9]]), np.arange(10))
        self.assertEqual(sorted(values[faces][0]), [2, 5, 9])


if __name__ == "__main__":
    unittest.main()
