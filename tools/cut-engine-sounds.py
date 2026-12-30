"""Cuts the engine recordings of classic/engine-samples.js: loops without a seam (with a little of themselves before and after, as mp3 adds silence at the ends), and start and stop sounds.
All recordings are CC0 from freesound.org/s/<number>. Put each one as w<number>.wav (mono, 32 kHz) in the folder this is run in.
Usage: python3 cut-engine-sounds.py out-folder"""
import numpy as np,subprocess,sys,os
from scipy.io import wavfile
from scipy.signal import butter,sosfiltfilt,fftconvolve,welch
OUT=sys.argv[1];SR=32000;PAD=int(.25*SR);os.makedirs(OUT,exist_ok=True);C={}
def rd(i):
    if i not in C:sr,x=wavfile.read(f'w{i}.wav');assert sr==SR;C[i]=x/32768.
    return C[i]
def loud(x):   # loudness as the ear weighs it, roughly
    f,P=welch(x,SR,nperseg=8192);w=np.interp(np.log10(f+1),np.log10([1,40,100,300,1000,4000,12000,16000]),[-40,-24,-11,-3,0,1.5,-3,-8]);return np.sqrt((P*10**(w/10)).sum()*f[1])
def save(n,x,rate):
    wavfile.write('/tmp/o.wav',SR,(np.clip(x,-1,1)*32767).astype(np.int16));subprocess.run(['ffmpeg','-v','error','-y','-i','/tmp/o.wav','-c:a','libmp3lame','-b:a',f'{rate}k',f'{OUT}/{n}.mp3'],check=True)
def hp(x,f):return sosfiltfilt(butter(2,f,'hp',fs=SR,output='sos'),x)
def level(x,w,k):   # evens out slow swells, so that a loop does not breathe once a round
    n=int(w*SR);e=np.sqrt(np.convolve(np.pad(x,(n,n),'reflect')**2,np.hanning(n)/np.hanning(n).sum(),'same')[n:-n]);return x*(e.mean()/(e+1e-6))**k
def soft(x,p=.9):m=p*.7;a=abs(x);return np.sign(x)*np.where(a<m,a,m+(p-m)*np.tanh((a-m)/(p-m)))
def loop(n,i,a,sec,low,target=.10,X=.6,rate=80):
    s0=int((a-1.5)*SR);x=calm(level(hp(rd(i)[s0:int((a+sec+4)*SR)],low),1.2,.8));b=int(1.5*SR);L=int(sec*SR);m=int(X*SR);R=int(.7*SR)
    h=x[b:b+m];z=x[b+L-R:b+L+R+m];c=fftconvolve(z,h[::-1],'valid');e=np.sqrt(np.convolve(z**2,np.ones(m),'valid')*(h**2).sum());c=c/e;j=int(c.argmax());L+=j-R;q=max(0,float(c[j]))
    y=x[b:b+L].copy();k=np.linspace(0,1,m);y[:m]=(y[:m]*k+x[b+L:b+L+m]*(1-k))/np.sqrt(k**2+(1-k)**2+2*q*k*(1-k));y*=target/loud(y);y=soft(y);save(n,np.r_[y[-PAD:],y,y[:PAD]],rate)
    print(f"{n:12} loop {L/SR:.4f} s  match {q:.2f}  peak {abs(y).max():.2f}  {os.path.getsize(f'{OUT}/{n}.mp3')//1024} KB")
def steady(n,i,a,b,sec,low,target=.10,rate=80,seed=5):
    """A loop of nothing but the engine: only what sounds all the time from a to b is kept (the middle value of every frequency), so voices, steps and clicks of the recording are gone.
    The clear notes are laid in as notes, the rest as noise of the same colour. Its end meets its beginning by itself."""
    from scipy.signal import stft
    from scipy.ndimage import median_filter,maximum_filter1d
    x=hp(rd(i)[int(a*SR):int(b*SR)],low);N=SR;f,t,Z=stft(x,SR,nperseg=N,noverlap=N*3//4);A=abs(Z);A=A/np.sqrt((A[200:3000]**2).mean(0));m=np.median(A,1);floor=median_filter(m,61)+1e-12
    ton=np.where((m==maximum_filter1d(m,9))&(m>2.1*floor)&(f>40)&(f<9000))[0];r=np.random.default_rng(seed);L=int(sec*SR);y=np.zeros(L);T=np.arange(L)/SR;clean=m.copy()
    for k in ton:clean[max(0,k-3):k+4]=np.minimum(clean[max(0,k-3):k+4],floor[max(0,k-3):k+4])
    F=np.fft.rfftfreq(L,1/SR);amp=np.interp(F,f,clean)/np.sqrt(np.log(2));S=amp*(r.normal(size=len(F))+1j*r.normal(size=len(F)))/np.sqrt(2);S[0]=0;y=np.fft.irfft(S,L)
    ref=np.sqrt(np.interp(F,f,clean**2).sum());g=[]
    # how loud a note is beside the noise: measured the same way on what has been made so far
    h=lambda q:np.median(abs(stft(np.tile(q,2),SR,nperseg=N,noverlap=N*3//4)[2]),1)
    base=h(y);sc=np.median(clean[300:4000])/np.median(base[300:4000]);y*=sc
    for k in ton:
        e=np.sqrt(max(0,m[k]**2-floor[k]**2));q=round(f[k]*sec)/sec;y+=2*e*np.sin(2*np.pi*q*T+r.uniform(0,6.28))*(1+.10*np.sin(2*np.pi*r.integers(1,4)*T/sec+r.uniform(0,6.28)))
    y*=target/loud(y);y=soft(y);save(n,np.r_[y[-PAD:],y,y[:PAD]],rate);print(f"{n:12} loop {L/SR:.4f} s  notes {len(ton)} {np.round(f[ton][:8]).tolist()}  peak {abs(y).max():.2f}  {os.path.getsize(f'{OUT}/{n}.mp3')//1024} KB")
def calm(x,lim=1.5):   # short bursts (a voice, a bang) are pressed down to what sounds there all the time
    from scipy.signal import stft,istft
    from scipy.ndimage import uniform_filter
    f,t,Z=stft(x,SR,nperseg=2048,noverlap=1536);A=abs(Z)+1e-9;m=np.median(A,1,keepdims=True);R=uniform_filter(np.log2(A/m),(5,5));k=(f>250)[:,None];Z=Z*np.where(k,2.0**-np.maximum(0,R-lim/6-.10),1);y=istft(Z,SR,nperseg=2048,noverlap=1536)[1];return y[:len(x)]
def shot(n,parts,target,fi=.05,fo=2.,rate=72):
    """parts: [(recording, from, to)], each running over into the next for a second"""
    y=None;m=int(1.*SR);k=np.linspace(0,1,m)
    for i,a,b in parts:
        x=hp(rd(i)[int(a*SR):int(b*SR)],45);x=x/(loud(x)+1e-9)
        if y is None:y=x
        else:x*=loud(y[-m:])/(loud(x[:m])+1e-9);y=np.r_[y[:-m],y[-m:]*np.cos(k*np.pi/2)+x[:m]*np.sin(k*np.pi/2),x[m:]]
    y=y*target/loud(y);i=int(fi*SR);o=int(fo*SR);y[:i]*=k[::max(1,m//i)][:i] if i<m else 1;y[-o:]*=np.cos(np.linspace(0,1,o)*np.pi/2);y=soft(y);save(n,y,rate);print(f"{n:12} {len(y)/SR:.2f} s  peak {abs(y).max():.2f}  {os.path.getsize(f'{OUT}/{n}.mp3')//1024} KB")
if __name__=='__main__':
    # jets
    # the idle has a whistle, the 737 was recorded among passengers: so those three are made of what is steady in them
    steady('jet-idle',322178,18,50,7,60);steady('jet-mid',850015,150,184,7,45);steady('jet-high',850015,26,58,7,45);loop('jet-roar',437895,188,7,90)
    shot('jet-start',[(704945,5.8,15.2)],.085,.1,3.6);shot('jet-stop',[(704945,102.3,113.2)],.075,.02,5)
    # turboprops
    loop('prop-idle',478218,15.5,5.5,50);loop('prop-mid',476932,216,6.5,45);loop('prop-high',476932,179.5,6.5,45);loop('pt6',696392,62,6.5,45)
    shot('prop-start',[(81454,3.4,7),(81454,22.5,31)],.07,.1,3.5);shot('prop-stop',[(478218,22.9,28),(478218,35.5,46)],.075,.02,4)
    # tilting rotors
    loop('rotor',81454,97,6.5,28)
    # piston: no aircraft of the game has one yet, it can be picked by hand in the settings
    loop('piston-idle',322321,292,6.5,28);loop('piston-high',322321,900,6.5,28)
