"""Makes the models of the 3D figure of Mehmed II from an Avaturn avatar and the clothes simulated for it.

Usage: python scripts/build-figure.py <avatar-body.glb> <dressed.npz> [<folder of the models>]

`avatar-body.glb` is the avatar downloaded as one whole body; `dressed.npz` comes from scripts/blender/dress_figure.py.
Two files are written:
  avatar/figure.glb          what the clothes leave bare: the head with the neck and the two hands (made from the avatar)
  clothes/mehmed-ii.glb      the clothes, the turban and the boots (made here)
Everything is in the frame of the avatar: metres, x to its left, y up, z forwards, standing on the ground.
Requires numpy and Pillow.
"""

import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, str(Path(__file__).resolve().parent))
from blender.patterns import ENTARI, KAFTAN  # noqa: E402
from figure import clothes, hands, turban  # noqa: E402
from figure.glb import Glb, GlbWriter  # noqa: E402
from figure.meshes import compact, normals, seen_from_around  # noqa: E402

DEFAULT_OUTPUT = Path(__file__).resolve().parent.parent / "public" / "models"
BODY_MESH = "avaturn_body"
# The head is kept with the neck and what the neckline of the robe leaves bare of the chest.
CHEST_BOTTOM = 1.40
NECK_HALF_WIDTH = 0.125
# The pictures keep this many texels around what is used, so that no edge shows when they are drawn small.
PICTURE_MARGIN = 8
LEAST_LIGHT = 0.28


def read_avatar(data: bytes) -> dict:
    """The body of the avatar at rest: points, normals, uv, triangles, how much each point follows each bone, the bones."""
    glb = Glb(data)
    nodes = glb.json["nodes"]
    body = next(node for node in nodes if node.get("name") == BODY_MESH and "mesh" in node)
    primitive = glb.json["meshes"][body["mesh"]]["primitives"][0]
    names = {"points": "POSITION", "normals": "NORMAL", "uv": "TEXCOORD_0", "joints": "JOINTS_0", "weights": "WEIGHTS_0"}
    found = {key: glb.accessor(primitive["attributes"][name]) for key, name in names.items()}
    skin = glb.json["skins"][body["skin"]]
    bones = [nodes[joint]["name"] for joint in skin["joints"]]
    # In a glTF file a matrix is written column by column.
    rest = glb.accessor(skin["inverseBindMatrices"]).reshape(-1, 4, 4).transpose(0, 2, 1)
    share = np.zeros((len(found["points"]), len(bones)))
    for k in range(4):
        np.add.at(share, (np.arange(len(share)), found["joints"][:, k]), found["weights"][:, k])
    material = glb.json["materials"][primitive["material"]]
    surface = material["pbrMetallicRoughness"]
    return {
        "points": found["points"].astype(float),
        "normals": found["normals"].astype(float),
        "uv": found["uv"].astype(float),
        "faces": glb.accessor(primitive["indices"]).reshape(-1, 3).astype(int),
        "share": share / share.sum(1, keepdims=True),
        "bones": bones,
        "joints": {name: np.linalg.inv(matrix)[:3, 3] for name, matrix in zip(bones, rest)},
        "colour": glb.picture(surface["baseColorTexture"]["index"]),
        "rough": glb.picture(surface["metallicRoughnessTexture"]["index"]),
        "bump": glb.picture(material["normalTexture"]["index"]),
    }


def only_used(picture: Image.Image, uv: np.ndarray, faces: np.ndarray, ground: tuple[int, int, int]) -> Image.Image:
    """The picture where the triangles use it, with a margin; one plain colour elsewhere."""
    mask = Image.new("L", picture.size, 0)
    draw = ImageDraw.Draw(mask)
    for corners in uv[faces] * np.array(picture.size):
        draw.polygon([tuple(corner) for corner in corners], fill=255, outline=255)
    mask = mask.filter(ImageFilter.MaxFilter(PICTURE_MARGIN * 2 + 1))
    return Image.composite(picture, Image.new("RGB", picture.size, ground), mask)


def as_picture(values: np.ndarray) -> Image.Image:
    values = values if values.shape[2] == 3 else np.repeat(values, 3, 2)
    return Image.fromarray(np.round(np.clip(values, 0, 1) * 255).astype(np.uint8))


def as_rough(values: np.ndarray) -> Image.Image:
    """Roughness is read from the green of a picture, metal from its blue."""
    picture = np.zeros((*values.shape[:2], 3))
    picture[..., 0], picture[..., 1] = 1, values[..., 0]
    return as_picture(picture)


def bare_parts(avatar: dict, dressed: dict) -> tuple[dict, dict[str, dict], dict]:
    posed = dressed["body_points"]
    if len(posed) != len(avatar["points"]):
        raise ValueError("The clothes were simulated on another avatar.")
    on_head = (posed[:, 1] > CHEST_BOTTOM) & (np.abs(posed[:, 0]) < NECK_HALF_WIDTH)
    faces, (points, normal, uv) = compact(avatar["faces"][on_head[avatar["faces"]].all(1)], posed, avatar["normals"], avatar["uv"])
    head = {"points": points, "faces": faces, "normals": normal, "uv": uv}
    order = list(dressed["bone_names"])
    moves = dressed["bone_moves"][[order.index(name) for name in avatar["bones"]]]
    made, pictures = hands.make(avatar["points"], avatar["faces"], avatar["share"], avatar["bones"], avatar["joints"], moves)
    both = {side: dict(zip(("points", "faces", "normals", "uv"), values)) for side, values in made.items()}
    return head, both, pictures


def dress(dressed: dict, body: np.ndarray) -> dict[str, dict]:
    """All parts of the clothes, whole; what cannot be seen of them is taken away afterwards."""

    def cloth(name: str) -> dict:
        keys = ("points", "faces", "uv", "side", "along")
        found = {key: dressed[f"{name}_{key}"] for key in keys}
        return found | {"normals": normals(found["points"], found["faces"])}

    robe, coat = cloth("entari"), cloth("kaftan")
    sleeves, on_arms = clothes.sleeves(robe)
    chest, on_chest = clothes.chest(robe)
    wound, faces, uv = turban.mesh()
    cap, cap_faces, cap_uv = turban.cap()
    return {
        "robe": robe | {"faces": robe["faces"][~(on_arms | on_chest)]},
        "chest": chest,
        "sleeves": sleeves,
        "robe-edges": clothes.robe_edges(robe, ENTARI),
        "buttons": clothes.buttons(robe),
        "coat": coat | {"faces": coat["faces"][~clothes.under_fur(coat, KAFTAN)[coat["faces"]].all(1)]},
        "fur": clothes.fur(coat, KAFTAN),
        "sash": clothes.drape_over(clothes.sash(robe), robe),
        "turban": clothes.part(wound, clothes.outwards(wound, faces, turban.MIDDLE), uv),
        "cap": clothes.part(cap, clothes.outwards(cap, cap_faces, turban.MIDDLE), cap_uv),
        "boots": clothes.boots(body),
    }


def shaded(parts: dict[str, dict], others: list[tuple[np.ndarray, np.ndarray]], subjects: dict[str, dict]) -> None:
    """Notes on every point how much light reaches it past everything else, and which points can be seen at all."""
    blockers = [(p["points"], p["faces"]) for p in parts.values()] + others
    count = [len(p["points"]) for p in subjects.values()]
    light, seen = seen_from_around(blockers, np.concatenate([p["points"] for p in subjects.values()]), np.concatenate([p["normals"] for p in subjects.values()]))
    for subject, own_light, own_seen in zip(subjects.values(), np.split(light, np.cumsum(count)[:-1]), np.split(seen, np.cumsum(count)[:-1])):
        # Light also comes off the surfaces around, so no place is quite dark.
        subject["shade"], subject["seen"] = LEAST_LIGHT + (1 - LEAST_LIGHT) * own_light, own_seen


def build(avatar_file: bytes, dressed: dict) -> tuple[bytes, bytes]:
    avatar = read_avatar(avatar_file)
    with ThreadPoolExecutor() as pool:
        bare_work, worn_work, cloth_work = pool.submit(bare_parts, avatar, dressed), pool.submit(dress, dressed, dressed["body_points"]), pool.submit(turban.pictures)
        head, both_hands, pictures = bare_work.result()
        parts, (shade, bump) = worn_work.result(), cloth_work.result()
    # The inside of the coat shows where it stands open.
    coat = {key: dressed[f"kaftan_{key}"] for key in ("points", "faces", "uv")}
    lining = {**coat, "normals": -normals(coat["points"], coat["faces"]), "faces": coat["faces"][:, ::-1]}
    subjects = {**parts, "lining": lining, "head": head, "hand-left": both_hands["left"], "hand-right": both_hands["right"]}
    shaded(parts, [(p["points"], p["faces"]) for p in (head, *both_hands.values())], subjects)

    bare = GlbWriter()
    skin = bare.material(
        "skin",
        only_used(avatar["colour"], head["uv"], head["faces"], (150, 100, 75)),
        only_used(avatar["rough"], head["uv"], head["faces"], (255, 140, 0)),
        only_used(avatar["bump"], head["uv"], head["faces"], (128, 128, 255)),
    )
    hand_skin = bare.material("hand-skin", as_picture(pictures["colour"]), as_rough(pictures["rough"]), as_picture(pictures["bump"]))
    bare.mesh("head", clothes.without_hidden(head, head.pop("seen")), skin)
    for side, hand in both_hands.items():
        # What of the forearm is in the sleeve is left out.
        bare.mesh(f"hand-{side}", clothes.without_hidden(hand, hand.pop("seen")), hand_skin)

    worn = GlbWriter()
    plain = worn.material("cloth")
    wound = worn.material("turban", as_picture(np.repeat(shade[..., None], 3, 2)), None, as_picture(bump))
    for name in (*parts, "lining"):
        subject = subjects[name]
        seen = subject.pop("seen")
        for key in ("side", "along"):
            subject.pop(key, None)
        # The hair of the fur and the wound cloth are one piece; of the rest only what can be seen is kept.
        kept = subject if name in ("fur", "turban", "sash") else clothes.without_hidden(subject, seen)
        worn.mesh(name, kept, wound if name == "turban" else plain)
    return bare.bytes(), worn.bytes()


def main() -> None:
    if len(sys.argv) < 3:
        raise SystemExit(__doc__)
    folder = Path(sys.argv[3]) if len(sys.argv) > 3 else DEFAULT_OUTPUT
    bare, worn = build(Path(sys.argv[1]).read_bytes(), dict(np.load(sys.argv[2])))
    for name, data in (("avatar/figure.glb", bare), ("clothes/mehmed-ii.glb", worn)):
        file = folder / name
        file.parent.mkdir(parents=True, exist_ok=True)
        file.write_bytes(data)
        made = Glb(data).json
        triangles = {mesh["name"]: made["accessors"][mesh["primitives"][0]["indices"]]["count"] // 3 for mesh in made["meshes"]}
        print(f"{file}: {len(data)} bytes, {sum(triangles.values())} triangles {triangles}")


if __name__ == "__main__":
    main()
