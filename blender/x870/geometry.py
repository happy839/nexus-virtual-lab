"""Run in Blender background with --factory-startup. Coordinates in mm, x right/y down/z toward user."""
import bpy, json, math, sys
from math import sin,cos,pi
from pathlib import Path
from mathutils import Vector
from collections import defaultdict
assert bpy.app.background, 'Use a separate background Blender process'
root=Path(__file__).resolve().parent
dest=root.parents[1]/'public/models/x870'
ref=json.loads((root/'reference.json').read_text())
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
sc.unit_settings.system='METRIC'
sc.unit_settings.length_unit='MILLIMETERS'
materials={}
def mat(name,hexcode,metal,rough):
    m=bpy.data.materials.new(name);m.use_nodes=True
    c=tuple((i/255)**2.2 for i in bytes.fromhex(hexcode))+(1,)
    m.diffuse_color=c
    bs=m.node_tree.nodes.get('Principled BSDF')
    for k,v in [('Base Color',c),('Metallic',metal),('Roughness',rough)]:bs.inputs[k].default_value=v
    materials[name]=m
    return bs
for args in [
 ('Mask','1c2325',.22,.45),('Graphite','333539',.68,.34),('Basalt','1a1c20',.44,.39),
 ('Nylon','242429',.06,.52),('Carbon','0d0e13',.09,.61),('Nickel','b3b8bd',.81,.29),
 ('Anodized','5c6064',.74,.38),('Contact','ecbd61',.77,.29),('Ceramic','a58661',.24,.6),
 ('Ink','ced0ca',.15,.48),('Lime','e1df65',.35,.36),('Snow','ebece9',.33,.36),
 ('Pearl','c6cbd0',.46,.33),('Foil','787d83',.71,.32),('Solder','8e9495',.74,.38),
 ('Red','be3031',.25,.41),('Blue','28679d',.3,.44),('Copper','c89953',.62,.4)]:
    mat(*args)
# Construct the meshes in batches by functional part and edge radius.
store=defaultdict(lambda:[[],[],[]])
part='board'
group='Laminate'
transform=lambda x,y,z:(x,y,z)
def pos(x,y,z):
    if part=='ram':return z,x,34.9-y
    return transform(x,-y,z)
def push(points,faces,m,r=0,top=None):
    vs,fs,ms=store[(part,group,r)]
    n=len(vs)
    vs.extend(pos(*p) for p in points)
    fs.extend(tuple(n+i for i in f) for f in faces)
    ms.extend([m]*len(faces))
    if top:ms[-1]=top
def poly(p,z,h,m,r=0,top=None):
    n=len(p)
    if sum(x*p[(i+1)%n][1]-y*p[(i+1)%n][0] for i,(x,y) in enumerate(p))>0:p=p[::-1]
    push([(x,y,a) for a in [z,z+h] for x,y in p], [tuple(reversed(range(n)))]+[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]+[tuple(range(n,2*n))],m,r,top)
def rect(x,y,w,h,c=0):
    a=x-w/2;b=y-h/2;d=a+w;e=b+h
    if c:return [(a+c,b),(d-c,b),(d,b+c),(d,e-c),(d-c,e),(a+c,e),(a,e-c),(a,b+c)]
    return [(a,b),(d,b),(d,e),(a,e)]
def box(x,y,z,w,d,h,m,r=0,c=0,top=None):
    poly(rect(x,y,w,d,c),z,h,m,r,top)
def circle(x,y,r,n=24):
    return [(x+r*cos(2*pi*i/n),y+r*sin(2*pi*i/n)) for i in range(n)]
def disk(x,y,z,r,h,m,bevel=0,n=24):
    poly(circle(x,y,r,n),z,h,m,bevel)
def ring(x,y,z,r,inner,m,n=32):
    p=circle(x,y,r,n)+circle(x,y,inner,n)
    push([(a,b,z) for a,b in p],[(i,i+n,n+(i+1)%n,(i+1)%n) for i in range(n)],m)
def screw(x,y,z,r=2):
    disk(x,y,z,r,.55,'Anodized',.13)
    disk(x,y,z+.55,r*.77,.08,'Graphite')
    for a,b in [(1.06,.21),(.21,1.06)]:box(x,y,z+.631,a*r,b*r,.03,'Carbon')
fonts={}
def label(s,x,y,z,w,h,m='Ink',angle=0,font='arialbd'):
    if font not in fonts:fonts[font]=bpy.data.fonts.load('C:/Windows/Fonts/'+font+'.ttf')
    data=bpy.data.curves.new('Artwork','FONT')
    data.body=s;data.font=fonts[font];data.resolution_u=4
    ob=bpy.data.objects.new('Mark',data)
    sc.collection.objects.link(ob)
    ob_eval=ob.evaluated_get(bpy.context.evaluated_depsgraph_get())
    mesh=ob_eval.to_mesh()
    pts=[v.co for v in mesh.vertices]
    if pts:
        lo,hi=[Vector([fn(p[i] for p in pts) for i in range(3)]) for fn in [min,max]]
        out=[]
        for p in pts:
            u,v,_=p-(lo+hi)/2
            u*=w/(hi.x-lo.x);v*=h/(hi.y-lo.y)
            out.append((x+u*cos(angle)-v*sin(angle),y-u*sin(angle)-v*cos(angle),z))
        push(out,[tuple(f.vertices) for f in mesh.polygons],m)
    ob_eval.to_mesh_clear()
    bpy.data.objects.remove(ob,do_unlink=True)
    bpy.data.curves.remove(data)
