"""Cuts the recordings used by the game: seamless loops with a little of themselves before and after (mp3 adds silence at the ends), and short sounds."""
import numpy as np,subprocess
from scipy.io import wavfile
from scipy.signal import butter,sosfiltfilt
OUT='../classic/audio/'
def rd(n):sr,x=wavfile.read(n+'.wav');return x/32768.
SR=24000;PAD=int(.25*SR)
def save(n,x,rate=64):
    wavfile.write('/tmp/o.wav',SR,(np.clip(x,-1,1)*32767).astype(np.int16));subprocess.run(['ffmpeg','-v','error','-y','-i','/tmp/o.wav','-c:a','libmp3lame','-b:a',f'{rate}k',OUT+n],check=True)
def loop(n,x,a,sec,low,rms,X=.5,D=.05,beat=False):
    x=sosfiltfilt(butter(2,low,'hp',fs=SR,output='sos'),x);i=int(a*SR);L=int(sec*SR);m=int(X*SR);w=sosfiltfilt(butter(2,30,fs=SR,output='sos'),abs(x)) if beat else x;w=w-(sosfiltfilt(butter(2,3,fs=SR,output='sos'),w) if beat else 0);head=w[i:i+m];best=(-9,0)
    for d in range(-int(D*SR),int(D*SR),3 if beat else 1):
        t=w[i+L+d:i+L+d+m];c=(head*t).sum()/np.sqrt((head**2).sum()*(t**2).sum());best=max(best,(c,d))
    L+=best[1];y=x[i:i+L].copy();k=np.linspace(0,1,m);tail=x[i+L:i+L+m];c=0 if beat else max(0,best[0]);g=1/np.sqrt(k**2+(1-k)**2+2*c*k*(1-k));y[:m]=(y[:m]*k+tail*(1-k))*g
    e=np.sqrt(np.convolve(y**2,np.ones(SR)/SR,'same'));y*=rms/np.sqrt((y**2).mean());y=np.tanh(y*1.0/ .95)*.95
    z=np.r_[y[-PAD:],y,y[:PAD]];save(n,z);print(n,'loop',round(L/SR,4),'match',round(best[0],2),'peak',abs(y).max().round(2));return L/SR
q=rd('q400')
def f0(x):F=abs(np.fft.rfft(x*np.hanning(len(x)),1<<20));fr=np.fft.rfftfreq(1<<20,1/SR);k=(fr>90)&(fr<112);return fr[k][F[k].argmax()]
print('blade note',f0(q[176*SR:184*SR]))
loop('prop-loop.mp3',q,176,6,38,.2)
r=rd('rotor');F=abs(np.fft.rfft(r));fr=np.fft.rfftfreq(len(r),1/SR);i=np.argsort(-F*(fr<120))[:8];env=abs(r);E=abs(np.fft.rfft(env-env.mean()));j=np.argsort(-E*(fr>2)*(fr<40))[:6];print('rotor tones',fr[i].round(1),'beats',fr[j].round(1))
loop('rotor-loop.mp3',r,.2,4.8,25,.2,.4,.6,True)
loop('jet-loop.mp3',rd('jet'),30,6,45,.2)
def shot(n,x,a,b,peak,fi=.003,fo=.1):
    y=x[int(a*SR):int(b*SR)].copy();i=int(fi*SR);o=int(fo*SR);y[:i]*=np.linspace(0,1,i);y[-o:]*=np.linspace(1,0,o)**1.5;y*=peak/abs(y).max();save(n,y);print(n,round(len(y)/SR,2))
shot('tyre-skid.mp3',rd('skid'),.185,.62,.9,.004,.08);shot('splash.mp3',rd('splash'),0,2.6,.9,.002,.5);shot('thunder-near.mp3',rd('th7'),0,9.5,.95,.003,2.5);shot('thunder-far.mp3',rd('th2'),0,5.0,.9,.05,.6)
