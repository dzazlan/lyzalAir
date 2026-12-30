"""Writes classic/pause.css, the pause menu's look (icons are drawn as small masks). Run from the repository's root."""
from urllib.parse import quote
def ic(b,w=1.7):return "url(\"data:image/svg+xml,"+quote(f"<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='#000' stroke-width='{w}' stroke-linecap='round' stroke-linejoin='round'>{b}</svg>",safe=" =:/'")+"\")"
I=dict(play=ic("<path d='M7 4l13 8-13 8z' fill='#000'/>"),
 star=ic("<path d='M12 3l2.700 5.800 6.300.8-4.600 4.300 1.200 6.300L12 17.100l-5.600 3.100 1.200-6.300L3 9.600l6.300-.8z'/>"),
 brush=ic("<path d='M20 4c-5 2-9 6-11 10l2 2c4-2 8-6 9-12zM8 15c-3 0-3 3-5 5 4 1 8 0 7-4z'/>"),
 replay=ic("<path d='M4 12a8 8 0 1 0 2.500-5.800L4 8.500M4 3.500v5h5M10.500 9v6l5-3z'/>"),
 home=ic("<path d='M3.500 11.500L12 4l8.500 7.500M6 10v10h12V10M10 20v-6h4v6'/>"),
 sun=ic("<circle cx='9' cy='9' r='3.500'/><path d='M9 2v1.500M2 9h1.500M4 4l1.100 1.100M14 4l-1.100 1.100M8 20h9.500a3.500 3.500 0 0 0 .4-7 5 5 0 0 0-9.300 1.300A3 3 0 0 0 8 20z'/>"),
 stick=ic("<circle cx='12' cy='6' r='3'/><path d='M12 9v7M5 16h14v4H5z'/>"),
 screen=ic("<path d='M3 5h18v11H3zM8 20h8M12 16v4'/>"),
 plane=ic("<g transform='rotate(48 12 12)'><path d='M12 2.500c1 0 1.600 1.300 1.600 3v4l7.400 4.300v2l-7.400-2.300v4.600l2.400 1.800v1.600l-4-1.100-4 1.100v-1.600l2.400-1.800v-4.600L3 15.800v-2l7.400-4.300v-4c0-1.700.6-3 1.600-3z'/></g>"),
 help=ic("<circle cx='12' cy='12' r='9'/><path d='M9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.7.4-1 .9-1 1.700M12 16.800v.2'/>"),
 gear=ic("<circle cx='12' cy='12' r='3.200'/><circle cx='12' cy='12' r='6.500'/><path d='M12 2.500v3M12 18.500v3M2.500 12h3M18.500 12h3M5.300 5.300l2.100 2.100M16.600 16.600l2.100 2.100M5.300 18.700l2.100-2.100M16.600 7.400l2.100-2.100'/>",1.5),
 close=ic("<path d='M6 6l12 12M18 6L6 18'/>",2),back=ic("<path d='M15 5l-7 7 7 7'/>",2.2))
css="#menu{"+''.join(f'--p-{k}:{v};' for k,v in I.items())+"""--gold:#f6cf7a;--aqua:#7be0ea;--line:#8fe3ee3d;padding:0;display:flex;align-items:stretch;justify-content:flex-start;background:linear-gradient(90deg,#062240f5 0,#062240e6 300px,#06224059 620px,#06224014 100%);color:#fff;touch-action:pan-y;overflow:hidden;font-family:system-ui,sans-serif}
#menu[hidden]{display:none}
body:has(#menu:not([hidden])) :is(#hud,#warn,#right,#rudder,#stick,#mute,#menuBtn,#mapBtn,#miniMap,#landingHelp,#ap,#act,#mHud){visibility:hidden}
body:has(#menu.from-home:not([hidden])) #start .launch-shell{visibility:hidden}
#menu .pm-rail{box-sizing:border-box;width:calc(312px + env(safe-area-inset-left));flex:none;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:none;padding:max(20px,env(safe-area-inset-top)) 14px max(16px,env(safe-area-inset-bottom)) calc(16px + env(safe-area-inset-left));display:flex;flex-direction:column;gap:2px}
#menu .pm-rail::-webkit-scrollbar{display:none}
#menu .pm-head{padding:0 10px 12px}
#menu .pm-head h1{margin:0;font:850 32px/1 system-ui,sans-serif;letter-spacing:.3px;text-transform:uppercase;background:linear-gradient(#fff3d2,#f0bf5c);-webkit-background-clip:text;background-clip:text;color:transparent}
#menu .pm-head p{margin:7px 0 0;font:500 14px/1.35 system-ui,sans-serif;color:#d5e6ee}
#menu .pm-rail button{--ic:var(--p-gear);display:flex;align-items:center;gap:13px;width:100%;min-height:46px;flex:none;margin:0;padding:6px 12px;border:0;border-radius:12px;background:none;color:#fff;text-align:left;font:650 16px/1.2 system-ui,sans-serif}
#menu .pm-rail button::before{content:'';width:22px;height:22px;flex:none;background:var(--aqua);-webkit-mask:var(--ic) center/contain no-repeat;mask:var(--ic) center/contain no-repeat}
#menu .pm-rail button small{display:block;margin-top:1px;font:500 12.500px/1.25 system-ui,sans-serif;color:#bcd3de}
#menu .pm-rail button:active{background:#ffffff1f}
#menu .pm-rail button:disabled{opacity:.42}
#menu .pm-rail button[aria-expanded=true]{background:#7be0ea24;box-shadow:inset 3px 0 0 var(--aqua)}
#menu .pm-rail #resume{--ic:var(--p-play);min-height:58px;margin-bottom:8px;background:linear-gradient(#ffe2a0,#eebb55);color:#132c41;font:800 19px/1.1 system-ui,sans-serif;border-radius:14px;padding:8px 16px}
#menu .pm-rail #resume::before{background:#132c41;width:20px;height:20px}
#menu .pm-rail h2{margin:12px 12px 4px;font:700 12px/1 system-ui,sans-serif;letter-spacing:1.300px;text-transform:uppercase;color:#9fc3d1}
#menu.from-home .pm-play{display:none}
#menu .pm-page{position:relative;box-sizing:border-box;flex:0 1 640px;min-width:0;align-self:center;max-height:calc(100% - 32px);margin:16px 16px 16px 6px;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin;background:#08263ff0;border:1px solid var(--line);border-radius:20px;padding:0 22px 22px}
#menu .pm-page[hidden],#menu .pm-sec[hidden]{display:none}
#menu .pm-top{position:sticky;top:0;z-index:1;display:flex;align-items:center;gap:10px;justify-content:space-between;margin:0 -22px;padding:14px 12px 10px 22px;background:#08263f}
#menu .pm-top h1{margin:0;font:800 22px/1.15 system-ui,sans-serif;color:#fff0cf}
#menu .pm-top button{width:44px;height:44px;flex:none;border:0;border-radius:12px;background:#ffffff14}
#menu .pm-top button::before{content:'';display:block;width:20px;height:20px;margin:auto;background:#fff;-webkit-mask:var(--p-close) center/contain no-repeat;mask:var(--p-close) center/contain no-repeat}
#menu .pm-sec h2{margin:18px 0 8px;font:700 15px/1.2 system-ui,sans-serif;color:#fff}#menu .pm-sec h2:first-child{margin-top:4px}
#menu .pm-sec p{margin:8px 0 0;font:500 13.500px/1.45 system-ui,sans-serif;color:#bcd3de}
#menu .pm-sec .chips{display:flex;flex-wrap:wrap;gap:4px;margin:0;padding:4px;border-radius:14px;background:#ffffff12}
#menu .pm-sec .chips button{flex:1 1 auto;min-height:44px;margin:0;padding:6px 12px;border:0;border-radius:10px;background:none;color:#e4f0f5;font:650 14px/1.15 system-ui,sans-serif}
#menu .pm-sec .chips button[aria-pressed=true]{background:#7be0ea;color:#07243c;border:0}
#menu .pm-sec .sws{display:flex;flex-direction:column;border-radius:14px;background:#ffffff0f;overflow:hidden;margin-top:10px}
#menu .pm-sec .sws button{display:flex;align-items:center;justify-content:space-between;gap:16px;width:100%;min-height:54px;margin:0;padding:8px 14px;border:0;border-radius:0;background:none;color:#fff;text-align:left}
#menu .pm-sec .sws button+button{border-top:1px solid #ffffff14}
#menu .sws b{display:block;font:650 15px/1.25 system-ui,sans-serif}#menu .sws small{display:block;margin-top:2px;font:500 12.500px/1.3 system-ui,sans-serif;color:#bcd3de}
#menu .sws button::after{content:'';flex:none;width:50px;height:30px;border-radius:15px;background:radial-gradient(circle at 15px 50%,#fff 0 11.500px,transparent 12.500px),#ffffff38}
#menu .sws button[aria-pressed=true]::after{background:radial-gradient(circle at 35px 50%,#fff 0 11.500px,transparent 12.500px),#35b98a}
#menu .pm-sec .row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:10px 0 0}
#menu .pm-sec .utility,#menu .pm-sec select{min-height:46px;padding:8px 16px;border:1px solid var(--line);border-radius:12px;background:#ffffff12;color:#fff;font:650 14px/1.2 system-ui,sans-serif}
#menu .pm-sec select{width:100%;-webkit-appearance:none;appearance:none}#menu .pm-sec select option{color:#07243c}
#menu .pm-sec input[type=range]{flex:1;height:44px;accent-color:#7be0ea;margin:0}
#menu .pm-sec .row>b{min-width:52px;text-align:right;font:700 15px system-ui,sans-serif;font-variant-numeric:tabular-nums}
#menu .update-status{color:#d5e6ee}
#menu .steps{display:grid;gap:8px;margin-top:4px}
#menu .steps div{padding:12px 14px;border-radius:14px;background:#ffffff0f}
#menu .steps b{display:block;font:700 15px/1.2 system-ui,sans-serif;color:var(--gold)}#menu .steps p{margin:4px 0 0;color:#e4f0f5}#menu .steps i{font-style:normal;font-weight:700;color:#fff;background:#ffffff1f;border-radius:6px;padding:1px 6px;white-space:nowrap}
#menu details{margin-top:18px}#menu summary{min-height:44px;display:flex;align-items:center;font:650 14px system-ui,sans-serif;color:#9fc3d1;cursor:pointer}
#menu button:focus-visible{outline:3px solid var(--gold);outline-offset:-2px}
"""
O=dict(missionsBtn2='star',paintBtn='brush',replayBtn='replay',change='home');S=dict(world='sun',controls='stick',graphics='screen',plane='plane',help='help',game='gear')
css+=''.join(f"#menu .pm-rail #{k}{{--ic:var(--p-{v})}}" for k,v in O.items())+''.join(f"#menu .pm-rail [data-sec={k}]{{--ic:var(--p-{v})}}" for k,v in S.items())+"""
@media(max-height:720px){#menu .pm-rail button{min-height:44px}#menu .pm-rail #resume{min-height:52px}#menu .pm-head{padding-bottom:8px}#menu .pm-rail h2{margin-top:8px}}
@media(max-width:760px){#menu .pm-rail{width:100%}#menu .pm-page{flex:1 1 100%;max-height:none;align-self:stretch;margin:0;border:0;border-radius:0;background:#08263f;padding-bottom:max(22px,env(safe-area-inset-bottom))}#menu.open .pm-rail{display:none}#menu .pm-top{padding-top:max(14px,env(safe-area-inset-top));flex-direction:row-reverse;justify-content:flex-end}#menu .pm-top button::before{-webkit-mask-image:var(--p-back);mask-image:var(--p-back)}}
"""
open('classic/pause.css','w').write(css)
