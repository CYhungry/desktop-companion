// Hand-authored part sprites for the companion. Facing RIGHT, light from the top-left.
// Pivots are in sprite pixel coords. Outline rings are added automatically by the raster
// (so sprites here contain NO outer outline), interior detail lines are authored.
// Look: soft, full dark-navy hair (layered, pointed fringe strands, a small cowlick) with two little
// sparkle clips, calm indigo eyes. Clothes come from the wardrobe (TOPS / BOTTOMS below); default is
// a navy suit, white shirt, violet tie, gold pocket-watch chain, charcoal trousers, black shoes.
import { sprite } from './pixel.js';

// ------------------------------------------------------------------ character palette (also used by animator.js)
export const HAIR = { H: '#283466', h: '#1B2350', L: '#3E4D8F', D: '#10142E', R: '#283466', r: '#1B2350' };
export const CLIP = { X: '#F1EEFF', x: '#9C94E8' };
export const SUIT = { H: '#323A63', h: '#232947', L: '#4A5488', D: '#151A31' };
export const SHIRT = { W: '#FFFFFF', w: '#D9DDEE' };
export const TIE = { v: '#7A4BC4', V: '#5A3396' };
export const GOLD = { X: '#FFD24A', x: '#C9921C' };
export const PANTS = { N: '#2C2D40', n: '#1C1C2A', m: '#41425E' };
export const SHOES = { C: '#2B2433', c: '#140F1A', E: '#8D84A8', Y: '#3B3446', y: '#241E2C' };
export const EYE = { v: '#3A3672', V: '#2C285C', j: '#9A92E4' };

const HEAD_PAL = { ...HAIR, ...CLIP };
// ------------------------------------------------------------------ head (26 x 20), pivot = neck (13,20)
// R/r = fringe (face features may draw over it); H/h/L = hair; X/x = sparkle hair clips
export const HEAD = sprite([
  '.........HHHHHHHH.........',
  '......HHHHHHHHHHHHHH......',
  '....HHHHLLLHHHHHHHHHHH....',
  '..HHHHLLLHHHHHhHHHHHHHHh..',
  '..HHHLLxHHHHHhHHHHHhHHHh..',
  '.HHHLHHxHHHHHhHHHHHhHHHhh.',
  'HHHHHxxXxxHHhHHHHHhHHHHHhh',
  'HHHHHHHxHHHHhHHHHHhHHHHHhh',
  'HHHHxHHxHhHhHHHHHhHHHHHHhh',
  'HHHxxxHHhHHHHHHHHhHHHHHHhh',
  'hHHHxHrDHHHHHHDHHHDHHHHHhh',
  'hHHRRRDKDRDrRDKDrDKDrRRHhh',
  '.HHRRDKKKDKDRKKKDKKKDRRhh.',
  '.KKHHKKKKKKKDKKKKKKKKhhKK.',
  '.KqHKKKKKKKKKKKKKKKKKKhqK.',
  '..KhKKKKKKKKKKKKKKKKKKhK..',
  '...hKKKKKKKKKKKKKKKKKKh...',
  '...kKKKKKKKKKKKKKKKKKKk...',
  '....kkKKKKKKKKKKKKKKkk....',
  '......kkkkkkkkkkkkkk......',
], { pivot: [13, 20], line: 'D', name: 'head', pal: HEAD_PAL });

// Back of the head (turned away). All hair, a soft sheen, strand lines, a glimpse of the nape.
const HEAD_BACK_ROWS = [
  '.........HHHHHHHH.........',
  '......HHHHHHHHHHHHHH......',
  '....HHHHLLLHHHHHHHHHhh....',
  '..HHHHLLLHHHHHHHHHHHhhhh..',
  '..HHHLLHHHHHHHHHHHHHhhhh..',
  '.HHHHHHHHHHHHHHHHHHHhhhhh.',
  'HHHHHHHHHHHHHHHHHHHHhhhhhh',
  'HHHHHHHhHHHHHHHHHHhHhhhhhh',
  'HHHHHHhHHHHHHHHHHHHhhhhhhh',
  'HHHHHHhHHHHHHHHHHHHhhhhhhh',
  'HHHHHhHHHHHHHHHHHHHHhhhhhh',
  'HHHHHHHHHHHHHHHHHHHHhhhhhh',
  '.HHHHHHHHHHHHHHHHHHHhhhhh.',
  '.KKHHHHHHHHHHHHHHHHHhhhKK.',
  '.KHHHHHHHHHHHHHHHHHHhhhhK.',
  '..KHHHHHHhHHhHHhHHhHhhhK..',
  '...HHHHHHhHHhHHhHHhHhhh...',
  '...HHHHKKKKKKKKKKKKHhhh...',
  '....HHHKKKKKKKKKKKKHhh....',
  '......HkkkkkkkkkkkkH......',
];
export const HEAD_BACK = sprite(HEAD_BACK_ROWS, { pivot: [13, 20], line: 'D', name: 'head_back', pal: HEAD_PAL });

// ------------------------------------------------------------------ hair tufts (bounce on springs), pivot = base
export const SPIKE_TOP = sprite([ // a small cowlick on top
  '..H.',
  '.HH.',
  '.HHh',
  'HHhh',
], { pivot: [2, 4], line: 'D', name: 'spike_top', pal: HAIR });
export const SPIKE_MID = null;  // (soft layered hair: the side tips are part of the head sprite)
export const SPIKE_BACK = null;
export const RIDGE = sprite([
  '.L.',
  'LHh',
  '.h.',
], { pivot: [1, 1], line: 'D', name: 'ridge', pal: HAIR });

// ------------------------------------------------------------------ torso (14 x 10), pivot = hips (7,10)
// suit jacket over a white shirt, violet tie, gold pocket-watch chain
const TORSO_PAL = { ...SUIT, ...SHIRT, ...TIE, X: GOLD.X, x: GOLD.x };
export const TORSO = sprite([
  '...HHHWWHHH...',
  '.HHHHWvvWHHHh.',
  'HLHHHWVvWHHHhh',
  'HLHHHDWvWDHHhh',
  'HLHHHHDvDHHHhh',
  'HHHHHHHvHHHHhh',
  'HHHHHHHDHXXHhh',
  'HHHHHHHHHHXxhh',
  'HHHHhHHDHHHHhh',
  'hhhhhhhhhhhhhh',
], { pivot: [7, 10], line: 'D', name: 'torso', pal: TORSO_PAL });
export const TORSO_BACK = sprite([
  '...HHHHHHHH...',
  '.HHHHHHHHHHHh.',
  'HLHHHHHHHHHHhh',
  'HLHHHHHHHHHHhh',
  'HLHHHHHHHHHHhh',
  'HHHHHHHHHHHHhh',
  'HHHHHHHHHHHhhh',
  'HHHHHHDHHHHhhh',
  'HHHHHHDHHHHhhh',
  'hhhhhhDhhhhhhh',
], { pivot: [7, 10], line: 'D', name: 'torso_back', pal: TORSO_PAL });

// ------------------------------------------------------------------ trouser top (12 x 5), pivot top-centre
const SHORTS_ROWS = [
  'NNNNNNNNNNNN',
  'NNNNNNNNNNnn',
  'NmNNNNNNNNnn',
  'NmmNNnNNNNnn',
  'NNNNn..NNNNn',
];
export const SHORTS = sprite(SHORTS_ROWS, { pivot: [6, 0], line: 'n', inner: false, name: 'shorts', pal: PANTS });

// ------------------------------------------------------------------ wardrobe: tops & bottoms
// Torso templates (14 x 10). H/h/L/D = main fabric (light/shade/line), W/w = second fabric,
// v/V = tie, X/x = gold / apron band, K = skin at an open collar.
const TPL = {
  suit: [
    '...HHHWWHHH...', '.HHHHWvvWHHHh.', 'HLHHHWVvWHHHhh', 'HLHHHDWvWDHHhh', 'HLHHHHDvDHHHhh',
    'HHHHHHHvHHHHhh', 'HHHHHHHDHXXHhh', 'HHHHHHHHHHXxhh', 'HHHHhHHDHHHHhh', 'hhhhhhhhhhhhhh'],
  jacket: [
    '...HHHwwHHH...', '.HHHHHwwHHHHh.', 'HLHHHHHDHHHHhh', 'HLHHHHHDHHHHhh', 'HLHHHHHDHHHHhh',
    'HHHHHHHDHHHHhh', 'HHhHHHHDHHHhhh', 'HHHHHHHDHHHHhh', 'HHHHHHHDHHHHhh', 'hhhhhhhhhhhhhh'],
  shirt: [
    '...HHLKKLHH...', '.HHHHHKKHHHHh.', 'HLHHHHHhHHHHhh', 'HLHHHHHDHHHHhh', 'HLHHHHHhHHHHhh',
    'HHHHHHHDHHHHhh', 'HHHHHHHhHHHHhh', 'HHHHHHHDHHHHhh', 'HHHHHHHhHHHHhh', 'hhhhhhhhhhhhhh'],
  sweater: [
    '...HHhKKhHH...', '.HHHHHhhHHHHh.', 'HLHHHHHHHHHHhh', 'HLHHhHHHHhHHhh', 'HLHHHhHHhHHHhh',
    'HHHHHHhhHHHHhh', 'HHHHhHHHHhHHhh', 'HHHHHhHHhHHHhh', 'hDhDhDhDhDhDhh', 'hhhhhhhhhhhhhh'],
  turtleneck: [
    '...HHHHHHHH...', '.HHhHHHHHHhHh.', 'HLHHhhhhhhHHhh', 'HLHHHHHHHHHHhh', 'HLHHHHHHHHHHhh',
    'HHHHHHHHHHHHhh', 'HHHHHHHHHHHHhh', 'HHHHHHHHHHHHhh', 'HDHHHHHHHHHDhh', 'hhhhhhhhhhhhhh'],
  hoodie: [
    '..WWHHKKHHWW..', '.WWHHHhhHHHWh.', 'HLHHHWhhWHHHhh', 'HLHHHWHHWHHHhh', 'HLHHHHHHHHHHhh',
    'HHHHhhhhhhHHhh', 'HHHHhHHHHhHHhh', 'HHHHhHHHHhHHhh', 'HDHDHDHDHDHDHh', 'hhhhhhhhhhhhhh'],
  apron: [
    '...WWWKKWWW...', '.WWWWHHHHWWWw.', 'WWWWHHHHHHWWww', 'WWWWHHHHHHWWww', 'WWWHHHHHHHHWww',
    'XXXXXXXXXXXXxx', 'WWHHHHHHHHHHww', 'WWHHHhHHHHHHww', 'WWHHHHHHHHHHww', 'wwhhhhhhhhhhww'],
  pajama: [
    '...HLLKKLLH...', '.HHHLHKKHLHHh.', 'HLHHHLHHLHHHhh', 'HLHHHHLLHHHHhh', 'HLHHHHHWHHHHhh',
    'HHHHHHHHHHHHhh', 'HHHHHHHWHHHHhh', 'HHHLLHHHHHHHhh', 'HHHLLHHWHHHHhh', 'hhhhhhhhhhhhhh'],
};
const BACK_TPL = [
  '...HHHHHHHH...', '.HHHHHHHHHHHh.', 'HLHHHHHHHHHHhh', 'HLHHHHHHHHHHhh', 'HLHHHHHHHHHHhh',
  'HHHHHHHHHHHHhh', 'HHHHHHHHHHHhhh', 'HHHHHHDHHHHhhh', 'HHHHHHDHHHHhhh', 'hhhhhhDhhhhhhh'];
// arm: sleeve main / shade / line, cuff / cuff shade. leg: trouser main / shade / light.
export const TOPS = {
  suit:       { tpl: 'suit', pal: { ...SUIT, ...SHIRT, ...TIE, ...GOLD }, arm: ['#323A63', '#232947', '#151A31', '#FFFFFF', '#D8DEEC'] },
  jacket:     { tpl: 'jacket', pal: { H: '#2F4A7C', h: '#22385E', L: '#41609A', D: '#142035', w: '#1E1E2A' }, arm: ['#2F4A7C', '#22385E', '#142035', '#22385E', '#1A2B48'] },
  shirt:      { tpl: 'shirt', pal: { H: '#FFFFFF', h: '#D9DDEE', L: '#FFFFFF', D: '#9AA0BC' }, arm: ['#FFFFFF', '#D9DDEE', '#9AA0BC', '#FFFFFF', '#D9DDEE'] },
  sweater:    { tpl: 'sweater', pal: { H: '#F2E8D5', h: '#D9C9AE', L: '#FFF8EA', D: '#BFAE90' }, arm: ['#F2E8D5', '#D9C9AE', '#A8977A', '#D9C9AE', '#BFAE90'] },
  turtleneck: { tpl: 'turtleneck', pal: { H: '#2D2D3A', h: '#1E1E28', L: '#42425A', D: '#111118' }, arm: ['#2D2D3A', '#1E1E28', '#111118', '#1E1E28', '#16161E'] },
  hoodie:     { tpl: 'hoodie', pal: { H: '#AAB0C2', h: '#888EA2', L: '#C6CADA', D: '#6A6F84', W: '#F4F1FA', w: '#D9DDEE' }, arm: ['#AAB0C2', '#888EA2', '#5E6378', '#888EA2', '#6A6F84'] },
  apron:      { tpl: 'apron', pal: { W: '#FFFFFF', w: '#D9DDEE', H: '#30304A', h: '#202032', X: '#C9A25A', x: '#9C7A3C' }, arm: ['#FFFFFF', '#D9DDEE', '#9AA0BC', '#FFFFFF', '#D9DDEE'] },
  pajama:     { tpl: 'pajama', pal: { H: '#A3B8E2', h: '#8399C6', L: '#EEF2FC', D: '#5E74A0', W: '#FFFFFF' }, arm: ['#A3B8E2', '#8399C6', '#5E74A0', '#EEF2FC', '#C9D4EE'] },
  pink:       { tpl: 'sweater', pal: { H: '#F6B8CA', h: '#E096AC', L: '#FFD8E4', D: '#C97C94' }, arm: ['#F6B8CA', '#E096AC', '#B86A84', '#E096AC', '#C97C94'] },
};
export const BOTTOMS = {
  slacks: { N: '#2C2D40', n: '#1C1C2A', m: '#41425E' },
  white:  { N: '#F2F3F8', n: '#C6CAD8', m: '#FFFFFF' },
  jeans:  { N: '#4A6FA5', n: '#34527F', m: '#6A8FC4' },
  khaki:  { N: '#C9B68C', n: '#A8946C', m: '#DCCBA5' },
  black:  { N: '#25252E', n: '#17171D', m: '#383848' },
  pajama: { N: '#A3B8E2', n: '#8399C6', m: '#BFD0F0' },
};
export const PANTS_ICON_ROWS = [
  'NNNNNNNNNN', 'NNNNNNNNNn', 'NmNNNNNNNn', 'NmNNnNNNNn', 'NNNNn.NNNn',
  'NNNNn.NNNn', 'NNNn...NNn', 'NNNn...NNn', 'NNNn...NNn', 'nnnn...nnn'];

const _torso = new Map(), _pants = new Map();
/** Sprites + limb colours (hex) for a top / bottom combination. Unknown ids fall back to the suit / slacks. */
export function clothesFor(top, bottom) {
  const tid = TOPS[top] ? top : 'suit', bid = BOTTOMS[bottom] ? bottom : 'slacks';
  let t = _torso.get(tid);
  if (!t) {
    const d = TOPS[tid];
    const line = tid === 'apron' ? 'w' : 'D';
    t = {
      torso: sprite(TPL[d.tpl], { pivot: [7, 10], line, name: 'torso_' + tid, pal: d.pal }),
      back: sprite(BACK_TPL, { pivot: [7, 10], line: 'D', name: 'torso_back_' + tid, pal: tid === 'apron' ? { H: d.pal.W, h: d.pal.w, L: d.pal.W, D: '#9AA0BC' } : d.pal }),
      arm: d.arm,
    };
    _torso.set(tid, t);
  }
  let b = _pants.get(bid);
  if (!b) {
    const pal = BOTTOMS[bid];
    b = { shorts: sprite(SHORTS_ROWS, { pivot: [6, 0], line: 'n', inner: false, name: 'shorts_' + bid, pal }), leg: [pal.N, pal.n, pal.m] };
    _pants.set(bid, b);
  }
  return { torso: t.torso, torsoBack: t.back, arm: t.arm, shorts: b.shorts, leg: b.leg };
}
/** Wardrobe icons (rendered by items.js): the torso itself, and a little pair of trousers. */
export function topIcon(id) { return clothesFor(id, 'slacks').torso; }
export function pantsIcon(id) {
  const pal = BOTTOMS[id] || BOTTOMS.slacks;
  return sprite(PANTS_ICON_ROWS, { line: 'n', name: 'pants_icon_' + id, pal });
}

// ------------------------------------------------------------------ shoes (6 x 3), pivot = ankle (2,0)
export const SHOE = sprite([
  'CCCCc.',
  'CCECCc',
  'YYYYYy',
], { pivot: [2, 0], line: 'c', name: 'shoe', pal: SHOES });
export const SHOE_BACK = sprite([ // far shoe, slightly darker
  'cCCCc.',
  'cCCCcc',
  'yYYYyy',
], { pivot: [2, 0], line: 'c', name: 'shoe_b', pal: SHOES });

// ------------------------------------------------------------------ hands, axis = arm direction (down)
const HP = { line: 'q' };
export const HANDS = {
  open:  sprite(['KKK', 'KKk', 'kKk'], { ...HP, pivot: [1, 0], name: 'hand_open' }),
  fist:  sprite(['KKk', 'Kkk'], { ...HP, pivot: [1, 0], name: 'hand_fist' }),
  claw:  sprite(['KKk', 'KKk', 'K.k'], { ...HP, pivot: [1, 0], name: 'hand_claw' }),
  point: sprite(['KKk', 'Kkk', '.K.', '.K.'], { ...HP, pivot: [1, 0], name: 'hand_point' }),
  wave:  sprite(['KKKk', 'KKKk', 'K.K.'], { ...HP, pivot: [1, 0], name: 'hand_wave' }),
};

// No tail on this one (null = the rig skips it).
export const TAIL = null;

// ------------------------------------------------------------------ face features (no outline ring)
const NR = { ring: false };
const makeEyes = (pal) => { const EP = { ...NR, pivot: [0, 0], pal }; return {
  // calm indigo eyes: a soft lash line on top, a dark iris, a lavender glint at the bottom (no big sparkle)
  open:    sprite(['oooo', 'oVVo', 'ovvo', '.jj.'], EP),
  // 高冷 default: the upper lid sits a little lower, the full dark iris below it — a calm, level, slightly aloof gaze
  cool:    sprite(['o...', 'oooo', 'oVVo', '.vj.'], EP), // sided: the lash flicks up at the outer corner
  look_up: sprite(['oVVo', 'ovvo', '.jj.', '....'], EP),
  half:    sprite(['....', 'oooo', 'oVVo', '.jj.'], EP),
  narrow:  sprite(['....', 'oooo', 'oVVo', '....'], EP),
  closed:  sprite(['....', '....', 'oooo', '....'], { ...NR, pivot: [0, 0] }),
  sleep:   sprite(['....', '....', 'o..o', '.oo.'], { ...NR, pivot: [0, 0] }),
  happy:   sprite(['....', '....', '.oo.', 'o..o'], { ...NR, pivot: [0, 0] }),
  wide:    sprite(['.oo.', 'oVVo', 'ovvo', '.jj.'], EP),
  dot:     sprite(['....', '.o..', 'ooo.', '.o..'], { ...NR, pivot: [0, 0] }),
  sparkle: sprite(['oooo', 'oVEo', 'ovvo', '.jj.'], EP),
  heart:   sprite(['....', '....', '.oo.', 'o..o'], { ...NR, pivot: [0, 0] }), // (no heart eyes: a soft smile instead)
  spiral:  sprite(['ooo.', '..o.', 'o.o.', 'ooo.'], { ...NR, pivot: [0, 0] }),
  x:       sprite(['o..o', '.oo.', '.oo.', 'o..o'], { ...NR, pivot: [0, 0] }),
  puppy:   sprite(['.oo.', 'oEEo', 'oEvo', 'tTTt'], EP),
  teary:   sprite(['oooo', 'oEvo', 'ovvo', '.TT.'], EP),
  // sided variants (authored for the LEFT eye; mirrored for the right eye)
  angry:   sprite(['o...', 'ooo.', 'oEvo', '.oo.'], EP),
  sad:     sprite(['...o', '.ooo', 'oEvo', '.jj.'], EP),
  squeeze: sprite(['o...', '.oo.', '...o', '.oo.'], { ...NR, pivot: [0, 0] }),
  smug:    sprite(['....', 'oooo', 'oEvo', '....'], EP),
}; };
export const EYES = makeEyes(EYE);
export const SIDED_EYES = new Set(['angry', 'sad', 'squeeze', 'cool']);
// eyes that can blink / track (others are already "special")
export const OPEN_EYES = new Set(['open', 'cool', 'look_up', 'half', 'narrow', 'wide', 'sparkle', 'puppy', 'teary', 'angry', 'sad', 'smug']);

// Mouths: pivot = top-centre of the mouth (x between the two middle columns for even widths)
export const MOUTHS = {
  smile:   sprite(['o..o', '.oo.'], { ...NR, pivot: [2, 0] }),
  small:   sprite(['.oo.'], { ...NR, pivot: [2, 0] }),
  flat:    sprite(['ooo'], { ...NR, pivot: [1, 0] }),
  frown:   sprite(['.oo.', 'o..o'], { ...NR, pivot: [2, 0] }),
  pout:    sprite(['.o.', 'o.o'], { ...NR, pivot: [1, 0] }),
  cat:     sprite(['o.o.o', '.o.o.'], { ...NR, pivot: [2, 0] }),
  grin:    sprite(['oooooo', 'oEEEEo', 'oMoMMo', '.oGGo.', '..oo..'], { ...NR, pivot: [3, 0] }),
  open:    sprite(['.oo.', 'oMMo', 'oGGo', '.oo.'], { ...NR, pivot: [2, 0] }),
  o:       sprite(['.o.', 'oMo', '.o.'], { ...NR, pivot: [1, 0] }),
  tiny_o:  sprite(['oo', 'oo'], { ...NR, pivot: [1, 0] }),
  wah:     sprite(['.oooooo.', 'oMMMMMMo', 'oMMMMMMo', 'oMGGGGMo', '.oGGGGo.', '..oooo..'], { ...NR, pivot: [4, 0] }),
  wah2:    sprite(['..oooo..', '.oMMMMo.', 'oMMMMMMo', 'oMMGGMMo', 'oMGGGGMo', '.oooooo.'], { ...NR, pivot: [4, 0] }),
  tongue:  sprite(['oooo', 'oGGo', '.GG.', '.Gf.'], { ...NR, pivot: [2, 0], pal: {} }),
  bleh:    sprite(['o..o', '.oGo', '..GG', '..f.'], { ...NR, pivot: [2, 0] }),
  smirk:   sprite(['...o', 'ooo.'], { ...NR, pivot: [2, 0] }),
  teeth:   sprite(['ooooo', 'oEEEo', 'ooooo'], { ...NR, pivot: [2, 0] }),
  wavy:    sprite(['.o.o.', 'o.o.o'], { ...NR, pivot: [2, 0] }),
  yuck:    sprite(['.o.o.', 'o.o.o', '..gG.'], { ...NR, pivot: [2, 0] }),
  roar:    sprite(['oooooo', 'oEMMEo', 'oMMMMo', 'oMGGMo', '.oooo.'], { ...NR, pivot: [3, 0] }),
  yawn:    sprite(['.oo.', 'oMMo', 'oMMo', 'oGGo', '.oo.'], { ...NR, pivot: [2, 0] }),
  munch:   sprite(['.ooo.', 'o...o'], { ...NR, pivot: [2, 0] }),
  chomp:   sprite(['oooo', 'oMMo', '.oo.'], { ...NR, pivot: [2, 0] }),
  puff:    sprite(['oo'], { ...NR, pivot: [1, 0] }),
  drool:   sprite(['o..o', '.ooT', '...T'], { ...NR, pivot: [2, 0] }),
  sleep:   sprite(['.o.', 'o.o', '.o.'], { ...NR, pivot: [1, 0] }),
  focus:   sprite(['ooo.', '..G.'], { ...NR, pivot: [2, 0] }),
};

// Brows: authored for the LEFT brow (mirrored for the right).
export const BROWS = {
  angry:  sprite(['o...', '.oo.', '...o'], { ...NR, pivot: [0, 0] }),
  sad:    sprite(['...o', '.oo.', 'o...'], { ...NR, pivot: [0, 0] }),
  up:     sprite(['.oo.', 'o..o'], { ...NR, pivot: [0, 0] }),
  flat:   sprite(['ooo.'], { ...NR, pivot: [0, 0] }),
  worried:sprite(['..oo', 'oo..'], { ...NR, pivot: [0, 0] }),
};

export const BLUSH = sprite(['bBB', 'BBB'], { ...NR, pivot: [0, 0] });
export const BLUSH_BIG = sprite(['.bBB', 'bBBB', '.BB.'], { ...NR, pivot: [0, 0] });
export const BANDAID = null; // (no band-aid on this character)
export const CHEEK_PUFF = sprite(['KK', 'KB', 'Kk'], { pivot: [0, 0], line: 'q', name: 'puff' });
export const TEAR_STREAM = sprite(['T', 'T', 't', 'T'], { ...NR, pivot: [0, 0] });
export const SWEAT_DROP = sprite(['.t.', 'tTT', 'TTu', '.u.'], { pivot: [1, 0], name: 'sweatdrop' });

// Face layout in HEAD sprite coordinates.
export const FACE = {
  eyeL: [6, 13], eyeR: [16, 13],
  browL: [6, 11], browR: [16, 11],
  blushL: [4, 16], blushR: [19, 16],
  mouth: [13, 17],
  bandaid: [17, 15],
  puffL: [3, 15], puffR: [21, 15],
  tearL: [7, 17], tearR: [17, 17],
  top: [13, 0], center: [13, 10],
  hatAnchor: [13, 1],
  faceItem: [13, 14],   // between the eyes
};

// ------------------------------------------------------------------ characters (looks)
// Each look swaps the head, hair, eyes and shoes on the same rig. Clothes stay in the wardrobe.
export const LOOKS = {
  cookie: { head: HEAD, headBack: HEAD_BACK, spike: SPIKE_TOP, eyes: EYES, shoe: SHOE, shoeB: SHOE_BACK },
};
