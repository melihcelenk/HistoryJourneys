"""Reading and writing binary glTF files, with nothing but numpy and Pillow."""

import io
import json
import struct

import numpy as np
from PIL import Image

COMPONENT_TYPES = {5121: np.uint8, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
COMPONENTS = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}
BYTE, UNSIGNED_BYTE, UNSIGNED_SHORT, UNSIGNED_INT, FLOAT = 5120, 5121, 5123, 5125, 5126
ARRAY_BUFFER, ELEMENT_ARRAY_BUFFER = 34962, 34963
GLB_MAGIC, JSON_CHUNK, BINARY_CHUNK = 0x46546C67, 0x4E4F534A, 0x004E4942
JPEG_QUALITY = 92


class Glb:
    """A binary glTF file, read."""

    def __init__(self, data: bytes):
        magic, _, _ = struct.unpack_from("<III", data, 0)
        if magic != GLB_MAGIC:
            raise ValueError("Not a binary glTF file.")
        json_length, _ = struct.unpack_from("<II", data, 12)
        self.json = json.loads(data[20 : 20 + json_length])
        self.binary = data[20 + json_length + 8 :]

    def accessor(self, index: int) -> np.ndarray:
        accessor = self.json["accessors"][index]
        view = self.json["bufferViews"][accessor["bufferView"]]
        kind = np.dtype(COMPONENT_TYPES[accessor["componentType"]])
        width = COMPONENTS[accessor["type"]]
        start = view.get("byteOffset", 0) + accessor.get("byteOffset", 0)
        return np.ndarray(
            (accessor["count"], width), kind, self.binary, start, (view.get("byteStride", kind.itemsize * width), kind.itemsize)
        ).copy()

    def picture(self, texture: int) -> Image.Image:
        image = self.json["images"][self.json["textures"][texture]["source"]]
        view = self.json["bufferViews"][image["bufferView"]]
        start = view.get("byteOffset", 0)
        return Image.open(io.BytesIO(self.binary[start : start + view["byteLength"]])).convert("RGB")


def jpeg(picture: Image.Image) -> bytes:
    out = io.BytesIO()
    picture.save(out, "JPEG", quality=JPEG_QUALITY, subsampling=0)
    return out.getvalue()


class GlbWriter:
    """Collects meshes and materials and writes them as one file. Normals and shades are stored in a byte each."""

    def __init__(self) -> None:
        self.json: dict = {
            "asset": {"version": "2.0", "generator": "history-journeys build-figure"},
            "extensionsUsed": ["KHR_mesh_quantization"],
            "extensionsRequired": ["KHR_mesh_quantization"],
            "scene": 0,
        }
        for name in ("scenes", "nodes", "meshes", "accessors", "bufferViews", "materials", "textures", "images"):
            self.json[name] = []
        self.binary = bytearray()

    def view(self, data: bytes, target: int | None = None, stride: int | None = None) -> int:
        self.binary.extend(b"\0" * (-len(self.binary) % 4))
        view = {"buffer": 0, "byteOffset": len(self.binary), "byteLength": len(data)}
        if target:
            view["target"] = target
        if stride:
            view["byteStride"] = stride
        self.binary.extend(data)
        self.json["bufferViews"].append(view)
        return len(self.json["bufferViews"]) - 1

    def accessor(self, view: int, component: int, count: int, kind: str, **more) -> int:
        self.json["accessors"].append({"bufferView": view, "componentType": component, "count": count, "type": kind, **more})
        return len(self.json["accessors"]) - 1

    def floats(self, values: np.ndarray) -> int:
        view = self.view(values.astype("<f4").tobytes(), ARRAY_BUFFER)
        limits = {"min": values.min(0).astype(float).tolist(), "max": values.max(0).astype(float).tolist()}
        return self.accessor(view, FLOAT, len(values), f"VEC{values.shape[1]}", **limits)

    def normals(self, values: np.ndarray) -> int:
        packed = np.zeros((len(values), 4), np.int8)
        packed[:, :3] = np.round(np.clip(values, -1, 1) * 127)
        return self.accessor(self.view(packed.tobytes(), ARRAY_BUFFER, 4), BYTE, len(values), "VEC3", normalized=True)

    def shades(self, values: np.ndarray) -> int:
        """One value from 0 to 1 for each point, stored as a grey colour."""
        packed = np.full((len(values), 4), 255, np.uint8)
        packed[:, :3] = np.round(np.clip(values, 0, 1) * 255)[:, None]
        return self.accessor(self.view(packed.tobytes(), ARRAY_BUFFER), UNSIGNED_BYTE, len(values), "VEC4", normalized=True)

    def picture(self, picture: Image.Image) -> int:
        self.json["images"].append({"mimeType": "image/jpeg", "bufferView": self.view(jpeg(picture))})
        self.json["textures"].append({"source": len(self.json["images"]) - 1})
        return len(self.json["textures"]) - 1

    def material(self, name: str, colour: Image.Image | None = None, rough: Image.Image | None = None, bump: Image.Image | None = None) -> int:
        surface: dict = {"metallicFactor": 0, "roughnessFactor": 1}
        made: dict = {"name": name, "pbrMetallicRoughness": surface}
        if colour:
            surface["baseColorTexture"] = {"index": self.picture(colour)}
        if rough:
            surface["metallicRoughnessTexture"] = {"index": self.picture(rough)}
        if bump:
            made["normalTexture"] = {"index": self.picture(bump)}
        self.json["materials"].append(made)
        return len(self.json["materials"]) - 1

    def mesh(self, name: str, part: dict, material: int) -> None:
        """`part` holds points, faces, normals and uv, and may hold shade (0 to 1) and hair (three numbers for each point)."""
        attributes = {"POSITION": self.floats(part["points"]), "NORMAL": self.normals(part["normals"]), "TEXCOORD_0": self.floats(part["uv"])}
        if "shade" in part:
            attributes["COLOR_0"] = self.shades(part["shade"])
        if "hair" in part:
            attributes["_HAIR"] = self.floats(part["hair"])
        small = len(part["points"]) < 65536
        view = self.view(part["faces"].astype("<u2" if small else "<u4").tobytes(), ELEMENT_ARRAY_BUFFER)
        indices = self.accessor(view, UNSIGNED_SHORT if small else UNSIGNED_INT, part["faces"].size, "SCALAR")
        self.json["meshes"].append({"name": name, "primitives": [{"attributes": attributes, "indices": indices, "material": material}]})
        self.json["nodes"].append({"name": name, "mesh": len(self.json["meshes"]) - 1})

    def bytes(self) -> bytes:
        for name in [name for name in ("materials", "textures", "images") if not self.json[name]]:
            del self.json[name]
        self.json["scenes"] = [{"nodes": list(range(len(self.json["nodes"])))}]
        self.binary.extend(b"\0" * (-len(self.binary) % 4))
        self.json["buffers"] = [{"byteLength": len(self.binary)}]
        text = json.dumps(self.json, separators=(",", ":")).encode()
        text += b" " * (-len(text) % 4)
        chunks = struct.pack("<II", len(text), JSON_CHUNK) + text + struct.pack("<II", len(self.binary), BINARY_CHUNK) + bytes(self.binary)
        return struct.pack("<III", GLB_MAGIC, 2, 12 + len(chunks)) + chunks
