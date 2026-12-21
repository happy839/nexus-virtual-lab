"""Inspect the three separate retail variants under the same studio lights."""
import bpy
from pathlib import Path
from mathutils import Matrix, Vector

scene = bpy.context.scene
output = Path(__file__).resolve().parents[2] / '.codex-qa/nvme'
output.mkdir(parents=True, exist_ok=True)
scene.world = bpy.data.worlds.new('Neutral studio')
scene.world.color = (.046,.051,.062)
target = Vector((0,0,0))
for location, power, width, height, tint in [
    ((-.04,-.06,.14), .63, .14, .055, (1,.96,.9)),
    ((.11,.048,.11), .36, .07, .122, (.86,.92,1)),
    ((-.08,.071,.056), .20, .05, .11, (.92,.96,1)),
]:
    data = bpy.data.lights.new('Softbox','AREA')
    data.shape='RECTANGLE'
    data.size=width
    data.size_y=height
    data.energy=power
    data.color=tint
    light = bpy.data.objects.new('Softbox',data)
    scene.collection.objects.link(light)
    light.location=location
    light.rotation_euler=(target-light.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.mesh.primitive_plane_add(size=5,location=(0,0,-.0036))
floor = bpy.context.object
slate = bpy.data.materials.new('Studio surface')
bs = next(node for node in slate.node_tree.nodes if node.type=='BSDF_PRINCIPLED')
bs.inputs['Base Color'].default_value=(.025,.031,.044,1)
bs.inputs['Roughness'].default_value=.52
floor.data.materials.append(slate)
cam = bpy.data.objects.new('Comparison',bpy.data.cameras.new('Lens'))
scene.collection.objects.link(cam)
cam.location=(.039,-.042,.25)
direction=cam.location.normalized()
right=Vector((0,1,0)).cross(direction).normalized()
cam.rotation_euler=Matrix((right,direction.cross(right),direction)).transposed().to_euler()
cam.data.lens=77
cam.data.clip_start=.001
scene.camera=cam
scene.render.engine='CYCLES'
scene.cycles.samples=20
scene.cycles.use_denoising=True
scene.render.resolution_x=1320
scene.render.resolution_y=1180
scene.render.resolution_percentage=100
scene.render.filepath=str(output/'comparison.png')
bpy.ops.render.render(write_still=True)
