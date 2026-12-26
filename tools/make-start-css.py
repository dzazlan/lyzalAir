from urllib.parse import quote
def ic(body,w=1.6):return "url(\"data:image/svg+xml,"+quote(f"<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='#000' stroke-width='{w}' stroke-linecap='round' stroke-linejoin='round'>{body}</svg>",safe=" =:/'")+"\")"
PLANE="<path d='M12 2.5c1 0 1.6 1.3 1.6 3v4l7.4 4.3v2l-7.4-2.3v4.6l2.4 1.8v1.6l-4-1.1-4 1.1v-1.6l2.4-1.8v-4.6L3 15.8v-2l7.4-4.3v-4c0-1.7.6-3 1.6-3z'{}/>"
I=dict(
 compass=ic("<circle cx='12' cy='12' r='7'/><path d='M12 1.5l2.2 8.3 8.3 2.2-8.3 2.2L12 22.5l-2.2-8.3L1.5 12l8.3-2.2z' fill='#000' stroke='none'/>",1.2),
 free=ic("<g transform='rotate(48 12 12)'>"+PLANE.format(" fill='#000'")+"</g>",1),
 star=ic("<path d='M12 3l2.7 5.8 6.3.8-4.6 4.3 1.2 6.3L12 17.1l-5.6 3.1 1.2-6.3L3 9.6l6.3-.8z'/>"),
 runway=ic("<path d='M7 3L3 21M17 3l4 18M12 4v3M12 10.5v3M12 17v3.5'/>"),
 inspect=ic(PLANE.format('')),
 fleet=ic("<g transform='rotate(48 12 12)'>"+PLANE.format('')+"</g>"),
 tower=ic("<path d='M4 21V11h5v10M3 11l1-4h5l1 4zM6.500 7V3.500M9 21h12v-7H9M12.500 14v7M17 14v7M9 17.500h12'/>",1.4),
 resume=ic("<path d='M7 4l13 8-13 8z' fill='#000'/>"),
 gear=ic("<circle cx='12' cy='12' r='3.200'/><path d='M12 2.500v3M12 18.500v3M2.500 12h3M18.500 12h3M5.300 5.300l2.100 2.100M16.600 16.600l2.100 2.100M5.300 18.700l2.100-2.100M16.600 7.400l2.100-2.100'/><circle cx='12' cy='12' r='6.500'/>",1.5),
 down=ic("<path d='M12 3v12M7 10.500l5 5 5-5M4 17v4h16v-4'/>"),
 sync=ic("<path d='M20 11a8 8 0 0 0-14.500-3.500L3 10M3 4.500V10h5.500M4 13a8 8 0 0 0 14.500 3.500L21 14M21 19.500V14h-5.500'/>"),
 feather=ic("<path d='M4 20L15 9M8 16c7 1 12-3 12-13C10 4 6 9 8 16z'/>"),
 bird=ic("<g fill='#000' stroke='none'><path d='M3 14C12 13 14 8 23 3c-1 6-4 10-9 12 3 0 5-.5 6-1.500-2 5-6 7-10 6 1-1 1-2 .5-3C8 17 5 16.500 3 14z'/><path d='M1 6c4 0 8 2.500 10 6-4 .5-8-1.500-10-6z'/></g>"),
)
V=''.join(f'--i-{k}:{v};' for k,v in I.items())
css="""/* The start screen: one picture (Funadhoo from the game's own map with the ATR in Lyzal Air paint), and the rest is text and thin lines.
   Made by the page itself, so it is sharp on every screen. Only transforms move, so it costs nothing while the world loads. */
#start{%s--u:1px;--gold:#f6cf7a;--aqua:#7be0ea;--line:#8fe3ee55;padding:0;display:block;overflow:hidden;background:linear-gradient(#123e66,#0b2c4f 45%%,#0d5566);color:#fff}
#start[hidden]{display:none}
#startArt{position:absolute;inset:0;width:100%%;height:100%%;object-fit:cover;object-position:74%% 42%%;opacity:0;transition:opacity .5s}
#startArt.on{opacity:1}
.start-shade{position:absolute;inset:0;pointer-events:none;background:linear-gradient(90deg,#062240eb 0%%,#07264599 27%%,#07264500 56%%),linear-gradient(#06203a99,#06203a00 17%%),linear-gradient(0deg,#041a2fc9 9%%,#041a2f00 36%%)}
#start .launch-shell{position:absolute;inset:0;width:auto;max-height:none;border-radius:0;box-shadow:none;background:none;color:#fff;display:flex;flex-direction:column;padding-left:env(safe-area-inset-left);padding-right:env(safe-area-inset-right)}
#start .launch-top{background:none;border:0;padding:max(22px,env(safe-area-inset-top)) 30px 0;align-items:flex-start}
#start .launch-brand{font:800 32px/1 system-ui,sans-serif;letter-spacing:.5px;gap:14px;text-transform:uppercase;color:var(--gold);flex:none}
#start .launch-brand>span:last-child{background:linear-gradient(#fff3d2,#f0bf5c);-webkit-background-clip:text;background-clip:text;color:transparent}
#start .brand-mark{font-size:0;width:56px;height:46px;border-radius:0;transform:none;background:linear-gradient(#fff0c4,#eab550);-webkit-mask:var(--i-bird) center/contain no-repeat;mask:var(--i-bird) center/contain no-repeat}
#start .brand-sub{font:600 11.5px/1.3 system-ui,sans-serif;letter-spacing:.8px;color:#d5e6ee;-webkit-text-fill-color:#d5e6ee;margin-top:6px}
#start #buildVersion{font:700 12px/1 system-ui,sans-serif!important;color:#fff!important;-webkit-text-fill-color:#fff;text-transform:none}
#start .launch-tools{gap:4px}
#start .launch-tools>*{--ic:var(--i-gear);display:inline-flex;align-items:center;gap:8px;min-height:44px;padding:0 10px;border:0;border-radius:10px;background:none;color:#fff!important;font:600 12.5px/1.1 system-ui,sans-serif!important;letter-spacing:.3px;text-transform:uppercase;text-decoration:none;text-shadow:0 1px 5px #04203acc}
#start .launch-tools>[hidden]{display:none}
#start .launch-tools>*::before{content:'';width:18px;height:18px;flex:none;background:#fff;-webkit-mask:var(--ic) center/contain no-repeat;mask:var(--ic) center/contain no-repeat}
#start #offlineBtn{--ic:var(--i-down)}#start .launch-tools [data-update]{--ic:var(--i-sync)}#start .launch-tools a{--ic:var(--i-feather)}
#start .launch-tools>*:active{background:#ffffff26}
#start .launch-scroll{flex:1;display:flex;flex-direction:column}
#start .launch-home{flex:1;display:flex;flex-direction:column;justify-content:space-between;gap:14px;padding:22px 30px 20px;min-height:min-content}
#start .launch-actions{display:block;position:relative;margin:auto 0;padding-left:calc(var(--u)*18)}
#start .launch-actions h2{display:flex;align-items:center;gap:calc(var(--u)*14);margin:0 0 calc(var(--u)*10);color:#fff;font:800 calc(var(--u)*24)/1.1 system-ui,sans-serif;letter-spacing:.2px;text-transform:uppercase;text-shadow:0 2px 8px #04203a99}
#start .launch-actions h2::before{content:'';width:calc(var(--u)*38);height:calc(var(--u)*38);background:var(--gold);-webkit-mask:var(--i-compass) center/contain no-repeat;mask:var(--i-compass) center/contain no-repeat}
#start .arc{position:relative;width:max-content;max-width:100%%}
#start .arc-line{position:absolute;left:0;top:0;width:calc(var(--u)*200);height:calc(var(--u)*356);overflow:visible;pointer-events:none}
#start .launch-actions button.go{--ic:var(--i-star);--tint:var(--aqua);display:grid;grid-template-columns:calc(var(--u)*32) auto;column-gap:calc(var(--u)*12);align-content:center;justify-content:start;align-items:center;justify-items:start;width:max-content;max-width:100%%;height:calc(var(--u)*56);min-height:0;margin:0;padding:0 calc(var(--u)*16) 0 calc(var(--u)*8);border:0;border-radius:calc(var(--u)*14);background:none;color:#fff;text-align:left;text-transform:uppercase;font:750 calc(var(--u)*18)/1.15 system-ui,sans-serif;letter-spacing:.3px;text-shadow:0 1px 6px #04203ae6;transform:none}
#start .launch-actions button.go::before{content:''!important;width:calc(var(--u)*30);height:calc(var(--u)*30);background:var(--tint);-webkit-mask:var(--ic) center/contain no-repeat;mask:var(--ic) center/contain no-repeat}
#start .launch-actions button.go[data-sub]::before{grid-row:1/span 2}
#start .launch-actions button.go[data-sub]::after{content:attr(data-sub);grid-column:2;text-transform:none;font:500 calc(var(--u)*14.5)/1.25 system-ui,sans-serif;letter-spacing:0;color:#dcebf2}
#start .launch-actions button.go:active{background:#ffffff24}
#start .launch-actions button.go:disabled{opacity:.6}
#start .launch-actions #freeFlight.go#freeFlight{background:none;--ic:var(--i-free);--tint:var(--gold);height:calc(var(--u)*76);margin-left:calc(var(--u)*24);grid-template-columns:calc(var(--u)*46) auto;color:var(--gold);font:800 calc(var(--u)*27)/1.1 system-ui,sans-serif}
#start #freeFlight::before{width:calc(var(--u)*46)!important;height:calc(var(--u)*46)!important}
#start #missionsBtn{--tint:var(--gold)!important;margin-left:calc(var(--u)*76)!important}
#start #explore{--ic:var(--i-runway)!important;margin-left:calc(var(--u)*98)!important}
#start #inspectFleet{--ic:var(--i-inspect)!important;margin-left:calc(var(--u)*126)!important}
#start #manageFleet{--ic:var(--i-fleet)!important;margin-left:calc(var(--u)*160)!important}
#start #exploreTerminal{--ic:var(--i-tower)!important;margin-left:calc(var(--u)*200)!important}
#start #resumeHome{--ic:var(--i-resume)!important;--tint:var(--gold)!important;margin:0 0 calc(var(--u)*6) calc(var(--u)*30)!important;height:calc(var(--u)*50)!important;background:#f6cf7a26!important;border:1px solid #f6cf7a80!important}
#start .terminal-pick{display:flex;flex-wrap:wrap;gap:8px;margin:4px 0 0 calc(var(--u)*60)}#start .terminal-pick[hidden]{display:none}
#start .terminal-pick button.go{display:block;height:44px;margin:0;padding:0 14px;background:#0a2f50d9;border:1px solid var(--line);font:650 14px/1.1 system-ui,sans-serif;text-transform:none}
#start .terminal-pick button.go::before{content:none!important}
#start .hero-copy{padding:0;text-shadow:0 2px 10px #04203acc}
#start .hero-copy h1{max-width:none;margin:0 0 6px;font:850 clamp(30px,4.300vw,52px)/1 system-ui,sans-serif;letter-spacing:-.3px;text-transform:uppercase;color:#fff0cf}
#start .hero-copy p{max-width:none;font:500 clamp(15px,1.600vw,19px)/1.35 system-ui,sans-serif}
#start .launch-footer{padding:12px 30px max(14px,env(safe-area-inset-bottom));background:#06223ccc;border-top:1px solid var(--line)}
#start #loadCard{color:#fff;display:grid;grid-template-columns:52px 1fr 1fr auto;column-gap:20px;align-items:center}
#start #loadCard::before{content:'';grid-column:1;grid-row:1/span 3;width:48px;height:48px;border-radius:50%%;background:radial-gradient(circle,var(--aqua) 0 2.500px,transparent 3.500px 10px,#7be0ea88 11px 12px,transparent 13px 17px,#7be0ea66 18px 19px,transparent 20px);border:1.500px solid #7be0ea40;border-top-color:var(--aqua);box-sizing:border-box;animation:ldSpin 1.600s linear infinite}
#start #loadCard[data-ready=true]::before{animation:none;border-color:var(--aqua)}
#start .load-line{display:contents}
#start #loadStage{grid-column:2/4;grid-row:1;font:700 15px/1.2 system-ui,sans-serif;letter-spacing:.2px;color:#fff}
#start #loadStage::before,#start #loadCard[data-ready=true] #loadStage::before{content:'LOADING \\2022\\00a0';display:inline;width:auto;height:auto;border:0;margin:0;animation:none;color:var(--aqua);font:inherit;vertical-align:baseline}
#start #loadCard[data-ready=true] #loadStage::before{content:'\\2713\\00a0'}
#start #loadPercent{grid-column:4;grid-row:1/span 3;text-align:center;min-width:84px;font:800 33px/1 system-ui,sans-serif;color:var(--aqua);font-variant-numeric:tabular-nums}
#start #loadPercent::after{content:'LOADED';display:block;margin-top:5px;font:600 11px/1 system-ui,sans-serif;letter-spacing:.8px;color:#d5e6ee}
#start #prog{grid-column:2/4;grid-row:2;height:4px;margin:11px 0 9px;background:#7be0ea33}
#start #prog div{background:linear-gradient(90deg,#46bfd0,#c9fbff)}
#start #prog .ld-run{top:-13px}
#start #prog .ld-run i,#start #loadCard[data-ready=true] .ld-run i{color:#a9f4fb;font-size:28px;line-height:28px;text-shadow:0 0 12px #3fd5e8;animation:none}
#start #loadDetail,#start #loadTip{grid-column:2;grid-row:3;margin:0;min-height:17px;font:500 13px/1.3 system-ui,sans-serif;color:#d5e6ee}
#start #loadTip{grid-column:3}#start #loadDetail:empty+#loadTip{grid-column:2/4;text-align:center}#start #loadDetail:empty{display:none}
#start #bootMsg{grid-column:2/-1;color:#ffb3a6!important}
#start .update-status{color:#d5e6ee}
#start #offlineBtn.ok{color:#9df5c8!important}
/* choosing a plane: the same picture behind, on a dark sheet */
#start .launch-plan{width:min(1140px,calc(100%% - 40px));box-sizing:border-box;margin:12px auto;padding:16px 20px 20px;background:#08263fe8;border:1px solid var(--line);border-radius:18px}
#start .plan-heading h1{text-transform:uppercase;color:#fff0cf}
#start .launch-plan .utility{background:#ffffff14;color:#fff;border-color:var(--line)}
#start h2.plan-label{color:#fff}
#start .planes button,#start .chips button{background:#ffffff12;color:#fff;border-color:#ffffff2b}
#start .planes button small{color:#c6dbe5}
#start .planes button[aria-pressed=true],#start .chips button[aria-pressed=true]{border-color:var(--gold);background:#f6cf7a2e;box-shadow:inset 0 0 0 1px var(--gold)}
#start #go{background:linear-gradient(#ffe2a0,#eebb55);border:0;color:#132c41;text-transform:uppercase}
#start button:focus-visible,#start a:focus-visible{outline-color:var(--gold)}
@media(max-height:790px){#start{--u:.92px}#start .launch-home{padding-block:10px 14px}}
@media(max-height:700px){#start{--u:.82px}#start .launch-top{padding-top:max(14px,env(safe-area-inset-top))}}
@media(max-width:1000px){#start .launch-tools{max-width:330px}#start .launch-top{padding-inline:22px}#start .launch-home{padding-inline:22px}#start .launch-footer{padding-inline:22px}}
@media(max-height:540px){#start{--u:.8px}#start .launch-brand{font-size:23px}#start .brand-mark{width:40px;height:34px}#start .launch-tools{max-width:none}#start .launch-home{flex-direction:row;align-items:flex-end;justify-content:flex-start;gap:0}#start .launch-actions{margin:0}#start .hero-copy{display:none}#start .launch-footer{padding-block:7px max(7px,env(safe-area-inset-bottom))}#start #loadCard::before{width:36px;height:36px}#start #prog{margin:8px 0 6px}#start #loadPercent{font-size:25px}}
@media(max-width:600px){#start{--u:.72px!important}#start .launch-top{flex-direction:column;gap:4px;padding-inline:16px}#start .launch-tools{max-width:none;flex-direction:row;align-items:center;justify-content:flex-start;margin-left:-10px;gap:0}#start .launch-tools>*{padding:0 8px;font-size:11px!important;min-height:40px}#start .launch-home{padding-inline:16px}#start .launch-footer{padding-inline:16px}#start #loadCard{grid-template-columns:0 1fr 0 auto;column-gap:10px}#start #loadCard::before{display:none}#start #loadTip{display:none}#start .launch-actions{padding-left:0}}
@media(orientation:portrait){#start{background:#07233f}#startArt{height:50%%;object-position:76%% 45%%}#start .start-shade{background:linear-gradient(#06203aa6,#06203a00 13%%,#07233f00 34%%,#07233f 50%%)}#start .launch-home{justify-content:flex-end;gap:26px}#start .launch-actions{margin:0}#start .launch-tools{max-width:none}}
@media(orientation:portrait) and (max-width:600px){#startArt{height:46%%}#start .start-shade{background:linear-gradient(#06203ad9,#06203a00 26%%,#07233f00 30%%,#07233f 46%%)}#start .launch-home{gap:14px}}
@media(prefers-reduced-motion:reduce){#startArt{transition:none}#start #loadCard::before{animation:none}}
"""%V
open('classic/start.css','w').write(css)
