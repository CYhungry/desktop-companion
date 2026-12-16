// All UI CSS, injected once. Pixel look: notched 3px borders via box-shadow, chunky drop shadows,
// palette tuned around Cookie's mint / orange / coral. Everything is scoped under .mui-root.

const CSS = String.raw`
.mui-root {
  --ink:#2B2340; --ink2:#3B3355; --paper:#FFF7E8; --paper2:#FBEBD3; --cream:#FFF4D6;
  --shell:#F4E9D8; --shellDark:#D9C7AE; --shellDeep:#BFA88C;
  --screen:#CFE8C9; --screenLight:#E6F4DF; --screenMid:#A9D2A2; --screenDark:#6F9C72; --screenInk:#2F4A3A;
  --mint:#6FD3A8; --mintDark:#3FAF85; --mintLight:#A8F0CF; --orange:#FF9A3C; --orangeDark:#E06B1F;
  --coral:#FF6B5A; --coralDark:#D94A3D; --sun:#FFC94A; --sunDark:#E39B21; --sky:#7FD8FF; --skyDark:#3E9AD0;
  --grape:#8E7CC3; --grapeDark:#5E4F94; --pink:#FF8FA3; --pinkLight:#FFE1E8;
  --shadow: rgba(43,35,64,.28);
  --b: 3px;
  position: fixed; inset: 0; pointer-events: none; overflow: hidden; z-index: 10;
  color: var(--ink); user-select: none; -webkit-user-select: none;
  font: 13px/1.3 "Cascadia Mono", Consolas, "Lucida Console", "Microsoft YaHei UI", "Microsoft YaHei", monospace;
  image-rendering: pixelated;
  contain: layout style;
}
.mui-root * { box-sizing: border-box; }
.mui-root canvas, .mui-root .mui-ic, .mui-root .mui-t { image-rendering: pixelated; }
.mui-layer { position: absolute; inset: 0; pointer-events: none; }
.mui-hit { pointer-events: auto; }

/* --- pixel text & icons */
.mui-t { display: inline-block; vertical-align: middle; background: currentColor;
  -webkit-mask-repeat: no-repeat; mask-repeat: no-repeat; -webkit-mask-size: 100% 100%; mask-size: 100% 100%; flex: none; }
.mui-ic { display: inline-block; vertical-align: middle; background-repeat: no-repeat; flex: none; font-style: normal; }
.mui-tc { display: block; }
.mui-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }

/* --- generic pixel box */
.mui-box {
  background: var(--paper); color: var(--ink);
  box-shadow:
    0 calc(-1*var(--b)) 0 0 var(--ink), 0 var(--b) 0 0 var(--ink),
    calc(-1*var(--b)) 0 0 0 var(--ink), var(--b) 0 0 0 var(--ink),
    inset 0 calc(-1*var(--b)) 0 0 rgba(43,35,64,.10), inset var(--b) var(--b) 0 0 rgba(255,255,255,.75),
    0 calc(3*var(--b)) 0 0 var(--shadow);
}
.mui-panel { position: absolute; padding: 12px; }
.mui-title { display: flex; align-items: center; gap: 8px; margin: -2px 0 10px; color: var(--ink); }
.mui-title .mui-x { margin-left: auto; }
.mui-sep { height: 3px; margin: 8px -2px; background: repeating-linear-gradient(90deg, var(--shellDark) 0 6px, transparent 6px 9px); }

/* --- buttons */
.mui-btn {
  --bb: 2px; --bg: var(--paper); --fg: var(--ink); --lip: rgba(43,35,64,.22);
  position: relative; display: inline-flex; align-items: center; justify-content: center; gap: 6px;
  min-height: 30px; min-width: 30px; padding: 5px 10px 7px; margin: 2px;
  background: var(--bg); color: var(--fg); border: 0; border-radius: 0; cursor: pointer; outline: none;
  font: inherit; pointer-events: auto;
  box-shadow:
    0 calc(-1*var(--bb)) 0 0 var(--ink), 0 var(--bb) 0 0 var(--ink),
    calc(-1*var(--bb)) 0 0 0 var(--ink), var(--bb) 0 0 0 var(--ink),
    inset 0 -3px 0 0 var(--lip), inset 2px 2px 0 0 rgba(255,255,255,.55),
    0 calc(var(--bb) + 3px) 0 0 var(--ink);
  transform: translateY(0); transition: transform .06s steps(2), filter .1s;
}
.mui-btn:hover { filter: brightness(1.06); transform: translateY(-1px); }
.mui-btn:active, .mui-btn.is-pressed {
  transform: translateY(3px);
  box-shadow:
    0 calc(-1*var(--bb)) 0 0 var(--ink), 0 var(--bb) 0 0 var(--ink),
    calc(-1*var(--bb)) 0 0 0 var(--ink), var(--bb) 0 0 0 var(--ink),
    inset 0 3px 0 0 var(--lip);
}
.mui-btn:focus-visible { outline: 2px dashed var(--coral); outline-offset: 5px; }
.mui-btn[disabled], .mui-btn.is-disabled { --bg: #EDE5DA; --fg: #9A90AE; cursor: not-allowed; filter: none; transform: none; }
.mui-btn.mint { --bg: var(--mint); }
.mui-btn.coral { --bg: var(--coral); --fg: #fff; }
.mui-btn.sun { --bg: var(--sun); }
.mui-btn.sky { --bg: var(--sky); }
.mui-btn.grape { --bg: var(--grape); --fg: #fff; }
.mui-btn.ink { --bg: var(--ink2); --fg: var(--paper); --lip: rgba(0,0,0,.3); }
.mui-btn.big { min-height: 40px; padding: 8px 16px 10px; }
.mui-btn.icon { padding: 4px; min-width: 30px; }
.mui-btn.tiny { min-height: 22px; min-width: 22px; padding: 2px 4px 4px; }
.mui-btn.is-on { --bg: var(--mint); }

/* --- scrim (captures outside clicks while something modal is open) */
.mui-scrim { position: absolute; inset: 0; pointer-events: auto; background: transparent; display: none; }
.mui-scrim.on { display: block; }
.mui-scrim.dim { background: rgba(43,35,64,.16); }

/* --- action ring */
.mui-ring { position: absolute; left: 0; top: 0; width: 0; height: 0; pointer-events: none; }
.mui-ring-btn {
  position: absolute; width: 44px; height: 44px; margin: -22px 0 0 -22px; padding: 0;
  --bg: var(--paper);
}
.mui-ring-btn .mui-ic { pointer-events: none; }
.mui-ring-btn.t-sun { --bg: #FFF0C2; } .mui-ring-btn.t-mint { --bg: #D8F6E8; } .mui-ring-btn.t-grape { --bg: #E8E2F7; }
.mui-ring-btn.t-coral { --bg: #FFE0DA; } .mui-ring-btn.t-sky { --bg: #DDF4FF; } .mui-ring-btn.t-pink { --bg: #FFE1E8; }
.mui-ring-btn.t-shell { --bg: var(--shell); }
.mui-ring-btn:hover, .mui-ring-btn.is-focus { filter: none; transform: translateY(-3px) scale(1.08); z-index: 2; }
.mui-ring-btn.is-focus { outline: 2px dashed var(--coral); outline-offset: 5px; }
.mui-badge {
  position: absolute; right: -8px; top: -9px; min-width: 18px; height: 16px; padding: 1px 3px 0;
  display: flex; align-items: center; justify-content: center; color: #fff; background: var(--coral);
  box-shadow: 0 -2px 0 0 var(--ink), 0 2px 0 0 var(--ink), -2px 0 0 0 var(--ink), 2px 0 0 0 var(--ink);
  pointer-events: none;
}
.mui-badge.sun { background: var(--sun); color: var(--ink); }
.mui-ring-in { animation: mui-ring-in .26s cubic-bezier(.2,1.6,.4,1) both; }
@keyframes mui-ring-in { from { transform: translate(var(--fx), var(--fy)) scale(.2); opacity: 0; } 60% { opacity: 1; } to { transform: none; opacity: 1; } }
.mui-ring-out { animation: mui-ring-out .14s ease-in both; }
@keyframes mui-ring-out { to { transform: translate(var(--fx), var(--fy)) scale(.2); opacity: 0; } }
.mui-ring-cap {
  position: absolute; padding: 5px 8px 6px; white-space: nowrap; transform: translate(-50%, 0);
  background: var(--ink); color: var(--paper); pointer-events: none;
  box-shadow: 0 -2px 0 0 var(--ink), 0 2px 0 0 var(--ink), -2px 0 0 0 var(--ink), 2px 0 0 0 var(--ink), 0 6px 0 0 var(--shadow);
  display: flex; flex-direction: column; align-items: center; gap: 4px;
}
.mui-ring-cap .sub { color: var(--mintLight); }

/* --- tooltip */
.mui-tip {
  position: absolute; left: 0; top: 0; z-index: 90; padding: 5px 8px 6px; max-width: 260px;
  background: var(--ink); color: var(--paper); pointer-events: none; opacity: 0; transition: opacity .08s;
  box-shadow: 0 -2px 0 0 var(--ink), 0 2px 0 0 var(--ink), -2px 0 0 0 var(--ink), 2px 0 0 0 var(--ink), 0 6px 0 0 var(--shadow);
  display: flex; flex-direction: column; gap: 4px;
}
.mui-tip.on { opacity: 1; }
.mui-tip .dim { color: #C9C0DD; } .mui-tip .good { color: var(--mintLight); } .mui-tip .bad { color: #FFB3A8; } .mui-tip .gold { color: var(--sun); }
.mui-tip .row { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }

/* --- picker (food / play / tricks) */
.mui-picker { padding: 10px 12px 12px; }
.mui-grid { display: grid; gap: 10px; }
.mui-card {
  --bg: var(--cream); width: 64px; height: 70px; padding: 4px 2px 6px; flex-direction: column; gap: 4px; margin: 0;
}
.mui-card canvas { display: block; }
.mui-card.is-focus { outline: 2px dashed var(--coral); outline-offset: 4px; }
.mui-card .heart-row { display: flex; gap: 1px; height: 10px; align-items: center; }
.mui-card.fav { --bg: #FFF0C2; }
.mui-card.hate { --bg: #E9F4E1; }

/* --- context menu */
.mui-menu { position: absolute; padding: 6px 0; min-width: 196px; }
.mui-mi {
  display: flex; align-items: center; gap: 8px; padding: 4px 12px 4px 8px; min-height: 27px; cursor: pointer;
  color: var(--ink); position: relative;
}
.mui-mi:hover, .mui-mi.is-focus { background: var(--mint); }
.mui-mi.danger:hover, .mui-mi.danger.is-focus { background: var(--coral); color: #fff; }
.mui-mi.is-disabled { opacity: .45; cursor: default; background: none !important; }
.mui-mi .grow { flex: 1; }
.mui-mi .arrow { opacity: .7; }
.mui-mi .hint { opacity: .55; }
.mui-msep { height: 3px; margin: 5px 10px; background: repeating-linear-gradient(90deg, var(--shellDark) 0 6px, transparent 6px 9px); }
.mui-menu-in { animation: mui-menu-in .14s steps(3) both; transform-origin: var(--ox, 0) var(--oy, 0); }
@keyframes mui-menu-in { from { transform: scale(.6); opacity: 0; } to { transform: none; opacity: 1; } }

/* --- generic pop-in */
.mui-pop { animation: mui-pop .28s cubic-bezier(.2,1.5,.4,1) both; transform-origin: var(--ox, 50%) var(--oy, 100%); }
@keyframes mui-pop { from { transform: scale(.4); opacity: 0; } 55% { opacity: 1; } to { transform: none; opacity: 1; } }
.mui-out { animation: mui-out .14s ease-in both; transform-origin: var(--ox, 50%) var(--oy, 100%); }
@keyframes mui-out { to { transform: scale(.7); opacity: 0; } }
.mui-wobble { animation: mui-wobble .4s steps(6) both; }
@keyframes mui-wobble { 20% { transform: rotate(-4deg); } 40% { transform: rotate(3deg); } 60% { transform: rotate(-2deg); } 80% { transform: rotate(1deg); } }
.mui-shake { animation: mui-shake .32s steps(6) both; }
@keyframes mui-shake { 20%,60% { transform: translateX(-4px); } 40%,80% { transform: translateX(4px); } }

/* --- speech bubbles */
.mui-bubble {
  position: absolute; left: 0; top: 0; pointer-events: none; will-change: transform;
}
.mui-bubble .bx {
  position: relative; padding: 5px 8px 4px; background: var(--bbg, var(--paper));
  box-shadow:
    0 -3px 0 0 var(--ink), 0 3px 0 0 var(--ink), -3px 0 0 0 var(--ink), 3px 0 0 0 var(--ink),
    inset 0 -3px 0 0 rgba(43,35,64,.08), 0 8px 0 0 var(--shadow);
}
.mui-bubble .tail { position: absolute; display: block; }
/* compact UI while he's 迷你 / 超迷你 (padding must match bubbles.js bw/bh) */
.mui-mini .mui-bubble .bx { padding: 4px 6px 3px; box-shadow:
  0 -2px 0 0 var(--ink), 0 2px 0 0 var(--ink), -2px 0 0 0 var(--ink), 2px 0 0 0 var(--ink), 0 5px 0 0 var(--shadow); }
.mui-mini .mui-hud .pill { gap: 4px; padding: 2px 5px 2px 3px; box-shadow:
  0 -2px 0 0 var(--ink), 0 2px 0 0 var(--ink), -2px 0 0 0 var(--ink), 2px 0 0 0 var(--ink), 0 4px 0 0 var(--shadow); }
.mui-mini .mui-hud .dots { gap: 1px; }
.mui-mini .mui-hud .dot { width: 3px; height: 3px; box-shadow: none; }
.mui-mini .mui-hud .col { gap: 1px; }
.mui-mini .mui-hud .ctrls .mui-btn { min-height: 18px; min-width: 18px; }
.mui-mini .mui-hud-card { width: 180px; bottom: calc(100% + 10px); }
.mui-mini .mui-hud-card.below { top: calc(100% + 10px); }
.mui-mini .mui-hud-card-in { padding: 6px 8px 8px; gap: 5px; }
.mui-mini .mui-hud-card .btns { gap: 5px; }
.mui-bubble.in .bx, .mui-bubble.in .tail { animation: mui-bub-in .22s cubic-bezier(.2,1.7,.4,1) both; transform-origin: var(--tx, 50%) 100%; }
@keyframes mui-bub-in { from { transform: scale(.3) translateY(8px); opacity: 0; } to { transform: none; opacity: 1; } }
.mui-bubble.out { animation: mui-fade-up .25s ease-in both; }
@keyframes mui-fade-up { to { opacity: 0; translate: 0 -6px; } }
.mui-bubble.m-angry .bx { animation: mui-shake .3s steps(6) 2; }
.mui-bubble.m-excited .bx { animation: mui-hop .5s steps(4) 2; }
@keyframes mui-hop { 50% { transform: translateY(-3px); } }
/* bond: when he's scared his words tremble a little (text only, 1px) */
.mui-bubble.jitter .bx > canvas { animation: mui-jitter .14s steps(2) .2s 8; }
@keyframes mui-jitter { 0% { translate: -1px 0; } 50% { translate: 1px 0; } }
.mui-bubble .more { position: absolute; right: 5px; bottom: 2px; width: 6px; height: 4px; background: var(--ink); clip-path: polygon(0 0,100% 0,50% 100%); animation: mui-blink 0.8s steps(1) infinite; }
@keyframes mui-blink { 50% { opacity: 0; } }

/* --- toasts */
.mui-toasts { position: absolute; right: 20px; bottom: 70px; display: flex; flex-direction: column-reverse; gap: 12px; align-items: flex-end; pointer-events: none; }
.mui-toast { position: relative; display: flex; align-items: center; gap: 8px; padding: 7px 12px 8px 8px; max-width: 300px; flex: none; }
.mui-toast.k-good { background: #E3F9EE; } .mui-toast.k-warn { background: #FFF0C2; } .mui-toast.k-bad { background: #FFE3DE; }
.mui-toast.k-level { background: var(--sun); }
.mui-toast-in { animation: mui-toast-in .3s cubic-bezier(.2,1.5,.4,1) both; }
@keyframes mui-toast-in { from { transform: translateX(40px); opacity: 0; } to { transform: none; opacity: 1; } }
.mui-toast-out { animation: mui-toast-out .2s ease-in both; }
@keyframes mui-toast-out { to { transform: translateX(30px); opacity: 0; } }
.mui-toast .bar { position: absolute; left: 0; bottom: -3px; height: 3px; background: var(--ink); opacity: .35; }

/* --- dialog */
.mui-dialog { position: absolute; width: 340px; padding: 14px 16px 16px; }
.mui-dialog .hd { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; }
.mui-dialog .body { color: var(--ink); margin-bottom: 12px; }
.mui-dialog .stats { display: flex; gap: 10px; margin: 0 0 12px; }
.mui-dialog .stat { flex: 1; padding: 8px 8px 9px; background: var(--cream); display: flex; flex-direction: column; gap: 6px; align-items: flex-start;
  box-shadow: 0 -2px 0 0 var(--shellDark), 0 2px 0 0 var(--shellDark), -2px 0 0 0 var(--shellDark), 2px 0 0 0 var(--shellDark); }
.mui-dialog .warn { display: flex; gap: 8px; align-items: center; padding: 7px 8px 8px; margin: 0 0 14px; color: var(--ink);
  background: repeating-linear-gradient(-45deg, #FFE3DE 0 8px, #FFD3CB 8px 16px); }
.mui-dialog .btns { display: flex; justify-content: flex-end; gap: 12px; }
.mui-dialog.danger { --b: 3px; }

/* --- floating fx */
.mui-fx { position: absolute; left: 0; top: 0; pointer-events: none; will-change: transform, opacity; }

/* --- pomodoro sheet */
.mui-sheet { width: 250px; padding: 9px; }
.mui-chips { display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 8px; }
.mui-chip { --bg: var(--cream); flex-direction: column; gap: 4px; padding: 4px 6px 6px; min-width: 50px; }
.mui-chip.is-on { --bg: var(--mint); }
.mui-steps { display: grid; grid-template-columns: 1fr auto; gap: 5px 8px; align-items: center; margin-bottom: 8px; }
.mui-stepper { display: flex; align-items: center; gap: 4px; }
.mui-stepper .val { min-width: 62px; height: 22px; display: flex; align-items: center; justify-content: center; background: var(--screen); color: var(--screenInk);
  box-shadow: inset 0 0 0 2px var(--screenDark); }
.mui-input {
  width: 100%; height: 26px; padding: 3px 6px; border: 0; outline: none; color: var(--ink); background: #fff;
  font: 12px "Cascadia Mono", Consolas, "Microsoft YaHei UI", "Microsoft YaHei", monospace; pointer-events: auto; user-select: text; -webkit-user-select: text;
  box-shadow: inset 0 0 0 2px var(--ink), inset 0 3px 0 0 rgba(43,35,64,.12);
}
.mui-input:focus { box-shadow: inset 0 0 0 2px var(--ink), inset 0 0 0 4px var(--sun); }
.mui-input::placeholder { color: #A79FB8; }
.mui-hint { color: #7A7090; display: flex; gap: 6px; align-items: center; margin: 4px 0 8px; }

/* --- focus HUD */
.mui-hud { position: absolute; left: 0; top: 0; will-change: transform; pointer-events: auto; }
.mui-hud .pill { display: flex; align-items: center; gap: 6px; padding: 3px 7px 4px 4px; background: var(--paper);
  box-shadow: 0 -3px 0 0 var(--ink), 0 3px 0 0 var(--ink), -3px 0 0 0 var(--ink), 3px 0 0 0 var(--ink), inset 0 -3px 0 0 rgba(43,35,64,.08), 0 7px 0 0 var(--shadow); }
.mui-hud.ph-break .pill, .mui-hud.ph-longBreak .pill { background: #E3F5FF; }
.mui-hud.paused .time { animation: mui-blink 1s steps(1) infinite; }
.mui-hud .dots { display: flex; gap: 3px; }
.mui-hud .dot { width: 4px; height: 4px; background: var(--shellDark); box-shadow: 0 0 0 1px var(--ink); }
.mui-hud .dot.done { background: var(--coral); } .mui-hud .dot.cur { background: var(--sun); }
.mui-hud .ctrls { display: flex; gap: 4px; overflow: hidden; max-width: 0; transition: max-width .18s steps(4); }
.mui-hud:hover .ctrls, .mui-hud.expanded .ctrls, .mui-hud:focus-within .ctrls { max-width: 140px; }
.mui-hud .lbl { color: #7A7090; max-width: 0; overflow: hidden; transition: max-width .18s steps(4); }
.mui-hud:hover .lbl, .mui-hud.expanded .lbl { max-width: 160px; }
.mui-hud .ctrls .mui-btn { min-height: 20px; min-width: 20px; padding: 1px; margin: 2px 1px 3px; }
.mui-hud .col { display: flex; flex-direction: column; gap: 3px; }
.mui-hud-card { position: absolute; left: 50%; bottom: calc(100% + 16px); transform: translateX(-50%); width: 196px; }
.mui-hud-card.below { bottom: auto; top: calc(100% + 16px); }
.mui-hud-card-in { padding: 7px 9px 9px; display: flex; flex-direction: column; gap: 6px; align-items: center; text-align: center; }
.mui-hud-card .btns { display: flex; gap: 8px; justify-content: center; }

/* --- status device */
.mui-dev { position: absolute; width: 318px; padding: 22px 16px 16px; background: var(--shell);
  box-shadow:
    0 -3px 0 0 var(--ink), 0 3px 0 0 var(--ink), -3px 0 0 0 var(--ink), 3px 0 0 0 var(--ink),
    inset 0 -6px 0 0 var(--shellDark), inset 4px 4px 0 0 #FFFDF6, inset -4px 0 0 0 #E8DAC4,
    0 10px 0 0 var(--shadow); }
.mui-dev .spikes { position: absolute; top: -21px; left: 34px; pointer-events: none; }
.mui-dev .topbar { position: absolute; top: 4px; left: 12px; right: 10px; height: 18px; display: flex; align-items: center; gap: 8px; color: var(--shellDeep); cursor: grab; }
.mui-dev .topbar:active { cursor: grabbing; }
.mui-dev .led { width: 6px; height: 6px; background: var(--mint); box-shadow: 0 0 0 1px var(--ink), 0 0 6px var(--mint); }
.mui-dev .led.sleep { background: var(--grape); box-shadow: 0 0 0 1px var(--ink); }
.mui-dev .led.focus { background: var(--coral); box-shadow: 0 0 0 1px var(--ink), 0 0 6px var(--coral); }
.mui-dev .topbar .mui-btn { margin-left: auto; }
.mui-bezel { margin-top: 6px; padding: 10px 10px 8px; background: var(--ink2);
  box-shadow: 0 -3px 0 0 var(--ink), 0 3px 0 0 var(--ink), -3px 0 0 0 var(--ink), 3px 0 0 0 var(--ink), inset 0 -3px 0 0 #2A2340; }
.mui-bezel .cap { display: flex; justify-content: space-between; align-items: center; color: #8F86A8; margin-top: 6px; }
.mui-lcd { position: relative; height: 300px; overflow: hidden; background: var(--screen); color: var(--screenInk);
  box-shadow: inset 0 0 0 2px #1E1830, inset 3px 3px 0 0 rgba(0,0,0,.10); }
.mui-lcd::after { content: ""; position: absolute; inset: 0; pointer-events: none;
  background: repeating-linear-gradient(0deg, rgba(47,74,58,.045) 0 1px, transparent 1px 3px); }
.mui-lcd-hd { display: flex; align-items: center; gap: 6px; height: 28px; padding: 0 8px; background: var(--screenMid); color: var(--screenInk); }
.mui-lcd-hd .r { margin-left: auto; display: flex; gap: 6px; align-items: center; }
.mui-lcd-body { position: absolute; top: 28px; left: 0; right: 0; bottom: 0; overflow-y: auto; overflow-x: hidden; padding: 8px 10px 10px;
  scrollbar-width: thin; scrollbar-color: var(--screenDark) transparent; }
.mui-lcd-body::-webkit-scrollbar { width: 6px; } .mui-lcd-body::-webkit-scrollbar-thumb { background: var(--screenDark); }
.mui-page-in { animation: mui-page-in .18s steps(3) both; }
@keyframes mui-page-in { from { opacity: 0; transform: translateX(10px); } to { opacity: 1; transform: none; } }
.mui-dev .keys { display: flex; justify-content: space-between; align-items: flex-end; margin-top: 14px; padding: 0 2px; }
.mui-dev .tabkeys { display: flex; gap: 12px; }
.mui-key { display: flex; flex-direction: column; align-items: center; gap: 5px; cursor: pointer; color: var(--shellDeep); pointer-events: auto; background: none; border: 0; padding: 0; outline: none; }
.mui-key .cap { width: 38px; height: 38px; display: flex; align-items: center; justify-content: center; --c: var(--mint);
  background: var(--c); border-radius: 50%;
  box-shadow: 0 0 0 2px var(--ink), inset -3px -4px 0 0 rgba(0,0,0,.18), inset 3px 3px 0 0 rgba(255,255,255,.45), 0 4px 0 0 var(--ink); transition: transform .05s; }
.mui-key:hover .cap { transform: translateY(-1px); }
.mui-key:active .cap, .mui-key.is-on .cap { transform: translateY(3px); box-shadow: 0 0 0 2px var(--ink), inset 3px 4px 0 0 rgba(0,0,0,.2), 0 1px 0 0 var(--ink); }
.mui-key.is-on { color: var(--ink); }
.mui-key:focus-visible .cap { outline: 2px dashed var(--coral); outline-offset: 4px; }
.mui-grille { display: grid; grid-template-columns: repeat(4, 5px); gap: 4px; padding-bottom: 6px; transform: rotate(-12deg); }
.mui-grille i { width: 5px; height: 5px; background: var(--shellDeep); box-shadow: inset 1px 1px 0 rgba(0,0,0,.25); }

/* LCD widgets */
.lcd-row { display: flex; align-items: center; gap: 8px; }
.lcd-col { display: flex; flex-direction: column; gap: 6px; }
.lcd-sec { margin: 10px 0 6px; color: var(--screenDark); display: flex; align-items: center; gap: 6px; }
.lcd-sec::after { content: ""; flex: 1; height: 2px; background: repeating-linear-gradient(90deg, var(--screenDark) 0 4px, transparent 4px 6px); opacity: .7; }
.lcd-face { width: 52px; height: 52px; display: flex; align-items: center; justify-content: center; background: var(--screenLight); box-shadow: inset 0 0 0 2px var(--screenInk); flex: none; }
.lcd-meter { display: grid; grid-template-columns: 26px 1fr 28px; align-items: center; gap: 6px; margin: 5px 0; }
.lcd-segs { display: flex; gap: 2px; height: 14px; padding: 2px; background: var(--screenLight); box-shadow: inset 0 0 0 2px var(--screenInk); }
.lcd-seg { flex: 1; background: transparent; }
.lcd-seg.on { background: var(--c, var(--screenInk)); }
.lcd-meter.low .lcd-seg.on { animation: mui-blink 1s steps(1) infinite; }
/* bond: love = little pixel hearts, jitters = calm grey/sky until it gets high */
.lcd-bond { display: flex; align-items: center; gap: 10px; margin: 2px 0 2px; }
.lcd-bond .stance { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.lcd-hearts { display: flex; gap: 2px; }
.lcd-hearts i { width: 14px; height: 13px; display: block; background: var(--screenInk); opacity: .22;
  clip-path: polygon(14% 0,43% 0,50% 15%,57% 0,86% 0,100% 15%,100% 46%,50% 100%,0 46%,0 15%); }
.lcd-hearts i.on { background: #E0577A; opacity: 1; }
.lcd-hearts i.half { background: linear-gradient(90deg, #E0577A 50%, rgba(47,74,58,.22) 50%); opacity: 1; }
.lcd-meter.jit .lcd-seg.on { background: #8FA7AE; }
.lcd-meter.jit.mid .lcd-seg.on { background: #E39B21; }
.lcd-meter.jit.high .lcd-seg.on { background: var(--coral); animation: mui-blink .8s steps(1) infinite; }
.lcd-meter.jit.high > .mui-ic { animation: mui-jitter .14s steps(2) infinite; }
.mui-mi.note { opacity: 1; cursor: help; color: var(--grapeDark); }
.lcd-xp { height: 8px; flex: 1; background: var(--screenLight); box-shadow: inset 0 0 0 2px var(--screenInk); position: relative; }
.lcd-xp i { position: absolute; left: 2px; top: 2px; bottom: 2px; background: var(--sunDark); }
.lcd-tiles { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
.lcd-tile { background: var(--screenLight); box-shadow: inset 0 0 0 2px var(--screenMid); padding: 6px 4px 6px; display: flex; flex-direction: column; align-items: center; gap: 5px; }
.lcd-badge { padding: 2px 5px 3px; background: var(--screenInk); color: var(--screen); }
.lcd-timeline { position: relative; height: 34px; margin: 6px 0 2px; }
.lcd-timeline .track { position: absolute; left: 0; right: 0; top: 8px; height: 14px; background: var(--screenLight); box-shadow: inset 0 0 0 2px var(--screenInk); }
.lcd-timeline .blk { position: absolute; top: 10px; height: 10px; }
.lcd-timeline .now { position: absolute; top: 0; width: 2px; height: 26px; background: var(--coral); }
.lcd-timeline .now::before { content: ""; position: absolute; left: -4px; top: -2px; width: 10px; height: 6px; background: var(--coral); clip-path: polygon(0 0,100% 0,50% 100%); }
.lcd-timeline .ticks { position: absolute; left: 0; right: 0; top: 25px; display: flex; justify-content: space-between; color: var(--screenDark); }
.lcd-sched { display: flex; flex-direction: column; gap: 2px; }
.lcd-sched .it { display: flex; align-items: center; gap: 8px; padding: 3px 4px; }
.lcd-sched .it.cur { background: var(--screenInk); color: var(--screen); }
.lcd-sched .it.past { opacity: .5; }
.lcd-now { padding: 6px 8px; background: var(--screenLight); box-shadow: inset 0 0 0 2px var(--screenInk); display: flex; flex-direction: column; gap: 6px; }
.lcd-closet { display: grid; grid-template-columns: repeat(5, 1fr); gap: 5px; }
.lcd-item { position: relative; height: 44px; display: flex; align-items: center; justify-content: center; background: var(--screenLight); cursor: pointer; pointer-events: auto;
  box-shadow: inset 0 0 0 2px var(--screenMid); border: 0; padding: 0; outline: none; }
.lcd-item:hover, .lcd-item:focus-visible { box-shadow: inset 0 0 0 2px var(--screenInk); }
.lcd-item.on { background: #F2FBEE; box-shadow: inset 0 0 0 2px var(--screenInk), inset 0 0 0 4px var(--mint); }
.lcd-item.on::after { content: ""; position: absolute; right: 2px; top: 2px; width: 6px; height: 6px; background: var(--mintDark); box-shadow: 0 0 0 1px var(--screenInk); }
.lcd-item.locked { cursor: default; }
.lcd-item .rar { position: absolute; left: 3px; bottom: 3px; width: 5px; height: 5px; }
.lcd-set { display: flex; align-items: center; gap: 8px; min-height: 34px; padding: 2px 0; }
.lcd-set .grow { flex: 1; }
.lcd-toggle { width: 40px; height: 22px; position: relative; cursor: pointer; pointer-events: auto; border: 0; padding: 0; outline: none; background: var(--screenLight); box-shadow: inset 0 0 0 2px var(--screenInk); }
.lcd-toggle::after { content: ""; position: absolute; left: 4px; top: 4px; width: 14px; height: 14px; background: var(--screenMid); box-shadow: inset 0 0 0 2px var(--screenInk); transition: left .1s steps(3); }
.lcd-toggle.on { background: var(--mint); }
.lcd-toggle.on::after { left: 22px; background: var(--paper); }
.lcd-toggle:focus-visible { outline: 2px dashed var(--coral); outline-offset: 2px; }
.lcd-seg3 { display: flex; box-shadow: inset 0 0 0 2px var(--screenInk); padding: 2px; gap: 2px; background: var(--screenLight); }
.lcd-seg3 button { height: 22px; min-width: 26px; padding: 0 5px; border: 0; background: transparent; color: var(--screenInk); cursor: pointer; pointer-events: auto; outline: none; display: flex; align-items: center; justify-content: center; }
.lcd-seg3 button.on { background: var(--screenInk); color: var(--screen); }
.lcd-seg3 button:focus-visible { outline: 2px dashed var(--coral); }
.lcd-vol { display: flex; gap: 2px; padding: 2px; height: 22px; box-shadow: inset 0 0 0 2px var(--screenInk); background: var(--screenLight); cursor: pointer; pointer-events: auto; }
.lcd-vol i { width: 9px; background: transparent; }
.lcd-vol i.on { background: var(--screenInk); }
.lcd-vol.muted i.on { background: var(--screenMid); }
.mui-lcd .mui-btn { --bg: var(--screenLight); --fg: var(--screenInk); --lip: rgba(47,74,58,.18); }
.mui-lcd .mui-btn.mint { --bg: var(--mint); --fg: var(--ink); }
.mui-lcd .mui-btn.coral { --bg: var(--coral); --fg: #fff; }
.mui-lcd .mui-input { background: var(--screenLight); color: var(--screenInk); box-shadow: inset 0 0 0 2px var(--screenInk); }

/* --- gacha */
.mui-gacha { position: absolute; width: 300px; padding: 12px 14px 14px; display: flex; flex-direction: column; align-items: center; gap: 8px; }
.mui-gacha .stage { position: relative; width: 256px; height: 276px; }
.mui-gacha .stage canvas { position: absolute; left: 0; top: 0; }
.mui-gacha .bar { display: flex; align-items: center; gap: 10px; width: 100%; justify-content: space-between; }
.mui-gacha .wallet { display: flex; align-items: center; gap: 6px; padding: 4px 8px 5px; background: var(--cream);
  box-shadow: 0 -2px 0 0 var(--shellDark), 0 2px 0 0 var(--shellDark), -2px 0 0 0 var(--shellDark), 2px 0 0 0 var(--shellDark); }
.mui-gacha .reveal { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; gap: 8px; padding-bottom: 6px; pointer-events: none; }
.mui-gacha .reveal .btns { display: flex; gap: 8px; pointer-events: auto; }
.mui-gacha .reveal .tag { padding: 4px 8px 5px; background: var(--ink); color: var(--paper); }
.mui-gacha .reveal .tag.new { background: var(--coral); color: #fff; }
.mui-gacha .reveal .tag.dup { background: var(--sun); color: var(--ink); }
.mui-gacha .note { color: #7A7090; display: flex; align-items: center; gap: 6px; min-height: 18px; }
.mui-gacha .odds { display: flex; gap: 10px; color: #7A7090; }

/* --- boyfriend: chat + gift card */
.mui-btn.pinkish { --bg: #FFB3CF; }
.mui-talk { position: absolute; width: 300px; padding: 12px 14px 14px; display: flex; flex-direction: column; gap: 8px; }
.mui-talk .he { background: #FFF0F6; padding: 10px 12px 12px; min-height: 44px;
  box-shadow: 0 -2px 0 0 #E0679A, 0 2px 0 0 #E0679A, -2px 0 0 0 #E0679A, 2px 0 0 0 #E0679A; }
.mui-talk .you { display: flex; align-items: flex-start; gap: 4px; color: #7A7090; min-height: 0; padding-left: 4px; }
.mui-talk .you:empty { display: none; }
.mui-talk .choices { display: flex; flex-direction: column; gap: 10px; margin-top: 2px; }
.mui-talk .choices .mui-btn { justify-content: flex-start; width: 100%; padding: 6px 10px 8px; }
.mui-gift { position: absolute; width: 270px; padding: 12px 14px 14px; display: flex; flex-direction: column; align-items: center; gap: 8px; background: #FFF7FA; }
.mui-gift .art { padding: 8px; background: radial-gradient(circle, #FFE3EF 0 55%, transparent 70%); }
.mui-gift .name { padding: 4px 8px 5px; background: #FFB3CF; box-shadow: 0 0 0 2px var(--ink); }
.mui-gift .note { width: 100%; padding: 10px 12px; background: #FFFDF5; color: #5A3C6A; display: flex; flex-direction: column; gap: 8px;
  background-image: repeating-linear-gradient(180deg, transparent 0 21px, #F4D6E2 21px 22px);
  box-shadow: 0 -2px 0 0 #F4C2D6, 0 2px 0 0 #F4C2D6, -2px 0 0 0 #F4C2D6, 2px 0 0 0 #F4C2D6; }
.mui-gift .note .sig { align-self: flex-end; color: #C9447E; }
.mui-gift .btns { display: flex; gap: 8px; }
.mui-dev .gift-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; }
.mui-dev .gift-grid .cell { display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 4px 2px; background: var(--screenLight); }
.mui-dev .gift-grid .cell.locked { opacity: .45; }

/* reduce motion: kill all non-essential animation */
.mui-root.mui-rm *, .mui-root.mui-rm *::before, .mui-root.mui-rm *::after { animation-duration: 1ms !important; animation-iteration-count: 1 !important; transition-duration: 1ms !important; }
`;

let injected = false;
export function injectStyles(doc = document) {
  if (injected) return;
  injected = true;
  const st = doc.createElement('style');
  st.id = 'cookie-ui-css';
  st.textContent = CSS;
  doc.head.appendChild(st);
}
