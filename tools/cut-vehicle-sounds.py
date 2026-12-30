"""Cuts the engine recordings of the cars, airport vehicles and boats (classic/vehicle-samples.js), with the tools of cut-engine-sounds.py.
All recordings are CC0 from freesound.org/s/<number>. Put each one as w<number>.wav (mono, 32 kHz) in the folder this is run in.
Usage: python3 cut-vehicle-sounds.py out-folder"""
import importlib.util,os,sys,numpy as np
s=importlib.util.spec_from_file_location('cut',os.path.join(os.path.dirname(os.path.abspath(__file__)),'cut-engine-sounds.py'));C=importlib.util.module_from_spec(s);s.loader.exec_module(C)
def note(name,lo,hi):   # the firing note of a loop, exactly
    import subprocess;x=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f'{C.OUT}/{name}.mp3','-ac','1','-ar','8000','-f','f32le','-'],capture_output=True).stdout,'f4');n=1<<18;S=abs(np.fft.rfft(x*np.hanning(len(x)),n));f=np.fft.rfftfreq(n,1/8000);k=(f>=lo)&(f<=hi);print(f'{"":12} note {f[k][S[k].argmax()]:.1f}')
def loop(name,i,a,sec,low,lo,hi,**k):C.loop(name,i,a,sec,low,rate=72,**k);note(name,lo,hi)
loop('car-idle',779214,48,5,22,22,34);loop('car-mid',779214,100,5,30,60,80);loop('car-high',779214,160,5,40,90,112)
loop('sport-high',141459,36.5,5,60,115,150)
loop('v8-low',391671,30.5,5,25,44,60);loop('v8-high',481694,45,5,40,70,90)
loop('van-idle',243783,8,5,22,22,32);loop('van-mid',448217,30.4,3.6,30,55,70);loop('van-high',448217,80.5,4.2,40,68,90)
loop('truck-idle',435667,71.3,5.4,22,26,36);loop('truck-high',637914,7.5,4.5,30,74,92);loop('bus-idle',454420,20,5,22,34,46)
loop('tug-idle',637883,20,5,22,24,33);loop('tug-high',718409,60,5,30,48,62)
loop('outboard-low',637202,160,5,30,48,62);loop('outboard-high',637744,20,5,50,92,108)
loop('dhoni-low',325301,20,5,24,26,36);loop('dhoni-high',325298,20,5,24,36,46)
loop('fishing-low',451456,10.5,4.4,28,36,46);loop('fishing-high',451456,23.8,4.2,28,52,64)
loop('ship-low',264864,20,5,22,24,33);loop('ship-high',195743,54,5,26,50,72)
C.shot('car-start',[(827293,2.05,5.6)],.09,.03,1.4);C.shot('car-stop',[(827293,25.75,27.6)],.06,.05,.8)
C.shot('truck-start',[(443319,.02,4.2)],.09,.02,1.6);C.shot('truck-stop',[(435667,82.2,86.7)],.065,.1,2)
C.shot('outboard-start',[(637202,131.25,135)],.09,.03,1.4);C.shot('outboard-stop',[(637202,89.6,92.4)],.07,.2,.8)
C.shot('air-brake',[(504865,0,2.6)],.09,.01,1.6)
