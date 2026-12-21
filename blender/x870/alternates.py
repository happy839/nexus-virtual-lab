import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from hardware import *

mat('Intel green','224740',.25,.51)
mat('Cocoa','74372a',.09,.39)
mat('Oat','d8b896',.12,.45)
mat('Indigo','18304b',.22,.45)
mat('Micron blue','0085c7',.28,.41)
mat('Satin','9ea5aa',.54,.44)

start('raptor','LGA1700')
# Registration cutouts along both long edges.
side=[(18.75,-22.5),(18.75,-17),(17.63,-16.5),(17.63,-15.2),(18.75,-14.7),
      (18.75,14.7),(17.63,15.2),(17.63,16.5),(18.75,17),(18.75,22.5)]
poly(side+[(-x,-y) for x,y in side],0,1.14,'Intel green',.13)
poly([(-18,22),(-15.2,22),(-18,19.2)],1.14,.02,'Contact')
for i in range(40):
    for j in range(48):
        if (15<=i<25 and 13<=j<35) or (i in (0,39) and j in (6,7,40,41)):continue
        x=(i-19.5)*.89;y=(j-23.5)*.889
        box(x,y,-.038,.57,.64,.039,'Contact',0,.12)
for x in range(-3,4):
    for y in range(-6,7):
        box(x*1.12,y*1.38,-.36,.79,1.13,.36,'Solder')
        box(x*1.12,y*1.38,-.39,.67,.62,.05,'Ceramic')
plane('Stepped heat spreader')
box(0,0,1.14,33.8,39.2,1.12,'Foil',.34,2.4)
box(0,0,2.2,30.7,38.1,1.97,'Nickel',.48,1.23)
for s in [-1,1]:
    box(s*16.3,0,1.17,2.8,14.7,1.65,'Brushed',.21,.73)
    for i in range(14):
        box(i*1.11-7.2,s*20.91,1.14,.6,1.17,.05,'Contact',0,.1)
label('intel',-.7,-10,4.19,10.7,3.98,'Smoke')
label('CORE i7',0,-4,4.19,18.4,4.33,'Smoke')
for j,s in enumerate(['i7-14700K','LGA1700','INTEL']):
    label(s,0,1.3+j*2.63,4.19,[13,8,7][j],1.57,'Smoke')
for i in range(12):
    for j in range(12):
        if (i*j+5*i+2*j)%11<5 or not j or i==11:
            box(8.9+.34*i,12.1+.34*j,4.19,.34,.34,.02,'Graphite')

start('mx500','CT1000MX500SSD1')
box(0,-1.9,-3.5,69.85,96.2,4.32,'Satin',.8,2.2)
box(0,-.6,.82,69.2,98.2,.42,'Graphite',.1,2)
box(0,0,1.24,69.85,100,2.26,'Nickel',.66,2)
for s in [-1,1]:
    for y in [-35.9,40]:
        disk(s*30.86,y,-3.61,2.28,.13,'Foil')
        disk(s*30.86,y,-3.63,1.6,.16,'Carbon')
box(0,-1,3.5,57.5,74,.11,'Indigo',.04,2)
box(0,-21,3.61,57.5,23,.04,'Micron blue')
label('crucial',0,-22,3.67,45,10,'Snow')
label('by Micron',11,-14,3.67,18,2,'Snow')
label('MX500',0,4,3.65,43,10,'Snow')
label('2.5-INCH SOLID STATE DRIVE',0,14,3.65,45,2.5,'Pearl')
for j in range(9):box(0,21+j*1.3,3.62,53,.39,.03,'Blue')
box(0,-3,-3.68,48,65,.18,'Snow',.06,2)
plane('SATA keys')
for x,n in [(-15,15),(8,7)]:
    box(x,47,-3.5,n*1.27+5,3,3.53,'Carbon')
    box(x,48,-.65,n*1.27+2,4,.61,'Nylon')
    for i in range(n):
        box(x+(i-(n-1)/2)*1.27,48,.01,.74,3.85,.07,'Contact')
    box(x-n*.635-.87,48,-1.8,1,4,2.45,'Nylon')

start('noctua','SecuFirm')
box(0,0,0,39,42,9,'Nickel',.89,2)
box(0,0,9,18,92,6,'Foil',1,2)
for s in [-1,1]:
    for j in range(6):disk(0,40*s,15+j*1.4,4,.85,'Nickel',.3)
    screw(0,40*s,23,4.35)
plane('U12S fin stack')
for i in range(50):
    z=34+i*2.36
    box(0,0,z,44.5,125,.58,'Satin',.12,3)
    for a in [-1,1]:
        for b in [-1,1]:
            box(a*22,b*32,z,2.1,47,.57,'Nickel')
for s in [-1,1]:
    for i in range(5):
        x=(i-2)*7.1
        y=s*[29,49,34,48,26][i]
        disk(x,y,26,3,130,'Nickel',.42)
        disk(x,y,155.7,2.33,2.3,'Brushed',.9)
        for j in range(19):
            angle=j*pi/36
            disk(x,s*(12+(abs(y)-12)*sin(angle)),4+23*(1-cos(angle)),3,4.7,'Nickel',1.1)
        box(x,0,3,6,26,5,'Nickel',1.4)
box(0,0,151.6,44,124,1,'Brushed',.23,2)
label('noctua',0,0,152.63,27,6,'Graphite',pi/2)
for s in [-1,1]:
    for x in [-15,15]:disk(x,13*s,152.63,2,.09,'Smoke')
plane('NF-F12 PWM',right)
box(-94,0,22.5,120,120,18.5,'Oat',1.3,6)
fan(-94,0,41,56.1,7,'noctua','Cocoa')
# Stationary guide vanes behind the NF-F12 rotor.
for j in range(11):
    a=tau*j/11
    def vane(r,t):return -94+r*cos(a+t),r*sin(a+t)
    poly([vane(14,0),vane(55,.13),vane(55,.19),vane(14,.12)],42,.44,'Oat',.15)
ring(-94,0,46.32,58,56.1,'Oat',64)
for a in [-1,1]:
    for b in [-1,1]:
        x=-94+a*51;y=b*51
        box(x,y,41,18,18,6,'Cocoa',.86,3)
        disk(x,y,47,3.6,.12,'Basalt')
        ring(x,y,47.14,3.7,3,'Oat')
        box(-94+a*35,b*60,-19,1.8,1.8,60,'Nickel',.58)
        box(-94+a*42,b*60,39,16,1.8,1.8,'Nickel',.6)
parts=export_parts()
for p,xyz in dict(raptor=(-122,30,30),mx500=(121,20,30),noctua=(0,0,0)).items():
    for ob in parts[p].objects:ob.location=Vector(xyz)*.001
bpy.ops.object.select_all(action='DESELECT')
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        v=area.spaces.active;v.clip_start=.0003;v.region_3d.view_distance=.46;v.region_3d.view_location=(0,0,.06)
        v.overlay.show_overlays=False;v.shading.color_type='MATERIAL'
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(root/'Alternates.blend'),compress=True)
