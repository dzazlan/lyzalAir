import ctypes as C, os, re
os.environ['EGL_PLATFORM']='surfaceless'
os.environ['LIBGL_ALWAYS_SOFTWARE']='1'
egl=C.CDLL('libEGL.so.1'); gl=C.CDLL('libGLESv2.so.2')
I=C.c_int; U=C.c_uint; P=C.c_void_p
def f(lib,name,rest,args):
 fn=getattr(lib,name);fn.restype=rest;fn.argtypes=args;return fn
display=f(egl,'eglGetDisplay',P,[P])(None)
major,minor=I(),I()
assert f(egl,'eglInitialize',U,[P,C.POINTER(I),C.POINTER(I)])(display,C.byref(major),C.byref(minor)), 'EGL unavailable'
assert f(egl,'eglBindAPI',U,[U])(0x30A0)
attrs=(I*9)(0x3033,1,0x3040,4,0x3024,8,0x3025,8,0x3038)
cfg=P();n=I()
assert f(egl,'eglChooseConfig',U,[P,C.POINTER(I),C.POINTER(P),I,C.POINTER(I)])(display,attrs,C.byref(cfg),1,C.byref(n)) and n.value
pattrs=(I*5)(0x3057,1,0x3056,1,0x3038)
surf=f(egl,'eglCreatePbufferSurface',P,[P,P,C.POINTER(I)])(display,cfg,pattrs)
cattrs=(I*3)(0x3098,3,0x3038)
ctx=f(egl,'eglCreateContext',P,[P,P,P,C.POINTER(I)])(display,cfg,None,cattrs)
assert ctx and f(egl,'eglMakeCurrent',U,[P,P,P,P])(display,surf,surf,ctx)
print('EGL',major.value,minor.value,'GL',f(gl,'glGetString',C.c_char_p,[U])(0x1F02))
def compile_src(source,kind,label):
 sh=f(gl,'glCreateShader',U,[U])(kind)
 buf=C.c_char_p(source.encode())
 f(gl,'glShaderSource',None,[U,I,C.POINTER(C.c_char_p),C.POINTER(I)])(sh,1,C.byref(buf),None)
 f(gl,'glCompileShader',None,[U])(sh)
 ok=I();f(gl,'glGetShaderiv',None,[U,U,C.POINTER(I)])(sh,0x8B81,C.byref(ok))
 log=C.create_string_buffer(8192);f(gl,'glGetShaderInfoLog',None,[U,I,C.POINTER(I),C.c_char_p])(sh,8192,None,log)
 assert ok.value, label+': '+log.value.decode()
 print(label+' compiled on Mesa GLES 3.')
# Compile both ocean shader stages using the actual exported source, including fog.
ocean=open('ocean-v52.js').read()
vert=re.search(r'export const OCEAN_VERT = `(.*?)`;',ocean,re.S).group(1)
frag=re.search(r'export const OCEAN_FRAG = `(.*?)`;',ocean,re.S).group(1)
strip=lambda x: re.sub(r'#include <\w+>','',x)
compile_src('#version 300 es\nprecision highp float;\n#define varying out\nin vec3 position;uniform mat4 modelMatrix,viewMatrix,projectionMatrix;\n'+strip(vert),0x8B31,'Lightweight ocean vertex')
compile_src('#version 300 es\nprecision highp float;\n#define varying in\n#define texture2D texture\n#define USE_FOG\n#define FOG_EXP2\nuniform vec3 cameraPosition,fogColor;uniform float fogDensity;out vec4 outColor;\n#define gl_FragColor outColor\n'+strip(frag),0x8B30,'Lightweight ocean fragment')
fx=open('fx.js').read()
section=fx[fx.index('const cloudMat'):fx.index('cloudMat.vertexShader =')]
frag=re.search(r'fragmentShader: `(.*?)`,',section,re.S).group(1)
vert=re.search(r'vertexShader: `(.*?)`,',section,re.S).group(1)
strip=lambda x: re.sub(r'#include <\w+>','',x)
compile_src('#version 300 es\nprecision highp float;\n#define varying in\n#define texture2D texture\nout vec4 outColor;\n#define gl_FragColor outColor\n'+strip(frag),0x8B30,'Cloud fragment shader')
compile_src('#version 300 es\nprecision highp float;\n#define varying out\nin vec2 uv; in vec3 position; in mat4 instanceMatrix; uniform mat4 modelViewMatrix,projectionMatrix;\n'+strip(vert),0x8B31,'Cloud vertex shader')
sky=fx[fx.index('const skyMat'):fx.index('sky.material.dispose')]
frag=re.search(r'fragmentShader: `(.*?)`,',sky,re.S).group(1)
compile_src('#version 300 es\nprecision highp float;\n#define varying in\nout vec4 outColor;\n#define gl_FragColor outColor\n'+strip(frag),0x8B30,'Sky fragment shader')
islands=open('islands.js').read()
section=islands[islands.index('terrainMat.onBeforeCompile'):islands.index('terrainMat.customProgramCacheKey')]
header=re.search(r'sh.fragmentShader = `(.*?)` \+ sh.fragmentShader',section,re.S).group(1)
main=re.search(r"\.replace\('#include <color_fragment>', `#include <color_fragment>(.*?)`\)",section,re.S).group(1)
compile_src('#version 300 es\nprecision highp float;\n#define varying in\n#define texture2D texture\nuniform vec3 cameraPosition;out vec4 result;\n'+header+'\nvoid main(){vec4 diffuseColor=vec4(1.);'+main+'\nresult=diffuseColor;}',0x8B30,'Terrain shader snippet')
# Verify the new per-surface GLSL snippets using the same helper functions
# injected by TextureFactory into the Three Standard material.
visuals=open('visuals.js').read()
tf=open('TextureFactory.js').read()
helper=re.search(r'sh.fragmentShader = `(varying vec3 vWP_;.*?float winMask_ = 0.0;)',tf,re.S).group(1)
for label, pattern in [
 ('Weathered asphalt',r"key:'tarmac',extra:`(.*?)`"),
 ('Concrete slab seams',r"key:'slabs',extra:`(.*?)`"),
 ('Mown grass colour and macro detail',r"key:'grass', extra: `(.*?)`"),
]:
 extra=re.search(pattern,visuals,re.S).group(1)
 compile_src('#version 300 es\nprecision highp float;\n#define varying in\nuniform vec3 cameraPosition;out vec4 result;\n'+helper+'\nvoid main(){vec4 diffuseColor=vec4(1.);'+extra+'\nresult=diffuseColor;}',0x8B30,label)
# Actual marked-runway decor retains original markings.
block=visuals[visuals.index("if(name==='LZ_Runway_Marked'"):visuals.index("if (/Terminal_Glass")]
extra=re.search(r"#include <map_fragment>\n(.*?)`\);",block,re.S).group(1)
compile_src('#version 300 es\nprecision highp float;\n#define texture2D texture\nin vec3 vRunway;uniform sampler2D uRunwayDetail;uniform vec3 cameraPosition;out vec4 result;\nvoid main(){vec4 diffuseColor=vec4(1.);'+extra+'\nresult=diffuseColor;}',0x8B30,'Marked runway detail')
extra=re.search(r"float airFade_=.*?roughnessFactor=clamp\(.*?;",visuals,re.S).group(0)
compile_src('#version 300 es\nprecision highp float;\nin vec3 vAirFinish,vViewPosition;out vec4 result;\nvoid main(){float roughnessFactor=.28;'+extra+'\nresult=vec4(vec3(roughnessFactor),1.);}',0x8B30,'Aircraft paint roughness detail')
# Single-surface airport composition shader.
terrain51=open('scenery-v51.js').read()
header=re.search(r'sh.fragmentShader=`(.*?)`\+sh.fragmentShader',terrain51,re.S).group(1)
main=re.search(r"\.replace\('#include <color_fragment>',`#include <color_fragment>(.*?)`\)",terrain51,re.S).group(1)
compile_src('#version 300 es\nprecision highp float;\n#define varying in\n#define texture2D texture\nuniform vec3 cameraPosition;out vec4 result;\n'+header+'\nvoid main(){vec4 diffuseColor=vec4(1.);'+main+'\nresult=diffuseColor;}',0x8B30,'Single airport surface shader')
surf=open('shore-surf.js').read()
vert=re.search(r'export const SURF_VERT = `(.*?)`;',surf,re.S).group(1)
frag=re.search(r'export const SURF_FRAG = `(.*?)`;',surf,re.S).group(1)
compile_src('#version 300 es\nprecision highp float;\n#define varying out\n#define attribute in\nin vec3 position;uniform mat4 modelMatrix,viewMatrix,projectionMatrix;\n'+strip(vert),0x8B31,'Shore surf vertex')
compile_src('#version 300 es\nprecision highp float;\n#define varying in\nuniform vec3 cameraPosition;out vec4 outColor;\n#define gl_FragColor outColor\n'+strip(frag),0x8B30,'Shore surf fragment')
