import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
import geometry as geo
from geometry import *
bs=mat('MSI_print','323436',.25,.53)
nodes=materials['MSI_print'].node_tree
tex=nodes.nodes.new('ShaderNodeTexImage')
tex.image=bpy.data.images.load(str(dest.parents[1]/'hardware/mb-x870-tomahawk.jpg'))
tex.image.pack()
nodes.links.new(tex.outputs['Color'],bs.inputs['Base Color'])
def xy(x,y):return ((x-179)*244/461,(y-19)*305/579)
def face(x0,y0,x1,y1,z,h,m='Graphite',r=.3,c=1,printed=True):
    a,b=xy(x0,y0);u,v=xy(x1,y1)
    box((a+u)/2,(b+v)/2,z,u-a,v-b,h,m,r,c,'MSI_print' if printed else None)
cpu=xy(*ref['socket'])
drive=xy(*ref['m2'])
ramY=xy(0,193)[1]
ramX=[xy(534,0)[0]+i*9.4 for i in range(4)]
# Shared male/female datums, all offsets in mm.
key=-1.5
seat=7.1
box(122,152.5,0,244,305,1.6,'Mask',0,1.3,'MSI_print')
geo.group='Drill'
for hole in ref['holes']:
    x,y=xy(*hole)
    disk(x,y,-1,1.65,4,'Carbon',0,32)
geo.group='Pads'
for hole in ref['holes']:
    x,y=xy(*hole)
    ring(x,y,1.61,3.36,1.65,'Solder')
    ring(x,y,1.62,2.27,1.65,'Contact')
    for j in range(8):
        a=pi*j/4
        disk(x+2.91*cos(a),y+2.91*sin(a),1.61,.23,.035,'Carbon',0,8)
# Separate cooler, stepped fin stack and contoured IO cap.
geo.group='VRM'
for h,pts in ref['profiles']:
    p=[xy(*pt) for pt in pts]
    poly(p,1.61,h-4,'Basalt',.65)
    poly(p,h-2.2,3.3,'Graphite',.45,'MSI_print')
for i in range(7):
    face(199,83,321,267,3+i*3.55,1.22,'Anodized',.18,1.1,False)
    face(328,17,492,75,3+i*2.7,1.05,'Graphite',.15,1,False)
for i in range(17):
    u=80+i*11.5
    poly([xy(x,y) for x,y in [(264,u),(277,u+13),(277,u+19),(264,u+6)]],34.1,.24,'Carbon')
face(169,5,183,314,2,33,'Anodized',.65,1)
face(283,68,295,284,20,15,'Anodized',.45,1)
face(322,42,493,60,18,10,'Anodized',.8,1.6)
for x,y,z in [(304,115,34.2),(304,258,34.2),(357,50,28),(475,50,28)]:
    screw(*xy(x,y),z,1.83)
# Rear I/O stacked port faces, shown on the exposed edge.
for y in [17,35,55,75,95,115,134]:
    box(-6.5,y,5,2,14,21,'Nickel',.32)
    for z in [8,17]:
        box(-7.8,y,z,1,12,6,'Carbon',.2)
        box(-8.38,y,z+1,.23,10,1.5,'Red' if y in [35,55] else 'Nylon')
geo.group='Chipset'
for x,y,x1,y1,h in ref['sinks']:
    face(x,y,x1,y1,1.6,h,'Graphite',.65,2)
    for a in [y+6,y1-9]:
        face(x+3,a,x1-3,a+8,h,2.65,'Anodized',.45,1)
    if x<400:
        for a in [x+12,x1-12]:screw(*xy(a,(y+y1)/2),h+1.6)
face(486,401,611,498,11,3,'Graphite',.5,1)
geo.group='Shield'
face(222,311,482,354,6.6,6,'Graphite',.55,2)
face(228,316,477,330,12.2,1.65,'Anodized',.35,1)
face(247,337,475,353,12.35,1.1,'Basalt',.26,1)
geo.group='M2_seat'
mx,my=drive
box(mx,my,1.62,138,23.1,.12,'Mask')
box(mx+40,my,1.8,6,23,3.7,'Nylon',.18)
box(mx+40,my,6.65,6,23,1.6,'Nylon',.22)
box(mx+42.15,my,5.4,1.65,23,1.4,'Basalt')
box(mx+39,my+6.2,5.45,4,.96,1.2,'Nylon')
disk(mx-40,my,1.81,2.97,3.84,'Nickel',.24)
disk(mx-40,my,5.65,1.61,1.21,'Graphite')
disk(mx-40,my,6.86,2.85,.94,'Nickel',.16)
screw(mx-40,my,7.81,2.37)
box(mx-41.1,my,8.47,5.6,1.36,.58,'Nickel',.2)
for i in range(9):
    for a in [-1,1]:
        x=mx-32+i*8
        box(x,my+a*10.45,1.76,2.95,.52,.38,'Solder')
for i in range(34):
    y=my-9.9+i*.6
    if abs(y-my-6.2)>.8:box(mx+36.7,y,4.83,1.37,.27,.77,'Contact')

geo.group='Socket'
cx,cy=cpu
box(cx,cy,1.6,50,55,3.1,'Carbon',.38,2)
for side in [-1,1]:
    box(cx+side*22,cy,4.5,4.7,53,3.46,'Nickel',.42,.92)
    box(cx,cy+side*23.6,4.5,44,6.65,3.46,'Nickel',.38,1)
    box(cx,cy+side*27.4,4.72,23,4,2.87,'Anodized',.3)
    box(cx,cy+side*45,1.6,63,7.8,6.5,'Nylon',.64,2.7)
    box(cx,cy+side*45,7.9,14,10,2.53,'Carbon',.42,1)
    for a in [-1,1]:
        disk(cx+a*27,cy+side*45,6.8,4,1.46,'Graphite',.32)
        screw(cx+a*27,cy+side*45,8.26,3.25)
        screw(cx+a*21,cy+side*23,8,2.28)
box(cx+28,cy,5.8,2.1,55,2,'Nickel',.84)
box(cx+23,cy+27,5.8,12,2.1,2,'Nickel',.6)
box(cx,cy,4.7,38.9,38.9,.39,'Nylon')
for i in range(42):
    for j in range(42):
        if (15<=i<27 and 15<=j<27) or (i in [0,41] and j in [0,1,40,41]):continue
        x=cx+(i-20.5)*.902;y=cy+(j-20.5)*.902
        box(x,y,5.1,.32,.6,.56,'Contact')
for i in range(5):
    for j in range(6):
        box(cx+(i-2)*1.9,cy+(j-2.5)*1.52,5.1,1.54,.85,.64,'Solder')
        box(cx+(i-2)*1.9,cy+(j-2.5)*1.52,5.74,.96,.85,.08,'Ceramic')
geo.group='DIMM'
for k,x in enumerate(ramX):
    y=ramY
    box(x,y,1.6,6.95,137,4.22,'Carbon',.22)
    for side in [-1,1]:
        box(x+side*2.17,y,5.7,2.49,134,6.48,'Nylon',.18)
        box(x+side*3.33,y,5.72,.39,127,6.53,'Graphite',.11)
        for t in [-1,1]:
            box(x+side*2.15,y+t*67.7,2,1.95,5.4,12,'Nylon',.23)
        for j in range(144):
            v=(j-71.5)*.9
            if abs(v+key)<1.4:continue
            box(x+side*.84,y+v,6,.18,.37,4.38,'Contact')
            disk(x+side*(1.3 if j%2 else 2.7),y+v,-.32,.324,.32,'Solder',0,8)
    box(x,y-key,5.76,2.1,1.39,4.66,'Nylon',.1)
    for t in [-1,1]:
        geo.group='Catch_'+str(k)+('_top' if t<0 else '_base')
        box(x,y+t*69.55,5.8,4.4,4,10.6,'Graphite',.36,1)
        box(x,y+t*69.7,15,6.5,7,2.6,'Anodized',.31,1)
        for a in [-1,0,1]:box(x,y+t*70.5+a*.95,17.6,4.9,.44,.29,'Graphite')
        geo.group='DIMM'
    label(['A1','A2','B1','B2'][k],x,y-75,1.7,4,2.1,'Lime' if k%2 else 'Ink')
geo.group='PCI'
for j,(a,b,w) in enumerate(ref['slots']):
    x,y=xy(a,b)
    length=[92,82,92][j]
    box(x+length/2,y,1.65,length,9,4,'Carbon',.25)
    for sign in [-1,1]:
        box(x+length/2,y+sign*2.94,5.52,length,2.93,6.57,'Anodized' if j==0 else 'Nylon',.28)
        for i in range(82):
            if i==11:continue
            box(x+3.8+i*(length-7.6)/81,y+sign*1.32,5.49,.48,.27,4.36,'Contact')
            disk(x+3.8+i*(length-7.6)/81,y+sign*1.6,-.32,.38,.32,'Solder',0,8)
    box(x+15,y,5.5,1.75,4.6,6.37,'Nylon')
    box(x+length+3,y,2,7,10,10,'Graphite',.38,1)
    box(x+length+4.6,y,12,7.5,9.9,2.28,'Nylon',.42,1)
geo.group='ATX'
def socket(x,y,n,vertical):
    for i in range(n+1):
        v=(i-n/2)*4.2
        if vertical:box(x,y+v,1.65,9.8,.61,12.5,'Nylon',.1)
        else:box(x+v,y,1.65,.61,9.8,12.5,'Nylon',.1)
    for i in [-1,0,1]:
        if vertical:box(x+i*4.44,y,1.65,.76,n*4.2,12.5,'Nylon',.12)
        else:box(x,y+i*4.44,1.65,n*4.2,.76,12.5,'Nylon',.12)
    for i in range(n):
        for a in [-2.1,2.1]:
            v=(i-(n-1)/2)*4.2
            u,b=(x+a,y+v) if vertical else (x+v,y+a)
            box(u,b,1.66,1,1,8.2,'Nickel',.15)
            disk(u,b,-.6,.86,.6,'Solder',0,12)
socket(*xy(*ref['power']),12,True)
for a in [271,306]:socket(*xy(a,29),4,False)
socket(*xy(361,589),4,False)
for i in range(4):
    face(621,390+i*15,641,404+i*15,1.6,13,'Nylon',.29,.56)
for i in range(3):
    face(619,455+i*30,639,483+i*30,1.6,9,'Nylon',.29,.56)
face(604,131,638,156,1.6,4.3,'Nylon')
geo.group='Passives'
for audio,items in [(False,ref['caps']),(True,ref['audio'])]:
    for u,v in items:
        x,y=xy(u,v)
        m='Copper' if audio else 'Graphite'
        disk(x,y,1.6,3.19,7.1,m,.25)
        disk(x,y,8.7,2.98,.44,'Contact' if audio else 'Nickel',.1)
        box(x,y,9.15,3.3,.32,.05,'Graphite')
        box(x-1.6,y,9.15,.45,3.34,.05,'Graphite')
        ring(x,y,9.17,2.79,2.61,'Anodized')
for u,v,w in ref['chips']:
    x,y=xy(u,v);d=w*.49
    box(x,y,1.64,d,d,1.3,'Nylon',.12)
    for i in range(w-1):
        for a in [-1,1]:
            box(x+(i-w/2+1)*.48,y+a*d/2,1.61,.24,1.2,.48,'Solder')
            box(x+a*d/2,y+(i-w/2+1)*.48,1.61,1.2,.24,.48,'Solder')
    disk(x-d*.32,y-d*.32,2.95,.37,.02,'Anodized',0,10)
for u,v,n,m in ref['banks']:
    for j in range(m):
        for i in range(n):
            x,y=xy(u+i*6.1,v+j*3.58)
            box(x,y,1.6,1.61,.87,.66,'Ceramic' if (i+j)%3==0 else 'Nylon')
            for a in [-1,1]:box(x+a*.96,y,1.6,.38,.87,.7,'Solder')
for u,v,n in ref['headers']:
    x,y=xy(u,v)
    box(x+n*1.27,y,1.6,n*2.54,5.1,2.47,'Nylon',.12)
    for j in range(n):
        for a in [-1,1]:
            box(x+1.27+j*2.54,y+a*1.27,-.54,.62,.62,10.34,'Contact')
geo.group='Rear'
# Solder lands around surface-mounted headers and controller packages.
for u,v,n,m in ref['banks']:
    for i in range(n):
        for j in range(m):
            x,y=xy(u+6.1*i,v+3.58*j)
            for d in [-1,1]:
                disk(x+.9*d,y,-.19,.33,.2,'Solder',0,8)
for x,y0,n in [(18,198,59),(35,221,54),(66,264,38),(112,47,21)]:
    for row in range(3):
        for i in range(n):
            disk(x+i*1.13,y0+row*1.35,-.22,.38,.23,'Anodized',0,8)

box(cx,cy,-1.7,67,56,1.7,'Graphite',.44,4)
for a in [-1,1]:
    box(cx+a*27,cy,-2.2,11,97,2.2,'Anodized',.48,2.4)
    for b in [-1,1]:disk(cx+a*27,cy+45*b,-2.7,3.3,1.2,'Nickel')
for j in range(9):
    for i in range(8):
        box(cx+(i-3.5)*3.4,cy+(j-4)*2.45,-2.19,2,1.15,.51,'Nickel')
        box(cx+(i-3.5)*3.4,cy+(j-4)*2.45,-2.27,1.17,1.15,.11,'Ceramic')
# M.2 2280, actual half-round edge recess and M-key gap
geo.part='ssd';geo.group='KC3000'
outline=[(-40,-11),(35.5,-11),(35.5,-10.1),(40,-10.1),(40,5.55),(35.55,5.55),(35.55,6.85),(40,6.85),(40,10.1),(35.5,10.1),(35.5,11),(-40,11)]
outline += [(-40+1.92*cos(pi/2-i*pi/30),1.92*sin(pi/2-i*pi/30)) for i in range(31)]
poly(outline,-.4,.8,'Mask',.065)
for s in [-1,1]:
    z=.4 if s==1 else -.45
    for i in range(39):
        y=(i-19)*.5
        if 5.18<y<7.18:continue
        box(38.05,y,z,3.72,.31,.05,'Contact')
    for j in range(18):
        a=pi*(j/18-.5);b=a+pi/18
        poly([(-40+r*cos(t),r*sin(t)) for t,r in [(a,1.98),(a,3.37),(b,3.37),(b,1.98)]],z,.035,'Contact')
    for j in range(4):
        box(-28+j*17,0,.4 if s>0 else -1.75,15.37,17,1.12 if s>0 else 1.35,'Nylon',.21,.43)
    for j in range(24):
        for a in [-1,1]:
            x=-34+j*2.91;y=a*9.67
            box(x,y,z if s>0 else -.91,1.46,.74,.46,'Solder')
            box(x,y,z+.06 if s>0 else -.98,.92,.76,.49,'Ceramic' if j%4 else 'Carbon')
box(-.38,0,1.52,70.9,18,.21,'Basalt',.08,.96)
box(-25,0,1.735,20.4,17.8,.01,'Graphite')
for i in range(11):
    x=-10+i*2
    box(x,6.55,1.738,1.13,.15,.011,'Anodized')
for i in range(19):
    x=16.82+i*.88
    box(x,7.24,1.738,.24+(i%4)*.114,.56,.011,'Foil')
for j in range(3):
    for i in range(5):
        x=-34+i*1.6
        y=4.67+j*.98
        box(x,y,1.74,.81,.51,.01,'Anodized')
box(-25,6.47,1.742,14,.29,.008,'Red')
label('Kingston',-25,-2.5,1.75,16,3.85,'Ink',font='arialbi')
label('TECHNOLOGY',-25,1.46,1.75,13,1.14,'Ink')
label('KC3000',1.5,-1,1.75,24,5,'Ink',font='arialbi')
label('PCIe 4.0 NVMe M.2',1.5,4.3,1.75,22,1.48,'Ink')
label('2048GB',25.6,4.6,1.75,11,2.18,'Ink')
for i in range(6):
    x=18+i*2.51
    poly([(x,-6.7),(x+1.5,-6.7),(x-.4,.2),(x-1.9,.2)],1.742,.008,'Foil')
# Heat spreader and retention cuts on a white Kingston FURY Beast DDR5 kit.
geo.part='ram';geo.group='Fury'
u=66.675
outline=[(-u,3),(u,3),(u,17),(u-1.45,17),(u-1.45,20.2),(u,20.2),(u,26.7),(u-1.3,26.7),(u-1.3,29.7),(u,29.7),(u,34.2),(63,34.2),(62,34.9),(key+1.02,34.9),(key+1.02,30.43),(key-1.02,30.43),(key-1.02,34.9),(-62,34.9),(-63,34.2),(-u,34.2)]
outline += [(-x,y) for x,y in reversed(outline[2:10])]
poly(outline,-.68,1.36,'Carbon',.055)
for sign in [-1,1]:
    for i in range(144):
        x=(i-71.5)*.874+(1.06 if i>=70 else -1.06)
        if abs(x-key)<1.34:continue
        box(x,32.8,.68 if sign>0 else -.731,.607,3.69,.051,'Contact',0,.11)
    for i in range(8):
        box((i-3.5)*14.96,17.5,.68 if sign>0 else -1.87,12,15,1.19,'Nylon',.12)
    p=[(-65.8,3),(-60,3),(-59,0),(-26,0),(-27,4),(-25,4),(-24,0),(-17,0),(-18,4),(-12,4),(-11,0),(42,0),(44,6),(46,6),(44,0),(59,0),(60.5,3),(65.7,3),(63.62,15),(63.62,29.67),(-63.62,29.67),(-63.62,13),(-65.8,10)]
    if sign<0:p=[(-x,y) for x,y in p]
    poly(p,1.87 if sign>0 else -2.95,1.08,'Snow',.23)
    z=2.95 if sign>0 else -3.28
    poly([(-62,27),(-23,27),(-6,13),(1,13),(-16,29),(-62,29)],z,.33,'Pearl',.11)
    poly([(-11,28),(5,11),(35,11),(44,17),(56,17),(59,28)],z,.33,'Snow',.14)
    for j in range(7):
        x=6+5.08*j
        poly([(x,3),(x+3.4,3),(x+2.56,6),(x-.85,6)],z,.33,'Graphite',.08)
        poly([(x-.85,6),(x+2.56,6),(x+1.5,10),(x-1.9,10)],z,.33,'Pearl',.08)
    for i in range(3):
        box(26,24.6+i*1.12,3.28 if sign>0 else -3.31,52,.27,.03,'Pearl')
label('K I N G S T O N',-43,8.2,3,22.8,1.83,'Graphite')
# Faceted metallic print, traced against the white kit's heat spreader.
for a in [
[(0,0),(9,0),(7.9,1.55),(.5,1.55)],[(1,2.05),(7.8,2.05),(6.7,3.85),(3,3.85),(1.5,8),(0,8)],
[(10,0),(12.45,0),(11,3.95),(15,3.95),(16.6,0),(18.8,0),(16.5,5.79),(8.15,5.79)],
[(19.7,0),(27.7,0),(26.3,3.89),(24.5,3.89),(27.3,8),(24.3,8),(21.15,2.58),(24.6,2.58),(25,1.65),(21.48,1.65),(19.7,5.79),(17.48,5.79)],
[(29,0),(31.3,0),(30.3,2.61),(34,2.61),(35,0),(37.4,0),(35.7,4.29),(33,4.29),(31.68,8),(29.1,8),(30.6,4.29),(27.2,4.29)]]:
    poly([(x-56,y+10.38) for x,y in a],2.96,.12,'Foil',.035)
for sign in [-1,1]:
    z=2.96 if sign>0 else -3.21
    for h in [0,1.15]:
        poly([(-62,25+h),(-31,25+h),(-26,21+h),(-1,4+h),(0,4+h),(-26,22+h),(-31,25.62+h),(-62,25.62+h)],z,.2,'Pearl',.045)
    for x in [-63.8,63.8]:
        disk(x,23.4,.69 if sign>0 else -.81,.68,.12,'Solder',0,18)
    for i in range(8):
        x=-58+i*3.8
        poly([(x,3),(x+2.65,3),(x+2.4,4),(x-.25,4)],z,.19,'Snow',.06)
# Vent holes and pressed ribs release the flat appearance of the front plate.
geo.group='VentTool'
for sign in [-1,1]:
    for i in range(7):
        x=6+5.08*i
        poly([(sign*u,v) for u,v in [(x+.36,3.29),(x+3.02,3.29),(x+2.25,5.72),(x-.45,5.72)]],1.6 if sign>0 else -3.7,2.1,'Nylon')
geo.group='Fury'
label('BEAST',19,18.4,3.3,22,3.61,'Graphite',font='arialbi')
label('DDR5',54,6.5,3.01,8,1.91,'Graphite')

parts={p:bpy.data.collections.new(p) for p in ['board','ram','ssd']}
for coll in parts.values():sc.collection.children.link(coll)
def activate(ob):
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active=ob
    ob.select_set(True)
for (part,group,r),(verts,faces,ids) in store.items():
    mesh=bpy.data.meshes.new(group)
    mesh.from_pydata(verts,[],faces)
    keys=list(dict.fromkeys(ids))
    for k in keys:mesh.materials.append(materials[k])
    mesh.polygons.foreach_set('material_index',[keys.index(k) for k in ids])
    mesh.update()
    ob=bpy.data.objects.new(group,mesh);parts[part].objects.link(ob)
    if group in ('Drill','VentTool'):continue
    activate(ob)
    if group=='Laminate':
        # Drilling is performed after the tool mesh is built below.
        continue
    if r:
        md=ob.modifiers.new('Edge radius','BEVEL');md.width=r;md.segments=2
        md.harden_normals=True
        bpy.ops.object.modifier_apply(modifier=md.name)
tool=bpy.data.objects['VentTool']
for ob in list(parts['ram'].objects):
    if not ob.name.startswith('Fury') or len(ob.data.vertices)>15000:continue
    if 'Snow' not in ob.data.materials and 'Graphite' not in ob.data.materials:continue
    if not any(1.8 < abs(v.co.x) < 3.32 and 2.8 < 34.9-v.co.z < 6.2 and abs(v.co.y)<40 for v in ob.data.vertices):continue
    activate(ob)
    md=ob.modifiers.new('Punched vents','BOOLEAN');md.operation='DIFFERENCE';md.object=tool;md.solver='EXACT'
    bpy.ops.object.modifier_apply(modifier=md.name)
bpy.data.objects.remove(tool,do_unlink=True)
pcb=bpy.data.objects['Laminate'];activate(pcb)
md=pcb.modifiers.new('Plated holes','BOOLEAN');md.operation='DIFFERENCE';md.object=bpy.data.objects['Drill'];md.solver='EXACT'
bpy.ops.object.modifier_apply(modifier=md.name)
bpy.data.objects.remove(bpy.data.objects['Drill'],do_unlink=True)
for part,coll in parts.items():
    for ob in coll.objects:
        mesh=ob.data
        if any(m.name=='MSI_print' for m in mesh.materials):
            uv=mesh.uv_layers.new()
            for i,l in enumerate(mesh.loops):
                x,y,z=mesh.vertices[l.vertex_index].co
                uv.data[i].uv=((179+x*461/244)/800,1-(19-y*579/305)/600)
        mesh.transform(__import__('mathutils').Matrix.Scale(.001,4))
    # Keep functional subassemblies editable in the native file.
    bpy.ops.object.select_all(action='DESELECT')
    for ob in coll.objects:ob.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(dest/(part+'.glb')),export_format='GLB',use_selection=True,export_yup=True,export_cameras=False,export_lights=False,export_extras=True)
def point(x,y,z):return Vector((x*.001,-y*.001,z*.001))
for ob in list(parts['ram'].objects):
    ob.location=point(ramX[1],ramY,seat)
    cp=ob.copy();parts['ram'].objects.link(cp);cp.location=point(ramX[3],ramY,seat)
for ob in parts['ssd'].objects:ob.location=point(mx,my,6.1)
for ob in parts['board'].objects:
    if ob.name.startswith('Shield'):ob.hide_render=True;ob.hide_set(True)
sc.render.engine='CYCLES';sc.cycles.samples=16;sc.cycles.use_denoising=True
sc.world=bpy.data.worlds.new('Studio');sc.world.color=(.048,.061,.086)
def aim(ob,p):ob.rotation_euler=(p-ob.location).to_track_quat('-Z','Y').to_euler()
target=point(122,152,9)
for x,y,z,power,w,d,col in [(-98,-73,265,1.8,.31,.21,(1,.94,.87)),(301,184,136,1.02,.052,.41,(.79,.86,1)),(82,350,105,1.25,.32,.042,(1,.96,.93))]:
    data=bpy.data.lights.new('Softbox','AREA');data.shape='RECTANGLE';data.energy=power;data.size=w;data.size_y=d;data.color=col
    ob=bpy.data.objects.new('Softbox',data);sc.collection.objects.link(ob);ob.location=point(x,y,z);aim(ob,target)
cam=bpy.data.objects.new('Assembly',bpy.data.cameras.new('Lens'))
sc.collection.objects.link(cam);cam.location=point(387,266,638)
cam.rotation_euler=(target-cam.location).to_track_quat('-Z','Y').to_euler()
from mathutils import Matrix
front=(cam.location-target).normalized()
right=Vector((0,1,0)).cross(front).normalized()
up=front.cross(right)
cam.rotation_euler=Matrix((right,up,front)).transposed().to_euler()
cam.data.lens=65;cam.data.clip_start=.001;sc.camera=cam
sc.render.resolution_x=1050;sc.render.resolution_y=1150;sc.render.resolution_percentage=100
sc.render.image_settings.file_format='PNG';sc.render.film_transparent=False
sc.view_settings.view_transform='AgX'
bpy.ops.object.select_all(action='DESELECT')
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        v=area.spaces.active;v.clip_start=.0003;v.region_3d.view_distance=.52;v.region_3d.view_location=target
        v.region_3d.view_rotation=cam.rotation_euler.to_quaternion();v.overlay.show_overlays=False;v.shading.color_type='MATERIAL'
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(root/'Tomahawk.blend'),compress=True)
if '--proof' in sys.argv:
    sc.render.filepath=str(root.parents[1]/'.codex-qa/x870/cycles.png')
    bpy.ops.render.render(write_still=True)
