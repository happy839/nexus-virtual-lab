"""Product checks in Cycles. Render a temporary copy of the saved master without changing it."""
import bpy, math
from pathlib import Path
from mathutils import Matrix,Vector
assert bpy.app.background
out=Path(__file__).resolve().parents[2]/'.codex-qa/x870'
sc=bpy.context.scene
sc.render.engine='CYCLES'
sc.cycles.samples=24
sc.cycles.use_denoising=True
sc.render.resolution_percentage=100
sc.render.image_settings.file_format='PNG'
cam=sc.camera
cam.data.clip_start=.0003
cam.data.lens=74
# Neutral mounting surface to inspect bevels, reflected strips and component contact.
bpy.ops.mesh.primitive_plane_add(size=10,location=(.12,-.15,-.007))
floor=bpy.context.object
slate=bpy.data.materials.new('Studio base');slate.use_nodes=True
bs=slate.node_tree.nodes.get('Principled BSDF')
bs.inputs['Base Color'].default_value=(.016,.021,.028,1)
bs.inputs['Roughness'].default_value=.58
floor.data.materials.append(slate)
for m in list(bpy.data.materials):
    if not m.use_nodes or m.name in ['Ink','MSI_print','Carbon','Lime']:continue
    node=m.node_tree.nodes
    link=m.node_tree.links
    bs=node.get('Principled BSDF')
    if not bs:continue
    noise=node.new('ShaderNodeTexNoise')
    mapping=node.new('ShaderNodeVectorMath');mapping.operation='MULTIPLY'
    mapping.inputs[1].default_value=(1,5 if m.name in ('Foil','Nickel','Graphite') else 1,1)
    coord=node.new('ShaderNodeTexCoord')
    link.new(coord.outputs['Object'],mapping.inputs[0]);link.new(mapping.outputs[0],noise.inputs[0])
    noise.inputs['Scale'].default_value=6850
    noise.inputs['Detail'].default_value=2
    bump=node.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value=.21
    bump.inputs['Distance'].default_value=.000021
    link.new(noise.outputs['Fac'],bump.inputs['Height'])
    link.new(bump.outputs['Normal'],bs.inputs['Normal'])
def shot(name,w,h,target,dir,dist,roll=0):
    sc.render.resolution_x=w;sc.render.resolution_y=h
    target=Vector(target)*.001
    front=Vector(dir).normalized()
    cam.location=target+front*dist*.001
    right=Vector((0,1,0)).cross(front).normalized()
    up=front.cross(right)
    cam.rotation_euler=(Matrix((right,up,front)).transposed()@Matrix.Rotation(roll,3,'Z')).to_euler()
    sc.render.filepath=str(out/(name+'.png'))
    bpy.ops.render.render(write_still=True)
shot('full',1440,1660,(124,-150,13),(.36,-.24,1),756,.028)
shot('macro',1750,1080,(135,-116,13),(.69,-.68,1),477,-.235)
bpy.data.collections['board'].hide_render=True
ram=bpy.data.collections['ram'];ssd=bpy.data.collections['ssd']
for o in list(ram.objects):
    if o.location.x>.215: o.hide_render=True
    o.rotation_euler=Matrix(((0,1,0),(0,0,1),(1,0,0))).to_euler()
    o.location=(.12,-.142,-.00369)
for o in ssd.objects:o.location=(.12,-.17,-.00525)
shot('pair',1680,1010,(120,-139,0),(-.13,-.63,1),346,-.124)
