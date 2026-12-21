"""Generate the remaining 46 catalog cases (Pop XL + 45 Chinese retail rows).

Run with Blender:
  blender -b --factory-startup --python-exit-code 1 --python blender/x870/all_cases.py

The 45 retail rows do not come with official drawings/photos in this workspace,
so their envelopes and exterior styling are explicit estimates from the case
class, the catalog's existing limits, and brand-level design cues. They are not
claimed to be SKU-accurate replicas. Every SKU gets its own editable collection
and its own GLB file.
"""
from __future__ import annotations

import json
import math
import os
import sys
from pathlib import Path

import bpy
from mathutils import Vector

SCRIPT_DIR = Path(__file__).resolve().parent
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))
import cases as base

ROOT = Path(__file__).resolve().parents[2]
PLAN_PATH = SCRIPT_DIR / "all_cases_plan.json"
OUT_MODELS = ROOT / "public/models/x870"
PROOF_DIR = ROOT / ".codex-qa/cases/allproof"
OUT_BLEND = SCRIPT_DIR / "AllCases.blend"
VALIDATION = SCRIPT_DIR / "all_cases_validation.json"


# ---------------------------------------------------------------------------
# materials


def build_extra_materials():
    base.build_materials()
    m = base._mat
    m("WhiteBody", "#d9dce0", 0.18, 0.46)
    m("WhitePlastic", "#c7cbd0", 0.05, 0.58)
    m("GlassFront", "#0e131a", 0.05, 0.035, alpha=0.32, double=True)
    m("AluminumFront", "#8f969f", 0.82, 0.30)
    m("Birch", "#c8ad84", 0.08, 0.47)
    m("AccentRed", "#c92d2d", 0.20, 0.40, emission="#c92d2d", strength=0.6)
    m("AccentBlue", "#2f78d7", 0.20, 0.40, emission="#2f78d7", strength=0.6)
    m("AccentOrange", "#e66a1e", 0.20, 0.42, emission="#e66a1e", strength=0.6)
    m("AccentTeal", "#1fa8a0", 0.20, 0.42, emission="#1fa8a0", strength=0.6)
    m("AccentViolet", "#8459e6", 0.20, 0.40, emission="#8459e6", strength=0.6)
    m("AccentGold", "#b49a62", 0.55, 0.34)
    m("WhiteText", "#f0f1f2", 0.10, 0.40, double=True)
    DEFAULT_MATS.clear()
    DEFAULT_MATS.update(base.MATS)


DEFAULT_MATS = {}
# Paint/material overrides per body color. Materials not listed keep the base
# factory finish. Interior hardware parts (fan frames, blades, ports) stay dark.
PALETTES = {
    "white": {
        "PowderBlack": "#e3e0da", "PowderDeep": "#c2bfb9", "SteelBlack": "#aeb3ba",
        "EdgeBlack": "#d0cdc7", "MeshSteel": "#8e949c", "MoboTray": "#d2cfc8",
        "PatternBlack": "#bcb9b3", "FacetA": "#d6d3cc", "FacetB": "#b8b5ae",
        "FacetC": "#c8c5be", "CoverBlack": "#c9c6bf",
    },
    "silver": {
        "PowderBlack": "#b6bbc1", "PowderDeep": "#8f959c", "SteelBlack": "#9da3aa",
        "EdgeBlack": "#c3c8cd", "MeshSteel": "#7c838b", "MoboTray": "#a8adb4",
        "PatternBlack": "#8e949c", "FacetA": "#b8bdc3", "FacetB": "#888e95",
        "FacetC": "#a3a8ae", "CoverBlack": "#9ba1a8",
    },
    "gray": {
        "PowderBlack": "#5d626b", "PowderDeep": "#393d44", "SteelBlack": "#6c727b",
        "EdgeBlack": "#7f858e", "MeshSteel": "#4c535d", "MoboTray": "#515760",
        "PatternBlack": "#444a53", "FacetA": "#656b75", "FacetB": "#394047",
        "FacetC": "#50565f", "CoverBlack": "#4d535c",
    },
    "pink": {
        "PowderBlack": "#e6a4b7", "PowderDeep": "#bb7b8f", "SteelBlack": "#d496a8",
        "EdgeBlack": "#e5b2c1", "MeshSteel": "#9e7f8a", "MoboTray": "#d7a2b0",
        "PatternBlack": "#c38e9d", "FacetA": "#dfb1be", "FacetB": "#ba8594",
        "FacetC": "#ce99a7", "CoverBlack": "#c68f9e",
    },
    "panda": {
        "PowderBlack": "#ddd9d2", "PowderDeep": "#c6c2bb", "SteelBlack": "#24282d",
        "EdgeBlack": "#cbc7c0", "MeshSteel": "#8c9198", "MoboTray": "#272b30",
        "PatternBlack": "#b9c0c6", "FacetA": "#d0d3d6", "FacetB": "#9fa4aa",
        "FacetC": "#b8bbc0", "CoverBlack": "#c9c6bf",
    },
}

LIGHT_THEMES = {
    "ice": ("#24d6d1", "#4368ff", "#a256ff"),
    "blue": ("#42c8ff", "#3a6dff", "#7060ff"),
    "violet": ("#b48cff", "#7b5cff", "#ff73cc"),
    "pink": ("#ff86b8", "#ff9ad5", "#c48cff"),
    "red": ("#ff4d45", "#ff7a2d", "#ff355c"),
    "orange": ("#ffb347", "#ff872b", "#ffd47a"),
    "teal": ("#3fffd0", "#23cbdb", "#7affd8"),
    "gold": ("#ffd27a", "#ffb04a", "#fff0b8"),
}

BODY_MAT_NAMES = tuple(PALETTES["white"].keys())
RGB_MAT_NAMES = ("RGB_Teal", "RGB_Blue", "RGB_Violet")


def _set_base_color(mat, hex_color):
    col = base._lin(hex_color)
    mat.diffuse_color = (*col, 1.0)
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (*col, 1.0)


def make_case_materials(case):
    """Clone the shared material library and apply this SKU's paint + RGB tint."""
    mats = {}
    palette = PALETTES.get(case.get("color", "black"), {})
    lights = LIGHT_THEMES.get(case.get("light", "off"))
    for name, original in DEFAULT_MATS.items():
        mat = original.copy()
        mat.name = f"{case['key']}::{name}"
        if name in palette:
            _set_base_color(mat, palette[name])
        elif name in RGB_MAT_NAMES and lights:
            hex_color = lights[RGB_MAT_NAMES.index(name)]
            _set_base_color(mat, hex_color)
            bsdf = mat.node_tree.nodes.get("Principled BSDF")
            if bsdf:
                col = base._lin(hex_color)
                for key in ("Emission Color", "Emission"):
                    if key in bsdf.inputs:
                        bsdf.inputs[key].default_value = (*col, 1.0)
                        break
                if "Emission Strength" in bsdf.inputs:
                    bsdf.inputs["Emission Strength"].default_value = 2.4
        mats[name] = mat
    return mats


def make_ctx(case):
    c = dict(case)
    c["rear"] = base.REAR_X
    c["front"] = base.REAR_X + case["L"]
    c["body"] = c["front"] - case["fd"]
    c["shroud"] = case.get("shroud", 124.0)
    c["tray_z"] = base.tray_depth(c["W"])
    c["fan_front_x"] = c["body"] - 9.0
    c["rear_fan_y"] = c["H"] - 116.0
    c["rear_fan_z"] = 4.0
    c["io_x"] = c["body"] - 26.0
    c["pattern"] = "generic"
    c["_white"] = case.get("color", "black") == "white"
    c["_light_shell"] = case.get("color", "black") in ("white", "silver", "gray", "pink", "panda")
    c["_outer"] = "PowderBlack"
    c["_deep"] = "PowderDeep"
    c["_accent_light"] = c.get("accent", "AccentBlue")
    if c["_accent_light"] not in ("AccentRed", "AccentBlue", "AccentOrange", "AccentTeal",
                                  "AccentViolet", "AccentGold", "LEDWhite"):
        c["_accent_light"] = "LEDWhite"
    return c


def plaque_yz(by, bz, hw, hh, ch=3.0):
    ch = min(ch, hw * 0.4, hh * 0.45)
    return [
        (by - hh, bz - hw + ch), (by - hh, bz + hw - ch),
        (by - hh + ch, bz + hw), (by + hh - ch, bz + hw),
        (by + hh, bz + hw - ch), (by + hh, bz - hw + ch),
        (by + hh - ch, bz - hw), (by - hh + ch, bz - hw),
    ]


# ---------------------------------------------------------------------------
# generic shell


def add_base(c, B):
    frame, details = B["frame"], B["details"]
    rear, front, body = c["rear"], c["front"], c["body"]
    W, H, footH = c["W"], c["H"], c["foot"]
    outer, deep = c["_outer"], c["_deep"]
    foot_mat = deep if c["_light_shell"] else "Rubber"
    feet = c.get("feet", "angular")

    if feet == "round":
        r = 13.5
        for x in (rear + 48.0, front - 48.0):
            for z in (-(W / 2.0 - 40.0), W / 2.0 - 40.0):
                frame.add_cylinder_y(x, z, r, 0.0, footH, foot_mat, 32)
                details.add_ring_y(base.circle_xz(x, z, r, 32),
                                   base.circle_xz(x, z, r - 1.8, 32),
                                   0.0, 2.4, "AccentGold")
                details.add_cylinder_y(x, z, r - 2.2, footH - 1.5, footH + 0.2, deep, 24)
    else:
        if feet == "skid":
            sx, sz, fx0, fz0 = 64.0, 24.0, 42.0, 24.0
        elif c["cls"] == "full":
            sx, sz, fx0, fz0 = 52.0, 36.0, 46.0, 33.0
        elif c["cls"] == "mid":
            sx, sz, fx0, fz0 = 46.0, 30.0, 42.0, 29.0
        else:
            sx, sz, fx0, fz0 = 42.0, 28.0, 39.0, 27.0
        for x in (rear + fx0, front - fx0 - 2.0):
            for z in (-(W / 2.0 - fz0), W / 2.0 - fz0):
                hx, hz, ch = sx / 2.0, sz / 2.0, 5.0
                poly = [
                    (x - hx + ch, z - hz), (x + hx - ch, z - hz),
                    (x + hx, z - hz + ch), (x + hx, z + hz - ch),
                    (x + hx - ch, z + hz), (x - hx + ch, z + hz),
                    (x - hx, z + hz - ch), (x - hx, z - hz + ch),
                ]
                frame.add_prism_y(poly, 0.0, footH, foot_mat)
                details.add_box((x, footH - 1.2, z), (sx - 4.0, 2.4, min(18.0, sz - 4.0)), deep)

    # closed display-far side + bottom deck
    x0, x1 = rear + 8.0, body + 4.0
    y0, y1 = footH + 4.0, H - 10.0
    frame.add_box(((x0 + x1) / 2.0, (y0 + y1) / 2.0, -W / 2.0 + 1.7),
                  (x1 - x0, y1 - y0, 3.4), outer)
    frame.add_box(((rear + body) / 2.0, footH + 4.0, 0.0),
                  (body - rear - 8.0, 4.0, W - 10.0), outer)
    # open display-side lips (the TG panel belongs only to the editable source)
    frame.add_box((rear + 7.0, (footH + H - 4.0) / 2.0, W / 2.0 - 2.2),
                  (12.0, H - 4.0 - footH, 4.4), outer)
    frame.add_box((body - 5.0, (footH + H - 10.0) / 2.0, W / 2.0 - 2.2),
                  (10.0, H - 10.0 - footH, 4.4), outer)
    frame.add_box(((rear + body) / 2.0, footH + 7.0, W / 2.0 - 2.2),
                  (body - rear - 18.0, 6.0, 4.4), outer)
    frame.add_box(((rear + body) / 2.0, H - 7.0, W / 2.0 - 2.2),
                  (body - rear - 10.0, 6.0, 4.4), outer)
    frame.add_box((body - 8.0, (footH + H) / 2.0, -W / 2.0 + 7.0),
                  (10.0, H - footH - 10.0, 8.0), outer)
    # foot clearance / bottom accent line at front
    details.add_box(((rear + body) / 2.0, footH + 1.4, W / 2.0 - 4.5),
                    (body - rear - 14.0, 2.4, 1.6), deep)


def add_top(c, B):
    frame, mesh, details = B["frame"], B["mesh"], B["details"]
    rear, front, body = c["rear"], c["front"], c["body"]
    W, H, L, style = c["W"], c["H"], c["L"], c["style"]
    outer, deep = c["_outer"], c["_deep"]

    tx0 = rear + 20.0
    frac = {"mesh": 0.34, "solid": 0.40, "glass": 0.40, "aquarium": 0.40,
            "curved": 0.40, "aluminum": 0.44}[style]
    tx1 = front - frac * L
    if tx1 < tx0 + 48.0:
        tx1 = tx0 + 48.0
    z_edge = 16.0
    z0, z1 = -W / 2.0 + z_edge, W / 2.0 - z_edge

    # perimeter rails + solid front deck
    frame.add_box(((rear + front - 12.0) / 2.0, H - 3.0, -W / 2.0 + 5.0),
                  (front - 12.0 - rear, 6.0, 10.0), outer)
    frame.add_box(((rear + front - 12.0) / 2.0, H - 3.0, W / 2.0 - 5.0),
                  (front - 12.0 - rear, 6.0, 10.0), outer)
    frame.add_box((rear + 7.0, H - 3.0, 0.0), (14.0, 6.0, W - 4.0), outer)
    frame.add_box((front - 6.5, H - 3.0, 0.0), (13.0, 6.0, W - 4.0), outer)
    deck_x0, deck_x1 = tx1 - 1.0, front - 4.0
    if deck_x1 - deck_x0 > 4.0:
        frame.add_box(((deck_x0 + deck_x1) / 2.0, H - 3.2, 0.0),
                      (deck_x1 - deck_x0, 3.6, W - 14.0), outer)
    xc = (tx0 + tx1) / 2.0
    frame.add_box((tx1 + 1.6, H - 4.9, 0.0), (3.2, 2.6, W - 2.0 * z_edge + 4.8), deep)
    frame.add_box((tx0 - 1.6, H - 4.9, 0.0), (3.2, 2.6, W - 2.0 * z_edge + 4.8), deep)
    for zz in (z0 - 1.6, z1 + 1.6):
        frame.add_box((xc, H - 4.9, zz), (tx1 - tx0 + 6.4, 2.6, 3.2), deep)

    # fine top mesh + cross stiffeners
    mesh.add_diamond_xz(H - 4.3, tx0, tx1, z0, z1, 5.0, 0.86, 1.0, "MeshSteel")
    for zz in (-W / 4.0, W / 4.0):
        if z0 + 4.0 < zz < z1 - 4.0:
            frame.add_box((xc, H - 9.2, zz), (tx1 - tx0 - 4.0, 3.4, 4.2), deep)
    # aquarium cases get a tinted top glass sheet over the fan opening
    if style == "aquarium":
        front_glass = B["front"]
        front_glass.add_box((xc, H - 1.5, 0.0), (tx1 - tx0 - 4.0, 1.4, W - 2.0 * z_edge - 4.0),
                            "GlassFront")

    # compact top I/O cluster on the solid deck
    io_x = front - 38.0
    half = max(20.0, W / 2.0 - 48.0)
    base._top_strip(details, io_x, 0.0, H, 24.0, 2.0 * half + 18.0)
    accent = c["accent"]
    ring_zd = half
    details.add_ring_y(base.circle_xz(io_x, ring_zd, 8.4, 32),
                       base.circle_xz(io_x, ring_zd, 7.0, 32),
                       H - 1.28, H - 0.26, accent)
    details.add_cylinder_y(io_x, ring_zd, 6.8, H - 1.28, H - 0.56, deep, 32)
    details.add_ring_y(base.circle_xz(io_x, ring_zd, 2.5, 20),
                       base.circle_xz(io_x, ring_zd, 1.9, 20),
                       H - 0.55, H - 0.26, "LEDWhite")
    for dz in (20.0, 31.0):
        zz = half - dz
        if zz > -half + 6.0:
            base._top_audio(details, io_x, zz, H)
    zz = half - 43.0
    if zz > -half + 8.0:
        base._top_usb_c(details, io_x, zz, H)
    for dz in (56.0, 71.0):
        zz = half - dz
        if zz > -half + 10.0:
            base._top_usb_a(details, io_x, zz, H)
    details.add_box((io_x, H - 0.30, -half - 5.0), (3.4, 0.30, 5.0), "LEDWhite")

    # carrying handles, kept inside the catalog top envelope
    handle = c.get("handle", False)
    if handle == "single":
        hx0, hx1 = front - 114.0, front - 42.0
        details.add_box(((hx0 + hx1) / 2.0, H - 1.05, 0.0), (hx1 - hx0, 2.1, 28.0), "PortDark")
        details.add_box(((hx0 + hx1) / 2.0, H - 0.95, 0.0), (hx1 - hx0 - 26.0, 1.9, 11.0), deep)
        for xx in (hx0 + 6.0, hx1 - 6.0):
            details.add_box((xx, H - 1.0, 0.0), (10.0, 2.0, 30.0), deep)
    elif handle == "tuf":
        for zz in (-W / 4.0, W / 4.0):
            hx0, hx1 = front - 118.0, front - 44.0
            details.add_box(((hx0 + hx1) / 2.0, H - 1.05, zz), (hx1 - hx0, 2.1, 22.0), "PortDark")
            details.add_box(((hx0 + hx1) / 2.0, H - 0.95, zz), (hx1 - hx0 - 22.0, 1.9, 12.0), deep)
            for xx in (hx0 + 5.0, hx1 - 5.0):
                details.add_box((xx, H - 1.0, zz), (9.0, 2.0, 24.0), deep)


def add_shroud(c, B):
    frame, mesh, labels, details = B["frame"], B["mesh"], B["labels"], B["details"]
    rear, body, W, y, foot = c["rear"], c["body"], c["W"], c["shroud"], c["foot"]
    sx0, sx1 = rear + 10.0, body - 12.0
    base.add_cable_deck(c, frame, sx0, sx1)
    frame.add_box(((sx0 + sx1) / 2.0, (foot + 4.0 + y - 2.0) / 2.0, W / 2.0 - 8.5),
                  (sx1 - sx0, y - 2.0 - foot - 4.0, 3.2), "PowderBlack")
    frame.add_box(((sx0 + sx1) / 2.0, y - 5.0, W / 2.0 - 5.5),
                  (sx1 - sx0, 6.0, 6.0), "PowderBlack")
    # brand wordmark on the open-side shroud wall
    brand = c["brand"]
    th = 5.2 if len(brand) <= 8 else 3.9
    est_w = len(brand) * 0.62 * th
    origin_x = max(sx0 + 10.0 + est_w / 2.0, body - 30.0 - est_w / 2.0)
    base.add_text(labels, brand, (origin_x, y - 17.0, W / 2.0 - 6.9),
                  (1, 0, 0), (0, 1, 0), (0, 0, 1), th,
                  "PortDark" if c["_light_shell"] else "SteelBlack")

    # triangular vent pattern on the shroud roof for mesh/glass/aquarium/RGB cases
    if c["style"] in ("mesh", "glass", "aquarium") or c["rgb"]:
        for i, cx in enumerate([body - 140.0 + k * 16.0 for k in range(7)]):
            if not (sx0 + 14.0 < cx < sx1 - 14.0):
                continue
            for j, cz in enumerate([-W / 2.0 + 36.0 + m * 14.0 for m in range(9)]):
                if abs(cz) > W / 2.0 - 14.0:
                    continue
                if (i + j) % 2 == 0:
                    pts = [(cx - 4.0, cz - 4.3), (cx + 4.0, cz - 4.3), (cx, cz + 4.6)]
                else:
                    pts = [(cx, cz - 4.6), (cx + 4.0, cz + 4.3), (cx - 4.0, cz + 4.3)]
                mesh.add_prism_y(pts, y + 0.02, y + 0.42, "VentBlack")
    # PSU shroud front step / accessory rail
    details.add_box((sx1 - 3.0, y - 4.0, 0.0), (2.0, 2.2, W - 40.0), c["_deep"])


def add_tray(c, B):
    frame, details = B["frame"], B["details"]
    rear, body = c["rear"], c["body"]
    H, zc, shroud = c["H"], c["tray_z"], c["shroud"]
    x0, x1 = rear + 22.0, body - 48.0
    y0, y1 = shroud + 2.0, H - 10.0
    cpu_x = -100.7
    cpu_y = min(344.0, H - 108.0)
    cut_w, cut_h = {"mini": (100.0, 96.0), "compact": (112.0, 122.0),
                    "mid": (122.0, 146.0), "full": (130.0, 160.0)}[c["cls"]]
    hx0, hx1 = max(x0 + 12.0, cpu_x - cut_w / 2.0), min(x1 - 40.0, cpu_x + cut_w / 2.0)
    hy0, hy1 = max(y0 + 8.0, cpu_y - cut_h / 2.0), min(y1 - 8.0, cpu_y + cut_h / 2.0)
    if hx1 - hx0 > 30.0 and hy1 - hy0 > 30.0:
        base.add_tray_panel(c, frame, x0, hx0, y0, y1, zc, 2.4)
        base.add_tray_panel(c, frame, hx1, x1, y0, y1, zc, 2.4)
        base.add_tray_panel(c, frame, hx0, hx1, y0, hy0, zc, 2.4)
        base.add_tray_panel(c, frame, hx0, hx1, hy1, y1, zc, 2.4)
    else:
        base.add_tray_panel(c, frame, x0, x1, y0, y1, zc, 2.4)
        print("WARNING no CPU tray cut-out for", c["key"])

    span_y = y1 - y0

    def slot_xy(pts, mat, ztop=zc + 1.34):
        if not base.intersects_board_port(c, pts):
            frame.add_prism_z(pts, zc + 0.7, ztop, mat)

    base.add_board_port_trim(c, frame, zc + 1.2)

    # one tall cable slot beside the CPU cut-out + one horizontal grommet
    sx = min(x1 - 38.0, hx1 + 27.0)
    if x1 - sx > 14.0:
        slot_xy(base.capsule_xy(sx, (y0 + y1) / 2.0, span_y / 2.0 - 28.0, 6.4), "SteelBlack")
        slot_xy(base.capsule_xy(sx, (y0 + y1) / 2.0, span_y / 2.0 - 32.0, 4.3), "PortDark", zc + 1.35)
    gx = x1 - 48.0
    if gx > hx1 + 16.0:
        gy = y0 + 0.36 * span_y
        slot_xy(base.capsule_xy(gx, gy, 14.0, 5.0), "SteelBlack")
        slot_xy(base.capsule_xy(gx, gy, 11.0, 3.2), "Rubber", zc + 1.35)

    # stamped stiffening ribs / anchor points below the motherboard plane
    for gx in (hx0 - 22.0, hx1 + 22.0):
        if x0 + 2.0 < gx < x1 - 2.0:
            frame.add_box((gx, (y0 + y1) / 2.0, zc + 1.28), (2.2, max(10.0, span_y - 70.0), 0.3), "PowderDeep")
    for gy in (hy1 + 26.0, y0 + 24.0):
        if gy + 1.2 <= y1 - 2.0:
            mid = (x0 + x1) / 2.0
            half = max(5.0, (x1 - x0 - 130.0) / 2.0)
            base.add_tray_panel(c, frame, mid - half, mid + half, gy - 1.1, gy + 1.1, zc + 1.28, .3, "PowderDeep")
    for gx, gy in ((hx0 - 9.0, hy1 + 9.0), (hx1 + 9.0, hy1 + 9.0),
                   (hx0 - 9.0, hy0 - 9.0), (hx1 + 9.0, hy0 - 9.0)):
        screw = [(gx + 2.2 * math.cos(2 * math.pi * k / 12.0), gy + 2.2 * math.sin(2 * math.pi * k / 12.0))
                 for k in range(12)]
        details.add_prism_z(screw, zc + 1.1, zc + 1.34, "Silver")


def add_rear(c, B):
    c2 = dict(c)
    c2["pattern"] = "meshify"
    base.add_rear(c2, B)


# ---------------------------------------------------------------------------
# exterior styles: mesh / glass / aquarium / solid / aluminum


def _text_badge(details, labels, brand, y, z, x_face, plate_mat, text_mat, max_w):
    th = 5.4 if len(brand) <= 6 else (4.4 if len(brand) <= 10 else 3.7)
    tw = len(brand) * 0.62 * th
    if tw > max_w:
        th *= max_w / tw
        tw = len(brand) * 0.62 * th
    hw, hh = tw / 2.0 + 7.0, th / 2.0 + 4.2
    details.add_prism_x(plaque_yz(y, z, hw, hh, 2.6), x_face - 1.2, x_face, plate_mat)
    base.add_text(labels, brand, (x_face + 0.06, y, z),
                  (0, 0, -1), (0, 1, 0), (1, 0, 0), th, text_mat)
    return th


def _add_pattern_field(front_b, c, fx, y0, y1, z0, z1, kind):
    """A recessed decorative front panel: fine perforated metal plate with real hole shapes."""
    front_b.add_box((fx - 14.2, (y0 + y1) / 2.0, (z0 + z1) / 2.0),
                    (2.6, y1 - y0, z1 - z0), c["_outer"])
    hx0, hx1 = fx - 12.78, fx - 12.48
    if kind == "dots":
        py, pz, r = 15.0, 14.0, 3.4
        nj = int((z1 - z0 - 8.0) / pz)
        for i in range(int((y1 - y0 - 8.0) / py) + 1):
            cy = y0 + 7.0 + i * py
            if cy + r > y1 - 2.0:
                break
            off = (pz / 2.0) if i % 2 else 0.0
            for j in range(nj + 1):
                cz = z0 + 7.0 + off + j * pz
                if cz + r > z1 - 2.0:
                    break
                front_b.add_prism_x(base.circle_yz(cy, cz, r, 12), hx0, hx1, "VentBlack")
    elif kind == "squares":
        py, pz, half = 11.5, 11.0, 2.9
        for i in range(int((y1 - y0 - 8.0) / py) + 1):
            cy = y0 + 7.0 + i * py
            for j in range(int((z1 - z0 - 8.0) / pz) + 1):
                cz = z0 + 7.0 + j * pz
                poly = [(cy - half, cz - half), (cy + half, cz - half),
                        (cy + half, cz + half), (cy - half, cz + half)]
                if cy + half < y1 - 2.0 and cz + half < z1 - 2.0:
                    front_b.add_prism_x(poly, hx0, hx1, "VentBlack")
    elif kind == "chain":
        py, pz, ry, rz = 13.0, 10.5, 5.6, 3.7
        for i in range(int((y1 - y0 - 8.0) / py) + 1):
            cy = y0 + 7.0 + i * py
            if cy + ry > y1 - 2.0:
                break
            off = (pz / 2.0) if i % 2 else 0.0
            for j in range(int((z1 - z0 - 8.0) / pz) + 1):
                cz = z0 + 6.5 + off + j * pz
                if cz + rz > z1 - 2.0:
                    break
                poly = [(cy - ry, cz), (cy, cz - rz), (cy + ry, cz), (cy, cz + rz)]
                front_b.add_prism_x(poly, hx0, hx1, "VentBlack")


def _add_lcd(front_b, labels, c, fx, chin):
    """Add a low-mounted display on a panorama chin, inside the outer X envelope."""
    W, footH, brand, accent = c["W"], c["foot"], c["brand"], c["_accent_light"]
    sw = min(W - 68.0, 154.0)
    sh = max(32.0, min(78.0, chin - 28.0))
    cy = footH + chin / 2.0 + 1.0
    # bezel + inset display face, all with their front-most point at or behind fx
    front_b.add_box((fx - 1.0, cy, 0.0), (2.0, sh + 4.0, sw + 4.0), "PortDark")
    front_b.add_box((fx - 0.085, cy, 0.0), (0.045, sh, sw), "VentBlack")
    for dz in (-(sw / 2.0 + 1.0), sw / 2.0 + 1.0):
        front_b.add_box((fx - 0.05, cy, dz), (0.1, sh + 4.0, 1.1), accent)
    for dy in (-(sh / 2.0 + 1.0), sh / 2.0 + 1.0):
        front_b.add_box((fx - 0.05, cy + dy, 0.0), (0.1, 1.1, sw + 4.0), accent)
    txt = brand[:10]
    th = min(8.0, sh * 0.24)
    if len(txt) * 0.62 * th > sw - 24.0:
        th = (sw - 24.0) / max(1.0, len(txt) * 0.62)
    base.add_text(labels, txt, (fx - 0.055, cy + sh * 0.12, 0.0),
                  (0, 0, -1), (0, 1, 0), (1, 0, 0), th, "LEDWhite")
    front_b.add_box((fx - 0.055, cy - sh * 0.27, 0.0), (0.045, 1.1, sw * 0.34), accent)


def add_front(c, B):
    frame, mesh, details, labels, front_b = B["frame"], B["mesh"], B["details"], B["labels"], B["front"]
    rear, fx, body = c["rear"], c["front"], c["body"]
    W, H, footH, style, relief = c["W"], c["H"], c["foot"], c["style"], c["relief"]
    outer, deep = c["_outer"], c["_deep"]
    brand, accent = c["brand"], c["accent"]
    text_white = c["_white"]

    if style == "mesh":
        raw_kind = c.get("front_kind") or ""
        wood_frame = raw_kind == "mesh_woodframe"
        round_frame = raw_kind == "mesh_round"
        frame_c = float(c.get("frame_c") or (18.0 if wood_frame else (15.0 if round_frame else 10.0)))
        inset = 15.0 if wood_frame else 8.0
        outer_poly = base.octagon_yz(footH + 1.0, H - 0.5, -W / 2.0 + 1.0, W / 2.0 - 1.0, frame_c)
        inner_poly = base.octagon_yz(footH + 1.0 + inset, H - 1.0 - inset,
                                     -W / 2.0 + inset, W / 2.0 - inset, max(3.0, frame_c - 2.0))
        lip_poly = base.octagon_yz(footH + inset + 3.0, H - inset - 4.0,
                                   -W / 2.0 + inset + 3.0, W / 2.0 - inset - 3.0,
                                   max(2.0, frame_c - 3.0))
        frame_mat = c.get("wood", "Walnut") if wood_frame else outer
        front_b.add_ring_x(outer_poly, inner_poly, body + 1.0, fx - 2.0, frame_mat)
        front_b.add_ring_x(inner_poly, lip_poly, fx - 7.0, fx - 2.0, deep)
        cover = float(c.get("cover", 0.0) or 0.0)
        if cover > 0:
            front_b.add_box((fx - 6.5, (footH + cover) / 2.0, 0.0),
                            (9.0, cover, W - 4.0), outer)
            details.add_box((fx - 1.9, footH + cover + 0.8, 0.0), (0.5, 1.8, W - 10.0), "PortDark")
        my0, my1 = footH + inset + 1.2, H - inset - 1.2
        mz = W / 2.0 - inset - 1.2
        mesh.add_diamond_yz(fx - 6.2, my0, my1, -mz, mz, 4.7, 0.82, 0.95, "MeshSteel")

        if relief == "hex":
            base.add_hex_tiles_yz(mesh, fx - 13.6, fx - 11.2, my0 + 2.5, my1 - 2.5,
                                  -mz + 3.0, mz - 3.0, 30.0, 23.0, "PatternBlack", 2.6)
        elif relief == "slats":
            n = 5 if W < 205.0 else 6
            spacing = (W - 46.0) / (n - 1)
            for i in range(n):
                zz = (i - (n - 1) / 2.0) * spacing
                if my1 - my0 > 12.0:
                    front_b.add_box((fx - 4.3, (my0 + my1) / 2.0, zz),
                                    (5.2, my1 - my0, 5.2), outer)
        elif relief == "wood" and not wood_frame:
            n = 4
            spacing = (W - 54.0) / (n - 1)
            for i in range(n):
                zz = (i - (n - 1) / 2.0) * spacing
                front_b.add_box((fx - 4.3, (my0 + my1) / 2.0, zz),
                                (5.4, my1 - my0, 8.4), c.get("wood", "Walnut"))
            front_b.add_box((fx - 10.0, footH + 15.0, 0.0),
                            (3.0, 4.0, W - 34.0), deep)
        elif relief in ("chain", "dots", "squares"):
            _add_pattern_field(front_b, c, fx, my0 + 1.0, my1 - 1.0, -mz + 1.0, mz - 1.0, relief)
        elif relief == "louvers":
            bar_y = 20.0
            n = max(4, int((my1 - my0 - 14.0) / bar_y))
            for i in range(n + 1):
                yy = my0 + 10.0 + i * bar_y
                if yy + 4.0 > my1 - 2.0:
                    break
                front_b.add_box((fx - 3.6, yy, 0.0), (4.2, 7.0, W - 2.0 * (inset + 10.0)), outer)

        if accent in ("Silver", "Bronze", "AccentGold"):
            plate_mat, text_mat = accent, "PortDark"
        else:
            plate_mat, text_mat = accent, "WhiteText"
        badge_y = footH + 30.0 + (cover if cover > 0 else 0.0)
        if badge_y > H - 26.0:
            badge_y = footH + 25.0
        badge_x = fx - 1.9 if cover > 0 else fx - 5.4
        _text_badge(details, labels, brand, badge_y, W / 2.0 - 40.0, badge_x,
                    plate_mat, text_mat, W - 78.0)

    elif style == "glass":
        frame_c = float(c.get("frame_c") or 8.0)
        inset = 7.0 if frame_c >= 8.0 else 6.0
        outer_poly = base.octagon_yz(footH + 1.0, H - 0.5, -W / 2.0 + 1.0, W / 2.0 - 1.0, frame_c)
        inner_poly = base.octagon_yz(footH + 1.0 + inset, H - 1.0 - inset,
                                     -W / 2.0 + inset, W / 2.0 - inset, max(3.0, frame_c - 1.0))
        frame_mat = c.get("frame_trim") or outer
        front_b.add_ring_x(outer_poly, inner_poly, body + 1.0, fx, frame_mat)
        front_b.add_box((fx - 7.0, (footH + 8.0 + H - 7.5) / 2.0, 0.0),
                        (6.0, H - footH - 15.5, W - 16.0), "GlassFront")
        # slender horizontal door trims and corner fixings
        front_b.add_box((fx - 10.0, H - 13.0, 0.0), (2.8, 7.0, W - 22.0), deep)
        front_b.add_box((fx - 10.0, footH + 12.0, 0.0), (2.8, 7.0, W - 22.0), deep)
        for zz in (-W / 2.0 + 13.0, W / 2.0 - 13.0):
            for yy in (footH + 13.0, H - 14.0):
                details.add_cylinder_x(yy, zz, 2.0, fx - 16.0, fx - 2.2, "Silver", 16)
        # vertical ARGB strip just in front of the tinted front glass
        if c["rgb"]:
            for zz in (-W / 2.0 + 17.0, W / 2.0 - 17.0):
                details.add_box((fx - 3.72, (footH + 24.0 + H - 22.0) / 2.0, zz),
                                (1.2, H - footH - 46.0, 2.4), c["_accent_light"])
        th = 5.6 if len(brand) <= 7 else (4.4 if len(brand) <= 11 else 3.7)
        tw = len(brand) * 0.62 * th
        if tw > W - 76.0:
            th *= (W - 76.0) / tw
        base.add_text(labels, brand, (fx - 3.70, footH + 31.0, W / 2.0 - 37.0),
                      (0, 0, -1), (0, 1, 0), (1, 0, 0), th, "LEDWhite")
        details.add_box((fx - 3.72, footH + 21.0, W / 2.0 - 37.0 - (len(brand) * th * 0.31)),
                        (1.2, 1.2, min(44.0, len(brand) * th * 0.62 + 6.0)), c["_accent_light"])

    elif style == "aquarium":
        # panoramic tempered front with a pattern-specific chin height, optional
        # corner posts / LCD chin screen, and no decorative front frame on the glass.
        chin = float(c.get("cover", 26.0) or 26.0)
        if c.get("lcd"):
            chin = max(chin, 104.0)
        chin = max(22.0, min(chin, H - footH - 140.0))
        pillars = c.get("pillars", True)
        trim_mat = c.get("frame_trim") or outer
        skeleton = c.get("skeleton", False)

        front_b.add_box((fx - 8.0, H - 5.0, 0.0), (10.0, 10.0, W - 2.0), trim_mat)
        front_b.add_box((fx - 8.0, footH + chin / 2.0, 0.0), (14.0, chin, W - 2.0), trim_mat)
        gy0, gy1 = footH + chin + 1.0, H - 11.0
        glass_z = W - (20.0 if pillars else 14.0)
        if pillars:
            for zz in (-(W / 2.0 - 5.0), W / 2.0 - 5.0):
                front_b.add_box((fx - 6.0, (footH + H) / 2.0, zz),
                                (10.0, H - footH - 8.0, 10.0), trim_mat)
        else:
            for zz in (-(W / 2.0 - 7.0), W / 2.0 - 7.0):
                front_b.add_box((fx - 7.0, (gy0 + gy1) / 2.0, zz),
                                (4.0, gy1 - gy0, 4.0), "PortDark")

        front_b.add_box((fx - 7.0, (gy0 + gy1) / 2.0, 0.0),
                        (5.0, gy1 - gy0, glass_z), "GlassFront")

        # skeleton / exoskeleton corner rails for the X400-style frame
        if skeleton:
            for zz in (-(W / 2.0 - 12.0), W / 2.0 - 12.0):
                front_b.add_box((fx - 2.2, (footH + H) / 2.0, zz),
                                (4.4, H - footH - 6.0, 9.0), outer)
            front_b.add_box((fx - 2.2, H - 16.0, 0.0), (4.4, 12.0, W - 20.0), outer)
            front_b.add_box((fx - 2.2, footH + 10.0, 0.0), (4.4, 12.0, W - 20.0), outer)
            for zz in (-(W / 2.0 - 23.0), W / 2.0 - 23.0):
                front_b.add_box((fx - 2.2, H - 29.0, zz), (4.4, 5.0, 9.0), deep)

        # vertical accent light pipes in front of the glass
        if c["rgb"]:
            for zz in (-W / 2.0 + 19.0, W / 2.0 - 19.0):
                details.add_box((fx - 4.42, (gy0 + gy1) / 2.0, zz),
                                (0.7, max(8.0, gy1 - gy0 - 14.0), 2.3), c["_accent_light"])
        else:
            details.add_box((fx - 4.42, (gy0 + gy1) / 2.0, -W / 2.0 + 19.0),
                            (0.7, max(8.0, gy1 - gy0 - 14.0), 1.6), c["_accent_light"])

        # chin trim, cable seam line, and corner fasteners
        details.add_box((fx - 1.0, footH + chin - 2.5, 0.0), (0.6, 1.6, W - 26.0), deep)
        details.add_box((fx - 4.35, (gy0 + gy1) / 2.0, 0.0),
                        (0.35, gy1 - gy0 - 4.0, 0.7), "PortDark")
        for zz in (-W / 2.0 + 13.0, W / 2.0 - 13.0):
            for yy in (footH + 8.0, footH + chin - 7.0):
                details.add_cylinder_x(yy, zz, 1.8, fx - 2.0, fx - 0.2, "Silver", 16)
        for k in range(4):
            yy = footH + 5.0 + k * 3.2
            if yy < footH + chin - 5.0:
                details.add_box((fx - 0.9, yy, 0.0), (0.5, 1.0, W - 70.0), "PortDark")

        if c.get("lcd"):
            _add_lcd(front_b, labels, c, fx, chin)

        # brand wordmark in the upper-left corner of the front glass
        th = 5.4 if len(brand) <= 6 else (4.4 if len(brand) <= 10 else 3.7)
        tw = len(brand) * 0.62 * th
        if tw > W - 80.0:
            th *= (W - 80.0) / tw
        brand_y = H - 43.0
        base.add_text(labels, brand, (fx - 4.34, brand_y, W / 2.0 - 40.0),
                      (0, 0, -1), (0, 1, 0), (1, 0, 0), th, "LEDWhite")
        details.add_box((fx - 4.32, brand_y - 9.0, W / 2.0 - 40.0 - (len(brand) * th * 0.31)),
                        (0.7, 1.2, min(50.0, len(brand) * th * 0.62 + 6.0)), c["_accent_light"])

    elif style == "curved":
        chin = float(c.get("cover", 30.0) or 30.0)
        if c.get("lcd"):
            chin = max(chin, 104.0)
        chin = max(22.0, min(chin, H - footH - 140.0))
        trim_mat = c.get("frame_trim") or outer
        front_b.add_box((fx - 6.0, H - 6.0, 0.0), (12.0, 12.0, W - 2.0), trim_mat)
        front_b.add_box((fx - 7.0, footH + chin / 2.0, 0.0), (12.0, chin, W - 2.0), trim_mat)
        gy0, gy1 = footH + chin + 1.0, H - 13.0
        front_b.add_box((fx - 7.0, (gy0 + gy1) / 2.0, 0.0),
                        (5.0, gy1 - gy0, W - 10.0), "GlassFront")
        # side wings fake the wrap-around curve at the two front corners
        for sign in (-1.0, 1.0):
            zz = sign * (W / 2.0 - 4.0)
            front_b.add_box((fx - 35.0, (gy0 + gy1) / 2.0, zz),
                            (58.0, gy1 - gy0, 4.0), "GlassFront")
            front_b.add_box((fx - 65.0, (gy0 + gy1) / 2.0, zz),
                            (4.0, gy1 - gy0, 4.4), trim_mat)
            front_b.add_box((fx - 36.0, gy1 + 2.0, zz), (58.0, 4.0, 4.6), trim_mat)
            front_b.add_box((fx - 36.0, gy0 - 2.0, zz), (58.0, 4.0, 4.6), trim_mat)
        if c["rgb"]:
            for zz in (-W / 2.0 + 18.0, W / 2.0 - 18.0):
                details.add_box((fx - 4.42, (gy0 + gy1) / 2.0, zz),
                                (0.7, max(8.0, gy1 - gy0 - 14.0), 2.3), c["_accent_light"])
        else:
            details.add_box((fx - 4.42, (gy0 + gy1) / 2.0, -W / 2.0 + 18.0),
                            (0.7, max(8.0, gy1 - gy0 - 14.0), 1.6), c["_accent_light"])
        details.add_box((fx - 1.0, footH + chin - 2.5, 0.0), (0.6, 1.6, W - 26.0), deep)
        details.add_box((fx - 4.35, (gy0 + gy1) / 2.0, 0.0),
                        (0.35, gy1 - gy0 - 4.0, 0.7), "PortDark")
        if c.get("lcd"):
            _add_lcd(front_b, labels, c, fx, chin)
        th = 5.4 if len(brand) <= 6 else (4.4 if len(brand) <= 10 else 3.7)
        tw = len(brand) * 0.62 * th
        if tw > W - 80.0:
            th *= (W - 80.0) / tw
        brand_y = H - 43.0
        base.add_text(labels, brand, (fx - 4.34, brand_y, W / 2.0 - 40.0),
                      (0, 0, -1), (0, 1, 0), (1, 0, 0), th, "LEDWhite")
        details.add_box((fx - 4.32, brand_y - 9.0, W / 2.0 - 40.0 - (len(brand) * th * 0.31)),
                        (0.7, 1.2, min(50.0, len(brand) * th * 0.62 + 6.0)), c["_accent_light"])

    elif style == "solid":
        solid_kind = c.get("front_kind") or "solid_flat"
        front_b.add_box((fx - 10.5, (footH + H) / 2.0, 0.0),
                        (15.0, H - footH - 2.0, W - 4.0), outer)
        if solid_kind == "solid_acoustic":
            # quiet-case: closed slab, raised concealed metal door, side intake slots
            py0, py1 = footH + 31.0, H - 33.0
            front_b.add_box((fx - 2.4, (py0 + py1) / 2.0, 0.0),
                            (1.4, py1 - py0, W - 36.0), outer)
            for zz in (-(W / 2.0 - 18.0), W / 2.0 - 18.0):
                y = footH + 48.0
                while y < H - 52.0:
                    details.add_box((fx - 2.94, y, zz), (0.36, 5.0, 17.0), "PortDark")
                    y += 18.0
            for k in range(4):
                details.add_box((fx - 1.66, footH + 39.0 + k * 6.0, 0.0),
                                (0.4, 1.6, W - 70.0), "PortDark")
            details.add_box((fx - 1.66, py1 - 7.0, 0.0), (0.5, 2.6, W - 54.0), accent)
            _text_badge(details, labels, brand, footH + 62.0, W / 2.0 - 44.0, fx - 1.66,
                        accent, "WhiteText" if accent not in ("Silver", "Bronze", "AccentGold") else "PortDark",
                        W - 88.0)
        else:
            # clean flat panel: vertical seam, low intakes, thin accent line
            details.add_box((fx - 2.92, (footH + H) / 2.0, 0.0),
                            (0.5, H - footH - 70.0, 1.0), deep)
            for k in range(5):
                details.add_box((fx - 2.94, footH + 28.0 + k * 5.2, 0.0),
                                (0.4, 1.4, W - 60.0), "PortDark")
            details.add_box((fx - 2.92, H - 32.0, 0.0), (0.5, 2.4, W - 42.0), accent)
            _text_badge(details, labels, brand, footH + 72.0, W / 2.0 - 44.0, fx - 2.92,
                        accent, "WhiteText" if accent not in ("Silver", "Bronze", "AccentGold") else "PortDark",
                        W - 88.0)
        details.add_box((fx - 2.98, c["shroud"] - 4.0, 0.0), (0.5, 1.8, W - 18.0), deep)

    elif style == "aluminum":
        poly = base.octagon_yz(footH + 1.0, H - 0.5, -W / 2.0 + 1.0, W / 2.0 - 1.0, 9.0)
        front_b.add_prism_x(poly, body + 1.0, fx - 3.0, "AluminumFront")
        # vertical seams / engraved grooves
        for zz in (-W * 0.16, W * 0.16):
            details.add_box((fx - 2.92, (footH + 16.0 + H - 16.0) / 2.0, zz),
                            (0.45, H - footH - 32.0, 1.3), deep)
        details.add_box((fx - 2.9, H - 26.0, 0.0), (0.5, 1.6, W - 36.0), deep)
        # low intake grille
        for k in range(5):
            details.add_box((fx - 2.9, footH + 18.0 + k * 5.2, 0.0),
                            (0.4, 1.4, W - 70.0), "PortDark")
        _text_badge(details, labels, brand, footH + 58.0, W / 2.0 - 38.0, fx - 2.94,
                    "PowderDeep", "WhiteText", W - 84.0)
        # top accent wire / chamfer line
        details.add_box((fx - 2.89, H - 43.0, 0.0), (0.4, 0.9, W - 46.0), accent)

    else:
        raise ValueError("unknown style " + style)


def add_fans(c, B):
    base.add_fans(c, B)


# ---------------------------------------------------------------------------
# assembly / export / validation


def build_generic_case(case):
    c = make_ctx(case)
    coll = bpy.data.collections.new(case["sku"])
    bpy.context.scene.collection.children.link(coll)
    B = {k: base.Builder() for k in ("frame", "front", "mesh", "fans", "details", "labels", "glass")}
    # All geometry builders resolve their material names through base.MATS when
    # finalized, so give each SKU its own painted material set while building.
    previous_mats = base.MATS
    base.MATS = make_case_materials(case)
    try:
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
        B["glass"].add_box(((x0 + x1) / 2.0, (y0 + y1) / 2.0, c["W"] / 2.0 - 1.5),
                           (x1 - x0, y1 - y0, 3.0), "GlassTint")
        specs = {
            "frame": (1.8, "Frame"),
            "front": (1.2, "Front"),
            "mesh": (0.0, "Perforated Mesh"),
            "fans": (0.55, "Fans"),
            "details": (0.3, "Details"),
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
    finally:
        base.MATS = previous_mats
    return c, coll, objects


def exported_objects(coll, objects):
    return [obj for key, obj in objects.items() if key != "glass"]


def local_bbox(objects):
    mins = Vector((1e9, 1e9, 1e9))
    maxs = Vector((-1e9, -1e9, -1e9))
    for obj in objects:
        for corner in obj.bound_box:
            p = obj.matrix_world @ Vector(corner)
            for i in range(3):
                mins[i] = min(mins[i], p[i])
                maxs[i] = max(maxs[i], p[i])
    return [round(v * 1000.0, 2) for v in mins], [round(v * 1000.0, 2) for v in maxs]


def main():
    build_extra_materials()
    PROOF_DIR.mkdir(parents=True, exist_ok=True)
    OUT_MODELS.mkdir(parents=True, exist_ok=True)
    # clear default scene objects so the source contains only the batch
    for obj in list(bpy.context.scene.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    for coll in list(bpy.context.scene.collection.children):
        bpy.context.scene.collection.children.unlink(coll)

    plan = json.loads(PLAN_PATH.read_text(encoding="utf-8"))
    cases = plan["items"]
    limit = int(os.environ.get("ALL_CASES_LIMIT", "0") or 0)
    if limit > 0:
        cases = cases[:limit]
    do_render = os.environ.get("ALL_CASES_RENDER", "1") != "0"
    built = {}
    validation = {"generated_for_batch": len(cases), "items": []}
    for case in cases:
        if case["builder"] == "fractal":
            c, coll, objects = base.build_case(case)
        else:
            c, coll, objects = build_generic_case(case)
        base.export_case(case, coll, objects)
        mn, mx = local_bbox(exported_objects(coll, objects))
        exp = [-218.0, 0.0, -case["W"] / 2.0, -218.0 + case["L"], case["H"], case["W"] / 2.0]
        dx0, dy0, dz0, dx1, dy1, dz1 = (mn[0] - exp[0], mn[1] - exp[1], mn[2] - exp[2],
                                        mx[0] - exp[3], mx[1] - exp[4], mx[2] - exp[5])
        tol = 5.0
        ok = all(abs(v) <= tol for v in (dx0, dy0, dz0, dx1, dy1, dz1))
        validation["items"].append({
            "key": case["key"], "sku": case["sku"], "style": case["style"],
            "color": case.get("color", "black"), "front_kind": case.get("front_kind", ""),
            "dimensions_mm": [case["L"], case["W"], case["H"]],
            "bbox_min_mm": mn, "bbox_max_mm": mx,
            "deviation_mm": [round(v, 2) for v in (dx0, dy0, dz0, dx1, dy1, dz1)],
            "bbox_ok_within_5mm": ok,
        })
        if not ok:
            print("BBOX_WARN", case["key"], mn, mx, exp)
        else:
            print("BBOX_OK", case["key"], mn, mx)
        built[case["key"]] = (case, c, coll, objects)

    studio, cam = base.setup_studio()

    def save_scene():
        bpy.ops.wm.save_as_mainfile(filepath=str(OUT_BLEND))
        print("SAVED", OUT_BLEND)

    save_scene()

    if do_render:
        # one 620 px hero render per new SKU; the Pop XL also gets a front view
        sc = bpy.context.scene
        sc.render.resolution_x = 620
        sc.render.resolution_y = 620
        sc.render.resolution_percentage = 100
        try:
            sc.eevee.taa_render_samples = 64
        except Exception:
            pass
        for key, (case, c, coll, objects) in built.items():
            for other_key, (_, _, other_coll, _) in built.items():
                other_coll.hide_render = other_key != key
            base.aim_camera(cam, case, c, direction=(0.72, 0.22, 0.64))
            sc.render.filepath = str(PROOF_DIR / (key + ".png"))
            bpy.ops.render.render(write_still=True)
            print("PROOF", key, sc.render.filepath)
        # Pop XL front proof for a closer check of the Pop family recipe
        if "popXL" in built:
            pop = built["popXL"]
            for other_key, (_, _, other_coll, _) in built.items():
                other_coll.hide_render = other_key != "popXL"
            base.aim_camera(cam, pop[0], pop[1], direction=(1.0, 0.12, 0.12))
            sc.render.filepath = str(PROOF_DIR / "popXL-front.png")
            bpy.ops.render.render(write_still=True)
            print("PROOF popXL-front", sc.render.filepath)
        for other_key, (_, _, other_coll, _) in built.items():
            other_coll.hide_render = False

    VALIDATION.write_text(json.dumps(validation, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("VALIDATION", VALIDATION)
    print("DONE", len(built))


if __name__ == "__main__":
    main()
