import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
import geometry as geo
from geometry import *

from mathutils import Matrix
from math import tau
from time import sleep
mat('Substrate','16564c',.24,.5)
mat('Orange','e67336',.22,.4)
mat('Turquoise','18bcae',.35,.33)
mat('Walnut','744325',.06,.51)
mat('Oak','965735',.04,.49)
mat('Bronze','be9255',.77,.27)
mat('Green','8dbe42',.05,.5)
mat('Brushed','979da3',.77,.36)
mat('Smoke','41464e',.64,.35)
mat('Heatpipe','ce8057',.79,.29)
def front(x,y,z):return x,y,z
def down(x,y,z):return x,-z,y
def up(x,y,z):return x,z,-y
def right(x,y,z):return z,y,-x
def left(x,y,z):return -z,y,x
def plane(g,transform=front):
    geo.transform=transform
    geo.group=g
def start(p,g,transform=front):
    geo.part=p
    plane(g,transform)

def code(x,y,z,w,h):
    for i in range(63):
        if (i*i*17+i*13)%37<19:box(x+(i-31)*w/64,y,z,w/65,h,.02,'Carbon')
def fan(x,y,z,r,count,brand='',blade='Nylon',mirror=1):
    disk(x,y,z,r,.9,'Carbon',0,64)
    for i in range(count):
        def polar(t,a):
            u=(i/count+mirror*a)*tau
            return (x+r*t*cos(u),y+r*t*sin(u))
        p=[polar(t,a) for t,a in [(.22,0),(.42,-.019),(.66,-.017),(.89,.004),(.96,.021),(.96,.045),(.95,.073),(.83,.064),(.62,.057),(.47,.059),(.27,.076)]]
        # Pitch the blade from the leading edge to the trailing edge.
        n=len(p)
        heights=[2.2,2.6,2.8,3.2,3.6,4.5,5.2,5.2,5,4.8,4.6]
        pts=[(u,v,z+heights[j]+offset) for offset in [-.85,0] for j,(u,v) in enumerate(p)]
        faces=[tuple(reversed(range(n)))]+[(j,(j+1)%n,n+(j+1)%n,n+j) for j in range(n)]+[tuple(range(n,2*n))]
        push(pts,faces if mirror<0 else [tuple(reversed(f)) for f in faces],blade,.15)
        for j in [0]:
            poly([polar(t,a+j) for t,a in [(.45,.031),(.82,.041),(.9,.047),(.82,.044)]],z+4,.16,'Graphite')
    ring(x,y,z+5,r,r*.98,'Foil',72)
    disk(x,y,z,r*.31,6,'Basalt',.52,48)
    disk(x,y,z+6,r*.265,.35,'Graphite',.16,48)
    ring(x,y,z+6.37,r*.254,r*.244,'Foil',48)
    if brand:label(brand,x,y,z+6.42,r*.39,r*.111,'Pearl',font='arialbi')
    else:
        for a in [-1,1]:
            poly([(x,y+a*r*.19),(x+r*.15,y),(x,y+a*r*.115),(x-r*.15,y)],z+6.38,.11,'Nickel')


def export_parts(prepare=None):
    parts={p:bpy.data.collections.new(p) for p in dict.fromkeys(k[0] for k in store)}
    for coll in parts.values():sc.collection.children.link(coll)
    for (part,group,r),(verts,faces,ids) in store.items():
        mesh=bpy.data.meshes.new(group)
        mesh.from_pydata(verts,[],faces)
        keys=list(dict.fromkeys(ids))
        for k in keys:mesh.materials.append(materials[k])
        mesh.polygons.foreach_set('material_index',[keys.index(k) for k in ids])
        mesh.update()
        ob=bpy.data.objects.new(group,mesh)
        parts[part].objects.link(ob)
        if r:
            bpy.context.view_layer.objects.active=ob
            md=ob.modifiers.new('Edge radius','BEVEL');md.width=r;md.segments=2;md.harden_normals=True
            bpy.ops.object.modifier_apply(modifier=md.name)
        if prepare:
            prepare(ob,part)
        mesh.transform(Matrix.Scale(.001,4))
    for part,coll in parts.items():
        bpy.ops.object.select_all(action='DESELECT')
        for ob in coll.objects:ob.select_set(True)
        output=dest/(part+'.glb')
        staged=dest/(part+'.next.glb')
        bpy.ops.export_scene.gltf(filepath=str(staged),export_format='GLB',use_selection=True,export_yup=True,export_cameras=False,export_lights=False)
        for attempt in range(15):
            try:
                staged.replace(output)
                break
            except PermissionError:
                # A running viewer may still have the old asset open on Windows.
                if attempt == 14:
                    raise
                sleep(.2)
    return parts
