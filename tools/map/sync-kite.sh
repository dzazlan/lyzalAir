# brings the newest world of the kite game into the trial and makes the few changes flying needs. Run, then make-test.py
set -e; K=/home/claude/dzazlan/kite; B=origin/claude/project-thread-3ohbbd; T=/home/claude/trial; git -C $K fetch -q
rm -rf $T/kite; mkdir -p $T/kite; git -C $K archive $B | tar x -C $T/kite; cd $T/lyzalAir; true
rm -rf /tmp/keepd; mkdir /tmp/keepd; mv own/data/mv own/data/male own/data/sea.json /tmp/keepd/ 2>/dev/null||true; mv own/places.js own/city.js own/looks.js own/rain.js own/lamps.js /tmp/keepd/ 2>/dev/null||true; rm -rf own; mkdir own; cp -r $T/kite/world/* own/; cp $T/kite/wind.js own/wind.js; cp $T/kite/sealife.js own/animals.js; mv /tmp/keepd/*.js own/ 2>/dev/null||true; mv /tmp/keepd/* own/data/ 2>/dev/null||true
rm -rf own/lib own/player own/kitesurfers.js own/jetski.js own/tow.js own/buoys.js own/wake.js own/trail.js own/data/rider.glb own/data/jetski.glb own/data/kitesurfer*
grep -rl "three.module.min.js" own | xargs sed -i "s#\./lib/three.module.min.js#../lib/three.module.js#g"; true
python3 - <<'P'
s=open('own/world.js').read()
def r(a,b,n=1):
    global s
    assert s.count(a)==n,(a[:80],s.count(a));s=s.replace(a,b)
r("new URL('world/data/'+name,document.baseURI)","new URL('data/'+name,import.meta.url)")
def cut(a,b):
    global s
    i=s.index(a);j=s.index(b,i);s=s[:i]+s[i:j].replace('view.X','ahead.x()').replace('view.Z','ahead.z()')+s[j:]
cut("  const want=()=>{","  const work=()=>");cut("  const reach=()=>{","  // the coarser ground")
r("x=Math.floor(view.X/S),z=Math.floor(view.Z/S);if(x!==wx","x=Math.floor(ahead.x()/S),z=Math.floor(ahead.z()/S);if(x!==wx")
r("  let todo=[],wx=NaN,wz=NaN;","  // in flight the fine squares lie ahead of the plane\n  let todo=[],wx=NaN,wz=NaN;const ahead={x:()=>view.X+(view.ax||0),z:()=>view.Z+(view.az||0)};")
r(",2600)",",5200)",2);r("view.Z,6000))","view.Z,9000))")
r("if(todo.length)work();","if(todo.length){const t0=performance.now();work();if(todo.length&&performance.now()-t0<4)work()}")
open('own/world.js','w').write(s)
s=open('own/shaders.js').read();r("mix(.55,.50,uCloud.w)","mix(mix(.55,.50,uCloud.w),mix(.80,.62,uCloud.w),smoothstep(40.,260.,uCam.y))");open('own/shaders.js','w').write(s)
P
grep "const VERSION" $T/kite/main.js
python3 $T/engine.py
