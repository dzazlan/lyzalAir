import bpy,sys,math,mathutils
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
def setup(res=(1100,620)):
    s=bpy.context.scene;s.render.engine='BLENDER_WORKBENCH';s.display.shading.light='STUDIO';s.display.shading.color_type='TEXTURE';s.display.shading.show_cavity=True;s.display.shading.show_backface_culling=False
    s.render.resolution_x,s.render.resolution_y=res;s.render.film_transparent=False
    w=bpy.data.worlds.new('w');s.world=w
def shot(path,loc,tgt,ortho=None,lens=50):
    s=bpy.context.scene;c=bpy.data.cameras.new('c');o=bpy.data.objects.new('c',c);s.collection.objects.link(o);o.location=loc
    d=mathutils.Vector(tgt)-mathutils.Vector(loc);o.rotation_euler=d.to_track_quat('-Z','Y').to_euler();c.clip_end=5000;c.clip_start=.01
    if ortho:c.type='ORTHO';c.ortho_scale=ortho
    else:c.lens=lens
    s.camera=o;s.render.filepath=path;bpy.ops.render.render(write_still=True);bpy.data.objects.remove(o)
def bounds():
    lo=[1e9]*3;hi=[-1e9]*3
    for o in bpy.context.scene.objects:
        if o.type=='MESH':
            for v in o.data.vertices:
                p=o.matrix_world@v.co
                for i in range(3):lo[i]=min(lo[i],p[i]);hi[i]=max(hi[i],p[i])
    return lo,hi
