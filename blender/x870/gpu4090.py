"""GeForce RTX 4090 SUPRIM X 24G -- 336 x 142 x 78 mm, 3 DP 1.4a + 1 HDMI 2.1a, 16-pin.

Run in a fresh Blender background process:
  blender -b --factory-startup --python-exit-code 1 -P blender/x870/gpu4090.py -- --proof

Local build frame (same as the suprim block in tower.py): x = length, y = card height
(+PCIe edge, -top edge), z = thickness (+ fan side). Selects and exports only the
gpu4090 part, so public/models/x870/gpu4090.glb replaces nothing else.
"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from hardware import *
from math import tau

start('gpu4090', 'Suprim X 4090 PCB', down)

# --- PCB: 276 mm board, x16 goldfinger with key notch, back stiffener.
box(-22, 2, -30, 276, 130, 1.7, 'Mask', .45, 4)
box(-22, 2, -28.2, 248, 120, 1.1, 'Substrate', .3, 3)
box(-72, 68, -30, 93, 9, 1.6, 'Mask', .3)
for j in range(82):
    if j != 11:
        for z in (-30.1, -28.4):
            box(-112 + j, 69, z, .67, 5.7, .11, 'Contact')
for i in range(6):  # 16-pin input stage on the far edge of the board
    box(-124 + i * 9, 58, -28.5, 6, 6, .6, 'Graphite', .3)

# --- Vapor chamber covering GPU + memory, die pedestal above it.
plane('Vapor chamber', down)
box(-8, 2, -19, 250, 116, 5, 'Copper', .5, 3)
box(4, 2, -14, 66, 66, 2.6, 'Copper', .35, 2)
box(4, 2, -11.4, 44, 40, .5, 'Nickel', .2, 2)

# --- Three fin banks with different lengths: the 4090 stack is taller and is split
#     for airflow control instead of one uniform block.
plane('Tri fin banks', down)
for x0, count, height in ((-160, 60, 124), (-46, 50, 104), (56, 56, 124)):
    for i in range(count):
        box(x0 + i * 1.86, 2, -13, .6, height, 34, 'Foil', 0, 3)
# heat pipes crossing the banks behind the chamber
for y in (-40, -13, 14, 41):
    box(-2, y, -12, 310, 5.2, 5.2, 'Heatpipe', 2.2, 3)
# fans and cowl rings; each fan recessed 3 mm behind a brushed surround
for x in (-108, 0, 108):
    fan(x, 0, 27, 50, 9, blade='Graphite', mirror=-1 if x == 0 else 1)
    for i in range(48):
        a = tau * i / 48
        b = tau * (i + 1) / 48

        def arc_x(t, r, x=x):
            return x + r * cos(t), r * sin(t)

        def edge_x(t, x=x):
            d = min(54.4 / abs(cos(t) or .001), 67 / abs(sin(t) or .001))
            return arc_x(t, d)

        poly([arc_x(a, 50.6), edge_x(a), edge_x(b), arc_x(b, 50.6)], 29, 10,
             'Brushed' if i % 24 < 12 else 'Anodized')
    ring(x, 0, 39.0, 52.4, 50.6, 'Smoke', 72)
    ring(x, 0, 30.4, 59, 52.6, 'Basalt', 72)

# --- Shroud: angular frame, chamfered corners, slotted vents and accent bars.
plane('Shroud', down)
box(0, -67, 31, 330, 8.5, 8, 'Anodized', .6, 1)
box(0, 67, 31, 330, 8.5, 8, 'Anodized', .6, 1)
box(-165, 0, 31, 7, 142, 8, 'Anodized', .6, 1)
box(165, 0, 31, 7, 142, 8, 'Anodized', .6, 1)
# chamfer facets: a 4090 SUPRIM X shroud is faceted rather than a rounded shell
for sx in (-1, 1):
    for sy in (-1, 1):
        x = 160 * sx
        y = 64 * sy
        poly([(x, y), (x - 18 * sx, y), (x, y - 15 * sy)], 30, 9, 'Basalt', .55)
        poly([(x - 4 * sx, y - 4 * sy), (x - 15 * sx, y - 4 * sy), (x - 4 * sx, y - 12 * sy)],
             39.2, .8, 'Brushed', .3)
# divider strips between the fans and vent slots along both rails
for x in (-54, 54):
    poly([(x - 4, -66), (x + 4, -66), (x + 4, 66), (x - 4, 66)], 31, 8, 'Basalt', .5)
for x in (-150, -90, -30, 30, 90, 150):
    for i in range(4):
        box(x + i * 4, -67, 38.1, 1.6, 7.2, 1.0, 'Graphite', .2)
        box(x + i * 4, 67, 38.1, 1.6, 7.2, 1.0, 'Graphite', .2)
# three-bar accents radiating from every fan, plus mounting screws
for x in (-108, 0, 108):
    for sy in (-1, 1):
        for j in range(3):
            box(x + (j - 1) * 9, sy * 60, 38.3, 1.8, 6.4, .8, 'Anodized', .2)
    for a, b in ((-1, -1), (1, -1), (-1, 1), (1, 1)):
        screw(x + a * 45, b * 53, 38.9, 2.1)
label('GEFORCE RTX', -104, 62, 39.2, 86, 4.2, 'Pearl')
label('TRI FROZR 3S', 104, 62, 39.2, 56, 3.4, 'Snow')

# --- Metal backplate with a flow-through opening over the third fan.
plane('Backplate', down)
box(-58, 2, -38.8, 206, 136, 6.4, 'Basalt', .65, 4)
box(157, 2, -38.8, 14, 136, 6.4, 'Basalt', .65, 3)
box(98, -57, -38.8, 106, 28, 6.4, 'Basalt', .65, 3)
box(98, 58, -38.8, 106, 26, 6.4, 'Basalt', .65, 3)
for i in range(29):  # fins seen through the vent
    box(46 + i * 3.65, 2, -32.4, .7, 96, 18, 'Foil', 0, 2)
for i in range(7):
    box(48 + i * 14.6, 2, -34.6, 1.6, 100, 1.4, 'Graphite', .3)
for s in (-1, 1):
    box(0, s * 66, -39.2, 322, 8, 4.6, 'Brushed', .8, 3)
for x in (-150, -40, 60, 150):
    for y in (-55, 55):
        disk(x, y, -39.4, 2.5, 1.3, 'Carbon')
label('GEFORCE RTX', -118, -40, -39.3, 80, 7.6, 'Smoke')
label('4090', -118, -24, -39.3, 30, 7.6, 'Smoke')
label('24GB GDDR6X  /  PCIe 4.0 x16', 66, 44, -39.3, 88, 3.2, 'Smoke')

# --- Rear bracket: 3 x DisplayPort 1.4a + 1 x HDMI 2.1a, vents, thumbscrew.
plane('Display outputs', down)
box(-165, 1, -37, 2.4, 138, 74, 'Brushed', .45, 3)
for y, tall in ((40, 11), (14, 11), (-12, 11), (-38, 12)):
    box(-167.2, y, -11, 4.4, tall, 22, 'Nickel', .6)
    box(-168.2, y, -9.2, 1.2, tall - 2.4, 18.4, 'Carbon', .3)
    for k in (-1, 1):
        box(-168.6, y, k * 6.4, 1, tall - 3, 3.2, 'Foil', .2)
for sy in (-1, 1):  # bracket exhaust slots either side of the port stack
    for i in range(6):
        box(-166.3, -58 + i * 21, sy * 22, .8, 9, 9, 'Basalt', .2)
box(-166.3, 62, -25, 1.2, 6, 50, 'Graphite', .3)
disk(-166.4, 58, 30, 4, 2.4, 'Nickel', .5)
disk(-166.4, 58, 32.4, 3.1, .5, 'Anodized', .2)

# --- Top edge rail with branding and the 16-pin (12VHPWR) socket.
#     Identity plane: x = length, y = thickness, z = card height.
plane('Top rail')
box(-4, 0, 58, 328, 68, 8, 'Basalt', .8, 3)
box(124, 0, 58, 46, 68, 8, 'Smoke', .85, 3)
label('GEFORCE RTX', -96, 0, 66.2, 112, 10.6, 'Pearl')
label('4090', -18, 0, 66.2, 24, 11, 'Snow')
label('SUPRIM X', 68, 0, 66.2, 50, 8.6, 'Snow')
box(30, 0, 62, 26, 13, 8.4, 'Carbon', .6)
for i in range(6):
    for sy in (-1, 1):
        box(19 + i * 4.2, sy * 3.1, 70.4, 3.1, 2.6, .3, 'Contact')
for sy in (-1, 1):
    box(14.4, sy * 3.1, 70.4, 1.6, 2.2, .3, 'Nickel')
label('12VHPWR', 30, 8.6, 62.2, 20, 2.1, 'Snow')
box(140, 0, 64, 12, 7, 4.2, 'Graphite', .4)  # dual BIOS switch
label('BIOS', 140, 0, 68.4, 9, 1.8, 'Pearl')

parts = export_parts()

sc.world = bpy.data.worlds.new('Studio')
sc.world.color = (.055, .062, .075)
target = Vector((0, 0, 0))
for x, y, z, power, w, d, col in [
    (-.62, -.48, .55, 5.5, .55, .34, (1, .95, .88)),
    (.42, -.36, .12, 1.9, .18, .55, (.80, .87, 1)),
    (.1, .40, .38, 2.6, .5, .18, (1, .93, .86)),
    (-.1, -.1, -.42, 1.5, .6, .6, (.86, .90, 1)),
]:
    data = bpy.data.lights.new('Softbox', 'AREA')
    data.shape = 'RECTANGLE'
    data.energy = power
    data.size = w
    data.size_y = d
    data.color = col
    ob = bpy.data.objects.new('Softbox', data)
    sc.collection.objects.link(ob)
    ob.location = (x, y, z)
    ob.rotation_euler = (target - ob.location).to_track_quat('-Z', 'Y').to_euler()
cam = bpy.data.objects.new('Assembly', bpy.data.cameras.new('Lens'))
sc.collection.objects.link(cam)
cam.location = (-.34, -.50, .40)
cam.rotation_euler = (target - cam.location).to_track_quat('-Z', 'Y').to_euler()
cam.data.lens = 72
cam.data.clip_start = .001
sc.camera = cam
sc.render.engine = 'CYCLES'
sc.cycles.samples = 20
sc.cycles.use_denoising = True
sc.render.resolution_x = 1200
sc.render.resolution_y = 940
sc.render.resolution_percentage = 100
sc.view_settings.view_transform = 'AgX'
bpy.ops.object.select_all(action='DESELECT')
for area in bpy.context.screen.areas:
    if area.type == 'VIEW_3D':
        v = area.spaces.active
        v.clip_start = .0003
        v.region_3d.view_distance = .55
        v.region_3d.view_location = target
        v.region_3d.view_rotation = cam.rotation_euler.to_quaternion()
        v.overlay.show_overlays = False
        v.shading.color_type = 'MATERIAL'
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(root / 'GPU4090.blend'), compress=True)
if '--proof' in sys.argv:
    shot = root.parents[1] / '.codex-qa/rtx4090'
    shot.mkdir(parents=True, exist_ok=True)
    sc.render.filepath = str(shot / 'gpu.png')
    bpy.ops.render.render(write_still=True)