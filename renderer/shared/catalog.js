// Items catalog (中文). Core-owned, read-only for UI/ANIM. Foods are things you can give HIM.
// Needs deltas are on a 0..100 scale. taste: love | like | ok | hate

export const FOODS = [
  { id: 'cookie',    name: '曲奇',     desc: '他最爱吃的。名字大概也是这么来的。',   hunger: 14, fun: 12, energy: 4,  affection: 6,  taste: 'love', favourite: true, treat: true },
  { id: 'beef_stew', name: '炖牛肉',   desc: '热乎乎的一大碗。',                     hunger: 40, fun: 6,  energy: 8,  affection: 4,  taste: 'like' },
  { id: 'onigiri',   name: '饭团',     desc: '简单的一餐。他说“勉强合格”。',         hunger: 30, fun: 2,  energy: 4,  affection: 2,  taste: 'ok' },
  { id: 'apple',     name: '苹果',     desc: '切成了小兔子的形状。',                 hunger: 10, fun: 6,  energy: 4,  affection: 3,  taste: 'like' },
  { id: 'milk',      name: '热牛奶',   desc: '睡前喝一杯。',                         hunger: 6,  fun: 2,  energy: 8,  affection: 3,  taste: 'ok' },
  { id: 'candy',     name: '糖果',     desc: '甜的。他嘴上嫌弃，还是会吃一颗。',     hunger: 4,  fun: 10, energy: 4,  affection: 3,  taste: 'ok', treat: true },
  { id: 'broccoli',  name: '西兰花',   desc: '……他会吃完的。很勉强。',               hunger: 12, fun: 0,  energy: 6,  affection: 1,  taste: 'ok' },
  { id: 'noodles',   name: '泡面',     desc: '会被没收。然后他去给你做饭。',         hunger: 30, fun: 0,  energy: 2,  affection: 0,  taste: 'hate' },
];
export const FOOD_BY_ID = Object.fromEntries(FOODS.map(f => [f.id, f]));

export const ACCESSORIES = [
  { id: 'party_hat',     name: '派对帽',      slot: 'hat',  rarity: 'common' },
  { id: 'beanie',        name: '毛线帽',    slot: 'hat',  rarity: 'common' },
  { id: 'flower',        name: '小雏菊',          slot: 'hat',  rarity: 'common' },
  { id: 'chef_hat',      name: '厨师帽',       slot: 'hat',  rarity: 'rare' },
  { id: 'propeller_cap', name: '螺旋桨帽',  slot: 'hat',  rarity: 'rare' },
  { id: 'headphones',    name: '耳机',     slot: 'hat',  rarity: 'rare' },
  { id: 'crown',         name: '小王冠',     slot: 'hat',  rarity: 'super' },
  { id: 'round_glasses', name: '金丝眼镜',  slot: 'face', rarity: 'common' },
  { id: 'sunglasses',    name: '墨镜',    slot: 'face', rarity: 'rare' },
  { id: 'mustache',      name: '绅士胡子', slot: 'face', rarity: 'rare' },
  { id: 'backpack',      name: '小背包',  slot: 'back', rarity: 'common' },
  { id: 'cape',          name: '披风',      slot: 'back', rarity: 'rare' },
  { id: 'wings',         name: '翅膀',    slot: 'back', rarity: 'super' },
];

export const ACCESSORY_BY_ID = Object.fromEntries(ACCESSORIES.map(a => [a.id, a]));

// Clothes: always in his wardrobe (no gacha needed). icon = item sprite id. Colours/shapes live in anim/sprites.js.
export const CLOTHES = [
  { id: 'suit',       slot: 'top',    name: '藏青西装',   icon: 'top_suit',       desc: '上班穿的。领带是你挑的那条。' },
  { id: 'jacket',     slot: 'top',    name: '深蓝夹克',   icon: 'top_jacket',     desc: '周末出门穿。看起来年轻几岁。' },
  { id: 'shirt',      slot: 'top',    name: '白衬衫',     icon: 'top_shirt',      desc: '领口解开一颗扣子。清清爽爽。' },
  { id: 'sweater',    slot: 'top',    name: '米白毛衣',   icon: 'top_sweater',    desc: '软软的，抱起来很舒服。' },
  { id: 'turtleneck', slot: 'top',    name: '黑色高领',   icon: 'top_turtleneck', desc: '冬天的他。有点冷淡，有点好看。' },
  { id: 'hoodie',     slot: 'top',    name: '灰色卫衣',   icon: 'top_hoodie',     desc: '在家才会穿。别拍照。' },
  { id: 'apron',      slot: 'top',    name: '厨房围裙',   icon: 'top_apron',      desc: '白衬衫加围裙。下厨专用。' },
  { id: 'pajama',     slot: 'top',    name: '家居服',     icon: 'top_pajama',     desc: '睡前的样子。只有你见过。' },
  { id: 'pink',       slot: 'top',    name: '粉色毛衣',   icon: 'top_pink',       desc: '情侣款。……是你逼我穿的。' },
  { id: 'slacks',     slot: 'bottom', name: '深灰西裤',   icon: 'pants_slacks',   desc: '和西装是一套的。' },
  { id: 'white',      slot: 'bottom', name: '白色长裤',   icon: 'pants_white',    desc: '干净的白色。少年感。' },
  { id: 'jeans',      slot: 'bottom', name: '牛仔裤',     icon: 'pants_jeans',    desc: '休息日。' },
  { id: 'khaki',      slot: 'bottom', name: '卡其裤',     icon: 'pants_khaki',    desc: '温和的颜色。' },
  { id: 'black',      slot: 'bottom', name: '黑色长裤',   icon: 'pants_black',    desc: '配什么都不会出错。' },
  { id: 'pajama',     slot: 'bottom', name: '家居裤',     icon: 'pants_pajama',   desc: '和家居服一套。' },
];
export const DEFAULT_CLOTHES = { top: 'suit', bottom: 'slacks' };

export const RARITY = {
  common: { weight: 70, label: '普通', refund: 1 },
  rare:   { weight: 25, label: '稀有',   refund: 2 },
  super:  { weight: 5,  label: '超稀有',  refund: 3 },
};

export const GACHA_COST = 3;
