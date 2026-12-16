// Pixel art for every food / accessory / prop. Used by the animator (held props, outfit on the rig)
// and by the UI (menu icons) via drawItem/itemSize, so the world and the menus look identical.
import { sprite, spriteFromData, spriteCanvas, snapAngle, hexToU32 } from './pixel.js';
import { TOPS, BOTTOMS, topIcon, pantsIcon } from './sprites.js';

// ---------------------------------------------------------------------------------------------
// Extra palette chars for items (merged over the base palette per sprite).
const P = {
  rice:   { W: '#FFFFFF', w: '#E3E6F2', n: '#1E3B35', m: '#2F5C50', v: '#F6F0D8' },
  noodle: { Y: '#FFD45A', y: '#E7A52D', c: '#FFFFFF', d: '#D5D8E6', C: '#FF5A5A', s: '#C68A4B', S: '#8F5B2E', g: '#7CE08A' },
  apple:  { F: '#FF5A5A', f: '#C93A3A', b: '#FFC2C2', r: '#7A4E3A', g: '#6FCF5E', G: '#3F9A45' },
  milk:   { E: '#FFFFFF', i: '#D5D8E6', Q: '#5AA9FF', q: '#3B7FD0', F: '#FF8FA3' },
  cookie: { K: '#DDA46A', k: '#B57A45', j: '#F2C88F', c: '#4A2C22' },
  candy:  { F: '#FF8FA3', f: '#E0607A', E: '#FFFFFF', Y: '#FFD84A', y: '#E8B020' },
  broc:   { g: '#5DBB63', d: '#3D8C4A', G: '#9BE38A', s: '#B5E39A', S: '#83BE6B' },
  party:  { P: '#B98CFF', p: '#8E6AD8', X: '#FFD84A', F: '#FF8FA3', f: '#E0607A' },
  beanie: { C: '#FF6B5A', c: '#D9483B', W: '#FFF4D6', w: '#EAD5A8', E: '#FFFFFF', i: '#D5D8E6' },
  flower: { E: '#FFFFFF', i: '#E3E6F2', X: '#FFD84A', x: '#E8A317' },
  chef:   { E: '#FFFFFF', i: '#D5D8E6' },
  prop:   { F: '#FF5A5A', f: '#C93A3A', Q: '#5AA9FF', q: '#3B7FD0', X: '#FFD84A', x: '#E8A317', E: '#FFFFFF', i: '#D5D8E6' },
  phones: { d: '#3A3F55', D: '#565D7A', C: '#FF6B5A', c: '#D9483B', n: '#2B2340' },
  crown:  { X: '#FFD84A', x: '#E8A317', V: '#FFF6B0', F: '#FF4B5C', Q: '#5AA9FF' },
  glass:  { o: '#2B2340', E: '#FFFFFF', p: '#6A58A0' },
  stache: { R: '#7A4E3A', r: '#55352A' },
  pack:   { S: '#FFB347', s: '#E07B1F', Z: '#FFD59A', W: '#FFF4D6', w: '#EAD5A8', H: '#6FD3A8' },
  cape:   { F: '#FF4B5C', f: '#C9304A', g: '#A01E3A', X: '#FFD84A' },
  wing:   { P: '#C9A6FF', p: '#8E6AD8', V: '#E6D6FF', o: '#5B3FA0' },
  trash:  { n: '#343A52', N: '#4C5470', m: '#6E789A', Y: '#FFD84A' },
  can:    { I: '#AEB8CC', i: '#7D889E', J: '#D3DAE6' },
  book:   { P: '#8E7CC3', p: '#5F4E9A', V: '#B8A8E8', E: '#FFFFFF', e: '#E6E0F0', X: '#FFD84A' },
  pillow: { W: '#FFF4D6', w: '#EAD5A8', E: '#FFFFFF', H: '#A8F0CF', h: '#6FD3A8' },
  crayon: { C: '#FF6B5A', c: '#C9402F', E: '#FFFFFF', k: '#8A2A20' },
  coin:   { X: '#FFD84A', x: '#E8A317', V: '#FFF6B0', y: '#B8800E' },
  blanket:{ W: '#FFF4D6', w: '#EAD5A8', H: '#A8F0CF', h: '#6FD3A8', B: '#FF8FA3' },
};
const capPal = (c, d) => ({ C: c, c: d, E: '#FFFFFF', i: '#D5D8E6', V: '#FFFFFF' });

const S = (rows, pal, o = {}) => sprite(rows, { pal, pivot: o.pivot, line: o.line ?? null, ring: o.ring, name: o.name });

// ---------------------------------------------------------------------------------------------
// ICON / WORLD sprites (also used for held props)
export const ITEM_SPR = {
  onigiri: S([
    '.....WW.....',
    '....WWWW....',
    '...WWvWWw...',
    '..WWvWWWww..',
    '..WWWWWWWw..',
    '.WWWWWWWWww.',
    '.WWnnnnnnww.',
    'WWnnnmnnnnww',
    'WWnnmnnnnnww',
    'WWnnnnnnnnww',
    '.wwnnnnnnww.',
  ], P.rice, { line: 'w' }),
  noodles: S([
    '.......sS...',
    '......sS....',
    '..YyYysYy...',
    '.YgYYyYYYy..',
    'cccccccccccd',
    '.cCCCCCCCCd.',
    '.cCcCCcCCCd.',
    '.cCCCCCCCCd.',
    '.cccccccccd.',
    '..ccccccdd..',
    '..cccccccd..',
    '...dddddd...',
  ], P.noodle, { line: 'd' }),
  apple: S([
    '....r.....',
    '....rgG...',
    '..FF.rFF..',
    '.FFFFFFFF.',
    'FbbFFFFFFf',
    'FbFFFFFFFf',
    'FFFFFFFFff',
    '.FFFFFFff.',
    '.fFFFFFff.',
    '..ff.fff..',
  ], P.apple, { line: 'f' }),
  milk: S([
    '......F.',
    '...EE.F.',
    '..EEEEF.',
    '.EEEEEEi',
    'EEEEEEEi',
    'QQQQQQQq',
    'QEEQQQQq',
    'QQQQQQQq',
    'EEEEEEEi',
    'EEEiEEEi',
    'EEEEEEEi',
    'iiiiiiii',
  ], P.milk, { line: 'i' }),
  cookie: S([
    '...KKKK...',
    '.KjjKcKKk.',
    '.KjKKKKcKk',
    'KcKKKKKKKk',
    'KKKKcKKKKk',
    'KKKKKKKcKk',
    'KKcKKKKKkk',
    '.KKKKcKkk.',
    '..kKKKkk..',
    '...kkkk...',
  ], P.cookie, { line: 'k' }),
  candy: S([
    'Y..........Y',
    'YY..FFFF..YY',
    'YYyFEFFEFyYY',
    'YYyFFEFFEyYY',
    'YY..ffff..YY',
    'Y..........Y',
  ], P.candy, { line: 'f' }),
  broccoli: S([
    '..gGg.gg..',
    '.gGGgdgGg.',
    'gGGgggggGg',
    'gGgggdgggd',
    '.ggdgggdd.',
    '..dgsddd..',
    '....sS....',
    '....sS....',
    '...ssSS...',
    '...sSSS...',
  ], P.broc, { line: 'd' }),

  party_hat: S([
    '....F....',
    '...FFf...',
    '....P....',
    '...PXP...',
    '...XXp...',
    '..PPPXp..',
    '..XXPPp..',
    '.PPPXXpp.',
    '.XXPPPXp.',
    'PPPXXPPpp',
    'XXXXXXXXX',
  ], P.party, { line: 'p' }),
  beanie: S([
    '.....EE.....',
    '....EEEi....',
    '...CCCCCc...',
    '..CCCCCCCc..',
    '.CCCCCCCCCc.',
    '.CCCCCCCCCc.',
    'WWWWWWWWWWWw',
    'WwWwWwWwWwWw',
  ], P.beanie, { line: 'c' }),
  flower: S([
    '..E.E..',
    '.EEEEE.',
    'EEXXXEE',
    '.EXxXE.',
    'EEXXXEi',
    '.EEEEi.',
    '..E.i..',
  ], P.flower, { line: 'i' }),
  chef_hat: S([
    '...EE.EE....',
    '..EEEEEEEE..',
    '.EEEEEEEEEi.',
    'EEEEEEEEEEEi',
    'EEEEEEEEEEii',
    '.EEEEEEEEii.',
    '..EEEEEEii..',
    '..EEEEEEEi..',
    '..EiEiEiEi..',
    '..EEEEEEEi..',
  ], P.chef, { line: 'i' }),
  propeller_cap: S([
    'QQQQq.FFFFf.',
    '.....xx.....',
    '.....X......',
    '...FFXQQ....',
    '..FFFFQQQq..',
    '.FFFFFQQQQq.',
    '.FFFFFQQQQq.',
    'XXXXXXXXXXXx',
  ], P.prop, { line: 'f' }),
  headphones: S([
    '....dddddd....',
    '..ddDDDDDDdd..',
    '.dD........Dd.',
    'dD..........Dd',
    'd............d',
    'CC..........CC',
    'CCC........CCC',
    'CCc........cCC',
    'CCc........cCC',
    '.C..........C.',
  ], P.phones, { line: 'n' }),
  crown: S([
    'X....X....X',
    'XX..XVX..XX',
    'XVX.XXX.XXx',
    'XXXXXXXXXXx',
    'XFXXQQXXFXx',
    'XXXXXXXXXXx',
    'xxxxxxxxxxx',
  ], P.crown, { line: 'x' }),
  round_glasses: S([
    '.oooo....oooo.',
    'oE...o..oE...o',
    'o....oooo....o',
    'o....o..o....o',
    'o....o..o....o',
    '.oooo....oooo.',
  ], P.glass, { ring: false }),
  sunglasses: S([
    'oooooooooooooo',
    'oEpooooooEpooo',
    'opooo....opooo',
    '.ooo......ooo.',
  ], P.glass, { ring: false }),
  mustache: S([
    'r........r',
    'rr.RRRR.rr',
    '.rRRRRRRr.',
    '..rr..rr..',
  ], P.stache, { line: 'r' }),
  backpack: S([
    '...s..s...',
    '..SSSSSS..',
    '.SZSSSSSs.',
    '.SZSSSSSs.',
    '.SSWWWWSs.',
    '.SWwwwwWs.',
    '.SWWWWWWs.',
    '.SSSSSSSs.',
    '.sSSSSSss.',
    '..ssssss..',
  ], P.pack, { line: 's' }),
  cape: S([
    '..XffffffX..',
    '..FFFFFFFF..',
    '.FFFFFFFFFf.',
    '.FFFFFFFFFf.',
    '.FFFFFFFFFf.',
    'FFFFFFFFFFff',
    'FFFFFFFFFFff',
    'FFFFFFFFFFff',
    'FFFFFFFFFfff',
    'FfFFFfFFFfff',
    'ffgffgffgfff',
  ], P.cape, { line: 'g' }),
  wings: S([
    'o................o',
    'Po..............oP',
    'PVPo..........oPVP',
    'PVVPPo......oPPVVP',
    '.PVVVPPo..oPPVVVP.',
    '.PVPVVPo..oPVVPVP.',
    '..P.PP.P..P.PP.P..',
  ], P.wing, { line: 'o' }),

  trashbag: S([
    '....n..n....',
    '.....nn.....',
    '.....YY.....',
    '....NNNN....',
    '...NNNNNn...',
    '..NmNNNNNn..',
    '.NmNNNNNNNn.',
    '.NmNNNNNNNn.',
    'NNNNNNNNNNnn',
    'NNNNNNNNNNnn',
    'NNNNNNNNNnnn',
    '.NNNNNNNnnn.',
    '..nnnnnnnn..',
  ], P.trash, { line: 'n' }),
  trashcan: S([
    '....iii....',
    '.IIIIIIIII.',
    'JJJJJJJJJJI',
    '.iiiiiiiii.',
    '.JIJIJIJIi.',
    '.JIJIJIJIi.',
    '.JIJIJIJIi.',
    '.JIJIJIJIi.',
    '.JIJIJIJIi.',
    '.JIJIJIJIi.',
    '..iiiiiii..',
  ], P.can, { line: 'i' }),
  book: S([
    'pPPPPPPPPE',
    'pPVVVVVVPE',
    'pPPPPPPPPE',
    'pPPPPXPPPE',
    'pPPPXXXPPE',
    'pPPXXXXXPE',
    'pPPPXXXPPE',
    'pPPPXPXPPE',
    'pPPPPPPPPE',
    'pPPPPPPPPE',
    'ppppppppEe',
  ], P.book, { line: 'p' }),
  pillow: S([
    '.WWWWWWWWWWWW.',
    'WWEWWWWWWWWWWw',
    'WEWWWWWWWWWWWw',
    'HHHHHHHHHHHHHh',
    'WWWWWWWWWWWWww',
    'WWWWWWWWWWWwww',
    '.wwwwwwwwwwww.',
  ], P.pillow, { line: 'w' }),
  crayon: S([
    '......CC',
    '.....CCc',
    '....EEc.',
    '...CEE..',
    '..CCc...',
    '.CCc....',
    '.Cc.....',
    'k.......',
  ], P.crayon, { line: 'c' }),
  coin: S([
    '..XXXX..',
    '.XVVXXx.',
    'XVXXyXXx',
    'XVXyyyXx',
    'XXXXyXXx',
    'XXXyXyXx',
    '.xXXXXx.',
    '..xxxx..',
  ], P.coin, { line: 'x' }),
  blanket: S([
    '.WWHHWWHHWWHHWW.',
    'WWWHHWWHHWWHHWWw',
    'HHHWWHHWWHHWWHHh',
    'HHHWWHHWWBHWWHHh',
    'WWWHHWWHHWWHHWWw',
    'WWWHHWWHHWWHHWWw',
    '.wwhhwwhhwwhhww.',
  ], P.blanket, { line: 'w' }),
};
for (const [id, c, d] of [['capsule_red', '#FF5A5A', '#C93A3A'], ['capsule_blue', '#5AA9FF', '#3B7FD0'], ['capsule_gold', '#FFD84A', '#E8A317']]) {
  ITEM_SPR[id] = S([
    '...CCCC...',
    '.CCVCCCCc.',
    '.CVCCCCCc.',
    'CCCCCCCCCc',
    'cccccccccc',
    'EEEEEEEEEi',
    'EEEEEEEEEi',
    '.EEEEEEEi.',
    '.iEEEEEii.',
    '...iiii...',
  ], capPal(c, d), { line: 'c' });
}
ITEM_SPR.book_upside = ITEM_SPR.book;
// gold pocket watch (his time trick), lid open, violet hands
ITEM_SPR.watch = S([
  '...xx...',
  '..XXXX..',
  '.XWWWWx.',
  'XWWvWWWx',
  'XWWvvvWx',
  'XWWWWWWx',
  '.xWWWWx.',
  '..xxxx..',
], { X: '#FFD24A', x: '#C9921C', W: '#FFF7E8', v: '#6A4FC0' }, { line: 'x' });

// ---- boyfriend things: gifts, her favourite foods, his cooking
const PK = { P: '#FF9EC4', p: '#E0679A', R: '#FFE3EF', r: '#C9447E', E: '#FFFFFF', X: '#FFD24A', x: '#C9921C' };
Object.assign(ITEM_SPR, {
  gift_box: S([
    '...rr.rr...',
    '..rRRrRRr..',
    '...rrrrr...',
    'PPPPPrPPPPp',
    'PPPPPrPPPPp',
    'rrrrrrrrrrr',
    '.PPPPrPPPp.',
    '.PRPPrPPPp.',
    '.PPPPrPPPp.',
    '.PPPPrPPPp.',
    '.ppppppppp.',
  ], PK, { line: 'p' }),
  love_note: S([
    'EEEEEEEEEE',
    'EpEEEEEEpE',
    'EEpEEEEpEE',
    'EEEpPPpEEE',
    'EEEEPPEEEE',
    'EEEEEEEEEE',
  ], { ...PK, E: '#FFF7F0' }, { line: 'p' }),
  beef_stew: S([
    '...E..E....',
    '....E..E...',
    'eeeeeeeeeee',
    'eBBbBBBbBBe',
    'eBoBBgBBoBe',
    '.eBBbBBBBe.',
    '..eeeeeee..',
  ], { e: '#3A3550', E: '#FFFFFF', B: '#8A2E3A', b: '#5E1C28', o: '#F29A4A', g: '#7CD08A' }, { line: 'e' }),
  bf_cake: S([
    '..F..F..F..',
    '.EEEEEEEEE.',
    'EEEEEEEEEEe',
    'CCCCCCCCCCc',
    'EEEEEEEEEEe',
    'CCCCCCCCCCc',
    'CCcCCCCcCCc',
    'ccccccccccc',
  ], { F: '#E0314C', E: '#FFF4EA', e: '#E2D2C2', C: '#5A3324', c: '#3A1F16' }, { line: 'c' }),
  strawberry: S([
    '...gGg...',
    '..gGGGg..',
    '.FFFFFFf.',
    'FFyFFyFFf',
    'FFFFFFyFf',
    '.FyFFFFf.',
    '..FFFyf..',
    '...ffF...',
  ], { F: '#FF4B6B', f: '#C42E4C', y: '#FFE38A', g: '#5DBB63', G: '#9BE38A' }, { line: 'f' }),
  grapes: S([
    '....gG...',
    '...g.....',
    '.VVvVVv..',
    'VjVVjVVv.',
    '.VVvVVv..',
    '..VjVVv..',
    '...VVv...',
    '....v....',
  ], { V: '#8A5BD6', v: '#5E3AA6', j: '#C9B2FF', g: '#5DBB63', G: '#9BE38A' }, { line: 'v' }),
  cola: S([
    '.iiiii.',
    'QQQQQQq',
    'QEEQQQq',
    'QQEEEQq',
    'QFFFFFq',
    'QQQEEQq',
    'QQQQQQq',
    '.iiiii.',
  ], { Q: '#1F4FB8', q: '#13307A', E: '#FFFFFF', F: '#E8344A', i: '#B8C2D8' }, { line: 'q' }),
  jasmine_tea: S([
    '...E.E...',
    '....E....',
    'iiiiiiii.',
    'iYYYYYYiii',
    'iYYwYYYi.i',
    'iYYYYYYiii',
    '.iYYYYi...',
    '..iiii....',
  ], { i: '#D9D2EA', Y: '#F2D27A', w: '#FFFFFF', E: '#FFFFFF' }, { line: 'i' }),
  lemon_tea: S([
    '....Ys..',
    '...YY.s.',
    '.iiiiiis',
    '.iTTTTTi',
    '.iTYTTTi',
    '.iTTTTTi',
    '.iTTTTYi',
    '..iiiii.',
  ], { i: '#E6EEF5', T: '#E8A040', Y: '#FFE04A', s: '#FF9EC4' }, { line: 'i' }),
  pasta: S([
    '..YyYYyY...',
    '.YyRYyYYy..',
    'eYyYYwRYye.',
    'eeeeeeeeeee',
    '.eEEEEEEEe.',
    '..eeeeeee..',
  ], { Y: '#FFE07A', y: '#E8B848', R: '#E8443A', w: '#FFF6D8', e: '#8C93AE', E: '#FFFFFF' }, { line: 'e' }),
  spicy_ramen: S([
    '.......sS..',
    '......sS...',
    '..RrRRsRr..',
    '.RYRRrRRR..',
    'kkkkkkkkkkk',
    '.kKKKKKKKk.',
    '.kKwKKKKKk.',
    '..kkkkkkk..',
  ], { R: '#E8443A', r: '#B82A22', Y: '#FFE07A', k: '#2B2340', K: '#E8443A', w: '#FFFFFF', s: '#C68A4B', S: '#8F5B2E' }, { line: 'k' }),
  fried_chicken: S([
    '..OOOO.....',
    '.OoOOOO....',
    'OOOOoOOO...',
    'OoOOOOOOo..',
    '.OOOOoOOo..',
    '..ooOOOoEE.',
    '.....ooEEEE',
    '.......EE..',
  ], { O: '#E8A040', o: '#B8701E', E: '#FFF4E0' }, { line: 'o' }),
  pizza: S([
    'CCCCCCCCCC',
    'cYYYYYYYYc',
    '.YRYYYRYc.',
    '.YYYgYYYc.',
    '..YRYYYc..',
    '..YYYYYc..',
    '...YRYc...',
    '...YYYc...',
    '....Yc....',
  ], { C: '#E8A040', c: '#B8701E', Y: '#FFD45A', R: '#D8343A', g: '#5DBB63' }, { line: 'c' }),
  plush: S([
    '.P.....P.',
    'PRP...PRp',
    'PRP...PRp',
    '.PPPPPPp.',
    'PPPPPPPPp',
    'PoPPPPoPp',
    'PPrPPrPPp',
    'PPPPRPPPp',
    '.PPPPPPp.',
    'PP.PPP.Pp',
    '.p.....p.',
  ], { ...PK, o: '#2B2340', r: '#FF6B9A' }, { line: 'p' }),
  figurine: S([
    'k.....k.',
    'kk...kk.',
    'kWWWWWk.',
    'WoWWWoWw',
    'WWWrWWWw',
    '.WWWWWw.',
    '..PPPP..',
    '.PPPPPp.',
    'XXXXXXXx',
  ], { W: '#FFF4E8', w: '#E2D2C2', o: '#2B2340', r: '#FF8FA3', k: '#E8C9A8', P: '#FF9EC4', p: '#E0679A', X: '#FFD24A', x: '#C9921C' }, { line: 'w' }),
  music_box: S([
    '....X.....',
    '...XXX....',
    '..PPPPPP..',
    'xxxxxxxxxx',
    'PPPPPPPPPp',
    'PXPPXXPPXp',
    'PPPPPPPPPp',
    'pppppppppp',
  ], PK, { line: 'p' }),
  sheet_music: S([
    'EEEEEEEEE',
    'EkkkkkkkE',
    'EEEEkEEkE',
    'EkkkkkkkE',
    'EEkkEEkkE',
    'EkkkkkkkE',
    'EEEEEEEEE',
  ], { E: '#FFF7F0', k: '#3A3550' }, { line: 'k' }),
  star_card: S([
    'nnnnnnnnnnn',
    'nNNNNyNNNNn',
    'nNyNNNNNyNn',
    'nNNNNNyNNNn',
    'nNNyNNNNNNn',
    'nNNNNNNNyNn',
    'nnnnnnnnnnn',
  ], { n: '#1B1840', N: '#2E2A6A', y: '#FFE58A' }, { line: 'n' }),
  sunset_card: S([
    'ppppppppppp',
    'pPPPPPPPPPp',
    'pRRRRYRRRRp',
    'pOOOYYYOOOp',
    'pvvvvvvvvvp',
    'pVVVVVVVVVp',
    'ppppppppppp',
  ], { p: '#C9447E', P: '#FFB3CF', R: '#FF8FA3', O: '#FFB070', Y: '#FFE07A', v: '#8A5BD6', V: '#5E3AA6' }, { line: 'p' }),
  pink_ribbon: S([
    'PP.....PP',
    'PRP...PRp',
    'PPPPrPPPp',
    '.PPrrrPp.',
    'PPPPrPPPp',
    'PRp...PRp',
    'Pp.....Pp',
  ], PK, { line: 'p' }),
});

// ---- things YOU give / make for him
Object.assign(ITEM_SPR, {
  coffee: S([
    '..i.i..',
    '.i.i...',
    'wWWWWWw',
    'WccccWW',
    'WWWWWWW',
    '.WWWWW.',
    '..www..',
  ], { W: '#FFFFFF', w: '#D9DDEE', c: '#6B3F24', i: '#C9C2DA' }, { line: 'w' }),
  bento: S([
    'pppppppppppp',
    'pEEEEpgGgRRp',
    'pEEoEpGgGRRp',
    'pEEEEpYYYyyp',
    'pEEEEpYYYyyp',
    'pppppppppppp',
  ], { p: '#E0679A', E: '#FFFFFF', o: '#D9483B', g: '#5DBB63', G: '#8FD98A', R: '#FF6B5A', Y: '#FFD45A', y: '#E7A52D' }, { line: 'p' }),
  scarf: S([
    'RRRRRRRRRR',
    'EEEEEEEEEE',
    'RRRRRRRRRR',
    'EEEEEEEEEE',
    '.....RRRR.',
    '.....EEEE.',
    '.....RRRR.',
    '.....i.i.i',
  ], { R: '#FF9EC4', E: '#FFFFFF', i: '#E0679A' }, { line: 'i' }),
  wine_glass: S([
    '.eeee.',
    '.RRRR.',
    '.RRRR.',
    '..RR..',
    '..ii..',
    '..ii..',
    '.iiii.',
  ], { R: '#8A1E3A', e: '#E9E4F2', i: '#C9C2DA' }, { line: 'i' }),
  wine: S([
    '..kk..',
    '..kk..',
    '..BB..',
    '.BBBB.',
    'BBBBBB',
    'BEEEEB',
    'BEyyEB',
    'BEEEEB',
    'BBBBBB',
    '.bbbb.',
  ], { B: '#3A1E2E', b: '#24121C', k: '#8A1E3A', E: '#F4ECD8', y: '#C9921C' }, { line: 'b' }),
  phone: S([
    'kkkkk',
    'kQQQk',
    'kQqQk',
    'kQQQk',
    'kQQQk',
    'kkEkk',
  ], { k: '#2B2B36', Q: '#9FD4FF', q: '#6FA8D8', E: '#8D84A8' }, { line: 'k' }),
  bday_cake: S([
    '...F..F..F...',
    '...X..X..X...',
    '...W..W..W...',
    '...W..W..W...',
    '.EEEEEEEEEEE.',
    'EPEPEPEPEPEPE',
    'CCCCCCCCCCCCc',
    'EEEEEEEEEEEEe',
    'CCCCCCCCCCCCc',
    'CCCCCCCCCCCCc',
    'ccccccccccccc',
  ], { E: '#FFF7E8', e: '#E6DCCB', P: '#FF9EC4', C: '#F2C9A0', c: '#D9A878', X: '#FFD24A', F: '#FF9A3C', W: '#9FD4FF' }, { line: 'c' }),
  rose: S([
    '.rRr.',
    'rRRRr',
    '.rRr.',
    '..g..',
    '.gg..',
    '..g..',
    '..g..',
  ], { R: '#E0405A', r: '#B02A44', g: '#5DBB63' }, { line: 'r' }),
  tie: S([
    '.VV.',
    '.vv.',
    'vvvv',
    '.vv.',
    '.vVv',
    '.vvv',
    '.vvV',
    '..v.',
  ], { v: '#4A6FA5', V: '#34527F' }, { line: 'V' }),
  chocolate: S([
    '.PP.PP.',
    'PPPPPPP',
    'PpPPPPP',
    '.PPPPP.',
    '..PPP..',
    '...P...',
  ], { P: '#7A4A32', p: '#A8705A' }, { line: 'P' }),
  massage: S([ // a little "shoulder rub" token: two hands
    'KK...KK',
    'KKK.KKK',
    'KKKKKKK',
    '.KKKKK.',
  ], { K: '#FFD9B8' }, { line: 'q' }),
  ticket: S([ // date: two movie tickets
    'XXXXXXXXX.',
    'XrrrrrrrX.',
    'XrEEEEErXX',
    'XrrrrrrrXX',
    'XXXXXXXXXX',
    '.XXXXXXXXX',
  ], { X: '#FFD24A', r: '#E0679A', E: '#FFFFFF' }, { line: 'x' }),
  doc: S([
    'EEEEEEE',
    'EiiiiiE',
    'EEEEEEE',
    'EiiiiEE',
    'EEEEEEE',
    'EiiiEEE',
    'EEEEEEE',
  ], { E: '#FFFFFF', i: '#9AA0BC' }, { line: 'i' }),
});

// ---- wardrobe icons: tops (the torso itself) and trousers
for (const id of Object.keys(TOPS)) ITEM_SPR['top_' + id] = topIcon(id);
for (const id of Object.keys(BOTTOMS)) ITEM_SPR['pants_' + id] = pantsIcon(id);

// ---- his places (drawn on the floor around him). Built from a few repeated rows.
const rep = (s, n) => s.repeat(n);
const row = (...parts) => parts.join('');
// office: monitor, papers, coffee, a stack of books on a walnut desk; drawn IN FRONT of him (he sits behind it)
ITEM_SPR.set_office = S([
  row('..kkkkkkkkkkkk', rep('.', 30)),
  row('..kQQQQQQQQQQk', rep('.', 30)),
  row('..kQqqqqQQQQQk', rep('.', 22), 'BBBB', '....'),
  row('..kQQQQQQQQQQk', rep('.', 22), 'RRRRR', '...'),
  row('..kQqqqqqqQQQk', rep('.', 21), 'GGGGG', '....'),
  row('..kQQQQQQQQQQk....EEEEEE', rep('.', 12), 'BBBBBB..'),
  row('..kkkkkkkkkkkk...EEEEEEE.....WWW....YYYYY...'),
  row('.......kk.......EEEEEEE.....WcccW...RRRRRR..'),
  row('......kkkk.....EEEEEEE......WWWWW...GGGGGG..'),
  rep('U', 44),
  rep('T', 44),
  row('t', rep('T', 42), 't'),
  row('tTTTTTTTTTt', rep('T', 21), 'tTTTTTTTTTt'),
  row('tTTTTyTTTTt', rep('T', 21), 'tTTTTyTTTTt'),
  row('tTTTTTTTTTt', rep('T', 21), 'tTTTTTTTTTt'),
  row(rep('t', 11), rep('T', 21), rep('t', 12)),
  row('tTTTTTTTTTt', rep('T', 21), 'tTTTTTTTTTt'),
  row('tTTTTyTTTTt', rep('T', 21), 'tTTTTyTTTTt'),
  row('tTTTTTTTTTt', rep('T', 21), 'tTTTTTTTTTt'),
  rep('t', 44),
  row('tt', rep('.', 40), 'tt'),
], { k: '#2B2B36', Q: '#A9D8FF', q: '#6FA8D8', E: '#FFFFFF', B: '#4A6FA5', R: '#C94A4A', G: '#5DBB63', Y: '#FFD24A',
  W: '#FFFFFF', c: '#6B3F24', U: '#9A6E52', T: '#5C3F30', t: '#3E2A20', y: '#E0B866' }, { line: 't' });
ITEM_SPR.set_home = S([
  row(rep('.', 50), '.yyyy.'),
  row(rep('.', 50), 'yYYYYy'),
  row(rep('.', 4), rep('s', 40), rep('.', 6), 'YYYYYY'),
  row('...', 's', rep('S', 40), 's', rep('.', 5), '.yyyy.'),
  row('...', 'sSSSPPPPSSSSSSSSSSSSSSSSSSSSSSSSSSEESSSs', rep('.', 6), '..k...'),
  row('...', 'sSSPPPPPPSSSSSSSSSSSSSSSSSSSSSSSSEEEESSs', rep('.', 6), '..k...'),
  row('ss.', 'sSSPPPPPPSSSSSSSSSSSSSSSSSSSSSSSSEoEoESs', '.ss', '...', '..k...'),
  row('sSs', 'sSSSPPPPSSSSSSSSSSSSSSSSSSSSSSSSSSEEESSs', 'sSs', '...', '..k...'),
  row('sSs', rep('s', 40), 'sSs', '...', '..k...'),
  row('sSs', rep('S', 40), 'sSs', '...', '..k...'),
  row('sSs', rep('S', 40), 'sSs', '...', '..k...'),
  row('sSs', rep('s', 40), 'sSs', '...', '..k...'),
  row('sSs', rep('S', 40), 'sSs', '...', '..k...'),
  row(rep('s', 46), '...', '.kkk..'),
  row('.tt', rep('.', 38), 'tt.', rep('.', 6), 'kkkkk.'),
], { s: '#5E6B96', S: '#7C8AB8', P: '#FF9EC4', E: '#FFFFFF', o: '#2B2340', y: '#E8B84A', Y: '#FFE8A8', k: '#3A3F55', t: '#3E2A20' }, { line: 's' });
// bed: headboard + low frame (pillow and blanket come from his props); BEHIND him. Head end = left.
ITEM_SPR.set_bed = S([
  row('ttttt', rep('.', 41)),
  row('tTTTt', rep('.', 41)),
  row('tTyTt', rep('.', 41)),
  row('tTTTt', rep('.', 41)),
  row('tTTTt', rep('.', 41)),
  row('tTTTt', rep('.', 41)),
  row('tTTTt', rep('E', 40), '.'),
  row('tTTTt', rep('E', 40), 'e'),
  row('tTTTt', rep('e', 40), 'e'),
  row('tTTTt', rep('U', 40), 'U'),
  row('tTTTt', rep('T', 40), 't'),
  row(rep('t', 46)),
  row('tt', rep('.', 42), 'tt'),
], { t: '#3E2A20', T: '#6B4A3A', U: '#8A6248', y: '#E0B866', E: '#FFFFFF', e: '#D9DDEE' }, { line: 't' });
// a window with the city at night (he stands looking out when he's down); BEHIND him
ITEM_SPR.set_window = S([
  rep('f', 24),
  row('f', rep('N', 22), 'f'),
  row('f', 'NNNNNNNNNNNNNNNNNNVVNN', 'f'),
  row('f', 'NNNVNNNNNNNNNNNNNVVVVN', 'f'),
  row('f', 'NNNNNNNNNNVNNNNNNNVVNN', 'f'),
  row('f', 'NNNNNNNNNNNNNNNNNNNNNN', 'f'),
  row('f', 'NNNNNNNNNNNfNNNNNNNNNN', 'f'),
  row('f', 'NVNNNNNNNNNfNNNNNNNNVN', 'f'),
  row('f', 'NNNNNNNNNNNfNNNNNNNNNN', 'f'),
  row('f', 'NNNNNNNNNNNfNNNNNNNNNN', 'f'),
  rep('f', 24),
  row('f', 'NNNNNNNNNNNfNNNNNNNNNN', 'f'),
  row('f', 'NNbbNNNNNNNfNNNNNbbbNN', 'f'),
  row('f', 'NNbbNNbbbNNfNNNNNbYbNN', 'f'),
  row('f', 'NbbYbNbYbNNfNbbNNbbbNN', 'f'),
  row('f', 'NbbbbNbbbbNfNbYbNbbbbN', 'f'),
  row('f', 'bbYbbbbbYbbfbbbbbbYbbb', 'f'),
  row('f', 'bbbbbYbbbbbfbYbbbbbbbb', 'f'),
  row('f', 'bbbbbbbbbbbfbbbbbYbbbb', 'f'),
  rep('f', 24),
  row('F', rep('F', 22), 'F'),
], { f: '#E9E4F2', F: '#C9C2DA', N: '#1E2350', V: '#FFF6B0', b: '#2E3566', Y: '#FFD24A' }, { line: 'F' });

// ---- his bed (drawn by the animator whenever he lies down). Facing right: headboard on the right.
const BED_PAL = { t: '#3E2A20', T: '#6B4A3A', U: '#8A6248', y: '#E0B866', E: '#FFFFFF', e: '#D9DDEE' };
const BED_ROWS = Array.from({ length: 20 }, (_, r) => {
  const foot = r < 9 ? '...' : r === 9 ? 'ttt' : r < 18 ? 'tTt' : 'tt.';
  const head = r === 0 ? 'ttttt' : r === 2 ? 'tTyTt' : r < 18 ? 'tTTTt' : '...tt';
  const mid = r < 12 ? '.' : r < 14 ? 'E' : r === 14 ? 'e' : r === 15 ? 'U' : r === 16 ? 'T' : r === 17 ? 't' : '.';
  return foot + rep(mid, 49) + head;
});
// blanket: a soft mound from his shoulders (right) down to his feet (left), hanging over the mattress edge
const BLANKET_TOP = [5, 7, 8, 9, 9, 9, 9, 8, 8, 8, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13, 14, 14, 14, 14, 13, 12];
const blanketRows = (drop) => Array.from({ length: 14 + drop }, (_, r) => BLANKET_TOP.map((h, i) => {
  const y = 14 - r; // height above the mattress (1 = just above it)
  if (y > h) return '.';
  if (i >= 22) return i === 22 || (drop && y === 1 - drop) ? 'w' : 'W';           // folded-back sheet at his chin
  if (y === h) return 'L';
  if (y <= 1 - drop + 1 && drop) return 'b';
  return (i + y * 2) % 9 === 0 && y < h - 2 && y > 0 ? 'L' : i < 2 ? 'b' : 'B';
}).join(''));
const BLANKET_PAL = { B: '#7C8AB8', b: '#5E6B96', L: '#9DABD8', W: '#FFFFFF', w: '#D9DDEE' };

// ---------------------------------------------------------------------------------------------
// HELD / WORN variants used on the rig (not icons)
export const HELD = {
  bed: S(BED_ROWS, BED_PAL, { line: 't', pivot: [28, 20] }),
  bed_pillow: S([
    '...EEEEEEEEEEEEEEEE...',
    '.EEEEEEEEEEEEEEEEEEEE.',
    'EEEEEEEEEEEEEEEEEEEEEe',
    'EEEEEEEEEEEEEEEEEEEEee',
    '.eeEEEEEEEEEEEEEEEeee.',
    '...eeeeeeeeeeeeeeee...',
  ], { E: '#F4F1FF', e: '#C9C6E4' }, { line: 'e', pivot: [11, 6] }),
  // pivots put the mattress line at BED_H (8) above the floor
  bed_blanket: S(blanketRows(4), BLANKET_PAL, { line: 'b', pivot: [24, 22] }),
  bed_blanket_top: S(blanketRows(0), BLANKET_PAL, { line: 'b', inner: false, pivot: [24, 22] }),
  // open book seen from the back (reading). Upside-down = rotated 180°.
  book_open: S([
    'eEEEEEEeeEEEEEEe',
    'PPPPPPPppPPPPPPP',
    'PVVVVVPppPVVVVVP',
    'PPPPPPPppPPPPPPP',
    'PPPPPPPppPPPXPPP',
    'PPPPPPPppPPXXXPP',
    'PPPPPPPppPXXXXXP',
    'PPPPPPPppPPXXXPP',
    'PPPPPPPppPPXPXPP',
    'pppppppppppppppp',
  ], P.book, { line: 'p', pivot: [8, 5] }),
  page: S(['EEEE', 'EEEe', 'EEEe'], P.book, { line: 'e', pivot: [2, 3] }),
  crayon: S(['CC', 'Cc', 'EE', 'Ec', 'CC', 'Cc', 'k.'], P.crayon, { line: 'c', pivot: [1, 1] }),
  coin: ITEM_SPR.coin,
  shawl: S([
    '..WWHHWWHHWW..',
    '.HHWWHHWWHHWH.',
    'WWHHWWHHWWHHWw',
    'HWWHHWBHHWWHHh',
    'WHHWWHHWWHHWWw',
    '.wwhhwwhhwwhh.',
  ], P.blanket, { line: 'w', pivot: [7, 1] }),
};

export const WORN = {
  hat: {
    party_hat: { spr: ITEM_SPR.party_hat, dx: 1, dy: 2, base: 'bottom' },
    beanie: { spr: S([
      '..........EE..........',
      '.........EEEi.........',
      '.......CCCCCCCc.......',
      '....CCCCCCCCCCCCCc....',
      '..CCCCCCCCCCCCCCCCCc..',
      '.CCCCCCCCCCCCCCCCCCCc.',
      'WWWWWWWWWWWWWWWWWWWWWw',
      'WwWwWwWwWwWwWwWwWwWwWw',
    ], P.beanie, { line: 'c' }), dx: 0, dy: 6, base: 'bottom', hideSpikes: true },
    flower: { spr: ITEM_SPR.flower, dx: 8, dy: 5, base: 'center' },
    chef_hat: { spr: S([
      '....EE.EEE.EE....',
      '..EEEEEEEEEEEEE..',
      '.EEEEEEEEEEEEEEi.',
      'EEEEEEEEEEEEEEEEi',
      'EEEEEEEEEEEEEEEii',
      '.EEEEEEEEEEEEEii.',
      '...EEEEEEEEEEEi..',
      '...EEEEEEEEEEEi..',
      '...EiEiEiEiEiEi..',
      '...EEEEEEEEEEEi..',
    ], P.chef, { line: 'i' }), dx: 1, dy: 3, base: 'bottom' },
    propeller_cap: { spr: S([
      '.....xx.....',
      '.....X......',
      '...FFXQQ....',
      '..FFFFQQQq..',
      '.FFFFFQQQQq.',
      '.FFFFFQQQQq.',
      'XXXXXXXXXXXx',
    ], P.prop, { line: 'f' }), dx: 1, dy: 2, base: 'bottom', propeller: true },
    headphones: { spr: S([
      '.......dddddddddddd.......',
      '....ddDDDDDDDDDDDDDDdd....',
      '..dDD................DDd..',
      '.dD....................Dd.',
      'dD......................Dd',
      'd........................d',
      'd........................d',
      'd........................d',
      'd........................d',
      'd........................d',
      'CCC....................CCC',
      'CCCC..................CCCC',
      'CCCc..................cCCC',
      'CCCc..................cCCC',
      'CCCc..................cCCC',
      '.CC....................CC.',
    ], P.phones, { line: 'n' }), dx: 0, dy: 16, base: 'bottom', wrap: true },
    crown: { spr: ITEM_SPR.crown, dx: 1, dy: 2, base: 'bottom' },
  },
  face: {
    round_glasses: { spr: S([
      '.oooo.....oooo.',
      'oE...o...oE...o',
      'o....ooooo....o',
      'o....o...o....o',
      'o....o...o....o',
      '.oooo.....oooo.',
    ], { ...P.glass, o: '#C9921C' }, { ring: false, pivot: [0, 0] }), at: [5, 12] },
    sunglasses: { spr: S([
      'ooooooooooooooo',
      'oEpooo...oEpooo',
      'opoooo...opoooo',
      '.oooo.....oooo.',
    ], P.glass, { ring: false, pivot: [0, 0] }), at: [5, 13] },
    mustache: { spr: S([
      'r........r',
      'rr.RRRR.rr',
      '.rRRRRRRr.',
      '..rr..rr..',
    ], P.stache, { ring: false, pivot: [0, 0] }), at: [8, 16] },
  },
  back: {
    backpack: { spr: ITEM_SPR.backpack },
    cape: { spr: S([
      '..XFFFFFFFFX..',
      '..FFFFFFFFFF..',
      '.FFFFFFFFFFFf.',
      '.FFFFFFFFFFFf.',
      '.FFFFFFFFFFFf.',
      'FFFFFFFFFFFFff',
      'FFFFFFFFFFFFff',
      'FFFFFFFFFFFFff',
      'FFFFFFFFFFFfff',
      'FFFFFFFFFFFfff',
      'FfFFFfFFFfFfff',
      'ffgffgffgffgff',
    ], P.cape, { line: 'g', pivot: [7, 0] }) },
    wing: { spr: S([
      'o.........',
      'Po........',
      'PVPo......',
      'PVVPPo....',
      '.PVVVPPo..',
      '.PVVVVVPPo',
      '..PVPVVPVP',
      '..P.PP.P.P',
    ], P.wing, { line: 'o', pivot: [9, 6] }) },
  },
};
export const PROPELLER = [
  S(['QQQQq.FFFFf'], P.prop, { line: 'f', pivot: [5, 1] }),
  S(['.QQq.Ff.'], P.prop, { line: 'f', pivot: [4, 1] }),
  S(['..QF..'], P.prop, { line: 'f', pivot: [3, 1] }),
  S(['.Ff.QQq.'], P.prop, { line: 'f', pivot: [4, 1] }),
];

// ---------------------------------------------------------------------------------------------
// Bitten food: carve bites out of the top-right of the sprite (cached).
const _bitten = new Map();
export function bittenSprite(id, bites) {
  const base = ITEM_SPR[id];
  if (!base || !bites) return base;
  bites = Math.min(4, bites | 0);
  const k = id + bites;
  let s = _bitten.get(k);
  if (s) return s;
  const { w, h } = base;
  const d = base.data.slice();
  const centers = [[w - 1, 1], [w, Math.floor(h / 2)], [Math.floor(w / 2), -1], [1, 2]].slice(0, bites);
  const r = Math.max(2.2, Math.min(w, h) * 0.32);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    for (const [cx, cy] of centers) {
      const dx = x + 0.5 - cx, dy = y + 0.5 - cy;
      if (dx * dx + dy * dy < r * r) d[y * w + x] = 0;
    }
  }
  s = spriteFromData(w, h, d, { line: base.line, pivot: [base.pvx, base.pvy], name: k });
  _bitten.set(k, s);
  return s;
}

// ---------------------------------------------------------------------------------------------
const FALLBACK = S(['.PPP.', 'PEPPP', 'PPPPp', 'PPPpp', '.ppp.'], { P: '#C9B6FF', p: '#9A86D8', E: '#FFFFFF' }, { line: 'p' });

function spr(id) {
  if (!id) return FALLBACK;
  if (id.startsWith('food:')) id = id.slice(5);
  return ITEM_SPR[id] || FALLBACK;
}

/** {w,h} in art px (including the 1px outline) */
export function itemSize(id) {
  const s = spr(id);
  const r = s.ring ? 2 : 0;
  return { w: s.w + r, h: s.h + r };
}

const _cv = new Map();
/**
 * Draw an item centred at (x,y) in DEVICE px. px = device px per art px.
 * opts: { rotation (rad, snapped to 1/32 turn), alpha, bites (0..4, foods), flip }
 */
export function drawItem(ctx, id, x, y, px, opts = {}) {
  let s = spr(id);
  if (opts.bites) s = bittenSprite(String(id).replace('food:', ''), opts.bites) || s;
  const step = opts.rotation ? snapAngle(opts.rotation) : 0;
  const k = s.id + '|' + step + '|' + (opts.flip ? 1 : 0);
  let c = _cv.get(k);
  if (!c) {
    // rotate about the sprite centre
    const saved = [s.pvx, s.pvy];
    s.pvx = Math.floor(s.w / 2); s.pvy = Math.floor(s.h / 2);
    const tmpCache = s._cache; s._cache = new Map();
    c = spriteCanvas(s, step / 32 * Math.PI * 2, 1, 1, !!opts.flip);
    s._cache = tmpCache; s.pvx = saved[0]; s.pvy = saved[1];
    _cv.set(k, c);
  }
  px = Math.max(1, Math.round(px));
  const prevA = ctx.globalAlpha, prevS = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  if (opts.alpha != null) ctx.globalAlpha = prevA * opts.alpha;
  const dx = Math.round(x - (c.w * px) / 2), dy = Math.round(y - (c.h * px) / 2);
  ctx.drawImage(c.canvas, dx, dy, c.w * px, c.h * px);
  ctx.globalAlpha = prevA; ctx.imageSmoothingEnabled = prevS;
}

/** All drawable ids (for labs / UI galleries). */
export const ITEM_IDS = Object.keys(ITEM_SPR).filter(k => k !== 'book_upside');
export { hexToU32 };
