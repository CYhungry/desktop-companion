// The gifts he picks for you, the things you can make for him, and the little conversations you can have with him.
// Nothing here is about a real person: gifts and talks are written for anyone.

// ------------------------------------------------------------------ gifts he brings you
// item = sprite id in anim/items.js. note = what's written on the little card.
export const GIFTS = [
  { id: 'plush', item: 'plush', name: '兔子玩偶', note: ['在橱窗里看到的。觉得它很像你。', '抱着它睡觉。……我不在的时候。'] },
  { id: 'figurine', item: 'figurine', name: '小猫摆件', note: ['放在你桌上。我挑了最呆的那只。', '它的表情跟你发呆的时候一模一样。'] },
  { id: 'music_box', item: 'music_box', name: '八音盒', note: ['睡不着的时候，就打开它。', '……别问是什么曲子。听就好。'] },
  { id: 'cookie_bag', item: 'cookie', name: '一袋曲奇', note: ['刚烤好的。分你一半。……只有一半。', '我最喜欢的。现在也是你的了。'] },
  { id: 'candy', item: 'candy', name: '一罐糖果', note: ['累的时候吃一颗。', '不许一次吃完。我会数的。'] },
  { id: 'apple', item: 'apple', name: '一个苹果', note: ['洗过了。切成兔子形状太幼稚了，所以没切。'] },
  { id: 'milk', item: 'milk', name: '热牛奶', note: ['温的。喝完就去睡。'] },
  { id: 'note', item: 'love_note', name: '一张便签', note: ['……写了一句话。等我走了再看。'] },
  { id: 'star_card', item: 'star_card', name: '星空明信片', note: ['昨晚拍的。天很晴。……想给你看。'] },
  { id: 'sunset_card', item: 'sunset_card', name: '晚霞照片', note: ['今天下班时拍的。天是粉色的，想到你。'] },
];
export const GIFT_BY_ID = Object.fromEntries(GIFTS.map(x => [x.id, x]));

// ------------------------------------------------------------------ things YOU make / give HIM
// eff: hidden-value changes (work / mood). eat: he eats it in front of you. say: his reaction (first line, then the second).
export const HER_GIFTS = [
  { id: 'coffee', item: 'coffee', verb: '泡', name: '手冲咖啡', sub: '热的。他今天大概又要加班。', eff: { work: -5, mood: 4 }, sip: true,
    say: [['你泡的？', '……这个时间给我咖啡，是想我陪你熬夜？'], ['……温度刚好。', '比公司楼下的好喝。……别告诉别人。']] },
  { id: 'bento', item: 'bento', verb: '做', name: '爱心便当', sub: '他总是忘记吃午饭。', eff: { work: -8, mood: 6 }, eat: true, hunger: 40,
    say: [['……你几点起来做的？', '便当？……今天的会可以晚十分钟开。'], ['……饭团捏得有点歪。全吃完了。', '嗯。比餐厅的好吃。……这话只说一次。']] },
  { id: 'chocolate', item: 'chocolate', verb: '做', name: '手工巧克力', sub: '形状有点歪，但是是心形。', eff: { mood: 6 }, eat: true,
    say: [['心形的？……你做的？', '……形状不太标准。'], ['……甜。', '剩下的我留着，慢慢吃。']] },
  { id: 'love_note', item: 'love_note', verb: '写', name: '手写信', sub: '有些话当面说不出口。', eff: { mood: 10 },
    say: [['……信？', '现在还有人手写信。'], ['……我收着了。不许要回去。', '字写得很认真。……我会好好收着。']] },
  { id: 'scarf', item: 'scarf', verb: '织', name: '手织围巾', sub: '织了好久。针脚有一点歪。', eff: { mood: 8 },
    say: [['你织的？', '……这一针是不是织错了。'], ['……我会戴。', '明天就戴着去公司。谁敢说什么。']] },
  { id: 'tie', item: 'tie', verb: '挑', name: '一条领带', sub: '你挑的颜色。', eff: { mood: 5 },
    say: [['领带？', '……眼光还不错。'], ['明天就系这条。', '……你帮我系。']] },
  { id: 'rose', item: 'rose', verb: '送', name: '一支玫瑰', sub: '偶尔也换你送他。', eff: { mood: 6 },
    say: [['……送我花？', '……应该是我送你才对。'], ['……我找个瓶子插起来。', '放在办公桌上。']] },
  { id: 'wine', item: 'wine', verb: '送', name: '一瓶红酒', sub: '留着，等个值得的日子一起喝。', eff: { mood: 5, work: -3 },
    say: [['……年份不错。', '你懂酒了？'], ['今晚开。你陪我喝一杯。', '留着。等个值得的日子。']] },
  { id: 'massage', item: 'massage', verb: '帮他', name: '按按肩膀', sub: '他总是揉眉心。', eff: { work: -10, mood: 5 }, massage: true,
    say: [['……嗯？', '手这么小，有力气吗。'], ['……嗯。再重一点。', '……舒服多了。谢谢。']] },
];
export const HER_GIFT_BY_ID = Object.fromEntries(HER_GIFTS.map(x => [x.id, x]));

export function pickGift(received = []) {
  const counts = {};
  for (const id of received) counts[id] = (counts[id] || 0) + 1;
  const min = Math.min(...GIFTS.map(x => counts[x.id] || 0));
  const pool = GIFTS.filter(x => (counts[x.id] || 0) === min);
  const h = new Date().getHours();
  // evening: prefer the sunset / star cards
  const special = pool.filter(x => (h >= 17 && h < 20 && x.id === 'sunset_card') || ((h >= 20 || h < 4) && x.id === 'star_card'));
  const list = special.length ? special : pool;
  return list[Math.floor(Math.random() * list.length)];
}

// ------------------------------------------------------------------ conversations
// Each talk: { id, he: opening line, choices: [{ t: your reply, he: his answer, mood?, fx?, next? }] }
// mood: emotion he shows while answering. fx: 'blush' | 'hearts' | 'gift' | 'hug' | 'stars'.
export const TALKS = [
  { id: 'tired', he: '你今天看起来很累。', choices: [
    { t: '嗯……事情好多', he: '把最难的那一件告诉我。……我教你，不是替你做。', mood: 'focused', next: {
      he: '做完之后，有奖励。', choices: [
        { t: '什么奖励？', he: '曲奇。……还有，我陪你看晚霞。', mood: 'love', fx: 'blush' },
        { t: '你就是最好的奖励', he: '……笨蛋。说这种话不会脸红吗。', mood: 'love', fx: 'blush' },
      ] } },
    { t: '没有啦，我很好', he: '撒谎的时候，你会摸耳朵。……刚才你摸了。过来，休息十分钟。', mood: 'smug' },
    { t: '想要抱抱', he: '……幼稚。', mood: 'love', fx: 'hug', next: {
      he: '……抱完了？那就再抱一会儿。', choices: [{ t: '嘿嘿', he: '笑什么。笨蛋。', mood: 'love', fx: 'hearts' }] } },
  ] },
  { id: 'hungry', he: '晚饭想吃什么？', choices: [
    { t: '想吃热乎乎的', he: '那就炖一锅汤。你负责等，我负责做。', mood: 'happy', fx: 'hearts' },
    { t: '叫外卖吧', he: '又是外卖。……这周只许一次。今天就是那一次。', mood: 'cheeky' },
    { t: '你做的都行', he: '这句话最难办。……好吧，我看着做。你得夸我。', mood: 'proud', next: {
      he: '……好吃吗？', choices: [
        { t: '超级好吃！', he: '嗯。我知道。', mood: 'proud', fx: 'blush' },
        { t: '还行吧~', he: '还行？……明天再做一次，直到你说好吃为止。', mood: 'angry' },
      ] } },
  ] },
  { id: 'drink', he: '要喝点什么？', choices: [
    { t: '咖啡！', he: '这个时间？……只许半杯。', mood: 'neutral' },
    { t: '热牛奶', he: '好。温的，不烫嘴。……等我一下。', mood: 'love', fx: 'blush' },
    { t: '白开水就好', he: '嗯。乖。', mood: 'happy' },
  ] },
  { id: 'stupid', he: '你刚才又把文件存错地方了。', choices: [
    { t: '才没有！', he: '桌面上那个“新建文件夹(7)”是谁的？白痴。', mood: 'smug' },
    { t: '……被你发现了', he: '笨蛋。……下次我帮你整理。', mood: 'cheeky' },
    { t: '你好凶', he: '……我凶？我要是真凶，就不会帮你收拾了。', mood: 'sad', next: {
      he: '……生气了？', choices: [
        { t: '哼', he: '……对不起。我说话太直了。别不理我。', mood: 'sad', fx: 'blush' },
        { t: '没有啦', he: '嗯。那就好。……你笑起来比较好看。', mood: 'love', fx: 'blush' },
      ] } },
  ] },
  { id: 'sky', he: '今天的天空，你看了吗？', choices: [
    { t: '看了！很好看', he: '嗯。我也看到了。……第一个想到的人是你。', mood: 'love', fx: 'blush' },
    { t: '没有……一直在忙', he: '那今晚陪你看星星。十分钟就好，这是命令。', mood: 'smug', fx: 'stars' },
  ] },
  { id: 'weekend', he: '如果明天放假，你想做什么？', choices: [
    { t: '睡到自然醒', he: '……可以。醒了叫我，早餐我来做。', mood: 'happy' },
    { t: '出去走走', he: '好。我查一下天气。……你只要负责穿暖和。', mood: 'love', fx: 'hearts' },
    { t: '跟你待在一起', he: '……这算什么计划。……嗯，我同意。', mood: 'love', fx: 'blush' },
  ] },
  { id: 'jealous', he: '你刚才在跟谁聊天？笑得那么开心。', choices: [
    { t: '你吃醋了？', he: '……吃醋？幼稚。……只是问问。', mood: 'angry', fx: 'blush' },
    { t: '朋友啦', he: '嗯。……下次也对我笑那么开心。', mood: 'sad' },
    { t: '在跟你聊天呀', he: '……那就继续。', mood: 'love', fx: 'hearts' },
  ] },
  { id: 'scared', he: '你有心事。', choices: [
    { t: '有一点担心明天的事', he: '担心也没用。今晚好好睡，明天我在。……无论发生什么。', mood: 'love' },
    { t: '我是不是很没用', he: '谁说的？……我不允许任何人这么说你，包括你自己。', mood: 'angry', next: {
      he: '你很好。听清楚了吗？', choices: [{ t: '听清楚了', he: '嗯。这才对。', mood: 'love', fx: 'hug' }] } },
  ] },
  { id: 'surprise', he: '……闭上眼睛。', choices: [
    { t: '要干嘛？', he: '让你闭就闭。……好了，伸手。', mood: 'cheeky', fx: 'gift' },
    { t: '不要~', he: '……那我自己吃了。', mood: 'smug' },
  ] },
  { id: 'miss', he: '……', choices: [
    { t: '怎么不说话？', he: '在想你。……满意了？', mood: 'love', fx: 'blush' },
    { t: '想我了？', he: '自恋。……嗯。', mood: 'love', fx: 'hearts' },
  ] },
  { id: 'night', he: '还不睡？', when: () => { const h = new Date().getHours(); return h >= 22 || h < 4; }, choices: [
    { t: '再玩五分钟', he: '你说的五分钟，从来不是五分钟。……三分钟。', mood: 'smug' },
    { t: '睡不着', he: '……闭上眼睛。我给你讲你今天做得好的事，一件一件说。', mood: 'love' },
    { t: '晚安~', he: '晚安，笨蛋。……做个好梦。', mood: 'love', fx: 'hearts' },
  ] },
  { id: 'morning', he: '早餐吃了吗？', when: () => { const h = new Date().getHours(); return h >= 6 && h < 11; }, choices: [
    { t: '还没……', he: '我就知道。先吃，工作等着。', mood: 'angry' },
    { t: '吃了！', he: '吃的什么？……一杯咖啡不算早餐，白痴。', mood: 'smug' },
  ] },
];

export function pickTalk(recent = []) {
  const ok = TALKS.filter(t => (!t.when || t.when()) && !recent.includes(t.id));
  const pool = ok.length ? ok : TALKS.filter(t => !t.when || t.when());
  // time-specific talks first
  const timed = pool.filter(t => t.when);
  const list = timed.length && Math.random() < 0.6 ? timed : pool;
  return list[Math.floor(Math.random() * list.length)];
}
