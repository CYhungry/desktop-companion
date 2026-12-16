// Who is on your desktop. Each character keeps his own name and outfit; everything else (love, coins, level,
// birthdays, pomodoros) is shared. Looks live in anim/sprites.js (LOOKS).
import { DEFAULT_CLOTHES } from '../shared/catalog.js';

const BARE = { hat: null, face: null, back: null };
export const CHARACTERS = {
  cookie: { name: 'Cookie', equipped: { ...BARE, ...DEFAULT_CLOTHES } },
};
export const makeChars = () => Object.fromEntries(Object.entries(CHARACTERS).map(([id, c]) => [id, { name: c.name, equipped: { ...c.equipped } }]));

export function applyCharacter(g) {
  g.pet.anim.setCharacter(g.character);
  g.pet.anim.setOutfit({ ...g.progress.equipped });
}
// the active one lives in g.name / g.progress.equipped; park that before saving or switching
export function stashCharacter(g) {
  g.chars[g.character] = { name: g.name, equipped: { ...g.progress.equipped } };
  return g.chars;
}
export function switchCharacter(g, id) {
  if (!CHARACTERS[id] || id === g.character) return false;
  stashCharacter(g);
  g.character = id;
  g.name = g.chars[id].name;
  g.progress.equipped = { ...g.chars[id].equipped };
  applyCharacter(g);
  return true;
}
export function loadCharacters(g, s) {
  for (const id of Object.keys(CHARACTERS)) {
    const c = s.chars?.[id];
    if (c) g.chars[id] = { name: c.name || CHARACTERS[id].name, equipped: { ...CHARACTERS[id].equipped, ...c.equipped } };
  }
  g.character = CHARACTERS[s.character] ? s.character : 'cookie'; // saves from before there were two
}
