"""Dresses the avatar as Mehmed II: cuts the clothes, sews them and lets them fall onto the body.

Usage: blender -b --factory-startup --python scripts/blender/dress_figure.py -- <avatar.glb> <avatar-body.glb> <work folder> [spacing]

`avatar.glb` is the avatar with its clip (the relaxed fingers come from it), `avatar-body.glb` the download that is one
whole body, without the holes left under modern clothes. The avatar starts with its arms held out aslant, in clothes laid
around it; it lowers its arms and the cloth falls with them. The result is saved in the work folder: dressed.blend to
look at, and dressed.npz, from which scripts/build-figure.py makes the models of the scene. `spacing` is the distance
between the points of the cloth in metres (0.0125 for the scene; 0.02 for a quick look).
"""

import math
import sys
import time
import traceback
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector
from mathutils.bvhtree import BVHTree
from mathutils.geometry import delaunay_2d_cdt

sys.path.insert(0, str(Path(__file__).resolve().parent))
from patterns import ENTARI, KAFTAN, SHOULDER, SLOPE, Garment, arm, on_level_arm  # noqa: E402

FRAMES = {"settle": 8, "lowered": 48, "end": 95}
QUALITY, COLLISION_QUALITY = 6, 2
SIDES = {"Left": 1, "Right": -1}
WAIST = 1.075
# How far above the skin the neckline of the coat lies, m.
OVER_ENTARI = 0.016
# Half of the height and of the depth of a cuff around the wrist.
CUFF = {"half_height": 0.031, "half_depth": 0.036}


def log(*parts) -> None:
    print(*parts, flush=True)
    LOG.write(" ".join(str(part) for part in parts) + "\n")
    LOG.flush()


# --- cloth ---------------------------------------------------------------------------------------------------------


def resample(points, spacing):
    out = [Vector(points[0])]
    for a, b in zip(points, points[1:]):
        a, b = Vector(a), Vector(b)
        steps = max(1, round((b - a).length / spacing))
        out.extend(a.lerp(b, i / steps) for i in range(1, steps + 1))
    return out


def distance_to(point, line) -> float:
    best = 1e9
    for a, b in zip(line, line[1:]):
        along = b - a
        t = max(0.0, min(1.0, (point - a).dot(along) / max(along.length_squared, 1e-12)))
        best = min(best, (point - a - along * t).length)
    return best


def inside(point, outline) -> bool:
    x, y = point
    hit = False
    for a, b in zip(outline, outline[1:] + outline[:1]):
        if (a.y > y) != (b.y > y) and x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x:
            hit = not hit
    return hit


def fill(outline, spacing):
    """The outline filled with evenly spaced points and triangles. The outline's points come first."""
    points = list(outline)
    row = spacing * math.sqrt(3) / 2
    low, high = min(p.y for p in outline), max(p.y for p in outline)
    left, right = min(p.x for p in outline), max(p.x for p in outline)
    closed = outline + outline[:1]
    j = 0
    y = low + row / 2
    while y < high:
        x = left + (spacing / 2 if j % 2 else 0)
        while x < right:
            p = Vector((x, y))
            if inside(p, outline) and distance_to(p, closed) > spacing * 0.6:
                points.append(p)
            x += spacing
        y += row
        j += 1
    n = len(outline)
    verts, _, faces, _, _, _ = delaunay_2d_cdt(points, [], [list(range(n))], 1, 1e-6)
    if len(verts) != len(points):
        raise RuntimeError(f"the filling changed the number of points: {len(points)} -> {len(verts)}")
    return points, [tuple(f) for f in faces]


def half_outlines(g: Garment, spacing):
    """For the back and the front: the whole outline of the piece(s), counter-clockwise, and which points are seams."""
    top, under = resample(g.top, spacing), resample(g.under, spacing)
    seam = top + under[0:0] + under
    cuff = resample((g.top[-1], g.under[0]), spacing)[1:-1]
    hem = resample((g.under[-1], *g.hem), spacing)[1:]
    neck = resample((*g.neck_back, g.top[0]), spacing)[:-1]
    right = neck + top + cuff + under + hem
    return right, seam, neck, top, cuff, under, hem


def mirrored(points):
    return [Vector((-p.x, p.y)) for p in points]


def whole(neck, top, cuff, under, hem):
    """A piece across the whole body, from the half right of its middle."""
    right = neck + top + cuff + under + hem
    middle_free = [p for p in reversed(right) if abs(p.x) > 1e-6]
    return right + mirrored(middle_free)


def cut(g: Garment, spacing):
    """Cuts and sews the garment. Returns the flat place, the side (+1 front, -1 back) of each point, and the triangles."""
    _, _, neck, top, cuff, under, hem = half_outlines(g, spacing)
    pieces = [(-1, whole(neck, top, cuff, under, hem))]
    if g.front_edge:
        edge = resample((g.top[0], *g.front_edge), spacing)
        far = edge[-1].x
        half = top + cuff + under + [p for p in hem if p.x > far + spacing * 0.5] + list(reversed(edge))[:-1]
        pieces += [(1, half), (1, mirrored(list(reversed(half))))]
    else:
        front = resample((*g.neck_front, g.top[0]), spacing)[:-1]
        pieces.append((1, whole(front, top, cuff, under, hem)))
    flat, side, faces, sewn = [], [], [], {}
    seam_keys = {(round(p.x, 5), round(p.y, 5)) for line in (top, under) for p in line + mirrored(line)}
    for which, outline in pieces:
        points, triangles = fill(outline, spacing)
        numbers = []
        for i, p in enumerate(points):
            key = (round(p.x, 5), round(p.y, 5))
            if i < len(outline) and key in seam_keys:
                if key not in sewn:
                    sewn[key] = len(flat)
                    flat.append(p)
                    side.append(0)
                numbers.append(sewn[key])
            else:
                numbers.append(len(flat))
                flat.append(p)
                side.append(which)
        for t in triangles:
            a, b, c = (flat[numbers[k]] for k in t)
            turned = (b - a).cross(c - a) > 0
            # Seen from outside, the front is as it is drawn and the back is seen from behind.
            t = t if turned == (which == 1) else tuple(reversed(t))
            faces.append(tuple(numbers[k] for k in t))
    return flat, side, faces, [top, under, mirrored(top), mirrored(under)]


def smooth(a, b, t):
    t = max(0.0, min(1.0, (t - a) / (b - a)))
    return t * t * (3 - 2 * t)


def hold(cloth, spots, armature):
    """Fastens points of the cloth to bones: {point: (bone, where it starts, how firmly)}."""
    if not spots:
        return
    pins = cloth.vertex_groups.get("pins") or cloth.vertex_groups.new(name="pins")
    for i, (bone, spot, weight) in spots.items():
        pins.add([i], weight, "REPLACE")
        (cloth.vertex_groups.get(bone) or cloth.vertex_groups.new(name=bone)).add([i], 1, "REPLACE")
        # The skeleton moves what hangs on it from its own rest pose, not from the pose in which the clothes are put on.
        moved = armature.pose.bones[bone].matrix @ armature.data.bones[bone].matrix_local.inverted()
        before = armature.matrix_world @ moved.inverted() @ armature.matrix_world.inverted() @ spot
        cloth.data.vertices[i].co = before
        cloth.data.shape_keys.key_blocks["Basis"].data[i].co = before


def make_garment(g: Garment, spacing, armature, surface):
    """The garment laid around the avatar as it stands now; `surface` is a search tree of the avatar's skin."""
    flat, side, faces, seams = cut(g, spacing)
    start, factor = g.gathered
    body_middle = 0.022  # The body stands a little behind the origin (towards +y in Blender).
    cuffs = [on_level_arm(*g.top[-1]), on_level_arm(*g.under[0])]
    wrist_middle, sleeve_half = (cuffs[0][1] + cuffs[1][1]) / 2, (cuffs[0][1] - cuffs[1][1]) / 2
    placed, held = [], []
    for p, s in zip(flat, side):
        d = min(distance_to(p, line) for line in seams)
        # A sleeve is a tube around the arm, the body a deeper one around the chest.
        along, up = on_level_arm(abs(p.x), p.y)
        on_sleeve = smooth(0.26, 0.36, along) * smooth(-0.19, -0.13, up - SHOULDER[1])
        at_cuff = smooth(g.cuff_from - 0.05, g.cuff_from + 0.02, along) * on_sleeve
        h = g.depth * (1 - on_sleeve) + sleeve_half * 1.25 * on_sleeve
        h = h * (1 - at_cuff) + CUFF["half_depth"] * at_cuff
        out = math.sqrt(max(0.0, h * h - (h - min(d, h)) ** 2))
        middle = body_middle + 0.028 * on_sleeve
        up += 0.012 * (1 - at_cuff)
        up += (wrist_middle + (up - wrist_middle) * CUFF["half_height"] / sleeve_half - up) * at_cuff
        x, y = arm(along, up)
        placed.append(Vector((math.copysign(x, p.x) if abs(p.x) > 1e-6 else 0.0, middle - s * out, y)))
        held.append(smooth(g.cuff_from, g.cuff_from + 0.02, along) * on_sleeve)
    mesh = bpy.data.meshes.new(g.name)
    mesh.from_pydata(placed, [], faces)
    uv = mesh.uv_layers.new(name="UVMap")
    rest = []
    for p in flat:
        # Where the sleeve is longer than the arm, the piece is cut longer than it is laid on.
        along, up = on_level_arm(abs(p.x), p.y)
        if along > start and up > SHOULDER[1] - 0.19:
            x, y = arm(start + (along - start) * factor, up)
            rest.append(Vector((math.copysign(x, p.x), 0, y)))
        else:
            rest.append(Vector((p.x, 0, p.y)))
    for loop in mesh.loops:
        r = rest[loop.vertex_index]
        uv.data[loop.index].uv = (r.x, r.z)
    for polygon in mesh.polygons:
        polygon.use_smooth = True
    side_attribute = mesh.attributes.new("side", "FLOAT", "POINT")
    for i, s in enumerate(side):
        side_attribute.data[i].value = s
    along_attribute = mesh.attributes.new("along", "FLOAT", "POINT")
    for i, p in enumerate(flat):
        along, up = on_level_arm(abs(p.x), p.y)
        along_attribute.data[i].value = along if up > SHOULDER[1] - 0.19 else 0
    cloth = bpy.data.objects.new(g.name, mesh)
    bpy.context.scene.collection.objects.link(cloth)
    cloth.shape_key_add(name="Basis")
    # The cloth remembers the flat piece it was cut as: that is why it folds like cloth. Front and back lie in one plane.
    key = cloth.shape_key_add(name="Cut", from_mix=False)
    # It is only the shape the cloth wants to have; the cloth itself starts out around the body.
    key.value = 0
    for i, r in enumerate(rest):
        key.data[i].co = r
    cuff_side = [f"{'Left' if p.x > 0 else 'Right'}ForeArm" for p in placed]
    hold(cloth, {i: (cuff_side[i], placed[i], weight) for i, weight in enumerate(held) if weight > 0}, armature)
    if g.held_at_neck:
        line = [Vector(p) for p in (*g.neck_back, g.top[0], (0.13, g.top[0][1] - 0.004))]
        neck = {}
        for i, p in enumerate(flat):
            weight = 1 - smooth(0.012, 0.03, distance_to(Vector((abs(p.x), p.y)), line))
            if weight > 0 and side[i] <= 0:
                spot, normal, _, _ = surface.find_nearest(placed[i])
                neck[i] = ("Spine2", spot + normal * OVER_ENTARI, weight)
        hold(cloth, neck, armature)
    log(g.name, "points", len(flat), "triangles", len(faces))
    return cloth


def add_cloth(obj, g: Garment, colliders, armature, *, belt=False):
    if "pins" in obj.vertex_groups:
        follow = obj.modifiers.new("Armature", "ARMATURE")
        follow.object = armature
    modifier = obj.modifiers.new("Cloth", "CLOTH")
    s = modifier.settings
    s.quality = QUALITY
    s.mass = g.settings["mass"]
    s.tension_stiffness = g.settings["tension"]
    s.compression_stiffness = g.settings["compression"]
    s.shear_stiffness = g.settings["shear"]
    s.bending_stiffness = g.settings["bending"]
    s.tension_damping = s.compression_damping = 8
    s.shear_damping = 5
    s.bending_damping = 0.5
    s.air_damping = 1.5
    s.rest_shape_key = obj.data.shape_keys.key_blocks["Cut"]
    if "pins" in obj.vertex_groups:
        s.vertex_group_mass = "pins"
        s.pin_stiffness = 1
    if belt:
        # The sash holds the entari to the waist: there the cloth is drawn together and falls in folds below.
        group = obj.vertex_groups.new(name="belt")
        for v in obj.data.vertices:
            near = 1 - smooth(0.012, 0.05, abs(v.co.z - 0.012 - WAIST))
            if near > 0 and abs(v.co.x) < 0.3:
                group.add([v.index], near, "REPLACE")
        s.vertex_group_shrink = "belt"
        s.shrink_min = 0.0
        s.shrink_max = 0.2
    c = modifier.collision_settings
    c.use_collision = True
    c.collision_quality = COLLISION_QUALITY
    c.distance_min = 0.004
    c.collection = colliders
    c.use_self_collision = True
    c.self_distance_min = 0.0035
    c.self_friction = 5
    modifier.point_cache.frame_start = 1
    modifier.point_cache.frame_end = FRAMES["end"]
    return modifier


def add_collision(obj, outer=0.004):
    obj.modifiers.new("Collision", "COLLISION")
    obj.collision.thickness_outer = outer
    obj.collision.thickness_inner = 0.02
    obj.collision.cloth_friction = 12
    obj.collision.damping = 0.6


# --- the body -------------------------------------------------------------------------------------------------------


def import_avatar(path):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.data.objects if o not in before]
    armature = next(o for o in new if o.type == "ARMATURE")
    body = next(o for o in new if o.type == "MESH" and o.name.startswith("avaturn_body"))
    return new, armature, body


def turn_bone(armature, name, world_turn: Quaternion):
    """Turns a bone about its own head by a turn given in the axes of the world."""
    bone = armature.pose.bones[name]
    bpy.context.view_layer.update()
    head = bone.matrix.to_translation()
    basis = armature.matrix_world.to_quaternion()
    local = (basis.inverted() @ world_turn @ basis).to_matrix().to_4x4()
    bone.matrix = Matrix.Translation(head) @ local @ Matrix.Translation(-head) @ bone.matrix
    bpy.context.view_layer.update()


def pose_figure(armature, fingers):
    """Keys the arms held out aslant at the start and lowered at the end, the fingers relaxed as in the avatar's own clip."""
    scene = bpy.context.scene
    bones = armature.pose.bones
    for bone in bones:
        bone.rotation_mode = "QUATERNION"
        bone.matrix_basis = Matrix()
    arm_bones = [f"{side}{part}" for side in SIDES for part in ("Shoulder", "Arm", "ForeArm", "Hand")]
    for side, sign in SIDES.items():
        turn_bone(armature, f"{side}Arm", Quaternion((0, 1, 0), SLOPE * sign))
    for name in arm_bones:
        bones[name].keyframe_insert("rotation_quaternion", frame=1)
        bones[name].keyframe_insert("rotation_quaternion", frame=FRAMES["settle"])
    for name, turn in fingers.items():
        bones[name].rotation_quaternion = turn
        bones[name].keyframe_insert("rotation_quaternion", frame=1)
    for side, sign in SIDES.items():
        # x: to the figure's left, -y: forwards, z: up. Lowering the left arm turns it about y.
        turn_bone(armature, f"{side}Shoulder", Quaternion((0, 1, 0), math.radians(5 * sign)))
        turn_bone(armature, f"{side}Arm", Quaternion((0, 1, 0), math.radians(67 * sign) - SLOPE * sign))
        turn_bone(armature, f"{side}Arm", Quaternion((1, 0, 0), math.radians(4)))
        # The elbow bends forwards and the hand hangs with its palm towards the thigh.
        turn_bone(armature, f"{side}ForeArm", Quaternion((1, 0, 0), math.radians(-24)))
        turn_bone(armature, f"{side}ForeArm", Quaternion((0, 1, 0), math.radians(8 * sign)))
        turn_bone(armature, f"{side}Hand", Quaternion((1, 0, 0), math.radians(8)))
    for name in arm_bones:
        bones[name].keyframe_insert("rotation_quaternion", frame=FRAMES["lowered"])
    scene.frame_set(1)


def relaxed_fingers(armature):
    """The turns of the finger bones at the start of the avatar's own clip."""
    bpy.context.scene.frame_set(int(armature.animation_data.action.frame_range[0]) if armature.animation_data and armature.animation_data.action else 1)
    bpy.context.view_layer.update()
    parts = ("Thumb", "Index", "Middle", "Ring", "Pinky")
    turns = {}
    for bone in armature.pose.bones:
        if any(f"Hand{part}" in bone.name for part in parts):
            turns[bone.name] = bone.matrix_basis.to_quaternion().copy()
    return turns


def sash_room():
    """A ring around the waist that keeps the kaftan off the sash, which is made afterwards."""
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, location=(0, 0.015, WAIST))
    ring = bpy.context.object
    ring.name = "sash-room"
    ring.scale = (0.205, 0.165, 0.075)
    return ring


def keep_still(o, graph, name):
    still = bpy.data.meshes.new_from_object(o.evaluated_get(graph), preserve_all_data_layers=True, depsgraph=graph)
    still.transform(o.matrix_world)
    bpy.context.scene.collection.objects.link(bpy.data.objects.new(name, still))


def export(path, armature):
    """Everything the next step needs, in the axes of the avatar's own file: x to its left, y up, z forwards."""
    turned = np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0]], float)
    arrays = {}
    for name in ("body", "entari", "kaftan"):
        mesh = bpy.data.objects[f"still-{name}"].data
        points = np.empty(len(mesh.vertices) * 3)
        mesh.vertices.foreach_get("co", points)
        arrays[f"{name}_points"] = points.reshape(-1, 3) @ turned.T
        corners = np.empty(len(mesh.polygons) * 3, int)
        mesh.polygons.foreach_get("vertices", corners)
        arrays[f"{name}_faces"] = corners.reshape(-1, 3)
        uv = np.empty(len(mesh.loops) * 2)
        mesh.uv_layers[0].data.foreach_get("uv", uv)
        flat = np.empty((len(mesh.vertices), 2))
        flat[corners] = uv.reshape(-1, 2)
        arrays[f"{name}_uv"] = flat
        for attribute in ("side", "along"):
            if attribute in mesh.attributes:
                values = np.empty(len(mesh.vertices))
                mesh.attributes[attribute].data.foreach_get("value", values)
                arrays[f"{name}_{attribute}"] = values
    names = [bone.name for bone in armature.pose.bones]
    world = np.array([armature.matrix_world @ bone.matrix @ bone.bone.matrix_local.inverted() @ armature.matrix_world.inverted() for bone in armature.pose.bones])
    around = np.eye(4)
    around[:3, :3] = turned
    arrays["bone_names"] = np.array(names)
    # How each bone has moved everything that hangs on it, from the rest pose to the final one.
    arrays["bone_moves"] = around @ world @ around.T
    np.savez_compressed(path, **arrays)


def main():
    args = sys.argv[sys.argv.index("--") + 1 :]
    animated, whole_body, folder = args[0], args[1], Path(args[2])
    started = time.time()
    scene = bpy.context.scene
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    log("blender", bpy.app.version_string)

    extra, armature, _ = import_avatar(animated)
    fingers = relaxed_fingers(armature)
    for o in extra:
        bpy.data.objects.remove(o, do_unlink=True)
    _, armature, body = import_avatar(whole_body)
    armature.animation_data_clear()
    pose_figure(armature, fingers)
    scene.frame_start, scene.frame_end = 1, FRAMES["end"]
    scene.render.fps = 30

    surface = BVHTree.FromObject(body, bpy.context.evaluated_depsgraph_get())
    entari, kaftan = (make_garment(g, SPACING, armature, surface) for g in (ENTARI, KAFTAN))
    room = sash_room()
    skin = bpy.data.collections.new("under-entari")
    under = bpy.data.collections.new("under-kaftan")
    for collection in (skin, under):
        scene.collection.children.link(collection)
    skin.objects.link(body)
    for o in (body, entari, room):
        under.objects.link(o)
    add_collision(body)
    add_collision(room)
    add_cloth(entari, ENTARI, skin, armature, belt=True)
    add_collision(entari, 0.005)
    add_cloth(kaftan, KAFTAN, under, armature)

    for frame in range(1, FRAMES["end"] + 1):
        scene.frame_set(frame)
        if frame % 10 == 0:
            graph = bpy.context.evaluated_depsgraph_get()
            low = [min(v.co.z for v in o.evaluated_get(graph).data.vertices) for o in (entari, kaftan)]
            log("frame", frame, "lowest points", [round(z, 3) for z in low], "seconds", round(time.time() - started))

    # What the cloth has come to is kept as plain meshes, in one still figure.
    graph = bpy.context.evaluated_depsgraph_get()
    for name, o in (("body", body), ("entari", entari), ("kaftan", kaftan)):
        keep_still(o, graph, f"still-{name}")
    for o in (entari, kaftan, room, body):
        o.hide_render = True
        o.hide_set(True)
    export(folder / "dressed.npz", armature)
    bpy.ops.wm.save_as_mainfile(filepath=str(folder / "dressed.blend"))
    log("DONE", round(time.time() - started))


if __name__ == "__main__":
    arguments = sys.argv[sys.argv.index("--") + 1 :]
    SPACING = float(arguments[3]) if len(arguments) > 3 else 0.0125
    Path(arguments[2]).mkdir(parents=True, exist_ok=True)
    LOG = open(Path(arguments[2]) / "dress.log", "w", encoding="utf-8")
    try:
        main()
    except BaseException:
        log(traceback.format_exc())
        raise
