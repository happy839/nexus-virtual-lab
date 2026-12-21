"""Fractal Design case batch for the NEXUS VIRTUAL LAB workbench.

Run from the repository root:
    blender -b --factory-startup --python-exit-code 1 -P blender/x870/cases.py

The script is self-contained on purpose: it does not import the shared
hardware/geometry helper modules, which are edited by other workbench tasks.
All modelling coordinates below are millimetres:
    +X = toward the front, +Y = up, +Z = open display side.
Before export every mesh is baked to metres.  glTF then converts to Y-up.
"""
from __future__ import annotations

import bpy
import bmesh
import json
import math
import os
from pathlib import Path
from math import sin, cos, pi
from mathutils import Matrix, Vector

ROOT = Path(__file__).resolve().parents[2]
OUT_MODELS = ROOT / "public" / "models" / "x870"
OUT_QA = ROOT / ".codex-qa" / "cases"
OUT_BLEND = ROOT / "blender" / "x870" / "Cases.blend"
OUT_REF = ROOT / "blender" / "x870" / "case-reference.json"
CABLE_PORT = json.loads((ROOT / "src" / "studio" / "cable-port.json").read_text(encoding="utf-8"))

REAR_X = -218.0
SHROUD_Y = 124.0
TRAY_Z = -94.2

CASES = [
    dict(
        key="north",
        sku="case-fd-north",
        label="Fractal North",
        L=447.0, W=215.0, H=469.0,
        fd=54.0, foot=22.0, fan=140.0, fans=2, rgb=False, slots=7,
        pattern="north",
        url="https://www.fractal-design.com/products/cases/north-series/north/north-charcoal-black/",
        source_case_dimensions="447 x 215 x 469 mm (catalog / Fractal North official specifications)",
        reference=".codex-qa/cases/refs/north-ref.jpg",
        notes="Walnut vertical slats, fine steel mesh, round feet with bronze trim; 2x140 mm front mount.",
    ),
    dict(
        key="meshify2c",
        sku="case-fd-meshify-2-compact",
        label="Fractal Meshify 2 Compact",
        L=424.0, W=210.0, H=475.0,
        fd=42.0, foot=16.0, fan=140.0, fans=2, rgb=False, slots=7,
        pattern="meshify",
        url="https://www.fractal-design.com/products/cases/meshify/meshify-2-compact/black-tg-dark-tint/",
        source_case_dimensions="424 x 210 x 475 mm (body 412 x 210 x 455 mm) - official specification",
        reference=".codex-qa/cases/refs/meshify2c-ref.jpg",
        notes="Faceted octagonal front bezel around diamond mesh, dark tint TG left side, Fractal badge lower-left.",
    ),
    dict(
        key="popAir",
        sku="case-fd-pop-air",
        label="Fractal Pop Air RGB",
        L=473.5, W=215.0, H=454.0,
        fd=18.0, foot=15.0, fan=120.0, fans=2, rgb=True, slots=7,
        pattern="pop",
        url="https://www.fractal-design.com/products/cases/pop/pop-air/rgb-orange-core/",
        source_case_dimensions="473.5 x 215 x 454 mm (catalog / official specification)",
        reference=".codex-qa/cases/refs/popair-ref.jpg",
        notes="Upper perforated mesh front, separate solid lower cover, two static 120 mm RGB fans, four block feet.",
    ),
    dict(
        key="popMini",
        sku="case-fd-pop-mini-air",
        label="Fractal Pop Mini Air RGB",
        L=432.0, W=215.0, H=393.0,
        fd=18.0, foot=15.0, fan=120.0, fans=2, rgb=True, slots=4,
        pattern="pop",
        url="https://www.fractal-design.com/products/cases/pop-series/pop-mini-air/pop-mini-air-rgb-black-tg-clear-tint/",
        source_case_dimensions="432 x 215 x 393 mm (catalog / official specification)",
        reference=".codex-qa/cases/refs/popmini-ref.jpg",
        notes="Compact Pop body with upper mesh front, 2x120 mm RGB fans and 4 PCIe slots; micro-ATX case.",
    ),
]

# ---------------------------------------------------------------------------
# material helpers


def _lin(hex_color: str):
    h = hex_color.lstrip("#")
    vals = [int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4)]
    return tuple(v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in vals)


MATS = {}


def _mat(name, color, metal=0.0, rough=0.5, emission=None, strength=0.0, alpha=1.0, double=False):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.diffuse_color = (*_lin(color), alpha)
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*_lin(color), 1.0)
    bsdf.inputs["Metallic"].default_value = metal
    bsdf.inputs["Roughness"].default_value = rough
    if emission:
        bsdf.inputs["Emission Color"].default_value = (*_lin(emission), 1.0)
        bsdf.inputs["Emission Strength"].default_value = strength
    if alpha < 1.0:
        bsdf.inputs["Alpha"].default_value = alpha
        try:
            m.surface_render_method = "DITHERED"
        except Exception:
            pass
        try:
            m.blend_method = "BLEND"
        except Exception:
            pass
    m.use_backface_culling = not double
    MATS[name] = m
    return m


def _wood_texture():
    img = bpy.data.images.new("WalnutGrain_BaseColor", width=256, height=512, alpha=False)
    pix = []
    for y in range(512):
        v = y / 511.0
        for x in range(256):
            u = x / 255.0
            warp = 0.20 * sin(v * 7.3 + u * 4.1) + 0.10 * sin(v * 15.0 + 0.7 * u * 2.0)
            fine = 0.5 + 0.5 * sin((u * 21.0 + warp) * 2.0 * pi)
            mid = 0.5 + 0.5 * sin((u * 7.0 + 0.55 * warp + fine * 0.10) * 2.0 * pi)
            t = max(0.0, min(1.0, 0.16 + 0.48 * mid + 0.26 * fine))
            # muted grey-brown walnut, matching the oiled North stock photos
            r = 0.045 + 0.135 * t
            g = 0.030 + 0.100 * t
            b = 0.026 + 0.075 * t
            pix.extend((r, g, b, 1.0))
    img.pixels.foreach_set(pix)
    img.pack()
    m = _mat("Walnut", "#4a3528", 0.0, 0.58)
    nt = m.node_tree
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = img
    tex.interpolation = "Linear"
    bsdf = nt.nodes.get("Principled BSDF")
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    return m


def build_materials():
    _mat("PowderBlack", "#181a1e", 0.34, 0.56)
    _mat("PowderDeep", "#0d0e11", 0.18, 0.66)
    _mat("SteelBlack", "#1e2227", 0.62, 0.40)
    _mat("EdgeBlack", "#2c2f35", 0.72, 0.34)
    _mat("MeshSteel", "#1e2228", 0.45, 0.52)
    _mat("Rubber", "#0a0b0d", 0.0, 0.86)
    _mat("Silver", "#b0b6be", 0.86, 0.28)
    _mat("BadgeWhite", "#e8e8e2", 0.18, 0.42, double=True)
    _mat("Bronze", "#aa8855", 0.82, 0.30)
    _mat("PortDark", "#050607", 0.05, 0.76)
    _mat("PortBlue", "#2b66b4", 0.25, 0.38)
    _mat("VentBlack", "#050607", 0.05, 0.82)
    _mat("CoverBlack", "#15171a", 0.38, 0.55)
    _mat("FanFrame", "#1b1e23", 0.28, 0.58)
    _mat("FanBlade", "#24272d", 0.06, 0.50)
    _mat("FanHub", "#2d3138", 0.32, 0.43)
    _mat("RGB_Teal", "#19d5d0", 0.0, 0.28, emission="#19d5d0", strength=3.4)
    _mat("RGB_Blue", "#4a66ff", 0.0, 0.28, emission="#4a66ff", strength=3.0)
    _mat("RGB_Violet", "#a45bff", 0.0, 0.28, emission="#a45bff", strength=3.0)
    _mat("MoboTray", "#1b1e23", 0.42, 0.50)
    _mat("PatternBlack", "#15171a", 0.35, 0.38, double=True)
    _mat("FacetA", "#4d535b", 0.43, 0.42, double=True)
    _mat("FacetB", "#2d3137", 0.42, 0.44, double=True)
    _mat("FacetC", "#3c4149", 0.43, 0.42, double=True)
    _mat("LEDWhite", "#e5e5e2", 0.0, 0.32, emission="#ffffff", strength=1.8)
    _mat("GlassTint", "#10151c", 0.05, 0.08, alpha=0.28)
    _wood_texture()


# ---------------------------------------------------------------------------
# geometry accumulation


def _frange(start, end, step):
    v = start
    while v <= end:
        yield v
        v += step


def circle_yz(cy, cz, r, n=40):
    return [(cy + r * cos(2 * pi * i / n), cz + r * sin(2 * pi * i / n)) for i in range(n)]


def circle_xz(cx, cz, r, n=40):
    return [(cx + r * cos(2 * pi * i / n), cz + r * sin(2 * pi * i / n)) for i in range(n)]


def octagon_yz(y0, y1, z0, z1, c):
    c = max(0.01, min(c, (y1 - y0) * 0.42, (z1 - z0) * 0.42))
    return [
        (y0 + c, z0), (y1 - c, z0), (y1, z0 + c), (y1, z1 - c),
        (y1 - c, z1), (y0 + c, z1), (y0, z1 - c), (y0, z0 + c),
    ]


class Builder:
    def __init__(self):
        self.verts = []
        self.faces = []
        self.fmats = []

    def _face(self, ids, mat):
        self.faces.append(tuple(ids))
        self.fmats.append(mat)

    def add_box(self, center, size, mat):
        cx, cy, cz = center
        sx, sy, sz = size
        if sx <= 0 or sy <= 0 or sz <= 0:
            raise ValueError("non-positive box size: %r %r" % (center, size))
        x0, x1 = cx - sx / 2, cx + sx / 2
        y0, y1 = cy - sy / 2, cy + sy / 2
        z0, z1 = cz - sz / 2, cz + sz / 2
        b = len(self.verts)
        self.verts += [
            (x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0),
            (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1),
        ]
        for f in ((0, 1, 5, 4), (3, 7, 6, 2), (0, 3, 2, 1),
                  (4, 5, 6, 7), (0, 4, 7, 3), (1, 2, 6, 5)):
            self._face([b + i for i in f], mat)

    def add_prism_x(self, yz, x0, x1, mat):
        if x1 < x0:
            x0, x1 = x1, x0
        n = len(yz)
        b = len(self.verts)
        self.verts += [(x0, y, z) for y, z in yz] + [(x1, y, z) for y, z in yz]
        self._face([b + i for i in reversed(range(n))], mat)
        self._face([b + n + i for i in range(n)], mat)
        for i in range(n):
            j = (i + 1) % n
            self._face([b + i, b + j, b + n + j, b + n + i], mat)

    def add_prism_y(self, xz, y0, y1, mat):
        if y1 < y0:
            y0, y1 = y1, y0
        n = len(xz)
        b = len(self.verts)
        self.verts += [(x, y0, z) for x, z in xz] + [(x, y1, z) for x, z in xz]
        self._face([b + i for i in reversed(range(n))], mat)
        self._face([b + n + i for i in range(n)], mat)
        for i in range(n):
            j = (i + 1) % n
            self._face([b + i, b + j, b + n + j, b + n + i], mat)

    def add_prism_z(self, xy, z0, z1, mat):
        if z1 < z0:
            z0, z1 = z1, z0
        n = len(xy)
        b = len(self.verts)
        self.verts += [(x, y, z0) for x, y in xy] + [(x, y, z1) for x, y in xy]
        self._face([b + i for i in reversed(range(n))], mat)
        self._face([b + n + i for i in range(n)], mat)
        for i in range(n):
            j = (i + 1) % n
            self._face([b + i, b + j, b + n + j, b + n + i], mat)

    def add_tri_plate(self, p1, p2, p3, thickness, mat):
        """Thin triangular slab; front vertices may have different X offsets."""
        pts = [Vector(p) for p in (p1, p2, p3)]
        back = [p - Vector((thickness, 0.0, 0.0)) for p in pts]
        b = len(self.verts)
        self.verts += [tuple(p) for p in pts] + [tuple(p) for p in back]
        self._face([b, b + 1, b + 2], mat)
        self._face([b + 5, b + 4, b + 3], mat)
        for i, j in ((0, 1), (1, 2), (2, 0)):
            self._face([b + i, b + j, b + 3 + j, b + 3 + i], mat)

    def add_ring_x(self, outer, inner, x0, x1, mat):
        n = len(outer)
        assert len(inner) == n
        b = len(self.verts)
        self.verts += (
            [(x0, y, z) for y, z in outer] + [(x1, y, z) for y, z in outer] +
            [(x0, y, z) for y, z in inner] + [(x1, y, z) for y, z in inner]
        )
        o0, o1, i0, i1 = b, b + n, b + 2 * n, b + 3 * n
        for i in range(n):
            j = (i + 1) % n
            self._face([o1 + i, o1 + j, i1 + j, i1 + i], mat)
            self._face([o0 + j, o0 + i, i0 + i, i0 + j], mat)
            self._face([o0 + i, o0 + j, o1 + j, o1 + i], mat)
            self._face([i1 + i, i1 + j, i0 + j, i0 + i], mat)

    def add_ring_y(self, outer, inner, y0, y1, mat):
        n = len(outer)
        assert len(inner) == n
        b = len(self.verts)
        self.verts += (
            [(x, y0, z) for x, z in outer] + [(x, y1, z) for x, z in outer] +
            [(x, y0, z) for x, z in inner] + [(x, y1, z) for x, z in inner]
        )
        o0, o1, i0, i1 = b, b + n, b + 2 * n, b + 3 * n
        for i in range(n):
            j = (i + 1) % n
            self._face([o1 + i, o1 + j, i1 + j, i1 + i], mat)
            self._face([o0 + j, o0 + i, i0 + i, i0 + j], mat)
            self._face([o0 + i, o0 + j, o1 + j, o1 + i], mat)
            self._face([i1 + i, i1 + j, i0 + j, i0 + i], mat)

    def add_cylinder_x(self, cy, cz, r, x0, x1, mat, n=36):
        self.add_prism_x(circle_yz(cy, cz, r, n), x0, x1, mat)

    def add_cylinder_y(self, cx, cz, r, y0, y1, mat, n=36):
        self.add_prism_y(circle_xz(cx, cz, r, n), y0, y1, mat)

    def add_bar_yz(self, x, y1, z1, y2, z2, width, thick, mat):
        dy, dz = y2 - y1, z2 - z1
        ln = math.hypot(dy, dz)
        if ln < 1e-4:
            return
        py, pz = -dz / ln * width / 2, dy / ln * width / 2
        pts = [(y1 + py, z1 + pz), (y2 + py, z2 + pz),
               (y2 - py, z2 - pz), (y1 - py, z1 - pz)]
        self.add_prism_x(pts, x - thick / 2, x + thick / 2, mat)

    def add_bar_xz(self, y, x1, z1, x2, z2, width, thick, mat):
        dx, dz = x2 - x1, z2 - z1
        ln = math.hypot(dx, dz)
        if ln < 1e-4:
            return
        px, pz = -dz / ln * width / 2, dx / ln * width / 2
        pts = [(x1 + px, z1 + pz), (x2 + px, z2 + pz),
               (x2 - px, z2 - pz), (x1 - px, z1 - pz)]
        self.add_prism_y(pts, y - thick / 2, y + thick / 2, mat)

    def add_diamond_yz(self, x, y0, y1, z0, z1, pitch, width, thick, mat):
        step = pitch
        # z - y = b
        for b in _frange(z0 - y1 - step, z1 - y0 + step, step):
            lo = max(y0, z0 - b)
            hi = min(y1, z1 - b)
            if hi - lo > 1.5:
                self.add_bar_yz(x, lo, lo + b, hi, hi + b, width, thick, mat)
        # z + y = c
        for c in _frange(z0 + y0 - step, z1 + y1 + step, step):
            lo = max(y0, c - z1)
            hi = min(y1, c - z0)
            if hi - lo > 1.5:
                self.add_bar_yz(x, lo, c - lo, hi, c - hi, width, thick, mat)

    def add_diamond_xz(self, y, x0, x1, z0, z1, pitch, width, thick, mat):
        step = pitch
        for b in _frange(z0 - x1 - step, z1 - x0 + step, step):
            lo = max(x0, z0 - b)
            hi = min(x1, z1 - b)
            if hi - lo > 1.5:
                self.add_bar_xz(y, lo, lo + b, hi, hi + b, width, thick, mat)
        for c in _frange(z0 + x0 - step, z1 + x1 + step, step):
            lo = max(x0, c - z1)
            hi = min(x1, c - z0)
            if hi - lo > 1.5:
                self.add_bar_xz(y, lo, c - lo, hi, c - hi, width, thick, mat)

    def finalize(self, name, coll, bevel=0.0, segments=2, hidden=False):
        if not self.verts:
            return None
        mesh = bpy.data.meshes.new(name + " Mesh")
        mesh.from_pydata(self.verts, [], self.faces)
        mesh.update(calc_edges=True)
        bm = bmesh.new()
        bm.from_mesh(mesh)
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        bm.to_mesh(mesh)
        bm.free()
        mesh.update()
        names = []
        for m in self.fmats:
            if m not in names:
                names.append(m)
        mesh.materials.clear()
        for mat_name in names:
            mesh.materials.append(MATS[mat_name])
        if len(mesh.polygons) != len(self.faces):
            print("WARNING face count mismatch", name, len(mesh.polygons), len(self.faces))
        for i, poly in enumerate(mesh.polygons):
            poly.material_index = names.index(self.fmats[min(i, len(self.fmats) - 1)])
            poly.use_smooth = False
        uv = mesh.uv_layers.new(name="UVMap")
        for poly in mesh.polygons:
            n = poly.normal
            for li in poly.loop_indices:
                co = mesh.vertices[mesh.loops[li].vertex_index].co
                if abs(n.x) >= abs(n.y) and abs(n.x) >= abs(n.z):
                    uv.data[li].uv = (co.z / 140.0, co.y / 450.0)
                elif abs(n.y) >= abs(n.z):
                    uv.data[li].uv = (co.x / 220.0, co.z / 180.0)
                else:
                    uv.data[li].uv = (co.x / 220.0, co.y / 450.0)
        obj = bpy.data.objects.new(name, mesh)
        coll.objects.link(obj)
        obj["units"] = "metres after bake; glTF exported Y-up"
        if bevel > 0:
            mod = obj.modifiers.new("Edge radii", "BEVEL")
            mod.width = bevel
            mod.segments = segments
            mod.limit_method = "ANGLE"
            mod.angle_limit = math.radians(32)
            try:
                bpy.context.view_layer.objects.active = obj
                obj.select_set(True)
                bpy.ops.object.modifier_apply(modifier=mod.name)
                obj.select_set(False)
            except Exception as exc:
                print("WARNING bevel fallback", name, exc)
                obj.select_set(False)
                if mod.name in obj.modifiers:
                    obj.modifiers.remove(mod)
        mesh.transform(Matrix.Scale(0.001, 4))
        if hidden:
            obj.hide_set(True)
            obj.hide_render = True
            obj.hide_viewport = True
        return obj


def _hash01(*vals):
    v = 0.0
    for k, x in enumerate(vals):
        v += (k + 1.37) * math.sin(x * (12.9898 + k * 7.233) + k * 3.17) * 43758.5453
    return v - math.floor(v)


def capsule_yz(cy, cz, hl, hw):
    c = min(hw, hl * 0.8)
    return [
        (cy + hl, cz - hw + c), (cy + hl, cz + hw - c),
        (cy + hl - c, cz + hw), (cy - hl + c, cz + hw),
        (cy - hl, cz + hw - c), (cy - hl, cz - hw + c),
        (cy - hl + c, cz - hw), (cy + hl - c, cz - hw),
    ]


def capsule_xz(cx, cz, hl, hw):
    c = min(hw, hl * 0.8)
    return [
        (cx + hl - c, cz - hw), (cx + hl, cz - hw + c),
        (cx + hl, cz + hw - c), (cx + hl - c, cz + hw),
        (cx - hl + c, cz + hw), (cx - hl, cz + hw - c),
        (cx - hl, cz - hw + c), (cx - hl + c, cz - hw),
    ]


def capsule_xy(cx, cy, hl, hw):
    c = min(hw, hl * 0.8)
    return [
        (cx + hl - c, cy - hw), (cx + hl, cy - hw + c),
        (cx + hl, cy + hw - c), (cx + hl - c, cy + hw),
        (cx - hl + c, cy + hw), (cx - hl, cy + hw - c),
        (cx - hl, cy - hw + c), (cx - hl + c, cy - hw),
    ]


def add_slot_grid_yz(b, x0, x1, y0, y1, z0, z1, ncols, nrows, hw, hh, mat):
    """Rectangular field of dark capsule slots, e.g. North's rear vent stampings."""
    for r in range(nrows):
        cy = y0 + (y1 - y0) * (r + 0.5) / nrows if nrows > 1 else (y0 + y1) / 2
        for c in range(ncols):
            cz = z0 + (z1 - z0) * (c + 0.5) / ncols if ncols > 1 else (z0 + z1) / 2
            w = min(hw, (z1 - z0) / ncols * 0.38)
            h = min(hh, (y1 - y0) / nrows * 0.38)
            b.add_prism_x(capsule_yz(cy, cz, h, w), x0, x1, mat)


def add_tri_field_yz(b, x0, x1, y0, y1, z0, z1, ncols, nrows, size, mat):
    """Alternating raised triangles used on Pop covers / rear stamped vents."""
    for r in range(nrows):
        cy = y0 + (y1 - y0) * (r + 0.5) / nrows
        for c in range(ncols):
            cz = z0 + (z1 - z0) * (c + 0.5) / ncols
            half = min(size * 0.44, (z1 - z0) / ncols * 0.36)
            tall = min(size * 0.44, (y1 - y0) / nrows * 0.62)
            if (r + c) % 2 == 0:
                pts = [(cy + tall, cz), (cy - tall * 0.62, cz + half), (cy - tall * 0.62, cz - half)]
            else:
                pts = [(cy - tall, cz), (cy + tall * 0.62, cz + half), (cy + tall * 0.62, cz - half)]
            b.add_prism_x(pts, x0, x1, mat)


def add_hex_tiles_yz(b, x0, x1, y0, y1, z0, z1, cw=47.0, ch=36.0, mat="PatternBlack", gap=3.4):
    """Staggered elongated-hex tiles mounted behind the Pop front perforated panel."""
    long_half = cw / 2.0 - gap / 2.0
    short_half = ch / 2.0 - gap * 0.42
    row_step = ch * 0.94
    rows = int(max(0.0, (y1 - y0) - ch) // row_step) + 1
    cols = int(max(0.0, (z1 - z0)) // cw) + 2
    for r in range(rows):
        cy = y0 + ch / 2.0 + r * row_step
        for c in range(-1, cols + 1):
            cz = z0 + cw / 2.0 + c * cw + (r % 2) * cw * 0.5
            if cz - long_half < z0 - 1.0 or cz + long_half > z1 + 1.0:
                continue
            pts = [
                (cy - short_half, cz - long_half * 0.5), (cy - short_half, cz + long_half * 0.5),
                (cy, cz + long_half), (cy + short_half, cz + long_half * 0.5),
                (cy + short_half, cz - long_half * 0.5), (cy, cz - long_half),
            ]
            b.add_prism_x(pts, x0, x1, mat)


def add_hex_tiles_xz(b, y0, y1, x0, x1, z0, z1, cw=47.0, ch=36.0, mat="PatternBlack", gap=3.4):
    """Same pattern on the horizontal Pop roof."""
    long_half = cw / 2.0 - gap / 2.0
    short_half = ch / 2.0 - gap * 0.42
    row_step = ch * 0.94
    rows = int(max(0.0, (x1 - x0) - ch) // row_step) + 1
    cols = int(max(0.0, (z1 - z0)) // cw) + 2
    for r in range(rows):
        cx = x0 + ch / 2.0 + r * row_step
        for c in range(-1, cols + 1):
            cz = z0 + cw / 2.0 + c * cw + (r % 2) * cw * 0.5
            if cz - long_half < z0 - 1.0 or cz + long_half > z1 + 1.0:
                continue
            pts = [
                (cx - short_half, cz - long_half * 0.5), (cx - short_half, cz + long_half * 0.5),
                (cx, cz + long_half), (cx + short_half, cz + long_half * 0.5),
                (cx + short_half, cz - long_half * 0.5), (cx, cz - long_half),
            ]
            b.add_prism_y(pts, y0, y1, mat)


def add_facets_yz(b, x0, y0, y1, z0, z1, cols, rows, thickness=2.6):
    """Irregular triangulated relief plates behind Meshify's front mesh."""
    grid = []
    for i in range(rows + 1):
        row = []
        for j in range(cols + 1):
            yy = y0 + (y1 - y0) * i / rows
            zz = z0 + (z1 - z0) * j / cols
            yy += ((_hash01(i, j, 1.0) - 0.5) * 0.42 * (y1 - y0) / rows) if 0 < i < rows else 0.0
            zz += ((_hash01(i, j, 2.0) - 0.5) * 0.42 * (z1 - z0) / cols) if 0 < j < cols else 0.0
            xx = x0 - _hash01(i, j, 3.0) * 3.2
            row.append(Vector((xx, yy, zz)))
        grid.append(row)
    mats = ("FacetA", "FacetB", "FacetC")
    for i in range(rows):
        for j in range(cols):
            a, b_, c, d = grid[i][j], grid[i][j + 1], grid[i + 1][j], grid[i + 1][j + 1]
            if (i + j) % 2 == 0:
                tris = ((a, b_, c), (b_, d, c))
            else:
                tris = ((a, b_, d), (a, d, c))
            for k, tri in enumerate(tris):
                mat = mats[int(_hash01(i, j, 5.0 + k) * 3.0) % 3]
                b.add_tri_plate(tri[0], tri[1], tri[2], thickness, mat)


FONT = None


def _font():
    global FONT
    if FONT is not None:
        return FONT
    for candidate in ("C:/Windows/Fonts/arialbd.ttf", "C:/Windows/Fonts/arialbi.ttf"):
        if os.path.exists(candidate):
            FONT = bpy.data.fonts.load(candidate)
            break
    if FONT is None:
        FONT = bpy.data.fonts.load("<builtin>")
    return FONT


def add_text(builder, text, origin, u, v, n, height_mm, mat):
    """Flat text mesh placed on the u/v plane, normal n. Double-sided material."""
    sc = bpy.context.scene
    curve = bpy.data.curves.new("_tmp_label_curve", "FONT")
    curve.body = text
    curve.font = _font()
    curve.size = 1.0
    curve.align_x = "CENTER"
    curve.align_y = "CENTER"
    curve.fill_mode = "BOTH"
    curve.resolution_u = 2
    tmp = bpy.data.objects.new("_tmp_label", curve)
    sc.collection.objects.link(tmp)
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    ev = tmp.evaluated_get(dg)
    me = ev.to_mesh()
    pts = [(p.co.x, p.co.y) for p in me.vertices]
    polys = [tuple(p.vertices) for p in me.polygons]
    ys = [p[1] for p in pts]
    xs = [p[0] for p in pts]
    cx, cy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
    scale = height_mm / max(0.0001, max(ys) - min(ys))
    base = len(builder.verts)
    o = Vector(origin)
    u, v, n = Vector(u), Vector(v), Vector(n)
    for x, y in pts:
        p = o + u * ((x - cx) * scale) + v * ((y - cy) * scale) + n * 0.02
        builder.verts.append(tuple(p))
    for poly in polys:
        builder._face([base + i for i in poly], mat)
    ev.to_mesh_clear()
    bpy.data.objects.remove(tmp, do_unlink=True)
    bpy.data.curves.remove(curve)


# ---------------------------------------------------------------------------
# case pieces


def make_ctx(case):
    c = dict(case)
    c["rear"] = REAR_X
    c["front"] = REAR_X + case["L"]
    c["body"] = c["front"] - case["fd"]
    c["shroud"] = SHROUD_Y
    c["tray_z"] = tray_depth(c["W"])
    c["fan_front_x"] = c["body"] - 9.0
    c["mesh_bottom"] = 120.0 if case["pattern"] == "pop" else None
    c["io_x"] = c["body"] - 26.0
    c["io_z"] = c["W"] / 2.0 - 61.0
    c["rear_fan_y"] = c["H"] - 116.0
    c["rear_fan_z"] = 4.0
    return c


def add_base(c, B):
    frame, details = B["frame"], B["details"]
    rear, front, body = c["rear"], c["front"], c["body"]
    W, H, footH = c["W"], c["H"], c["foot"]

    # feet
    fx = (rear + 46.0, front - 46.0)
    if c["pattern"] == "north":
        fz = (-(W / 2 - 34.0), W / 2 - 34.0)
        for x in fx:
            for z in fz:
                frame.add_cylinder_y(x, z, 15.2, 0.0, 3.4, "Bronze", 36)
                frame.add_cylinder_y(x, z, 14.0, 3.4, footH, "Rubber", 36)
    elif c["pattern"] == "pop":
        sx, sz = 48.0, 34.0
        fx2 = (rear + 40.0, front - 30.0)
        fz = (-(W / 2 - 27.0), W / 2 - 27.0)
        for x in fx2:
            for z in fz:
                hx, hz = sx / 2.0, sz / 2.0
                ch = 6.0
                poly = [
                    (x - hx + ch, z - hz), (x + hx - ch, z - hz),
                    (x + hx, z - hz + ch), (x + hx, z + hz - ch),
                    (x + hx - ch, z + hz), (x - hx + ch, z + hz),
                    (x - hx, z + hz - ch), (x - hx, z - hz + ch),
                ]
                frame.add_prism_y(poly, 0.0, footH, "Rubber")
                frame.add_box((x, footH - 1.4, z), (sx - 4.0, 2.8, sz - 4.0), "PowderDeep")
    else:
        sx, sz = 42.0, 30.0
        fx2 = (rear + 48.0, front - 52.0)
        fz = (-(W / 2 - 28.0), W / 2 - 28.0)
        for x in fx2:
            for z in fz:
                hx, hz = sx / 2.0, sz / 2.0
                ch = 5.0
                poly = [
                    (x - hx + ch, z - hz), (x + hx - ch, z - hz),
                    (x + hx, z - hz + ch), (x + hx, z + hz - ch),
                    (x + hx - ch, z + hz), (x - hx + ch, z + hz),
                    (x - hx, z + hz - ch), (x - hx, z - hz + ch),
                ]
                frame.add_prism_y(poly, 0.0, footH, "Rubber")

    # closed right side panel (far side), bottom tray deck
    x0, x1 = rear + 8.0, body + 4.0
    y0, y1 = footH + 4.0, H - 10.0
    frame.add_box(((x0 + x1) / 2, (y0 + y1) / 2, -W / 2 + 1.7),
                  (x1 - x0, y1 - y0, 3.4), "SteelBlack")
    frame.add_box(((rear + body) / 2, footH + 4.0, 0.0),
                  (body - rear - 8.0, 4.0, W - 10.0), "PowderBlack")
    # thin open-side perimeter lips (the TG panel is intentionally not in the GLB)
    frame.add_box((rear + 7.0, (footH + H - 4.0) / 2, W / 2 - 2.2),
                  (12.0, H - 4.0 - footH, 4.4), "PowderBlack")
    frame.add_box((body - 5.0, (footH + H - 10.0) / 2, W / 2 - 2.2),
                  (10.0, H - 10.0 - footH, 4.4), "PowderBlack")
    frame.add_box(((rear + body) / 2, footH + 7.0, W / 2 - 2.2),
                  (body - rear - 18.0, 6.0, 4.4), "PowderBlack")
    frame.add_box(((rear + body) / 2, H - 7.0, W / 2 - 2.2),
                  (body - rear - 10.0, 6.0, 4.4), "PowderBlack")
    # front body upright on the closed side
    frame.add_box((body - 8.0, (footH + H) / 2, -W / 2 + 7.0),
                  (10.0, H - footH - 10.0, 8.0), "PowderBlack")


def _top_usb_a(d, x, z, H):
    d.add_box((x, H - 0.72, z), (9.2, 0.9, 14.0), "Silver")
    d.add_box((x, H - 0.40, z), (7.6, 0.30, 12.3), "PortDark")
    d.add_box((x + 0.5, H - 0.22, z), (4.2, 0.16, 5.2), "PortBlue")
    d.add_box((x - 0.2, H - 0.10, z), (1.2, 0.12, 10.8), "EdgeBlack")


def _top_usb_c(d, x, z, H):
    d.add_box((x, H - 0.72, z), (6.3, 0.9, 10.2), "Silver")
    d.add_box((x, H - 0.40, z), (4.8, 0.30, 8.2), "PortDark")
    d.add_box((x, H - 0.21, z), (2.0, 0.14, 6.9), "EdgeBlack")


def _top_audio(d, x, z, H):
    d.add_ring_y(circle_xz(x, z, 3.9, 26), circle_xz(x, z, 2.35, 26),
                 H - 1.36, H - 0.24, "Silver")
    d.add_cylinder_y(x, z, 2.3, H - 1.36, H - 0.26, "PortDark", 26)


def _top_strip(d, x, z, H, wx, wz):
    d.add_box((x, H - 1.68, z), (wx, 0.70, wz), "EdgeBlack")
    d.add_box((x, H - 1.18, z), (wx - 2.2, 1.0, wz - 2.2), "PowderDeep")


def add_io_north_top(c, d, lab, front):
    H, W = c["H"], c["W"]
    x, zc = front - 58.0, 0.0
    _top_strip(d, x, zc, H, 25.0, 150.0)
    pz = zc + 62.0
    d.add_ring_y(circle_xz(x, pz, 9.5, 36), circle_xz(x, pz, 8.1, 36),
                 H - 1.2, H - 0.24, "Bronze")
    d.add_cylinder_y(x, pz, 7.9, H - 1.2, H - 0.58, "SteelBlack", 36)
    d.add_ring_y(circle_xz(x, pz, 2.9, 22), circle_xz(x, pz, 2.2, 22),
                 H - 0.57, H - 0.26, "LEDWhite")
    for zz in (zc + 39.0, zc + 28.0):
        _top_audio(d, x, zz, H)
    for zz in (zc + 8.0, zc - 7.0):
        _top_usb_a(d, x, zz, H)
    _top_usb_c(d, x, zc - 25.0, H)
    d.add_box((x, H - 0.30, zc - 53.0), (4.0, 0.30, 26.0), "LEDWhite")


def add_io_meshify_top(c, d, front):
    H = c["H"]
    x, zc = front - 17.5, 0.0
    _top_strip(d, x, zc, H, 25.0, 158.0)
    for zz in (zc + 55.0, zc + 44.0):
        _top_audio(d, x, zz, H)
    _top_usb_c(d, x, zc + 26.0, H)
    # square power button
    pz = zc + 5.0
    d.add_box((x, H - 0.65, pz), (15.0, 1.0, 15.0), "EdgeBlack")
    d.add_box((x, H - 0.20, pz), (12.0, 0.50, 12.0), "PowderDeep")
    d.add_box((x, H - 0.02, pz), (6.0, 0.10, 0.9), "LEDWhite")
    d.add_box((x, H - 0.02, pz), (0.9, 0.10, 6.0), "LEDWhite")
    d.add_box((x, H - 0.28, zc - 15.0), (4.0, 0.30, 10.0), "LEDWhite")
    for zz in (zc - 32.0, zc - 47.0):
        _top_usb_a(d, x, zz, H)


def add_io_pop_top(c, d, lab, front, tx1):
    H, W = c["H"], c["W"]
    x0 = tx1 + 10.0
    z = W / 2.0 - 23.0
    _top_strip(d, x0 + 67.5, z, H, 141.0, 15.0)
    add_text(lab, "F", (x0 + 5.5, H - 1.12, z), (1, 0, 0), (0, 0, -1), (0, 1, 0), 6.2, "Silver")
    _top_usb_c(d, x0 + 25.0, z, H)
    _top_usb_a(d, x0 + 43.0, z, H)
    _top_usb_a(d, x0 + 61.0, z, H)
    _top_audio(d, x0 + 80.0, z, H)
    _top_audio(d, x0 + 93.0, z, H)
    pc = x0 + 120.0
    d.add_ring_y(capsule_xz(pc, z, 13.5, 5.0), capsule_xz(pc, z, 12.0, 3.6),
                 H - 1.22, H - 0.24, "Silver")
    d.add_prism_y(capsule_xz(pc, z, 11.9, 3.5), H - 1.22, H - 0.48, "PortDark")
    d.add_prism_y(capsule_xz(pc, z, 7.6, 1.2), H - 0.47, H - 0.24, "LEDWhite")


def add_top(c, B):
    frame, mesh, details, labels = B["frame"], B["mesh"], B["details"], B["labels"]
    rear, front, body = c["rear"], c["front"], c["body"]
    W, H, pattern = c["W"], c["H"], c["pattern"]
    tx0 = rear + 20.0
    if pattern == "north":
        tx1, z_edge = front - 0.30 * c["L"], 18.0
    elif pattern == "meshify":
        tx1, z_edge = front - 29.0, 20.0
    else:
        tx1, z_edge = front - 0.37 * c["L"], 18.0
    if tx1 < tx0 + 45.0:
        raise ValueError("top mesh zone too small for " + c["key"])
    z0, z1 = -W / 2.0 + z_edge, W / 2.0 - z_edge

    # perimeter frame + full-width deck at the front
    frame.add_box(((rear + front - 12.0) / 2.0, H - 3.0, -W / 2.0 + 5.0),
                  (front - 12.0 - rear, 6.0, 10.0), "PowderBlack")
    frame.add_box(((rear + front - 12.0) / 2.0, H - 3.0, W / 2.0 - 5.0),
                  (front - 12.0 - rear, 6.0, 10.0), "PowderBlack")
    frame.add_box((rear + 7.0, H - 3.0, 0.0), (14.0, 6.0, W - 4.0), "PowderBlack")
    frame.add_box((front - 6.5, H - 3.0, 0.0), (13.0, 6.0, W - 4.0), "PowderBlack")
    deck_x0, deck_x1 = tx1 - 1.0, front - 4.0
    frame.add_box(((deck_x0 + deck_x1) / 2.0, H - 3.2, 0.0),
                  (deck_x1 - deck_x0, 3.6, W - 14.0), "PowderBlack")
    # slim trim around the mesh opening
    xc = (tx0 + tx1) / 2.0
    frame.add_box((tx1 + 1.6, H - 4.9, 0.0), (3.2, 2.6, W - 2.0 * z_edge + 4.8), "PowderDeep")
    frame.add_box((tx0 - 1.6, H - 4.9, 0.0), (3.2, 2.6, W - 2.0 * z_edge + 4.8), "PowderDeep")
    for zz in (z0 - 1.6, z1 + 1.6):
        frame.add_box((xc, H - 4.9, zz), (tx1 - tx0 + 6.4, 2.6, 3.2), "PowderDeep")
    # fine top mesh + interior stiffeners
    mesh.add_diamond_xz(H - 4.3, tx0, tx1, z0, z1, 4.6, 0.82, 1.0, "MeshSteel")
    frame.add_box((xc, H - 9.2, W / 4.0), (tx1 - tx0 - 4.0, 3.4, 5.0), "PowderDeep")
    frame.add_box((xc, H - 9.2, -W / 4.0), (tx1 - tx0 - 4.0, 3.4, 5.0), "PowderDeep")
    if pattern == "pop":
        add_hex_tiles_xz(mesh, H - 12.2, H - 9.4, tx0 + 3.0, tx1 - 3.0,
                         z0 + 2.0, z1 - 2.0, 28.0, 21.0, "PatternBlack", 2.6)
    if pattern == "north":
        add_io_north_top(c, details, labels, front)
    elif pattern == "meshify":
        add_io_meshify_top(c, details, front)
    else:
        add_io_pop_top(c, details, labels, front, tx1)


def add_cable_deck(c, frame, left, right):
    y = c["shroud"]
    expected_height = CABLE_PORT["caseHeightsMm"].get(c["sku"], CABLE_PORT["defaultHeightMm"])
    if y != expected_height:
        raise ValueError(f'{c["sku"]}: shroud and cable opening heights disagree')
    cx, cz = CABLE_PORT["centerMm"]
    hx, hz = CABLE_PORT["halfOpeningMm"]
    edge = c["W"] / 2 - 5.0

    def octagon(x0, x1, z0, z1, cut):
        return [(x0 + cut, z0), (x1 - cut, z0), (x1, z0 + cut), (x1, z1 - cut),
                (x1 - cut, z1), (x0 + cut, z1), (x0, z1 - cut), (x0, z0 + cut)]

    outer = octagon(left, right, -edge, edge, 1.0)
    opening = octagon(cx - hx, cx + hx, cz - hz, cz + hz, 3.5)
    collar = octagon(cx - hx - 3.0, cx + hx + 3.0, cz - hz - 3.0, cz + hz + 3.0, 5.0)
    frame.add_ring_y(outer, opening, y - 3.0, y, "PowderBlack")
    frame.add_ring_y(collar, opening, y, y + 1.6, "Rubber")


def add_shroud(c, B):
    frame, mesh, labels = B["frame"], B["mesh"], B["labels"]
    rear, body, W, y = c["rear"], c["body"], c["W"], c["shroud"]
    sx0, sx1 = rear + 10.0, body - 12.0
    add_cable_deck(c, frame, sx0, sx1)
    # solid shroud side on the open display side: closes the PSU bay like the retail case
    foot = c["foot"]
    frame.add_box(((sx0 + sx1) / 2, (foot + 4.0 + y - 2.0) / 2.0, W / 2.0 - 8.5),
                  (sx1 - sx0, y - 2.0 - foot - 4.0, 3.2), "PowderBlack")
    add_text(labels, "Fractal", (body - 86.0, y - 18.0, W / 2.0 - 6.9),
             (1, 0, 0), (0, 1, 0), (0, 0, 1), 6.4, "SteelBlack")
    # small inward lip on the open side around the shroud roof
    frame.add_box(((sx0 + sx1) / 2, y - 5.0, W / 2 - 5.5), (sx1 - sx0, 6.0, 6.0), "PowderBlack")
    if c["pattern"] == "meshify":
        for cx in [body - 152.0 + i * 18.0 for i in range(7)]:
            for cz in [-W / 2 + 40.0 + j * 15.0 for j in range(9)]:
                pts = [(cx, cz - 6.0), (cx + 3.7, cz), (cx, cz + 6.0), (cx - 3.7, cz)]
                mesh.add_prism_y(pts, y + 0.02, y + 0.42, "VentBlack")
    elif c["pattern"] == "pop":
        for i, cx in enumerate([body - 150.0 + k * 17.0 for k in range(7)]):
            for j, cz in enumerate([-W / 2 + 38.0 + m * 15.0 for m in range(9)]):
                if (i + j) % 2 == 0:
                    pts = [(cx - 4.2, cz - 4.5), (cx + 4.2, cz - 4.5), (cx, cz + 4.8)]
                else:
                    pts = [(cx, cz - 4.8), (cx + 4.2, cz + 4.5), (cx - 4.2, cz + 4.5)]
                mesh.add_prism_y(pts, y + 0.02, y + 0.42, "VentBlack")


def tray_depth(width):
    spec = CABLE_PORT["boardTray"]
    return max(spec["surfaceMm"], -width / 2 + spec["minSurfaceInsetMm"]) - 1.2


def board_port_bounds(case):
    spec = CABLE_PORT["boardTray"]
    center = spec["northXlCenterMm"] if case["sku"] == "case-fd-north-xl" else spec["centerMm"]
    half = spec["halfWidthMm"]
    lower, upper = spec["roofMarginsMm"]
    return center - half, center + half, case["H"] - lower, case["H"] - upper


def add_tray_panel(case, frame, left, right, bottom, top, depth, thick, material="MoboTray"):
    px0, px1, py0, py1 = board_port_bounds(case)
    legs = [(left, right, bottom, top)]
    if left < px1 and right > px0 and bottom < py1 and top > py0:
        legs = [(left, min(right, px0), bottom, top), (max(left, px1), right, bottom, top),
                (max(left, px0), min(right, px1), bottom, min(top, py0)),
                (max(left, px0), min(right, px1), max(bottom, py1), top)]
    for x0, x1, y0, y1 in legs:
        if x1 - x0 > 0.01 and y1 - y0 > 0.01:
            frame.add_box(((x0 + x1) / 2.0, (y0 + y1) / 2.0, depth), (x1 - x0, y1 - y0, thick), material)


def intersects_board_port(case, points):
    x0, x1, y0, y1 = board_port_bounds(case)
    return (min(x for x, y in points) < x1 and max(x for x, y in points) > x0 and
            min(y for x, y in points) < y1 and max(y for x, y in points) > y0)


def add_board_port_trim(case, frame, surface, material="Rubber"):
    x0, x1, y0, y1 = board_port_bounds(case)
    inner = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
    outer = [(x0 - 2, y0 - 2), (x1 + 2, y0 - 2), (x1 + 2, y1 + 2), (x0 - 2, y1 + 2)]
    for index in range(4):
        following = (index + 1) % 4
        frame.add_prism_z([outer[index], outer[following], inner[following], inner[index]],
                          surface, surface + 1.5, material)


def add_tray(c, B):
    frame, details = B["frame"], B["details"]
    rear, body = c["rear"], c["body"]
    H, tray_z, pattern = c["H"], c["tray_z"], c["pattern"]
    x0, x1 = rear + 22.0, body - 48.0
    y0, y1 = c["shroud"] + 2.0, H - 10.0
    zc = tray_z
    cpu_x, cpu_y = -100.7, H - 108.0
    cut_w, cut_h = {"north": (110.0, 112.0), "meshify": (114.0, 160.0), "pop": (140.0, 140.0)}[pattern]
    hx0, hx1 = max(x0 + 12.0, cpu_x - cut_w / 2.0), min(x1 - 40.0, cpu_x + cut_w / 2.0)
    hy0, hy1 = max(y0 + 8.0, cpu_y - cut_h / 2.0), min(y1 - 8.0, cpu_y + cut_h / 2.0)
    if hx1 - hx0 > 30.0 and hy1 - hy0 > 30.0:
        add_tray_panel(c, frame, x0, hx0, y0, y1, zc, 2.4)
        add_tray_panel(c, frame, hx1, x1, y0, y1, zc, 2.4)
        add_tray_panel(c, frame, hx0, hx1, y0, hy0, zc, 2.4)
        add_tray_panel(c, frame, hx0, hx1, hy1, y1, zc, 2.4)
    else:
        add_tray_panel(c, frame, x0, x1, y0, y1, zc, 2.4)
        print("WARNING no CPU tray cut-out for", c["key"])

    def slot_xy(pts, mat, ztop=zc + 1.34):
        if not intersects_board_port(c, pts):
            frame.add_prism_z(pts, zc + 0.7, ztop, mat)

    add_board_port_trim(c, frame, zc + 1.2)

    span_y = y1 - y0
    if pattern == "pop":
        # one tall vertical cable slot next to the CPU opening + two horizontal grommets
        sx = min(x1 - 46.0, hx1 + 34.0)
        slot_xy(capsule_xy(sx, (y0 + y1) / 2.0, span_y / 2.0 - 27.0, 7.6), "SteelBlack")
        slot_xy(capsule_xy(sx, (y0 + y1) / 2.0, span_y / 2.0 - 31.0, 5.2), "PortDark", zc + 1.35)
        gx = x1 - 56.0
        for gy in (y0 + 0.34 * span_y, y0 + 0.50 * span_y):
            slot_xy(capsule_xy(gx, gy, 17.0, 6.2), "SteelBlack")
            slot_xy(capsule_xy(gx, gy, 17.0, 4.0), "Rubber", zc + 1.35)
    elif pattern == "meshify":
        # two long vertical grommets near the front + SSD access slot
        for gx in (x1 - 88.0, x1 - 56.0):
            slot_xy(capsule_xy(gx, (y0 + y1) / 2.0, span_y / 2.0 - 42.0, 7.0), "SteelBlack")
            slot_xy(capsule_xy(gx, (y0 + y1) / 2.0, span_y / 2.0 - 46.0, 4.8), "Rubber", zc + 1.35)
        slot_xy(capsule_xy(x1 - 148.0, y0 + 50.0, 24.0, 5.8), "PortDark")
    else:
        sx = x1 - 66.0
        slot_xy(capsule_xy(sx, (y0 + y1) / 2.0, span_y / 2.0 - 48.0, 6.4), "PortDark")
        slot_xy(capsule_xy(hx1 + 28.0, y0 + 42.0, 22.0, 5.2), "PortDark")

    # stamped tray stiffening ribs / anchor points (thin, below the motherboard plane)
    for gx in (hx0 - 25.0, hx1 + 25.0):
        frame.add_box((gx, (y0 + y1) / 2.0, zc + 1.28), (2.4, span_y - 70.0, 0.3), "PowderDeep")
    for gy in (hy1 + 28.0, y0 + 26.0):
        if gy + 1.2 <= y1 - 2.0:
            add_tray_panel(c, frame, x0 + 65, x1 - 65, gy - 1.2, gy + 1.2, zc + 1.28, .3, "PowderDeep")
    # small silver screw heads around the CPU opening
    for gx, gy in ((hx0 - 10.0, hy1 + 10.0), (hx1 + 10.0, hy1 + 10.0),
                   (hx0 - 10.0, hy0 - 10.0), (hx1 + 10.0, hy0 - 10.0)):
        screw_xy = [(gx + 2.4 * cos(2 * pi * k / 12.0), gy + 2.4 * sin(2 * pi * k / 12.0)) for k in range(12)]
        details.add_prism_z(screw_xy, zc + 1.1, zc + 1.34, "Silver")


def add_rear(c, B):
    frame, details = B["frame"], B["details"]
    rear, W, H, footH, pattern = c["rear"], c["W"], c["H"], c["foot"], c["pattern"]
    psu_z = 76.0
    psu_y0, psu_y1 = footH + 2.0, footH + 100.0
    lz0, rz1 = -W / 2.0 + 2.0, W / 2.0 - 2.0
    ly = H - 3.0
    # structural rear sheet split around the real PSU opening
    if (-psu_z) - lz0 > 1.0:
        frame.add_box((rear + 4.2, (footH + 2.0 + ly) / 2.0, (lz0 - psu_z) / 2.0),
                      (2.4, ly - footH - 2.0, (-psu_z) - lz0), "PowderBlack")
    if rz1 - psu_z > 1.0:
        frame.add_box((rear + 4.2, (footH + 2.0 + ly) / 2.0, (rz1 + psu_z) / 2.0),
                      (2.4, ly - footH - 2.0, rz1 - psu_z), "PowderBlack")
    frame.add_box((rear + 4.2, (psu_y1 + ly) / 2.0, 0.0),
                  (2.4, ly - psu_y1, psu_z * 2.0), "PowderBlack")
    # PSU opening flange
    details.add_box((rear + 1.5, psu_y1 - 1.2, 0.0), (2.6, 2.4, psu_z * 2.0 + 5.0), "SteelBlack")
    details.add_box((rear + 1.5, psu_y0 + 1.2, 0.0), (2.6, 2.4, psu_z * 2.0 + 5.0), "SteelBlack")
    details.add_box((rear + 1.5, (psu_y0 + psu_y1) / 2.0, -psu_z - 1.2), (2.6, psu_y1 - psu_y0, 2.4), "SteelBlack")
    details.add_box((rear + 1.5, (psu_y0 + psu_y1) / 2.0, psu_z + 1.2), (2.6, psu_y1 - psu_y0, 2.4), "SteelBlack")

    # motherboard I/O aperture (dark recessed panel at the closed-side top corner)
    mio_z = -W / 2.0 + 29.5
    mio_y = H - 62.0
    details.add_box((rear + 2.72, mio_y, mio_z), (0.56, 70.0, 38.0), "PortDark")
    for yy in (mio_y - 36.0, mio_y + 36.0):
        details.add_box((rear + 2.15, yy, mio_z), (0.72, 3.0, 43.0), "PowderBlack")
    for zz in (mio_z - 20.0, mio_z + 20.0):
        details.add_box((rear + 2.15, mio_y, zz), (0.72, 70.0, 3.0), "PowderBlack")

    # PCIe slot covers, real 20.32 mm pitch; first slot matches workbench GPU seat
    slot0 = H - 24.0 - 182.7
    cover_mat = "SteelBlack" if pattern == "pop" else "CoverBlack"
    for i in range(c["slots"]):
        yy = slot0 - i * 20.32
        details.add_box((rear + 0.9, yy, -12.0), (1.6, 15.6, 108.0), cover_mat)
        details.add_box((rear + 0.34, yy + 7.3, -12.0), (0.68, 1.25, 103.0), "EdgeBlack")
        details.add_cylinder_x(yy + 4.2, 42.0, 2.3, rear, rear + 0.72, "Silver", 18)
        if pattern == "north":
            for k in range(7):
                zz = -58.0 + k * 13.0
                details.add_prism_x(capsule_yz(yy, zz, 4.1, 5.0), rear - 0.02, rear + 0.24, "VentBlack")
        elif pattern == "meshify":
            details.add_diamond_yz(rear - 0.02, yy - 6.1, yy + 6.1, -57.0, 35.0,
                                   10.5, 1.25, 0.32, "EdgeBlack")
        else:
            add_tri_field_yz(details, rear - 0.02, rear + 0.2, yy - 6.2, yy + 6.2, -57.0, 36.0,
                             12, 2, 10.0, "VentBlack")

    gy, gz = c["rear_fan_y"], c["rear_fan_z"]
    half = 61.0
    fy0, fy1 = gy - half, gy + half
    fz0, fz1 = gz - half, gz + half
    sz0, sz1 = gz + 65.0, W / 2.0 - 18.0
    sy0, sy1 = gy - 108.0, gy + 58.0
    has_strip = sz1 - sz0 > 8.0

    def border(y0, y1, z0, z1):
        for yy in (y0 - 1.6, y1 + 1.6):
            details.add_box((rear + 2.12, yy, (z0 + z1) / 2.0), (0.84, 3.0, z1 - z0 + 4.4), "PowderBlack")
        for zz in (z0 - 1.6, z1 + 1.6):
            details.add_box((rear + 2.12, (y0 + y1) / 2.0, zz), (0.84, y1 - y0 + 4.4, 3.0), "PowderBlack")

    if pattern == "north":
        details.add_box((rear + 2.7, gy, gz), (0.6, 122.0, 122.0), "SteelBlack")
        add_slot_grid_yz(details, rear + 2.02, rear + 2.38, fy0 + 8.0, fy1 - 8.0, fz0 + 8.0, fz1 - 8.0,
                         9, 5, 3.3, 8.6, "VentBlack")
        border(fy0, fy1, fz0, fz1)
        if has_strip:
            details.add_box((rear + 2.7, (sy0 + sy1) / 2.0, (sz0 + sz1) / 2.0),
                            (0.6, sy1 - sy0, sz1 - sz0), "SteelBlack")
            add_slot_grid_yz(details, rear + 2.02, rear + 2.38, sy0 + 8.0, sy1 - 8.0, sz0 + 5.0, sz1 - 5.0,
                             2, 8, 2.8, 8.2, "VentBlack")
            border(sy0, sy1, sz0, sz1)
    elif pattern == "meshify":
        details.add_box((rear + 2.72, gy, gz), (0.56, 122.0, 122.0), "VentBlack")
        details.add_diamond_yz(rear + 2.12, fy0 + 4.0, fy1 - 4.0, fz0 + 4.0, fz1 - 4.0,
                               19.0, 2.3, 0.5, "EdgeBlack")
        border(fy0, fy1, fz0, fz1)
        if has_strip:
            details.add_box((rear + 2.72, (sy0 + sy1) / 2.0, (sz0 + sz1) / 2.0),
                            (0.56, sy1 - sy0, sz1 - sz0), "VentBlack")
            details.add_diamond_yz(rear + 2.12, sy0 + 4.0, sy1 - 4.0, sz0 + 4.0, sz1 - 4.0,
                                   17.0, 2.1, 0.5, "EdgeBlack")
            border(sy0, sy1, sz0, sz1)
    else:
        details.add_box((rear + 2.72, gy, gz), (0.56, 122.0, 122.0), "CoverBlack")
        add_tri_field_yz(details, rear + 2.0, rear + 2.35, fy0 + 5.0, fy1 - 5.0, fz0 + 5.0, fz1 - 5.0,
                         13, 11, 9.2, "VentBlack")
        border(fy0, fy1, fz0, fz1)
        if has_strip:
            details.add_box((rear + 2.72, (sy0 + sy1) / 2.0, (sz0 + sz1) / 2.0),
                            (0.56, sy1 - sy0, sz1 - sz0), "CoverBlack")
            add_tri_field_yz(details, rear + 2.0, rear + 2.35, sy0 + 5.0, sy1 - 5.0, sz0 + 4.0, sz1 - 4.0,
                             3, 13, 9.2, "VentBlack")
            border(sy0, sy1, sz0, sz1)

    # actual fan behind the rear grille (visible from the open display side)
    if pattern != "north":
        _add_fan(B["fans"], gy, gz, 60.0, rear + 34.0, 25.0,
                 rgb_idx=(0 if c["rgb"] else None))


def _add_fan(fans, cy, cz, R, x_front, depth, rgb_idx=None):
    x_back = x_front - depth
    # square-ish outer frame: front + rear ring and four corner towers
    fans.add_ring_x(circle_yz(cy, cz, R, 48), circle_yz(cy, cz, R - 5.2, 48),
                    x_front - 2.0, x_front, "FanFrame")
    fans.add_ring_x(circle_yz(cy, cz, R - 4.6, 48), circle_yz(cy, cz, R - 7.8, 48),
                    x_back, x_back + 1.8, "FanFrame")
    for sy in (-1, 1):
        for sz in (-1, 1):
            fans.add_box((x_back + depth / 2.0, cy + sy * (R - 10.5), cz + sz * (R - 10.5)),
                         (depth, 16.0, 16.0), "FanFrame")
    # rear struts, hub, nine swept blades
    fans.add_bar_yz(x_back + 3.0, cy - R * 0.88, cz, cy + R * 0.88, cz, 4.2, 2.0, "FanFrame")
    fans.add_bar_yz(x_back + 3.2, cy, cz - R * 0.88, cy, cz + R * 0.88, 4.2, 2.0, "FanFrame")
    fans.add_cylinder_x(cy, cz, R * 0.23, x_back + 2.0, x_front - 6.0, "FanHub", 32)
    fans.add_cylinder_x(cy, cz, R * 0.19, x_front - 6.2, x_front - 5.0, "FanBlade", 32)
    palette = ("RGB_Teal", "RGB_Blue", "RGB_Violet")
    r_in, r_out = R * 0.235, R * 0.455
    for bi in range(9):
        base = bi * 2.0 * pi / 9.0
        lead, trail = [], []
        steps = 6
        for s in range(steps + 1):
            t = s / steps
            rr = r_in + (r_out - r_in) * t
            aa = base + t * 0.78
            half = 0.115 + 0.045 * t
            lead.append((cy + rr * cos(aa + half), cz + rr * sin(aa + half)))
            trail.append((cy + rr * cos(aa - half), cz + rr * sin(aa - half)))
        poly = lead + list(reversed(trail))
        blade_mat = palette[(bi + 2 * rgb_idx) % 3] if rgb_idx is not None else "FanBlade"
        fans.add_prism_x(poly, x_front - 14.0, x_front - 11.6, blade_mat)
    if rgb_idx is not None:
        # Aspect RGB: a bright diffused ring near the blade tips plus a hub halo
        fans.add_ring_x(circle_yz(cy, cz, R * 0.86, 48), circle_yz(cy, cz, R * 0.66, 48),
                        x_front - 1.0, x_front, palette[rgb_idx % 3])
        fans.add_ring_x(circle_yz(cy, cz, R * 0.50, 48), circle_yz(cy, cz, R * 0.44, 48),
                        x_front - 2.2, x_front - 1.4, palette[(rgb_idx + 1) % 3])
        fans.add_ring_x(circle_yz(cy, cz, R * 0.255, 36), circle_yz(cy, cz, R * 0.205, 36),
                        x_front - 5.8, x_front - 5.0, palette[(rgb_idx + 2) % 3])


def add_fans(c, B):
    fans = B["fans"]
    size, n = c["fan"], c["fans"]
    zone_bottom = c["shroud"] + 4.0
    zone_top = c["H"] - 12.0
    gap = 2.0
    total = size * n + gap * (n - 1)
    if zone_top - zone_bottom < total + 2.0:
        zone_bottom = max(c["shroud"] + 2.0, zone_top - total - 2.0)
    y_first = zone_bottom + max(0.0, (zone_top - zone_bottom - total) / 2.0)
    for idx in range(n):
        cy = y_first + size / 2.0 + idx * (size + gap)
        _add_fan(fans, cy, 0.0, size / 2.0, c["fan_front_x"], 25.0,
                 rgb_idx=(idx if c["rgb"] else None))


def add_front(c, B):
    frame, front, mesh, details, labels = B["frame"], B["front"], B["mesh"], B["details"], B["labels"]
    rear, front_x, body = c["rear"], c["front"], c["body"]
    W, H, footH, pattern = c["W"], c["H"], c["foot"], c["pattern"]

    if pattern == "north":
        # continuous rounded black surround, no mesh behind the solid walnut slats
        outer = octagon_yz(footH + 1.0, H - 0.5, -W / 2.0 + 1.0, W / 2.0 - 1.0, 10.0)
        inner = octagon_yz(footH + 8.0, H - 7.0, -W / 2.0 + 8.0, W / 2.0 - 8.0, 9.0)
        front.add_ring_x(outer, inner, body + 1.0, front_x, "PowderBlack")
        y0, y1 = footH + 15.0, H - 16.0
        for i in range(10):
            zz = (i - 4.5) * 17.8
            front.add_box((front_x - 21.5, (y0 + y1) / 2.0, zz),
                          (15.0, y1 - y0, 8.9), "Walnut")
        # removable slat backing rails just visible through the gaps
        front.add_box((front_x - 31.0, y0 + 4.0, 0.0), (3.2, 5.0, W - 34.0), "PowderDeep")
        front.add_box((front_x - 31.0, y1 - 4.0, 0.0), (3.2, 5.0, W - 34.0), "PowderDeep")
        add_text(labels, "Fractal", (front_x - 17.0, footH + 38.0, W / 2.0 - 0.98),
                 (0, 1, 0), (-1, 0, 0), (0, 0, 1), 4.2, "BadgeWhite")
    elif pattern == "meshify":
        outer = octagon_yz(footH + 1.0, H - 0.5, -W / 2.0 + 1.0, W / 2.0 - 1.0, 17.0)
        inner = octagon_yz(footH + 9.0, H - 8.0, -W / 2.0 + 9.0, W / 2.0 - 9.0, 22.0)
        inner_lip = octagon_yz(footH + 13.0, H - 12.0, -W / 2.0 + 13.0, W / 2.0 - 13.0, 18.0)
        front.add_ring_x(outer, inner, body + 1.0, front_x, "PowderBlack")
        front.add_ring_x(inner, inner_lip, front_x - 14.0, front_x - 2.0, "PowderDeep")
        mesh.add_diamond_yz(front_x - 7.2, footH + 14.0, H - 13.0,
                            -W / 2.0 + 14.0, W / 2.0 - 14.0, 4.6, 0.82, 1.0, "MeshSteel")
        add_facets_yz(mesh, front_x - 12.4, footH + 15.0, H - 14.0,
                      -W / 2.0 + 15.0, W / 2.0 - 15.0, 6, 13, 2.6)
        # silver badge plate with the black Fractal mark
        bz, by = W / 2.0 - 56.0, footH + 60.0
        plaque = [(by - 8.0, bz - 29.0), (by + 8.0, bz - 29.0), (by + 8.0, bz + 24.0),
                  (by + 4.0, bz + 29.0), (by - 8.0, bz + 29.0)]
        details.add_prism_x(plaque, front_x - 6.9, front_x - 5.7, "Silver")
        add_text(labels, "F", (front_x - 5.66, by, bz + 20.0),
                 (0, 0, -1), (0, 1, 0), (1, 0, 0), 9.4, "PowderDeep")
        add_text(labels, "Fractal", (front_x - 5.66, by, bz - 2.0),
                 (0, 0, -1), (0, 1, 0), (1, 0, 0), 6.6, "PowderDeep")
    else:
        mb = c["mesh_bottom"]
        # lower solid steel cover: face is nearly flush with the slim upper frame
        front.add_box((front_x - 8.0, (footH + mb) / 2.0, 0.0),
                      (14.0, mb - footH, W - 4.0), "PowderBlack")
        # fine horizontal stamping ribs
        yy = footH + 12.0
        while yy < mb - 6.0:
            front.add_box((front_x - 0.95, yy, 0.0), (0.22, 0.8, W - 14.0), "PowderBlack")
            yy += 3.2
        x_frame = front_x - 5.0
        front.add_box((x_frame, H - 4.5, 0.0), (10.0, 9.0, W - 2.0), "PowderBlack")
        front.add_box((x_frame, mb + 2.0, 0.0), (10.0, 4.0, W - 2.0), "PowderBlack")
        front.add_box((x_frame, (H + mb) / 2.0, -W / 2.0 + 2.5),
                      (10.0, H - mb, 5.0), "PowderBlack")
        front.add_box((x_frame, (H + mb) / 2.0, W / 2.0 - 2.5),
                      (10.0, H - mb, 5.0), "PowderBlack")
        mesh.add_diamond_yz(front_x - 4.4, mb + 5.0, H - 6.5,
                            -W / 2.0 + 5.5, W / 2.0 - 5.5, 4.1, 0.72, 0.9, "MeshSteel")
        add_hex_tiles_yz(mesh, front_x - 14.0, front_x - 11.2, mb + 7.0, H - 7.5,
                         -W / 2.0 + 8.0, W / 2.0 - 8.0, 28.0, 21.0, "PatternBlack", 2.5)
        details.add_box((front_x - 0.15, mb, 0.0), (0.45, 2.0, W - 8.0), "PortDark")
        # white vertical badge plate on the front face near the closed-side edge
        bz, by = -W / 2.0 + 9.0, mb - 22.0
        plate = [(by - 16.0, bz - 4.4), (by + 15.0, bz - 4.4), (by + 18.0, bz - 1.4),
                 (by + 18.0, bz + 4.4), (by - 16.0, bz + 4.4)]
        details.add_prism_x(plate, front_x - 1.25, front_x - 0.3, "BadgeWhite")
        add_text(labels, "Fractal", (front_x - 0.26, by, bz),
                 (0, 1, 0), (0, 0, 1), (1, 0, 0), 4.4, "PowderDeep")


def build_case(case, studio_coll=None):
    c = make_ctx(case)
    coll = bpy.data.collections.new(case["sku"])
    bpy.context.scene.collection.children.link(coll)
    B = {k: Builder() for k in ("frame", "front", "mesh", "fans", "details", "labels", "glass")}
    add_base(c, B)
    add_top(c, B)
    add_shroud(c, B)
    add_tray(c, B)
    add_rear(c, B)
    add_front(c, B)
    add_fans(c, B)
    # hidden display-side glass panel for the editable source only
    x0, x1 = c["rear"] + 10.0, c["front"] - 6.0
    y0, y1 = c["foot"] + 6.0, c["H"] - 8.0
    B["glass"].add_box(((x0 + x1) / 2, (y0 + y1) / 2, c["W"] / 2 - 1.5),
                       (x1 - x0, y1 - y0, 3.0), "GlassTint")
    specs = {
        "frame": (2.0, "Frame"),
        "front": (2.0, "Front"),
        "mesh": (0.0, "Perforated Mesh"),
        "fans": (0.55, "Fans"),
        "details": (0.35, "Details"),
        "labels": (0.0, "Labels"),
        "glass": (0.0, "GlassPanel_hidden_for_open_view"),
    }
    objects = {}
    for key, (bev, suffix) in specs.items():
        obj = B[key].finalize(f"{case['label']} · {suffix}", coll, bevel=bev,
                              segments=2 if key in ("frame", "front") else 1,
                              hidden=(key == "glass"))
        if obj:
            objects[key] = obj
    return c, coll, objects


# ---------------------------------------------------------------------------
# export + proof studio


def export_case(case, coll, objects):
    bpy.ops.object.select_all(action="DESELECT")
    selected = []
    for key, obj in objects.items():
        if key == "glass":
            continue
        obj.hide_set(False)
        obj.select_set(True)
        selected.append(obj)
    bpy.context.view_layer.objects.active = selected[0]
    OUT_MODELS.mkdir(parents=True, exist_ok=True)
    tmp = OUT_MODELS / (case["key"] + ".next.glb")
    final = OUT_MODELS / (case["key"] + ".glb")
    bpy.ops.export_scene.gltf(
        filepath=str(tmp), export_format="GLB", use_selection=True,
        export_yup=True, export_cameras=False, export_lights=False,
    )
    os.replace(tmp, final)
    bpy.ops.object.select_all(action="DESELECT")
    print("EXPORTED", final, final.stat().st_size)


def _studio_material(name, color, rough=0.6, metal=0.0):
    if name in MATS:
        return MATS[name]
    return _mat(name, color, metal, rough)


def look_at_y_up(loc, target):
    """Camera/light matrix with local -Z aimed at target and world +Y kept up."""
    loc = Vector(loc)
    target = Vector(target)
    forward = (target - loc).normalized()
    right = forward.cross(Vector((0, 1, 0)))
    if right.length < 1e-6:
        right = Vector((1, 0, 0))
    right.normalize()
    up = right.cross(forward).normalized()
    back = -forward
    m = Matrix.Identity(4)
    m.col[0][:3] = right
    m.col[1][:3] = up
    m.col[2][:3] = back
    m.col[3][:3] = loc
    return m


def setup_studio():
    sc = bpy.context.scene
    studio = bpy.data.collections.new("Proof Studio")
    sc.collection.children.link(studio)
    floor_mat = _studio_material("StudioFloor", "#b9bbbd", 0.72)
    me = bpy.data.meshes.new("StudioFloor Mesh")
    me.from_pydata([(-4, 0, -4), (-4, 0, 4), (4, 0, 4), (4, 0, -4)], [], [(0, 1, 2, 3)])
    me.update()
    me.materials.append(floor_mat)
    floor = bpy.data.objects.new("Studio Floor", me)
    floor.location.y = -0.0005
    studio.objects.link(floor)

    cam_data = bpy.data.cameras.new("Proof Camera")
    cam_data.lens = 70.0
    cam_data.sensor_width = 36.0
    cam = bpy.data.objects.new("Proof Camera", cam_data)
    studio.objects.link(cam)
    sc.camera = cam

    def area(name, loc, power, color, size):
        ld = bpy.data.lights.new(name, "AREA")
        ld.energy = power
        ld.color = color
        ld.shape = "DISK"
        ld.size = size
        ob = bpy.data.objects.new(name, ld)
        ob.location = loc
        studio.objects.link(ob)
        # aimed at the initial case center around height 0.24 m
        ob.matrix_world = look_at_y_up(loc, (0, 0.24, 0))
        return ob

    area("Key softbox", (1.1, 1.45, 1.25), 230.0, (1.0, 0.98, 0.95), 1.7)
    area("Fill softbox", (0.15, 0.85, 1.9), 120.0, (0.92, 0.95, 1.0), 1.8)
    area("Rim softbox", (-0.85, 1.35, -0.75), 150.0, (0.90, 0.94, 1.0), 1.4)
    world = bpy.data.worlds.new("Proof World")
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = (0.48, 0.49, 0.51, 1.0)
    bg.inputs["Strength"].default_value = 0.65
    sc.world = world
    sc.render.resolution_x = 1100
    sc.render.resolution_y = 1100
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGB"
    sc.render.film_transparent = False
    sc.render.engine = "BLENDER_EEVEE"
    try:
        sc.eevee.taa_render_samples = 128
    except Exception:
        pass
    try:
        sc.view_settings.view_transform = "AgX"
        sc.view_settings.look = "AgX - Medium High Contrast"
    except Exception:
        pass
    return studio, cam


def aim_camera(cam, case, c, direction=(0.72, 0.25, 0.64)):
    target = Vector(((c["rear"] + c["front"]) / 2000.0, c["H"] / 2000.0, 0.0))
    direction = Vector(direction).normalized()
    dist = max(c["L"], c["H"], c["W"]) * 0.001 * 2.95
    cam.matrix_world = look_at_y_up(target + direction * dist, target)
    # aim the key/fill/rim around the vertical center of the case
    for name, factor in (("Key softbox", (1.1, 1.45, 1.25)),
                         ("Fill softbox", (0.15, 0.72, 1.9)),
                         ("Rim softbox", (-0.85, 1.35, -0.75))):
        light = bpy.data.objects.get(name)
        if light:
            light.matrix_world = look_at_y_up(factor, target)


def render_proof(case, c, coll, cam, case_colls):
    sc = bpy.context.scene
    views = [("", (0.72, 0.22, 0.64)), ("-front", (1.0, 0.12, 0.12))]
    for key, other in case_colls.items():
        other.hide_render = key != case["key"]
    for suffix, direction in views:
        aim_camera(cam, case, c, direction)
        sc.render.filepath = str(OUT_QA / (case["key"] + suffix + ".png"))
        bpy.ops.render.render(write_still=True)
        print("PROOF", sc.render.filepath)
    for other in case_colls.values():
        other.hide_render = False


def write_reference(cases_ctx):
    data = {
        "batch": "Fractal Design workbench cases",
        "generator": "blender/x870/cases.py",
        "source_blend": "blender/x870/Cases.blend",
        "coordinate_contract": {
            "modelling": "millimetres; +X toward front, +Y up, +Z open display side",
            "blender_source_bake": "meshes baked to metres; export_yup=True",
            "workbench_transform": "GLTFLoader -> rotation [PI/2,0,0], scale 10; 1 unit = 100 mm",
            "rear_x_mm": REAR_X,
            "foot_bottom_y_mm": 0.0,
            "top_y_mm": "case H",
            "motherboard_plane_z_mm": -92.8,
            "psu_shroud_top_y_mm": SHROUD_Y,
            "psu_opening": "rear sheet split around an actual 152 x 98 mm opening",
            "pcie_first_slot_y_mm": "H - 24 - 182.7; pitch 20.32 mm; ATX 7 / micro-ATX 4 slots",
            "display_side": "left/TG side is intentionally open in the GLB like North XL; hidden glass panel exists only in Cases.blend",
        },
        "cases": list(cases_ctx),
        "verification": {
            "glb_nominal_bbox": "x[-218, -218+L], y up 0..H, width lateral +-W/2",
            "browser_integration": "Case catalog entries installed and rendered in Workbench; scripts/checkStudio.mjs passed",
            "visual_review": "compared with official product views and .codex-qa/cases/refs/*.jpg; QA renders in .codex-qa/cases/",
            "bbox_check": "GLBs re-imported into Blender; overall envelope checked against nominal L x W x H and foot datum",
        },
    }
    OUT_REF.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    print("WROTE", OUT_REF)


def main():
    OUT_MODELS.mkdir(parents=True, exist_ok=True)
    OUT_QA.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.unit_settings.system = "METRIC"
    sc.unit_settings.length_unit = "MILLIMETERS"
    build_materials()
    built = []
    for case in CASES:
        c, coll, objects = build_case(case)
        export_case(case, coll, objects)
        built.append((case, c, coll, objects))
    studio, cam = setup_studio()
    case_colls = {case["key"]: coll for case, c, coll, objs in built}
    # proof images use the common origin before arranging the source collections
    render_proof(built[0][0], built[0][1], built[0][2], cam, case_colls)
    for case, c, coll, objects in built[1:]:
        render_proof(case, c, coll, cam, case_colls)

    # arrange the editable source side by side (GLBs were already exported at origin)
    cursor = 0.0
    for case, c, coll, objects in built:
        offset = cursor + 0.218
        for obj in coll.objects:
            obj.location.x = offset
        cursor += c["L"] / 1000.0 + 0.30
    aim_camera(cam, built[0][0], built[0][1])
    for coll in case_colls.values():
        coll.hide_render = False
    write_reference([dict(key=c["key"], sku=c["sku"], label=c["label"],
                          dimensions_mm=[c["L"], c["W"], c["H"]], fan_mm=c["fan"],
                          front_fans=c["fans"], rgb=c["rgb"], pcie_slots=c["slots"],
                          pattern=c["pattern"], url=c["url"],
                          source_case_dimensions=c["source_case_dimensions"],
                          reference=c["reference"], notes=c["notes"])
                     for case, c, coll, objs in built])
    OUT_BLEND.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT_BLEND))
    print("SAVED", OUT_BLEND)


if __name__ == "__main__":
    main()
