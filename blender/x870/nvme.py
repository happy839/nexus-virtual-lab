"""NVMe models at the same mounting datum as the X870 board, in millimetres."""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from hardware import *

mat('NV3 solder mask', '182b69', .21, .43)
mat('WD solder mask', '17191e', .2, .55)
mat('Samsung solder mask', '202221', .18, .5)
mat('Orange print', 'f78932', .08, .48)
mat('White label', 'e2e3e2', .04, .61)
mat('Blue print', '242f86', .09, .52)
mat('Black label', '15161a', .05, .56)

def interface(mask, corner, thickness):
    # The common 2280 envelope, mounting cutout and M-key are interface dimensions.
    # Corner chamfers, mask, routing and all populated assemblies are model-specific.
    half = thickness / 2
    edge = [
        (-40,-11+corner),(-40+corner,-11),(35.4,-11),(35.4,-10.12),
        (40,-10.12),(40,5.55),(35.55,5.55),(35.55,6.85),
        (40,6.85),(40,10.12),(35.4,10.12),(35.4,11),
        (-40+corner,11),(-40,11-corner),
    ]
    edge.extend((-40+1.92*cos(pi/2-i*pi/34),1.92*sin(pi/2-i*pi/34)) for i in range(35))
    poly(edge,-half,thickness,mask,.056)
    for z in [half,-half-.039]:
        for i in range(39):
            y=(i-19)*.5
            if 5.2<y<7.18:
                continue
            box(38.06,y,z,3.7,.32,.039,'Contact',0,.06)
        for j in range(24):
            a=pi*(j/24-.5)
            b=a+pi/24
            poly([(-40+r*cos(t),r*sin(t)) for t,r in [(a,1.98),(a,3.32),(b,3.32),(b,1.98)]],z,.037,'Contact')

def chip(x,y,z,w,h,thick,mark):
    box(x,y,z,w,h,thick,'Nylon',.09,.45)
    label(mark,x,y-.8,z+thick+.005,w*.73,1.05,'Smoke')
    disk(x-w*.41,y+h*.37,z+thick,.29,.015,'Graphite',0,12)

def passives(coords,z):
    for x,y,w,d in coords:
        box(x,y,z,w,d,.21,'Solder',.025)
        box(x,y,z+.034,w*.63,d,.25,'Ceramic',.035)

def vias(rows,z):
    for x,y,n,pitch in rows:
        for i in range(n):
            ring(x+i*pitch,y,z,.145,.077,'Solder',12)
            disk(x+i*pitch,y,z,.077,.006,'Carbon',0,10)

# WDS200T2X0E, black retail module without the optional heatsink.
start('sn850x2','WDS200T2X0E substrate')
interface('WD solder mask',.88,.84)
plane('Controller, buffer and two flash packages')
chip(25,0,.42,10.9,11.8,1.19,'WD CONTROLLER')
chip(10,-.44,.42,9.25,10.7,1.05,'DRAM')
chip(-7,.15,.42,14.5,17.1,1.08,'SanDisk')
chip(-25.9,.15,.42,14.5,17.1,1.08,'SanDisk')
passives([(-34+i*2.24,9.48,1.34,.65) for i in range(29)] +
         [(18+i*1.62,-8.48,.75,1) for i in range(10)],.42)
vias([(-33,-9.17,56,1.17),(-30,8.64,20,2.81),(-34,-6.6,13,.79)],.423)
plane('WD Black front label')
box(-.1,0,1.61,69.3,17.95,.135,'Black label',.044,1.18)
label('WD_BLACK',-20.3,-3.25,1.753,22.4,3.8,'Snow')
label('SN850X',4,-2.8,1.753,20,3.9,'Snow')
label('2TB',27.2,-3.1,1.753,9.5,3.56,'Orange print')
box(-.6,.56,1.746,64.5,.24,.014,'Orange print')
label('NVMe SSD',-24,3.35,1.755,13.8,1.46,'Ink')
label('WDS200T2X0E',-6.2,6,1.755,19,1.3,'Ink')
label('PCIe GEN4',23,5.3,1.755,14.2,1.79,'Pearl')
code(7,3.15,1.75,28,1.94)
plane('WD underside')
box(-5,0,-.493,59,16.5,.071,'Black label',.017,1.2)
vias([(-34,-9,62,1.04),(-31,9.1,59,1.07)],-.43)

# MZ-V9E2T0BW. Flash and HMB controller have a different arrangement from SN850X.
start('evo9902','MZ-V9E2T0 PCB')
interface('Samsung solder mask',1.45,.79)
plane('V-NAND and HMB controller')
chip(25,-.48,.395,10.3,10.3,1.05,'SAMSUNG')
chip(7.2,0,.395,14.7,16.8,1.02,'V-NAND')
chip(-14.9,0,.395,15.7,16.8,1.02,'V-NAND')
chip(-29,-3,.395,7.3,6.7,.75,'PMIC')
passives([(-33+i*2.65,-9.6,1.07,.68) for i in range(25) if i%7!=3]+
         [(21+i*1.52,7.94,.69,1.34) for i in range(9)],.395)
vias([(-31,9.76,40,1.57),(-29,8.78,42,1.44),(21,-7.72,16,.83)],.398)
plane('Samsung product artwork')
box(-.6,0,1.445,70,18.4,.122,'Black label',.053,.61)
label('SAMSUNG',-24,-4.6,1.576,18,2.53,'Snow')
label('SSD',-29.8,-.65,1.576,6.4,1.71,'Pearl')
label('990',-12.3,.38,1.576,17.7,5.54,'Snow')
label('EVO',6.1,.38,1.576,15.7,5.54,'Orange print')
label('2TB',27,-.24,1.576,10.25,3.89,'Snow')
label('NVMe M.2',-24.5,5.7,1.576,16.8,1.3,'Pearl')
label('PCIe 4.0 x4 / 5.0 x2',9.4,6.03,1.576,28,1.44,'Ink')
plane('Samsung back copper label')
box(-1,0,-.501,70,17.8,.106,'Copper',.015,1)
box(-1,0,-.527,69.3,17.15,.029,'Carbon',.008,.88)

# SNV3S/1000G, blue 2280 variant (package population follows the reference revision).
start('nv3k1','SNV3S blue PCB')
interface('NV3 solder mask',1.12,.77)
plane('Single-sided NV3 population')
chip(23,-.24,.385,9.5,9.4,1.03,'NVMe')
chip(2.8,-.1,.385,15,17.35,1.02,'Kingston')
chip(-18.3,-.15,.385,15,17.35,1.02,'Kingston')
chip(-30.5,2.1,.385,5,5,.62,'PMIC')
passives([(-34+i*2.42,9.33,1.2,.83) for i in range(28) if i not in [2,8,9,19]]+
         [(-32+i*3.04,-9.74,.84,.58) for i in range(21)],.385)
vias([(-33,-8.8,37,1.78),(-32,8.52,37,1.77),(25,6.21,13,.7)],.39)
plane('Kingston white front label')
box(-.64,0,1.415,68.45,16.55,.134,'White label',.048,1.2)
box(-.64,6.85,1.549,67.75,2.2,.018,'Blue print',0,.18)
label('Kingston',-22.15,-4.17,1.557,20.8,2.91,'Carbon',font='arialbi')
label('NV3',3.63,-2.27,1.557,15.8,4.56,'Blue print')
label('1TB',25.8,-3.1,1.557,11.2,3.85,'Carbon')
label('PCIe 4.0 NVMe M.2',-17.7,.26,1.557,27.1,1.54,'Carbon')
label('SNV3S/1000G',-20.3,3.96,1.557,22.3,1.32,'Carbon')
code(12,3.21,1.552,26,2.45)
plane('Blue board back and test contacts')
for j,x in enumerate([-29,-18.3,2.8,23]):
    for i in range(12):
        y=(i-5.5)*1.34
        disk(x+(i%2)*2,y,-.393,.235,.017,'Contact',0,16)
vias([(-34,-9.15,62,1.04),(-33,9.14,60,1.07)],-.39)

parts=export_parts()
for name, y in [('sn850x2',.032),('evo9902',0),('nv3k1',-.032)]:
    for ob in parts[name].objects:
        ob.location.y=y
bpy.ops.object.select_all(action='DESELECT')
target=Vector((0,0,.005))
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        v=area.spaces.active
        v.clip_start=.0003
        v.region_3d.view_distance=.172
        v.region_3d.view_location=target
        v.region_3d.view_rotation=Vector((.22,-.4,1)).to_track_quat('Z','Y')
        v.overlay.show_overlays=False
        v.shading.color_type='MATERIAL'
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(root/'NVMe2280.blend'),compress=True)
