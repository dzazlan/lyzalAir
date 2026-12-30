"""Writes classic/menus.css: one look for every menu that is not the start screen or the pause menu (paint shop, missions, map, aircraft viewer, doors, vehicles, switches, replay, crash card, autopilot bar).
Colours, buttons and icons are those of tools/make-start-css.py and tools/make-pause-css.py. Run from the repository's root."""
from urllib.parse import quote
def ic(b,w=1.8):return "url(\"data:image/svg+xml,"+quote(f"<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='#000' stroke-width='{w}' stroke-linecap='round' stroke-linejoin='round'>{b}</svg>",safe=" =:/'")+"\")"
PL="<g transform='rotate(48 12 12)'><path d='M12 2.500c1 0 1.600 1.300 1.600 3v4l7.400 4.300v2l-7.400-2.300v4.600l2.400 1.800v1.600l-4-1.100-4 1.100v-1.600l2.400-1.800v-4.600L3 15.800v-2l7.400-4.300v-4c0-1.700.6-3 1.600-3z'/></g>"
I=dict(plane=ic(PL),layers=ic("<path d='M12 3l9 5-9 5-9-5zM3 12.500l9 5 9-5M3 17l9 5 9-5'/>",1.6),drop=ic("<path d='M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z'/>"),
 text=ic("<path d='M4 6V4h16v2M12 4v16M9 20h6'/>"),photo=ic("<path d='M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 6'/><circle cx='15.500' cy='9' r='1.500'/>"),brush=ic("<path d='M20 4c-5 2-9 6-11 10l2 2c4-2 8-6 9-12zM8 15c-3 0-3 3-5 5 4 1 8 0 7-4z'/>"),
 rubber=ic("<path d='M9 20H21M5 14.500L14 5l6 6-8.500 9H9.500zM9.500 10l6 6'/>"),move=ic("<path d='M12 3v18M3 12h18M12 3L9.500 5.500M12 3l2.500 2.500M12 21l-2.500-2.500M12 21l2.500-2.500M3 12l2.500-2.500M3 12l2.500 2.500M21 12l-2.500-2.500M21 12l-2.500 2.500'/>",1.6),
 undo=ic("<path d='M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3'/>"),plus=ic("<path d='M12 5v14M5 12h14'/>",2.2),minus=ic("<path d='M5 12h14'/>",2.2),fit=ic("<path d='M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'/>"),spin=ic("<path d='M20 11a8 8 0 0 0-14.500-3.500L3 10M3 4.500V10h5.500M4 13a8 8 0 0 0 14.500 3.500L21 14M21 19.500V14h-5.500'/>"),
 trash=ic("<path d='M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5'/>"),front=ic("<path d='M9 9h11v11H9zM5 15H4V4h11v1'/>"),close=ic("<path d='M6 6l12 12M18 6L6 18'/>",2),dice=ic("<path d='M4 4h16v16H4z'/><g fill='#000'><circle cx='8.500' cy='8.500' r='1'/><circle cx='15.500' cy='15.500' r='1'/><circle cx='12' cy='12' r='1'/></g>",1.7),
 coin=ic("<circle cx='12' cy='12' r='8.500'/><path d='M12 7.500v9M14.500 9.300c-1-1-4.500-1-4.500 1 0 2.400 4.700 1 4.700 3.400 0 2-3.700 2-5 .9'/>",1.6),star=ic("<path d='M12 3l2.700 5.800 6.300.8-4.600 4.300 1.200 6.300L12 17.100l-5.600 3.100 1.200-6.300L3 9.600l6.300-.8z' fill='#000'/>"),
 pin=ic("<path d='M12 21c-4-5-6-8-6-11a6 6 0 0 1 12 0c0 3-2 6-6 11z'/><circle cx='12' cy='10' r='2'/>"),globe=ic("<circle cx='12' cy='12' r='9'/><path d='M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18'/>",1.6),truck=ic("<path d='M2 6h12v10H2zM14 10h4l3 3v3h-7'/><circle cx='6.500' cy='17.500' r='2'/><circle cx='17' cy='17.500' r='2'/>",1.6),
 copy=ic("<path d='M9 9h11v11H9zM5 15H4V4h11v1'/>"),play=ic("<path d='M7 4l13 8-13 8z' fill='#000'/>"),turn=ic("<path d='M4 9a8 5 0 1 0 8-4M12 2v6M12 5L9 2.500M12 5L9 7.500'/>",1.6),words=ic("<path d='M3 19L9 5l6 14M5 14.500h8M19 8v8M15.500 12h7'/>"),wheel=ic("<circle cx='12' cy='12' r='8.500'/><circle cx='12' cy='12' r='2'/><path d='M3.500 11h6.500M14 11h6.500M12 14v6.500'/>",1.6))
M=":is(#paint,#mapView,#mBoard,#mRes,#hangar,#doors,#callSheet,#swPanel,#replayPanel,#crashCard)"
def mask(v):return f"-webkit-mask:{v} center/contain no-repeat;mask:{v} center/contain no-repeat"
css=":root{"+''.join(f'--m-{k}:{v};' for k,v in I.items())+"--gold:#f6cf7a;--aqua:#7be0ea;--line:#8fe3ee3d;--navy:#08263f}"+"""
/* ---------- what all of them share */
@M{color:#fff;font-family:system-ui,sans-serif}
@M *{box-sizing:border-box}
@M [hidden],@M[hidden]{display:none!important}
@M :is(h1,.ttl){margin:0;font:850 28px/1.05 system-ui,sans-serif;letter-spacing:.3px;text-transform:uppercase;background:linear-gradient(#fff3d2,#f0bf5c);-webkit-background-clip:text;background-clip:text;color:transparent}
@M h2{margin:20px 0 8px;font:700 15px/1.2 system-ui,sans-serif;letter-spacing:0;color:#fff;opacity:1}
@M :is(.pane,.panel,.dlg>div)>h2:first-child,@M .pal h2{margin-top:2px}
@M p,@M .note{margin:8px 0 0;font:500 13.500px/1.45 system-ui,sans-serif;color:#bcd3de;opacity:1}
@M button{--ic:none;display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:46px;margin:0;padding:6px 14px;border:0;border-radius:12px;background:#ffffff14;color:#fff;font:650 14.500px/1.15 system-ui,sans-serif;letter-spacing:0;cursor:pointer;box-shadow:none}
@M button:active{background:#ffffff2b}
@M button:disabled{opacity:.42}
@M button:focus-visible{outline:3px solid var(--gold);outline-offset:-2px}
@M .ic::before{content:'';width:20px;height:20px;flex:none;background:var(--aqua);@{var(--ic)}}
@M .only{width:46px;padding:0}
@M button:is(.go,.main){background:linear-gradient(#ffe2a0,#eebb55);color:#132c41;font:800 16px/1.1 system-ui,sans-serif;border:0;min-height:48px;padding:6px 20px;margin:0}
@M button:is(.go,.main).ic::before,@M button[aria-pressed=true].ic::before{background:#132c41}
@M .x::before{content:'';width:20px;height:20px;background:#fff;@{var(--m-close)}}
@M .x{width:44px;height:44px;min-height:44px;padding:0;flex:none}
@M .chips{display:flex;flex-wrap:wrap;gap:8px;align-items:center;max-height:none}
@M .seg{display:flex;flex-wrap:wrap;gap:4px;padding:4px;border-radius:14px;background:#ffffff12}
@M .seg button{flex:1 1 auto;min-height:44px;border-radius:10px;background:none;color:#e4f0f5}
@M .seg button[aria-pressed=true],@M button.sel[aria-pressed=true]{background:var(--aqua);color:#07243c}
@M .sws{display:flex;flex-direction:column;border-radius:14px;background:#ffffff0f;overflow:hidden}
@M .sws button,@M button.tog{display:flex;justify-content:space-between;gap:14px;width:100%;min-height:52px;padding:8px 14px;border-radius:0;background:none;text-align:left}
@M .sws button+button{border-top:1px solid #ffffff14}
@M .tog::after{content:'';flex:none;width:50px;height:30px;border-radius:15px;background:radial-gradient(circle at 15px 50%,#fff 0 11.500px,transparent 12.500px),#ffffff38}
@M .tog[aria-pressed=true]::after{background:radial-gradient(circle at 35px 50%,#fff 0 11.500px,transparent 12.500px),#35b98a}
@M .tog small{display:block;margin-top:2px;font:500 12.500px/1.3 system-ui,sans-serif;color:#bcd3de}
@M select,@M input[type=text]{width:100%;min-height:46px;padding:8px 14px;border:1px solid var(--line);border-radius:12px;background:#ffffff12;color:#fff;font:600 16px/1.2 system-ui,sans-serif;-webkit-appearance:none;appearance:none}
@M select{padding-right:34px;background:linear-gradient(45deg,transparent 50%,var(--aqua) 50%) calc(100% - 19px) 55%/6px 6px no-repeat,linear-gradient(-45deg,transparent 50%,var(--aqua) 50%) calc(100% - 13px) 55%/6px 6px no-repeat,#ffffff12;text-overflow:ellipsis}
@M select option{color:#07243c}
@M input::placeholder{color:#9fc3d1}
@M input[type=range]{width:100%;height:44px;margin:0;accent-color:var(--aqua)}
@M .file{position:relative;overflow:hidden;display:inline-flex}@M .file input{position:absolute;inset:0;opacity:0;font-size:40px;cursor:pointer}@M .file button{width:100%;pointer-events:none}
@M .box{position:relative;border:1px solid var(--line);border-radius:20px;background:#08263ff2;box-shadow:0 18px 50px #02101f80}
@M .boxTop{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:0 0 4px}
@M .boxTop h1{font-size:24px}

/* ---------- paint shop */
body.painting>*:not(#c):not(#paint):not(#toast):not(script):not(style){visibility:hidden!important}
#paint{position:fixed;inset:0;z-index:20;pointer-events:none}
#paint .pp{pointer-events:auto;position:absolute;left:0;top:0;bottom:0;width:min(440px,48vw);display:flex;flex-direction:column;background:linear-gradient(90deg,#062240fa,#08263ff0);border-right:1px solid var(--line)}
#paint .ph{flex:none;display:flex;align-items:center;gap:10px;padding:max(16px,env(safe-area-inset-top)) 16px 12px max(18px,env(safe-area-inset-left))}
#paint .ph>div{flex:1;min-width:0}#paint .ph p{margin:4px 0 0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#d5e6ee}
#paint .saved{color:#7fe0b4}#paint .saved:not(:empty)::before{content:' · '}
#paint .pv{flex:none;position:relative;margin:0 16px 12px max(18px,env(safe-area-inset-left));border-radius:16px;border:1px solid var(--line);background:#0b1f30;overflow:hidden;cursor:pointer}
#paint #pCan{width:100%;display:block}
#paint .pv .big{width:100%;border-radius:0;background:#7be0ea1f;border-top:1px solid var(--line);min-height:44px}
#paint .tabs{flex:none;display:flex;gap:2px;padding:0 10px 0 max(12px,env(safe-area-inset-left));border-bottom:1px solid var(--line)}
#paint .tabs button{flex:1 1 0;min-width:0;flex-direction:column;gap:4px;min-height:58px;padding:6px 2px;border-radius:12px 12px 0 0;background:none;color:#bcd3de;font-size:12.500px}
#paint .tabs button[aria-pressed=true]{background:#7be0ea24;color:#fff;box-shadow:inset 0 -3px 0 var(--aqua)}
#paint .tabs button[aria-pressed=true].ic::before{background:var(--aqua)}
#paint .pane{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;touch-action:pan-y;scrollbar-width:thin;padding:16px 16px max(24px,env(safe-area-inset-bottom)) max(18px,env(safe-area-inset-left))}
#paint .two{display:grid;grid-template-columns:1fr 1fr;gap:8px}
#paint #pPlanes button{justify-content:flex-start;text-align:left;padding:6px 12px}#paint #pPlanes button[aria-pressed=true]{background:var(--aqua);color:#07243c}
#paint #pPresets button{flex-direction:column;align-items:stretch;gap:8px;padding:8px 8px 10px;text-align:left;border:2px solid transparent}
#paint .three{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:12px}#paint .three button{flex-direction:column;align-items:stretch;gap:5px;padding:6px 6px 9px;text-align:center;border:2px solid transparent}#paint .three button[aria-pressed=true]{border-color:var(--gold);background:#f6cf7a2e;color:#fff}#paint .three small{color:#ffe2a0;font:600 12px system-ui,sans-serif}#paint .three .plane-thumb{pointer-events:none}
#paint #pMine:not(:empty){margin-top:8px}#paint #pMine button{flex-direction:column;align-items:stretch;gap:6px;padding:8px 8px 10px;text-align:center}#paint #pMine img{width:100%;aspect-ratio:4;display:block;border-radius:8px;background:#0b1f30}#paint #kPic{display:block;width:100%;border-radius:12px;background:#0b1f30;margin-bottom:12px}#paint #kName{width:100%}#paint .end button:disabled,#paint .two button:disabled{opacity:.45}
@media(max-width:560px){#paint .three{grid-template-columns:1fr 1fr}}
#paint #pPresets i{display:block;height:34px;border-radius:8px}
#paint #pPresets button[aria-pressed=true]{border-color:var(--aqua);background:#7be0ea24}
#paint #pPartTabs{display:grid;grid-template-columns:1fr 1fr}
#paint #pPartTabs button{justify-content:flex-start;gap:10px;padding:6px 10px}
#paint #pPartTabs i{width:24px;height:24px;flex:none;border-radius:50%;border:2px solid #ffffff8c;background:repeating-linear-gradient(45deg,#ffffff30 0 3px,transparent 3px 7px)}
#paint .pal{display:none;margin-top:14px}#paint .pal.on{display:block}
#paint .sw{display:grid;grid-template-columns:repeat(auto-fill,minmax(38px,1fr));gap:8px 6px;justify-items:center}
#paint .sw b{width:36px;height:36px;border-radius:50%;border:2px solid #ffffff73;cursor:pointer}
#paint .sw b.on{outline:3px solid var(--gold);outline-offset:2px;border-color:#fff}
#paint .sw input[type=color]{width:36px;height:36px;padding:0;border:2px solid #ffffff73;border-radius:50%;overflow:hidden;-webkit-appearance:none;appearance:none;background:conic-gradient(#f33,#fc3,#3c6,#3ce,#36f,#c3f,#f33);cursor:pointer}
#paint .sw input[type=color]::-webkit-color-swatch-wrapper{padding:7px}#paint .sw input[type=color]::-webkit-color-swatch{border:2px solid #fff;border-radius:50%}
#paint .off{width:100%;margin-top:14px}#paint .off[aria-pressed=true]{background:var(--aqua);color:#07243c}
#paint .rng{display:flex;align-items:center;gap:12px}#paint .rng>span{flex:none;font:650 14px system-ui,sans-serif}
#paint .danger{color:#ffc9bd}#paint .danger.ic::before{background:#ff9c86}
#paint .cam{pointer-events:auto;position:absolute;right:max(16px,env(safe-area-inset-right));bottom:max(16px,env(safe-area-inset-bottom));display:flex;gap:4px;padding:4px;border-radius:16px;background:#08263fd9;border:1px solid var(--line)}
#paint .cam button{width:50px;min-height:50px;background:none}#paint .cam button[aria-pressed=true]{background:var(--aqua)}
/* drawing on the side view, full screen */
#pfull{pointer-events:auto;position:absolute;inset:0;background:#0b1f30;display:flex;flex-direction:column}
#pfull .bar{flex:none;display:flex;flex-wrap:wrap;gap:8px 10px;align-items:center;background:#08263f;padding:max(10px,env(safe-area-inset-top)) max(14px,env(safe-area-inset-right)) 10px max(18px,env(safe-area-inset-left));border-bottom:1px solid var(--line)}
#pfull .bar.bottom{flex-direction:column;align-items:stretch;border:0;border-top:1px solid var(--line);padding-top:10px;padding-bottom:max(12px,env(safe-area-inset-bottom))}
#pfull .bar h1{font-size:22px;margin-right:4px}#pfull .sp{flex:1}
#pfull button.tog{width:auto;border-radius:14px;background:#ffffff12}
#pfull .stage{flex:1;position:relative;overflow:hidden;touch-action:none;min-height:0}#pfull .stage canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:none}
#pfull .ctx{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center}
#pfull .ctx .rng{flex:1;min-width:200px}
#pfull .sw{flex:0 1 auto;display:flex;flex-wrap:wrap;justify-content:center;gap:7px}
#pfull .hint{position:absolute;left:50%;top:12px;transform:translateX(-50%);background:#08263fe6;border:1px solid var(--line);padding:9px 16px;border-radius:12px;font:600 14px system-ui,sans-serif;pointer-events:none;text-align:center}#pfull .hint:empty{display:none}
#paint .dlg{pointer-events:auto;position:absolute;inset:0;z-index:3;display:flex;align-items:center;justify-content:center;background:#041626a8;padding:14px}
#paint .dlg>div{width:min(560px,100%);max-height:100%;overflow:auto;touch-action:pan-y;border:1px solid var(--line);border-radius:20px;background:#08263f;padding:18px 20px 20px}
#paint .dlg h1{font-size:24px;margin-bottom:12px}#paint .dlg .seg{margin:12px 0}#paint .end{display:flex;justify-content:flex-end;gap:8px;margin-top:18px}
#paint .chk{background-color:#ddd;background-image:linear-gradient(45deg,#bbb 25%,transparent 25%,transparent 75%,#bbb 75%),linear-gradient(45deg,#bbb 25%,transparent 25%,transparent 75%,#bbb 75%);background-size:20px 20px;background-position:0 0,10px 10px;border-radius:12px}
#pPicCan{display:block;max-width:100%;max-height:32vh;margin:0 auto}#pPicCan.marking{touch-action:none;cursor:crosshair}
#paint .photoPreviews{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:12px 0}#paint .photoPreviews canvas{display:block;width:100%;height:auto;min-width:0}#paint .photoPreviews small{display:block;margin:4px 0;color:#bcd3de}
#paint .lab{display:grid;grid-template-columns:120px 1fr;gap:10px;align-items:center;margin-top:8px;font:650 14px system-ui,sans-serif}
@media(max-width:1000px){#pfull .bar h1{display:none}}
@media(max-width:700px){#paint .pp{width:auto;right:0;top:auto;height:58%;border:0;border-top:1px solid var(--line);border-radius:20px 20px 0 0;background:#08263ff7}#paint .ph{padding-top:12px}#paint .ph h1{font-size:22px}#paint .pv #pCan{display:none}#paint .pv .big{border:0}#paint .cam{bottom:calc(58% + 12px)}#pfull .bar .txt,#pfull .bar button.ic .t{display:none}}
@media(max-height:500px){#paint .pv #pCan{display:none}#paint .pv .big{border:0}#paint .ph{padding-top:10px;padding-bottom:8px}#paint .tabs button{min-height:46px}#pfull .bar{flex-wrap:nowrap;gap:6px;padding-top:6px;padding-bottom:6px}#pfull .bar .t{display:none}#pfull .bar.bottom{flex-direction:row;overflow-x:auto;touch-action:pan-x;padding-bottom:max(6px,env(safe-area-inset-bottom))}#pfull .ctx{flex:none;flex-wrap:nowrap;gap:8px}#pfull .ctx .sp{display:none}#pfull .seg{flex-wrap:nowrap}#pfull .sw{flex-wrap:nowrap;flex:none;padding:4px}#pfull .sw b{flex:none}}

/* ---------- missions */
#mBoard{position:fixed;inset:0;z-index:25;overflow-y:auto;-webkit-overflow-scrolling:touch;touch-action:pan-y;background:linear-gradient(180deg,#062240,#0a2f4b);padding:0 max(22px,env(safe-area-inset-right)) max(30px,env(safe-area-inset-bottom)) max(22px,env(safe-area-inset-left))}
#mBoard .top{position:sticky;top:0;z-index:2;display:flex;flex-wrap:wrap;align-items:center;gap:10px 12px;margin:0 -22px;padding:max(16px,env(safe-area-inset-top)) 22px 12px;background:#062240f5;border-bottom:1px solid var(--line)}
#mBoard .top h1{font-size:32px;margin-right:4px}#mBoard .sp{flex:1}
#mBoard .pill{display:inline-flex;align-items:center;gap:7px;min-height:38px;padding:0 14px;border-radius:19px;background:#ffffff12;font:700 14.500px system-ui,sans-serif}
#mBoard .coin::before,#mRes .coin::before{content:'';display:inline-block;width:18px;height:18px;vertical-align:-3px;margin-right:6px;background:var(--gold);@{var(--m-coin)}}#mBoard .coin,#mRes .coin{color:var(--gold)}
#mBoard .cats{flex:1 0 100%;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;touch-action:pan-x}#mBoard .cats button{flex:1 0 auto;white-space:nowrap}
#mBoard h2{font:800 18px/1.2 system-ui,sans-serif;margin:22px 0 10px}
#mBoard .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(262px,1fr));gap:12px}
#mBoard .card{display:flex;flex-direction:column;align-items:stretch;justify-content:flex-start;gap:6px;min-height:0;padding:14px 16px;border:1px solid #8fe3ee24;border-radius:16px;background:#ffffff0f;text-align:left}
#mBoard .card>b{font:750 17px/1.2 system-ui,sans-serif}#mBoard .card>small{flex:1;font:500 13.500px/1.4 system-ui,sans-serif;color:#cfe0e8}
#mBoard .card .row{display:flex;justify-content:space-between;align-items:center;gap:10px;font:600 13px/1.3 system-ui,sans-serif;color:#9fc3d1}#mBoard .card .way{color:#fff}
#mBoard .card .foot{margin-top:4px;padding-top:9px;border-top:1px solid #ffffff14}
#mBoard .stars,#mRes .stars{display:inline-flex;gap:3px}:is(#mBoard,#mRes) .stars i{width:18px;height:18px;background:#ffffff33;@{var(--m-star)}}:is(#mBoard,#mRes) .stars i.on{background:var(--gold)}
#mBoard .card.done{border-color:#f6cf7a59}
#mHud{position:fixed;left:max(10px,env(safe-area-inset-left));top:calc(max(8px,env(safe-area-inset-top)) + 62px);z-index:6;max-width:min(320px,38vw);padding:10px 40px 12px 14px;border:1px solid var(--line);border-radius:14px;background:#08263fd9;color:#fff;font-family:system-ui,sans-serif;pointer-events:auto}#mHud[hidden]{display:none}
#mHud b{display:block;font:750 15px/1.2 system-ui,sans-serif;color:var(--gold)}#mHud span{display:block;margin-top:3px;font:550 14px/1.3 system-ui,sans-serif}
#mHud .bar{height:6px;margin-top:8px;border-radius:3px;background:#ffffff26;overflow:hidden}#mHud .bar i{display:block;height:100%;width:0;background:var(--aqua)}
#mHud .x{position:absolute;right:0;top:0;width:40px;height:40px;min-height:0;padding:0;border:0;background:none;color:#d5e6ee;font:500 22px/1 system-ui,sans-serif}
#mRes{position:fixed;inset:0;z-index:26;display:flex;align-items:center;justify-content:center;padding:14px;background:#041626a8}
#mRes>div{width:min(460px,100%);max-height:100%;overflow:auto;padding:26px 24px 22px;border:1px solid var(--line);border-radius:22px;background:#08263f;text-align:center}
#mRes .stars{margin:16px 0 6px;gap:10px}#mRes .stars i{width:46px;height:46px}#mRes p{font-size:15px;color:#e4f0f5}#mRes .coin{font:750 20px system-ui,sans-serif}
#mRes .row{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-top:20px}

/* ---------- map */
#mapView{position:fixed;inset:0;z-index:30;display:flex;flex-direction:column;background:#0b4f8f}
#mapView .bar{flex:none;display:flex;gap:8px;align-items:center;padding:max(12px,env(safe-area-inset-top)) max(14px,env(safe-area-inset-right)) 12px max(20px,env(safe-area-inset-left));background:#062240;border-bottom:1px solid var(--line)}
#mapView .bar h1{margin-right:10px}#mapView .sp{flex:1}
#mapView .stage{flex:1;position:relative;touch-action:none}#mapView canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:none}
#mapView :is(.info,.fleet){position:absolute;border:1px solid var(--line);border-radius:18px;background:#08263ff2}
#mapView .info{left:max(14px,env(safe-area-inset-left));bottom:max(16px,env(safe-area-inset-bottom));min-width:270px;max-width:min(400px,calc(100% - 28px));padding:14px 16px;font:550 14px/1.4 system-ui,sans-serif;color:#d5e6ee}#mapView .info b{display:block;margin-bottom:2px;font:800 20px/1.2 system-ui,sans-serif;color:#fff0cf}
#mapView .acts{display:flex;gap:8px;margin-top:12px}
#mapView .fleet{top:12px;right:max(12px,env(safe-area-inset-right));width:min(310px,48vw);max-height:70%;overflow:auto;touch-action:pan-y;padding:14px}#mapView .fleet>b{font:750 17px system-ui,sans-serif}#mapView .fleet p{margin:4px 0 10px;font-size:12px}
#mapView .fleet button{display:block;width:100%;margin-top:6px;text-align:left;line-height:1.2}#mapView .fleet small{display:block;margin-top:2px;font:500 12px system-ui,sans-serif;color:#bcd3de}
@media(max-width:640px){#mapView .bar h1{display:none}#mapView .bar button:not(.x){flex:1;padding:4px 6px;font-size:12.500px}#mapView .bar .sp{display:none}}
#miniMap{position:fixed;right:max(10px,env(safe-area-inset-right));top:calc(max(10px,env(safe-area-inset-top)) + 50px);width:150px;height:150px;border-radius:50%;border:3px solid rgba(255,255,255,.65);box-shadow:0 2px 10px rgba(0,0,0,.35);z-index:4;cursor:pointer}#miniMap[hidden]{display:none}

/* ---------- aircraft viewer */
#hangar{position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;padding:0;border:0;background:transparent;overflow:hidden;touch-action:none}#hangar::backdrop{background:transparent}
#hangar header,#hangar footer{position:absolute;left:0;right:0;display:flex;align-items:center;gap:14px;padding:max(16px,env(safe-area-inset-top)) max(16px,env(safe-area-inset-right)) 30px max(22px,env(safe-area-inset-left));background:linear-gradient(#062240e6,#06224000)}
#hangar header select{width:min(300px,44vw);background-color:#08263fd9}#hangar .sp{flex:1}
#hangar footer{top:auto;bottom:0;flex-direction:column;gap:10px;padding:34px 16px max(20px,env(safe-area-inset-bottom));background:linear-gradient(#06224000,#062240e6)}#hangar footer small{font:550 13px system-ui,sans-serif;color:#d5e6ee}
#hangar .seg{background:#08263fd9;border:1px solid var(--line)}#hangar .seg button{min-width:118px}

/* ---------- doors, vehicles: a page in the middle */
:is(#doors,#callSheet).sheet{background:#041626a8;padding:14px}
:is(#doors,#callSheet) .panel{width:auto;max-width:min(680px,100%);min-width:min(420px,100%);flex:0 1 auto;max-height:100%;overflow:auto;touch-action:pan-y;padding:18px 22px 22px;border:1px solid var(--line);border-radius:20px;background:#08263ff7;box-shadow:0 18px 50px #02101f80}
:is(#doors,#callSheet) .doorlist{display:block}
#doorList .set{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:8px}#doorList button.tog{min-height:50px;border:0;border-radius:12px;background:#ffffff0f}
#callList{display:grid!important;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:8px;margin-top:14px}#callList button{--ic:var(--m-truck);justify-content:flex-start;gap:12px;min-height:56px;border:0;font-size:16px}
#doors .panel{width:min(640px,100%)}#callSheet .panel{width:min(520px,100%)}
/* cockpit switches */
#swPanel{position:fixed;left:50%;top:calc(max(8px,env(safe-area-inset-top)) + 66px);transform:translateX(-50%);z-index:12;width:min(500px,96vw);max-height:calc(100dvh - 90px);overflow:auto;touch-action:pan-y;padding:16px 18px 18px;border:1px solid var(--line);border-radius:20px;background:#08263ff5;box-shadow:0 18px 50px #02101f80}
#swPanel .grid{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px}
#swPanel .sw{display:flex;flex-direction:row;justify-content:space-between;gap:10px;min-height:50px;padding:8px 12px;border:0;border-radius:12px;background:#ffffff0f}#swPanel .sw span{font:650 14px/1.2 system-ui,sans-serif;text-align:left;text-transform:lowercase}#swPanel .sw span::first-letter{text-transform:uppercase}
#swPanel .sw .lamp{display:none}#swPanel .sw .lever{order:2;flex:none;width:50px;height:30px;border-radius:15px;box-shadow:none;background:radial-gradient(circle at 15px 50%,#fff 0 11.500px,transparent 12.500px),#ffffff38}#swPanel .sw .lever::after{display:none}
#swPanel .sw.on .lever{background:radial-gradient(circle at 35px 50%,#fff 0 11.500px,transparent 12.500px),#35b98a}#swPanel .sw.busy .lever{background:radial-gradient(circle at 25px 50%,#fff 0 11.500px,transparent 12.500px),#d9992b}
#swPanel .trim{display:flex;align-items:center;gap:12px;margin-top:12px}#swPanel .trim>b{font:650 14px system-ui,sans-serif}#swPanel .trim .seg{flex:1;flex-wrap:nowrap}#swPanel .trim button{padding:6px 8px;font-size:14px}

/* ---------- replay */
#replayPanel{position:fixed;inset:0;z-index:100;display:flex;align-items:flex-end;justify-content:center;padding:14px 16px max(16px,env(safe-area-inset-bottom))}
#replayControls{width:min(720px,100%);padding:14px 18px 16px;border:1px solid var(--line);border-radius:20px;background:#08263ff0}
#replayControls .row{display:flex;gap:10px;align-items:center;justify-content:flex-start;flex-wrap:nowrap}#replayControls .ttl{font-size:20px;flex:1}#replayTime{font:700 15px system-ui,sans-serif;font-variant-numeric:tabular-nums;color:#d5e6ee}
#replayControls select{width:auto;flex:1;min-width:0}#replayPlay{min-width:120px}

#start #seaAtoll{width:100%;min-height:46px;padding:8px 14px;border:1px solid var(--line);border-radius:12px;background:#ffffff12;color:#fff;font:650 14px system-ui,sans-serif}#seaAtoll option{color:#07243c}

/* ---------- after a crash */
#crashCard{border:1px solid var(--line);border-radius:22px;background:#08263ff7;color:#fff;padding:24px}
#crashCard h2{font:850 25px/1.12 system-ui,sans-serif;letter-spacing:0;margin:0 0 8px;background:linear-gradient(#fff3d2,#f0bf5c);-webkit-background-clip:text;background-clip:text;color:transparent}#crashCard p{font-size:15.500px;color:#d5e6ee}
#crashCard li{background:#f6cf7a29;color:#ffe2a0}#crashCard li.broken{background:#ff7a5c33;color:#ffc9bd}
#crashCard .crashActions button,#crashCard .crashActions button.main{min-height:52px;font-size:16px;border-bottom:0}
.emergencyBar{border:1px solid #ff9c8659;border-radius:16px;background:#5b1f1af2;font:700 15px system-ui,sans-serif;padding:8px 8px 8px 16px}.emergencyBar button{min-height:44px;border-radius:11px;background:linear-gradient(#ffe2a0,#eebb55);color:#132c41;font:750 14.500px system-ui,sans-serif;padding:6px 14px}.crashBar{border-color:var(--line);background:#08263ff2}.crashBar button{color:#132c41}

/* ---------- on the way: what one can do here, and the autopilot */
#act button{min-height:58px;padding:6px 22px;border:1px solid var(--line);border-radius:16px;background:#08263fe0;color:#fff;font:700 17px/1.15 system-ui,sans-serif;box-shadow:0 6px 18px #02101f66}#act button.hot{border:0;background:linear-gradient(#ffe2a0,#eebb55);color:#132c41}
#ap{transform:translateX(-56%);gap:6px;padding:6px;border:1px solid var(--line);border-radius:18px;background:#08263fe6}
#ap .g{gap:2px;border-radius:12px;background:#ffffff0f}#ap small{font:550 11.500px/1.1 system-ui,sans-serif;color:#bcd3de;opacity:1;text-align:center}#ap b{font:700 18px/1.15 system-ui,sans-serif;font-variant-numeric:tabular-nums}
#ap button{width:44px;height:46px;border-radius:11px;background:#ffffff14;color:#fff;font:650 20px system-ui,sans-serif}#ap :is(#apNav,#apApp,#apFF){width:auto;padding:0 14px;font:700 14px system-ui,sans-serif}
#ap button.on{background:var(--aqua);color:#07243c}#ap button#apFF.on{background:linear-gradient(#ffe2a0,#eebb55);color:#132c41}
#ap :is(#apNav,#apApp,#apFF){max-width:300px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#hNavTo{display:block;max-width:130px;overflow:hidden;text-overflow:ellipsis}
@media(max-width:1000px) and (orientation:portrait){#ap{left:max(10px,env(safe-area-inset-left));transform:none;bottom:150px;max-width:calc(100vw - 330px)}#pfull .bar .t{display:none}#pfull .bar .go{padding:6px 14px}#pfull .bar{gap:8px 6px}#pfull button.tog{padding:8px 10px}}
#apMode{min-width:104px;padding:0 6px;font:700 14px/1.2 system-ui,sans-serif;color:#7fe0b4;text-align:center}

/* ---------- riding a kite */
#kHud{position:fixed;left:50%;top:max(8px,env(safe-area-inset-top));transform:translateX(-50%);z-index:5;display:flex;gap:2px;padding:5px 8px;border:1px solid var(--line);border-radius:14px;background:#08263fd9;color:#fff;text-align:center;font-family:system-ui,sans-serif;pointer-events:none}#kHud[hidden]{display:none}
#kHud div{min-width:84px;padding:2px 10px}#kHud div+div{border-left:1px solid #ffffff1f}#kHud small{display:block;font:550 11px/1.2 system-ui,sans-serif;color:#bcd3de}#kHud b{font:750 21px/1.15 system-ui,sans-serif;font-variant-numeric:tabular-nums}#kPts,#kBest{color:var(--gold)}
#kWind i{display:inline-block;width:22px;height:22px;vertical-align:-3px;background:#7be0ea;clip-path:polygon(50% 0,92% 46%,62% 46%,62% 100%,38% 100%,38% 46%,8% 46%)}
#kPop{position:fixed;left:50%;top:19%;transform:translateX(-50%);z-index:6;text-align:center;pointer-events:none;font-family:system-ui,sans-serif;text-shadow:0 2px 10px #02101fb0;animation:kpop .28s ease-out}#kPop[hidden]{display:none}#kPop b{display:block;font:850 clamp(30px,4.600vw,50px)/1.05 system-ui,sans-serif;letter-spacing:.3px;color:#ffe2a0}#kPop span{display:block;margin-top:5px;font:650 17px/1.3 system-ui,sans-serif;color:#fff}
@keyframes kpop{from{transform:translateX(-50%) scale(.7);opacity:0}}
body[data-play-mode=kite] #btns .kt{opacity:.62;font-size:13px;line-height:1.08;padding:2px 4px;white-space:normal;overflow:visible}body[data-play-mode=kite] #btns .kt.ready{opacity:1;border-color:var(--gold);color:#ffe2a0}
body[data-play-mode=kite] #btns #bJump{grid-column:1/-1;height:84px;border:0;border-radius:18px;font:800 22px/1 system-ui,sans-serif;color:#132c41;background:linear-gradient(90deg,#7be0ea calc(var(--ch,0)*100%),transparent 0),linear-gradient(#ffe2a0,#eebb55)}
body[data-play-mode=kite] #btns #bWalk{grid-column:auto}
@media(max-width:900px){#kHud div{min-width:62px;padding:2px 6px}#kHud small{font-size:10px}#kHud b{font-size:17px}#kHud{top:calc(max(8px,env(safe-area-inset-top)) + 58px)}#kPop{top:22%}}
"""
import re
css=css.replace('@M',M);css=re.sub(r'@\{(.+?\))\}',lambda m:mask(m[1]),css)
open('classic/menus.css','w').write(css);print(len(css),'bytes')
