// UI / tray / hotkey commands -> core.
import { FOOD_BY_ID, GACHA_COST } from '../shared/catalog.js';
import { DEFAULT_SETTINGS } from './settings.js';
import { switchCharacter } from './characters.js';

export function makeDispatch(g) {
  return function dispatch(cmd, payload = {}) {
    payload = payload || {};
    const p = g.pet, b = g.brain;
    g.sfx.unlock?.();
    // anything you do with him counts as time together (hidden companionship / familiarity)
    const TOUCH = { feed: 'feed', pet: 'pet', play: 'play', romance: 'love', 'talk.react': 'talk', trick: 'play', call: 'any' };
    if (TOUCH[cmd]) g.inner.touch(TOUCH[cmd]);
    switch (cmd) {
      // things you make / give him, dates, and where you'd like him to be
      case 'give': b.request('receiveFromHer', { id: payload.id }, 3); break;
      case 'date': b.request('dateHer', {}, 3); break;
      case 'scene': {
        const place = payload.place || 'auto';
        if (place !== 'auto' && !g.inner.unlocked(place)) break;
        g.inner.sceneMode = place;
        if (place !== 'auto') b.request('goPlace', { place, dish: payload.dish }, 3);
        g.save.soon();
        break;
      }
      case 'feed':
        if (FOOD_BY_ID[payload.food]) b.request('eat', { food: payload.food }, 3);
        break;
      case 'pet': b.request('patHead', {}, 3); break;
      case 'play':
        if (payload.game === 'dance') b.request('danceCmd', {}, 3);
        else b.request('playChase', {}, 3);
        break;
      case 'sleep': if (!p.asleep) b.request('sleepCmd', {}, 3); break;
      case 'wake': b.request('wakeUp', {}, 3); break;
      case 'call': b.request('comeHere', {}, 3); break;
      case 'summon': b.request('comeHere', { openMenu: true }, 3); break;
      case 'stay':
        p.staying = payload.on ?? !p.staying;
        g.speech.say(p.staying ? 'stay_on' : 'stay_off', { force: true });
        b.interruptAmbient();
        break;
      case 'trick': b.request('trick', { name: payload.name || 'wave' }, 3); break;
      // boyfriend interactions
      case 'romance': {
        const MAP = { gift: 'giftCmd', sky: 'skyCmd', stars: 'skyCmd', sunset: 'skyCmd',
          cook: 'cook', hug: 'hugYou', praise: 'praiseYou', hand: 'holdHand' };
        const name = MAP[payload.what];
        if (name) b.request(name, payload.what === 'stars' || payload.what === 'sunset' ? { kind: payload.what } : {}, 3);
        break;
      }
      // a reply you picked in the chat panel: he reacts (face + little effect)
      case 'talk.react': {
        if (payload.id) { g.romance.talks.push(payload.id); if (g.romance.talks.length > 10) g.romance.talks.shift(); }
        if (p.asleep) break;
        if (payload.mood) p.setEmotion(payload.mood, 4);
        p.faceToward(g.world.cursor.x);
        const fx = payload.fx;
        // chatting with you lifts his mood (once per conversation-ish)
        if (!b.cool('talkMood', 8 * 60)) { b.mark('talkMood'); g.inner.add({ mood: 10 }); }
        if (fx === 'blush') { p.emote('blush'); }
        else if (fx === 'hearts') { p.emote('blush'); g.fx.hearts(p.x, p.y - p.h, 1); }
        else if (fx === 'hug') setTimeout(() => b.request('hugYou', {}, 3), 600);
        else if (fx === 'gift') setTimeout(() => b.request('giftCmd', {}, 3), 1500);
        else if (fx === 'stars') setTimeout(() => b.request('skyCmd', { kind: 'stars' }, 3), 1500);
        g.needs.moodlet('sweet', 8, 3);
        g.save.soon();
        break;
      }
      case 'talk.open': if (!p.asleep) { p.stopMoving(); p.faceToward(g.world.cursor.x); } break;
      case 'pomodoro.start': g.pomodoro.start(payload); break;
      case 'pomodoro.pause': g.pomodoro.pause(); break;
      case 'pomodoro.resume': g.pomodoro.resume(); break;
      case 'pomodoro.stop': g.pomodoro.stop(); break;
      case 'pomodoro.skip': g.pomodoro.skip(); break;
      case 'bin.clean':
        if (!g.binState.busy) b.request('cleanBin', {}, 3);
        break;
      case 'gacha.pull': {
        const r = g.progress.pull();
        if (!r) {
          g.speech.say('gacha_broke', { force: true });
          g.ui.onEvent?.('gacha.result', { error: 'coins', cost: GACHA_COST, coins: g.progress.coins });
          break;
        }
        g.ui.onEvent?.('gacha.result', r);
        setTimeout(() => {
          g.speech.say(r.duplicate ? 'gacha_dupe' : `gacha_${r.rarity}`, { force: true });
          if (!r.duplicate) { p.emote(r.rarity === 'super' ? 'confetti' : 'sparkle'); }
        }, 2600);
        g.save.soon();
        break;
      }
      case 'equip':
        if (g.progress.equip(payload.slot, payload.id ?? null)) {
          p.anim.setOutfit({ ...g.progress.equipped });
          if (payload.slot === 'top' || payload.slot === 'bottom') g.speech.say(payload.id === 'pink' ? 'dressPink' : 'dress', { force: true });
          else if (payload.id) { g.speech.say('equip', { force: true }); p.emote('sparkle'); }
          g.save.soon();
        }
        break;
      case 'settings.set':
        if (payload.key in DEFAULT_SETTINGS) { g.settings[payload.key] = payload.value; g.applySettings(payload.key); g.save.soon(); }
        break;
      case 'character':
        if (switchCharacter(g, payload.id)) { g.fx.puff(p.x, p.y - p.h / 2, 14); p.emote('sparkle'); g.sound('pop'); g.save.soon(); }
        break;
      case 'rename': {
        const name = String(payload.name || '').trim().slice(0, 16);
        if (name) { g.name = name; g.save.soon(); }
        break;
      }
      case 'hide': p.visible = false; g.host.setHidden('user', true); break;
      case 'show': p.visible = true; g.host.setHidden('user', false); g.speech.say('show', { force: true }); break;
      case 'ui.open':
        if (g.ui.openPanel) g.ui.openPanel(payload.panel || 'status');
        else if (g.ui.open) g.ui.open(payload.panel || 'status', payload.tab);
        else g.ui.onPetClick?.({ x: p.x, y: p.y - p.h / 2, button: 0 });
        break;
      case 'quit': g.save.now().finally(() => g.host.quit()); break;
      default: console.warn('[core] unknown command', cmd, payload);
    }
  };
}
