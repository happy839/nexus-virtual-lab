import json
import sys
from pathlib import Path

import bpy

sys.path.insert(0, str(Path(__file__).resolve().parent))
import all_cases as batch
import cases as base


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    batch.build_extra_materials()
    plan = json.loads(batch.PLAN_PATH.read_text(encoding="utf-8"))["items"]
    cases = {case["key"]: case for case in base.CASES}
    cases.update({case["key"]: case for case in plan})
    for case in cases.values():
        exact = case.get("builder", "fractal") == "fractal"
        _, collection, objects = (base.build_case if exact else batch.build_generic_case)(case)
        base.export_case(case, collection, objects)
        for obj in list(collection.objects):
            bpy.data.objects.remove(obj, do_unlink=True)
        bpy.data.collections.remove(collection)
        for mesh in list(bpy.data.meshes):
            if mesh.users == 0:
                bpy.data.meshes.remove(mesh)


if __name__ == "__main__":
    main()
