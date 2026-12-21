import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from hardware import *
from cases import Builder, add_board_port_trim, add_cable_deck, add_tray_panel
start('ryzen','AM5 substrate')
box(0,0,0,39.7,39.7,1.31,'Substrate',.21,1)
poly([(-19,-19),(-16.6,-19),(-19,-16.6)],1.31,.04,'Contact')
for i in range(43):
    for j in range(43):
        if (16<=i<27 and 16<=j<27) or (i in (0,42) and j in (0,42)):continue
        disk((i-21)*.87,(j-21)*.87,-.045,.297,.05,'Contact',0,8)
plane('Scalloped nickel lid')
outline=[]
for k in range(4):
    def turn(x,y):
        for _ in range(k):x,y=-y,x
        return x,y
    for x,y in [(-15,-15),(-13,-15),(-12,-18.7),(-7,-18.7),(-6,-14.4),(6,-14.4),(7,-18.7),(12,-18.7),(13,-15)]:
        outline.append(turn(x,y))
    for i in range(-4,5):
        for j in [16.1,17.8]:
            a,b=turn(i*1.12,-j)
            box(a,b,1.31,.76,1.22,.52,'Solder',.075)
            box(a,b,1.83,.5,.81,.07,'Ceramic')
poly(outline,1.3,3.45,'Nickel',.37)
label('AMD RYZEN 7 7800X3D',0,-10,4.76,23,1.42,'Graphite')
label('AMD',-8,-4.8,4.76,9,2.4,'Graphite')
label('RYZEN',0,.4,4.76,25,5.27,'Graphite')
for i,t in enumerate(['100-000000910','DIFFUSED IN TAIWAN','MADE IN MALAYSIA','© 2022 AMD']):
    label(t,3.7,6+i*1.47,4.76,11,.82,'Smoke')
for i in range(15):
    for j in range(15):
        if not i or j==14 or (19*i+7*j+i*j)%17<7:box(-11+i*.39,5.6+j*.39,4.76,.39,.39,.015,'Graphite')

start('barracuda','ST2000DM008',up)
box(0,0,-10.1,101.6,143,17.9,'Basalt',1.2,4)
box(0,-.5,7.8,100,144,1.63,'Nickel',.52,5)
disk(0,-22,9.43,45,.32,'Brushed',.12,72)
ring(0,-22,9.78,44,43.3,'Nickel',72)
box(0,1,9.8,83,106,.22,'Snow',.1,4)
box(0,-47,10.02,78,6,.04,'Green')
label('Seagate',-18,-36,10.04,34,6,'Carbon')
label('BarraCuda',-14,-22,10.04,44,6.3,'Carbon')
label('2TB',23,-25,10.04,22,10,'Carbon')
for j,t in enumerate(['COMPUTE    /    3.5 HDD','ST2000DM008     SATA 6Gb/s','7200 RPM     256 MB CACHE','+5V DC      +12V DC']):
    label(t,-10,-10+j*5,10.05,51,2.25,'Carbon')
for x in [-20,20]:code(x,15,10.05,32,8)
label('CE    FCC    UKCA    RoHS',0,28,10.05,62,5,'Graphite')
label('Do not cover breather hole    /    SATA',0,43,10.05,66,2.2,'Graphite')
for a in [-1,1]:
    for y in [-62,-7,61]:screw(45*a,y,9.43,2.46)
box(0,40,-10.3,87,54,.5,'Substrate',0,4)
for i in range(8):box(-36+i*9,40,-11,6,11,.7,'Carbon')
for x,n in [(-21,15),(3,7)]:
    box(x,72,-6,n*1.27+5,3,5,'Carbon')
    for i in range(n):box(x+(i-(n-1)/2)*1.27,72,-1,.71,3,.17,'Contact')


start('suprim','Suprim X PCB',down)
box(-32,2,-30,269,130,1.7,'Mask',.45,4)
box(-72,69,-30,93,9,1.6,'Mask')
for j in range(82):
    if j!=11:
        for z in [-30.1,-28.4]:box(-112+j,70,z,.67,5.7,.11,'Contact')
box(-35,1,-39,265,134,8,'Smoke',.85,6)
for i in range(11):
    box(102+i*5.7,0,-39,2.67,125,9,'Foil',.55,1)
for s in [-1,1]:
    box(0,s*65,-38.5,334,9,6,'Brushed',.91,3)
for x in [-145,-48,48,145]:
    for y in [-56,56]:
        disk(x,y,-40,2.6,1.4,'Carbon')
plane('Twin fin banks',down)
for i in range(164):
    if abs(i-82)<3:continue
    box(-163+i*2,1,-27, .65,125,47,'Foil',0,3)
for y in [-46,-27,28,46]:
    box(0,y,17,323,5,5,'Brushed',1.7)
for x in [-111,0,111]:
    fan(x,0,27,51,9,blade='Graphite',mirror=-1 if x==0 else 1)
    for i in range(48):
        a=tau*i/48;b=tau*(i+1)/48
        def arc(t,r):return x+r*cos(t),r*sin(t)
        def edge(t):
            d=min(55.5/abs(cos(t) or .001),69/abs(sin(t) or .001))
            return arc(t,d)
        poly([arc(a,51.6),edge(a),edge(b),arc(b,51.6)],22,14,'Brushed' if i%24<12 else 'Foil')
    ring(x,0,36.1,53.7,51.6,'Smoke',72)
    for s in [-1,1]:
        poly([(x-54,68*s),(x-35,46*s),(x+12,68*s)],36,1.7,'Smoke',.36)
        for j in range(3):box(x+27+j*6,58*s,36,2.8,13,1.2,'Pearl',.32)
        screw(x-47,s*59,37.7)
plane('Side rail')
for x in [-153,-113,-73,-33,7,47,87,127]:
    for i in range(9):
        box(x+i*4,-3,61.6,1,24,.89,'Graphite')
box(-61,23,62.9,205,20,7.4,'Basalt',.8,3)
label('GEFORCE RTX',-82,23,70.5,122,10,'Pearl')
box(111,14,63,105,35,7,'Smoke',.86,6)
label('SUPRIM',111,14,70.1,79,11,'Snow')
box(21.6,-19,60,25,12,11,'Carbon',.65)
for i in range(6):
    for y in [-21,-17]:
        box(12.6+i*3.6,y,71,3.1,3.1,.26,'Graphite')
        disk(12.6+i*3.6,y,71.28,.73,.1,'Contact')
plane('Display outputs',left)
box(0,0,166.6,130,65,1.4,'Brushed',.38,4)
for i in range(4):
    box(-45+i*29,-17,168,22,10,2,'Carbon',.55,1)
    box(-45+i*29,-17,170,16,3,.2,'Foil')
for i in range(19):
    for j in range(4):disk(-54+i*6,j*6+1,168,2.62,.2,'Carbon',0,6)

start('ak400','Cold plate')
box(0,0,0,40,44,12,'Nickel',1.1,3)
box(0,0,13,21,96,4,'Brushed',1.4,3)
for s in [-1,1]:screw(0,43*s,17,3.5)
for i in range(4):
    x=(i-1.5)*8
    box(x,0,-.03,6,48,5.8,'Heatpipe',2.6)
    for s in [-1,1]:
        y=s*(32+4*(i%2))
        disk(x,y,17,3,133,'Nickel',.38)
        for k in range(11):
            t=k*pi/20
            disk(x,s*(20+(abs(y)-20)*sin(t)),2+16*(1-cos(t)),3,4.7,'Heatpipe',1)
plane('Matrix fins')
for i in range(51):
    z=33+i*2.34
    box(-3,0,z,45,120,.59,'Brushed',.14,3.6)
    for j in range(9):
        if (j+i//4)%2:box(-26,j*12-48,z,3,11,.59,'Foil')
box(-3,0,151,47,122,4,'Basalt',1,3)
for i in range(7):
    for j in range(19):
        if i>3 and j>15:continue
        box(-21+i*6,-54+j*6,155,5,5,.24,'Graphite' if (i+j)%2 else 'Smoke',.11)
for x,y,w,h in [(5,48,2,10),(9,43,10,2),(13,51,2,10),(9,56,10,2)]:
    box(x,y,155,w,h,.45,'Turquoise')
plane('120 mm FDB',right)
box(-94,0,19.5,120,120,16,'Basalt',1.6,6)
fan(-94,0,36,57,9,'DEEPCOOL','Graphite')
for a in [-1,1]:
    for b in [-1,1]:
        x=-94+a*52;y=b*52
        box(x,y,35.5,16,16,8,'Nylon',.81,3)
        screw(x,y,43.5,3.15)
        box(-94+35*a,b*60,-16,2,1.7,56,'Nickel',.5)

start('focus','GX-750')
box(0,2,-75,140,82,150,'Basalt',1.9,3)
for s in [-1,1]:
    box(0,-41,s*71-4,140,4,8,'Basalt',.61)
    box(66*s,-41,-67,8,4,134,'Basalt',.61)
box(0,0,75,125,65,.59,'Nylon',.27,3)
box(-50,0,75.6,2,56,.2,'Bronze')
label('Seasonic',0,-17,75.65,64,9,'Snow',font='arialbi')
label('FOCUS',1,2,75.65,82,17,'Nickel')
label('GX-750   /   GOLD',1,21,75.65,63,6,'Bronze')
for s in [-1,1]:
    for a in [-1,1]:screw(s*64,a*36,75)
plane('Hybrid fan',up)
fan(0,0,39,59,9,'Seasonic')
for i in range(14):
    ring(0,0,45.5,10+i*3.93,8.42+i*3.93,'Foil',64)
for a in [-1,1]:
    for b in [-1,1]:screw(a*58,b*58,43)
plane('Modular outputs',right)
for j in range(3):
    for i in range(4):
        x=-48+i*32;y=-25+j*25
        box(x,y,70,26,14,3,'Nylon',.55)
        for n in range(6):
            for a in [-1,1]:box(x+(n-2.5)*4,y+a*2.1,73,3.2,3.2,.18,'Carbon')
        label(['MB','CPU / PCI-E','SATA'][j],x,y+9,70.16,17,2.5)
plane('Mains',left)
for i in range(23):
    for j in range(12):
        if i<9 and j>4:continue
        disk(-66+i*5.8+j%2*2.9,-34+5.9*j,70,2.5,.25,'Carbon',0,6)
box(-49,17,70,33,23,2,'Carbon',.7,3)
for x,y in [(-57,19),(-41,19),(-49,12)]:box(x,y,72,2,6,3,'Nickel')
box(-20,17,70,14,18,3,'Graphite',1)
label('I  O',-20,17,73.1,10,4)


start('northXL','North XL chassis')
# Sled directly supports the 20.2 mm drive while leaving the SATA edge visible.
box(59,-57, -84,111,5.8,168,'Graphite',.7)
for x in [5,113]:
    box(x,-43,-83,4,34,166,'Basalt',.75)
    box(x,-66,-83,4,22,166,'Smoke',.45)
    screw(x,-66,83,1.8)
for x in [18,101]:
    box(x,-41,-75,5,29,150,'Nylon',.7)
box(59,-55,84,111,7,2,'Foil',.48)
box(59,-56,86,24,5,5,'Carbon',.7)
box(1,-116,109,425,7,2,'Basalt',.5)
box(-141,-26,-80,139,1,159,'Nylon')

box(22,-261,-119,474,484,3,'Basalt',1)
tray = Builder()
tray_case = {"sku": "case-fd-north-xl", "H": 509.0}
add_tray_panel(tray_case, tray, -211.5, 71.5, 103.0, 453.0, -104.0, 5.0, "Graphite")
add_board_port_trim(tray_case, tray, -101.5, "Carbon")
for face, material in zip(tray.faces, tray.fmats):
    geo.push([(tray.verts[index][0], -tray.verts[index][1], tray.verts[index][2]) for index in face],
             [tuple(range(len(face)))], material)
for j in range(3):
    box(87,-176-j*111,-115,39,89,7,'Carbon',1.6,11)
    for i in range(11):box(87,-138-j*111-i*7.4,-108,33,1.2,1,'Nylon')
for s in [-1,1]:
    for x in [-183,236]:
        diskZ=-91*s
        box(x,-10,diskZ,37,20,30,'Bronze',2,6)
        box(x,-2,diskZ,34,4,28,'Carbon',1)
    for y in [-24,-499]:
        box(23,y,s*110-7,482,19,14,'Graphite',1.2,2)
        box(23,y,s*110-7.2,476,3,14.4,'Basalt')
    for x in [-211,244]:
        box(x,-264,s*110-9,14,459,18,'Basalt',1)
        for y in [-40,-480]:screw(x,y,s*110+9,3.8)
box(22,-23,-108,467,7,215,'Nylon',.8)
deck = Builder()
add_cable_deck({"sku": "case-fd-north-xl", "shroud": 119.0, "W": 227.0}, deck, -212.0, 214.0)
for face, material in zip(deck.faces, deck.fmats):
    geo.push([tuple(deck.verts[index][axis] * (-1 if axis == 1 else 1) for axis in range(3))
              for index in face], [tuple(reversed(range(len(face))))],
             'Graphite' if material == 'PowderBlack' else 'Carbon')
for x in range(32):
    box(12+x*5,-116,109,2.6,4,1,'Carbon')
box(152,-267,-102,54,350,14,'Basalt',2,5)
label('fractal',174,-84,114.12,45,8,'Nickel')
box(175,-70,111,68,76,2.9,'Graphite',1.1)
for i in range(17):box(114,-70,-94+i*11,25,78,3,'Basalt')
plane('Roof grating',up)
for i in range(67):box(-206+i*6.3,0,493,3.6,214,9,'Basalt',.62)
box(230,0,491,52,222,15,'Nylon',1.4)
disk(233,63,506,10,2.6,'Bronze',.8,48)
for y in [23,0,-25]:
    box(232,y,506,9,17,1,'Foil',.3,1)
    box(232,y,507,6,14,.2,'Carbon')
for y in [-58,-75]:disk(232,y,506,4,1,'Bronze');disk(232,y,507,2,.1,'Carbon')
plane('Rear chassis',left)
box(0,-471,214,220,54,4,'Basalt',.55)
box(0,-62,214,220,102,3,'Basalt',.6)
for j in range(30):box(-88,-286-5.5*j,214,39,3,3,'Graphite')
for j in range(4):
    for i in range(30):
        disk(-96+6.5*i,-457-8*j,218,2.65,.14,'Graphite',0,6)
for y in [-119,-287,-445]:box(0,y,214,220,12,4,'Graphite',1)
for i in range(7):
    box(26,-137-20*i,214,141,17,3,'Smoke',.75,2)
    for k in range(14):box(-32+9*k,-137-20*i,217,5,11,.3,'Carbon',0,1)
for i in range(24):box(39,-301-i*6,214,137,3,3,'Graphite')
plane('Aspect fans',right)
for i in range(3):
    y=-122-140*i
    box(0,y,236,140,140,4,'Nylon',1.4,5)
    plane('Fan intake',left)
    fan(0,y,-236,66,7,'fractal','Smoke')
    plane('Aspect fans',right)
    fan(0,y,240,66,7,'fractal','Graphite')
    for a in [-1,1]:
        for b in [-1,1]:screw(61*a,y+61*b,240)
for a in [-1,1]:
    box(112*a,-261,249,16,490,34,'Basalt',1.4)
    box(0,-261+233*a,249,216,24,34,'Basalt',1.4)
plane('Walnut grille',right)
for i in range(12):
    x=(i-5.5)*17.6
    box(x,-261,255,10.6,443,30,'Walnut' if i%3 else 'Oak',1.35)
    for j in range(8):
        a=x+4.5*sin(i*13+j*37);b=-261+130*sin(i*19+j*11)
        poly([(a,b-80),(a+.44,b+23),(a+.31,b+81),(a-.33,b)],285,.035,'Oak' if i%3 else 'Walnut')
plane('Front return')
box(232,-266,110,55,446,10,'Basalt',1)
for i in range(12):box(217+i*3.1,-266,120,1,410,.23,'Graphite')
label('fractal',232,-450,120.4,37,6,'Nickel')

if '--case-only' in sys.argv:
    for key in list(geo.store):
        if key[0] != 'northXL':
            del geo.store[key]
    export_parts()
    sys.exit(0)
parts=export_parts()
with bpy.data.libraries.load(str(root/'Tomahawk.blend')) as (src,tgt):
    tgt.collections=['board','ram','ssd']
for coll in tgt.collections:
    sc.collection.children.link(coll)
    for ob in coll.objects:
        ob.location+=Vector((-.2112,.428,-.0928))
        if ob.name.startswith('Shield'):ob.hide_set(True);ob.hide_render=True
for p,xyz in dict(ryzen=(-82.58,336.87,-87.1),ak400=(-82.58,336.87,-82.35),suprim=(-43.2,215.68,-12.8),focus=(-141,69,0),barracuda=(59,70,0)).items():
    for ob in parts[p].objects:ob.location=Vector(xyz)*.001
sc.world=bpy.data.worlds.new('Studio');sc.world.color=(.06,.07,.09)
target=Vector((.035,.255,0))
for x,y,z,power,w,d,col in [(-.35,.72,.48,11,.49,.31,(1,.94,.87)),(.52,.27,.23,2.3,.12,.52,(1,.91,.83)),(.08,.68,-.15,5,.42,.16,(.78,.86,1)),(.1,.04,.42,3.9,.56,.05,(.87,.91,1))]:
    data=bpy.data.lights.new('Softbox','AREA');data.shape='RECTANGLE';data.energy=power;data.size=w;data.size_y=d;data.color=col
    ob=bpy.data.objects.new('Softbox',data);sc.collection.objects.link(ob);ob.location=(x,y,z)
    ob.rotation_euler=(target-ob.location).to_track_quat('-Z','Y').to_euler()
cam=bpy.data.objects.new('Assembly',bpy.data.cameras.new('Lens'))
sc.collection.objects.link(cam);cam.location=(.75,.53,1.39)
front=(cam.location-target).normalized()
axis=Vector((0,1,0)).cross(front).normalized()
cam.rotation_euler=Matrix((axis,front.cross(axis),front)).transposed().to_euler()
cam.data.lens=76;cam.data.clip_start=.001;sc.camera=cam
sc.render.engine='CYCLES';sc.cycles.samples=12;sc.cycles.use_denoising=True
sc.render.resolution_x=1280;sc.render.resolution_y=1230;sc.render.resolution_percentage=100
bpy.ops.object.select_all(action='DESELECT')
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        v=area.spaces.active;v.clip_start=.0003;v.region_3d.view_distance=.95;v.region_3d.view_location=target
        v.region_3d.view_rotation=cam.rotation_euler.to_quaternion();v.overlay.show_overlays=False;v.shading.color_type='MATERIAL'
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(root/'NorthXL.blend'),compress=True)
if '--proof' in sys.argv:
    sc.render.filepath=str(root.parents[1]/'.codex-qa/x870/north.png')
    bpy.ops.render.render(write_still=True)
