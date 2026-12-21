"""Build the generation plan for every catalog case that is not modeled yet.

The Fractal entries carry real catalog dimensions. The Chinese retail entries
have no dimensions or product photos in the source data, so their envelopes and
front styles are explicit, reproducible estimates. Running with --write-catalog
also stores those dimensions and fan metadata in pc-hardware.json so Rig.jsx can
place motherboards and expansion parts consistently.
"""
from __future__ import annotations

import argparse
import datetime
import json
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CATALOG = ROOT / "src/data/hardware/pc-hardware.json"
PLAN = Path(__file__).with_name("all_cases_plan.json")
BACKUP = ROOT / ".codex-qa/cases/pc-hardware.before-all.json"

# id (without case-zol-) -> geometry recipe.
# L, W, H are millimetres; they are estimates for these retail rows, not claims
# of official dimensions.
E = {
    # compact / micro-ATX
    "1948359": dict(L=405, W=200, H=435, style="mesh", fan=120, fans=2, rgb=True, brand="SAMA", accent="AccentOrange", relief="hex", cls="compact"),
    "1999765": dict(L=410, W=205, H=440, style="mesh", fan=120, fans=2, rgb=True, brand="HUNTKEY", accent="AccentBlue", relief="hex", cls="compact"),
    "1389602": dict(L=400, W=196, H=430, style="mesh", fan=120, fans=2, rgb=False, brand="SAMA", accent="Silver", cls="compact"),
    "1949786": dict(L=410, W=202, H=438, style="glass", fan=120, fans=2, rgb=True, brand="WANJIA", accent="AccentOrange", cls="compact"),
    "1980881": dict(L=375, W=185, H=390, style="mesh", fan=120, fans=1, rgb=False, brand="POWER TRAIN", accent="Silver", cls="mini"),
    "1268457": dict(L=405, W=200, H=435, style="glass", fan=120, fans=2, rgb=True, brand="AIGO", accent="AccentViolet", cls="compact"),
    "2109051": dict(L=408, W=202, H=438, style="mesh", fan=120, fans=2, rgb=True, brand="HUNTKEY", accent="AccentRed", relief="hex", cls="compact"),
    "1950085": dict(L=405, W=200, H=440, style="aquarium", fan=120, fans=2, rgb=True, brand="WANJIA", accent="AccentOrange", cls="compact"),
    "2125241": dict(L=415, W=210, H=445, style="aquarium", fan=120, fans=2, rgb=True, brand="MSI", accent="AccentGold", cls="compact"),
    "2125072": dict(L=405, W=202, H=438, style="mesh", fan=120, fans=2, rgb=False, brand="POWER TRAIN", accent="Silver", cls="compact"),
    "2166582": dict(L=420, W=212, H=445, style="aquarium", fan=120, fans=2, rgb=True, brand="MSI", accent="AccentGold", cls="compact"),
    "2136119": dict(L=405, W=200, H=435, style="mesh", fan=120, fans=2, rgb=False, brand="AIGO", accent="AccentBlue", cls="compact"),
    "1841482": dict(L=410, W=210, H=445, style="aquarium", fan=120, fans=2, rgb=True, brand="HUNTKEY", accent="AccentTeal", cls="compact"),
    "1490098": dict(L=405, W=200, H=438, style="aquarium", fan=120, fans=2, rgb=True, brand="WANJIA", accent="AccentOrange", cls="compact"),
    "1435136": dict(L=410, W=210, H=442, style="glass", fan=120, fans=2, rgb=True, brand="HUNTKEY", accent="AccentTeal", cls="compact"),
    "1935497": dict(L=405, W=205, H=442, style="aquarium", fan=120, fans=2, rgb=True, brand="AIGO", accent="AccentOrange", cls="compact"),
    "2115692": dict(L=415, W=210, H=445, style="aquarium", fan=120, fans=2, rgb=True, brand="VALKYRIE", accent="AccentTeal", cls="compact"),
    "1947816": dict(L=410, W=210, H=445, style="aquarium", fan=120, fans=2, rgb=True, brand="AIGO", accent="AccentTeal", cls="compact"),
    "377901": dict(L=398, W=205, H=430, style="aluminum", fan=120, fans=1, rgb=False, brand="JONSBO", accent="Silver", cls="compact"),
    "1948017": dict(L=405, W=205, H=438, style="mesh", fan=120, fans=2, rgb=False, brand="SAMA", accent="AccentTeal", relief="hex", cls="compact"),
    "2166289": dict(L=415, W=205, H=440, style="mesh", fan=120, fans=2, rgb=False, brand="JONSBO", accent="Silver", relief="slats", cls="compact"),
    "1981741": dict(L=420, W=212, H=445, style="aquarium", fan=120, fans=2, rgb=True, brand="JONSBO", accent="Silver", cls="compact"),
    # mid tower
    "1935586": dict(L=450, W=210, H=465, style="glass", fan=140, fans=2, rgb=True, brand="AIGO", accent="AccentViolet", cls="mid"),
    "1948010": dict(L=452, W=210, H=468, style="mesh", fan=140, fans=2, rgb=False, brand="SAMA", accent="AccentRed", cls="mid"),
    "1235067": dict(L=448, W=206, H=462, style="solid", fan=120, fans=2, rgb=False, brand="HUNTKEY", accent="Silver", cls="mid"),
    "1389598": dict(L=452, W=210, H=468, style="mesh", fan=140, fans=2, rgb=False, brand="SAMA", accent="AccentRed", relief="slats", cls="mid"),
    "1999756": dict(L=468, W=215, H=490, style="mesh", fan=120, fans=3, rgb=True, brand="HUNTKEY", accent="AccentViolet", relief="hex", cls="mid", shroud=108),
    "2161177": dict(L=450, W=212, H=470, style="glass", fan=140, fans=2, rgb=True, brand="AIGO", accent="AccentViolet", cls="mid"),
    "1277799": dict(L=468, W=212, H=486, style="solid", fan=120, fans=2, rgb=False, brand="COOLER MASTER", accent="AccentRed", cls="mid"),
    "1099796": dict(L=462, W=210, H=480, style="solid", fan=140, fans=2, rgb=False, brand="SAMA", accent="Silver", cls="mid"),
    "2180707": dict(L=472, W=216, H=488, style="mesh", fan=120, fans=3, rgb=True, brand="MSI", accent="AccentRed", relief="hex", cls="mid", shroud=106),
    "2118284": dict(L=455, W=215, H=485, style="aquarium", fan=140, fans=2, rgb=True, brand="ASUS", accent="AccentBlue", cls="mid"),
    "2090335": dict(L=465, W=215, H=486, style="mesh", fan=120, fans=3, rgb=True, brand="VALKYRIE", accent="AccentViolet", relief="hex", cls="mid", shroud=104),
    "1955915": dict(L=468, W=220, H=490, style="mesh", fan=120, fans=3, rgb=False, brand="COUGAR", accent="AccentOrange", relief="hex", cls="mid", shroud=108),
    "1955966": dict(L=480, W=220, H=495, style="mesh", fan=160, fans=2, rgb=False, brand="LIAN LI", accent="Silver", relief="hex", cls="mid"),
    "2150533": dict(L=460, W=230, H=500, style="aquarium", fan=120, fans=3, rgb=True, brand="JONSBO", accent="AccentGold", cls="mid", shroud=118),
    "2180704": dict(L=485, W=220, H=500, style="mesh", fan=120, fans=3, rgb=True, brand="MSI", accent="AccentRed", relief="hex", cls="mid", shroud=118),
    "2180705": dict(L=485, W=220, H=500, style="mesh", fan=120, fans=3, rgb=True, brand="MSI", accent="AccentRed", relief="hex", cls="mid", shroud=118, color="white"),
    "2172438": dict(L=485, W=220, H=500, style="glass", fan=120, fans=3, rgb=True, brand="MSI", accent="Silver", cls="mid", shroud=118),
    "1313096": dict(L=466, W=216, H=484, style="mesh", fan=120, fans=3, rgb=False, brand="LIAN LI", accent="Silver", relief="hex", cls="mid", shroud=102),
    "2131234": dict(L=482, W=220, H=500, style="mesh", fan=160, fans=2, rgb=False, brand="LIAN LI", accent="Bronze", relief="wood", cls="mid"),
    "1432961": dict(L=476, W=232, H=492, style="aquarium", fan=120, fans=3, rgb=True, brand="TUF", accent="AccentGold", cls="mid", shroud=110),
    "2170761": dict(L=478, W=230, H=500, style="aquarium", fan=120, fans=3, rgb=True, brand="ROG", accent="AccentRed", cls="mid", shroud=118),
    # full tower
    "1373371": dict(L=500, W=225, H=540, style="solid", fan=140, fans=2, rgb=False, brand="SAMA", accent="Silver", cls="full"),
    "2173465": dict(L=520, W=235, H=560, style="mesh", fan=200, fans=2, rgb=True, brand="HAF", accent="AccentOrange", relief="hex", cls="full"),
}

DEFAULTS = dict(relief="none", color="black", fd=18, foot=12, cover=0, shroud=124)
DESIGNS = json.loads(Path(__file__).with_name("case_designs.json").read_text(encoding="utf-8"))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--write-catalog", action="store_true")
    args = ap.parse_args()

    data = json.loads(CATALOG.read_text(encoding="utf-8"))
    by_id = {x["id"]: x for x in data["items"]}
    all_cases = [x for x in data["items"] if x.get("type") == "Case"]
    assert len(all_cases) == 51, len(all_cases)
    zol = [x for x in all_cases if x["id"].startswith("case-zol-")]
    assert len(zol) == 45, len(zol)
    zids = {x["id"].split("case-zol-")[1] for x in zol}
    assert zids == set(E), (sorted(zids - set(E)), sorted(set(E) - zids))

    items = []
    # Pop XL uses its real catalog dimensions and the proven Fractal pop recipe.
    pop = by_id["case-fd-pop-xl-air"]
    dims = pop["compatible"]["dimensions"]
    items.append(dict(
        key="popXL", sku=pop["id"], label=pop["name"], L=float(dims[0]), W=float(dims[1]), H=float(dims[2]),
        fd=18, foot=15, fan=120, fans=3, rgb=True, slots=7, pattern="pop",
        style="fractal-pop", relief="hex", color="black", brand="Fractal", accent="Silver",
        url=pop.get("source", ""), cls="full", shroud=124, cover=0, builder="fractal",
        dimensions_basis="catalog", reference="blender/x870/cases.py:pop-pattern",
        notes="Fractal Pop XL Air RGB. Built with the existing photo-checked pop pattern: mesh upper front, solid lower cover, top hex tiles, 3x120 mm RGB front fans.",
    ))

    for item in zol:
        zid = item["id"].split("case-zol-")[1]
        e = dict(DEFAULTS)
        e.update(E[zid])
        e.update(DESIGNS.get(zid, {}))
        cls = e["cls"]
        if e.get("feet") == "round":
            foot = 16
        elif e.get("feet") == "skid":
            foot = 10
        elif e["style"] == "aquarium" or e["style"] == "curved":
            foot = 14
        else:
            foot = e["foot"] if cls != "mini" else 10
        fd = e["fd"] if e["style"] not in ("solid",) else 20
        shroud = e.get("shroud", 124)
        total = e["fan"] * e["fans"] + 2.0 * (e["fans"] - 1)
        available = e["H"] - 12.0 - (shroud + 4.0)
        assert available >= total + 2.0, (zid, item["name"], available, total)
        exp = item["compatible"].get("pcieSlots")
        slots = int(exp) if exp else (4 if cls == "compact" else 7)
        dims_basis = (
            f"estimated: {e['L']:.0f} x {e['W']:.0f} x {e['H']:.0f} mm for this batch; "
            "catalog supplied no dimensions or product photo; class/form and stated max GPU/cooler limits were respected"
        )
        note = (
            f"Public product cues: {e.get('notes', '')} "
            f"Blender interpretation in the '{e['style']}' family with a {e['fans']}x{e['fan']} mm front fan layout; "
            "dimensions remain estimates and the mesh is not a verified 1:1 replica."
        )
        items.append(dict(
            key="z" + zid, sku=item["id"], label=item["name"], L=float(e["L"]), W=float(e["W"]), H=float(e["H"]),
            fd=float(fd), foot=float(foot), fan=int(e["fan"]), fans=int(e["fans"]), rgb=bool(e["rgb"]),
            slots=slots, style=e["style"], relief=e.get("relief", "none"), color=e.get("color", "black"),
            brand=e["brand"], accent=e["accent"], cls=cls, shroud=float(shroud), cover=float(e.get("cover", 0)),
            front_kind=e.get("front_kind", ""), light=e.get("light", "off"), lcd=bool(e.get("lcd", False)),
            handle=e.get("handle", False), feet=e.get("feet", "angular"), frame_c=float(e.get("frame_c", 10)),
            pillars=bool(e.get("pillars", True)), wood=e.get("wood", "Walnut"),
            skeleton=bool(e.get("skeleton", False)), design_notes=e.get("notes", ""),
            builder="generic", dimensions_basis=dims_basis, reference="",
            notes=note, pcieSlotsCatalog=exp,
        ))

    assert len(items) == 46
    plan = {
        "generated_at": datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds"),
        "catalog": "src/data/hardware/pc-hardware.json",
        "generator": "blender/x870/all_cases.py",
        "plan_generator": "blender/x870/make_all_plan.py",
        "note": "The 45 case-zol rows have no dimensional drawings or photos in this workspace. Their dimensions/style are explicit estimates, recorded separately from verified Fractal dimensions.",
        "items": items,
    }
    PLAN.write_text(json.dumps(plan, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("PLAN", PLAN, len(items))
    for it in items:
        if it["builder"] == "fractal":
            print(it["key"], it["sku"], [it["L"], it["W"], it["H"]], it["style"], "fractal-reference")
        else:
            print(it["key"], it["sku"], [it["L"], it["W"], it["H"]], it["style"], it["color"], it.get("front_kind") or it.get("relief"), f"{it['fans']}x{it['fan']}", "rgb" if it["rgb"] else "no-rgb")

    if args.write_catalog:
        if not BACKUP.exists():
            shutil.copy2(CATALOG, BACKUP)
        for it in items:
            cat = by_id[it["sku"]]
            comp = cat["compatible"]
            comp["dimensions"] = [it["L"], it["W"], it["H"]]
            if it["builder"] == "fractal":
                continue
            comp["front"] = it["style"]
            comp["fanSize"] = it["fan"]
            comp["frontFans"] = it["fans"]
            comp["rearFan"] = True
        CATALOG.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print("WROTE catalog dimensions/fan metadata for", len(items), "cases")


if __name__ == "__main__":
    main()
