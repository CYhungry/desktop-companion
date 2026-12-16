// Bond: how he feels about YOU. Always full — 偏爱 doesn't need to be earned. Nothing you do lowers it;
// rough play just makes him tease you more. The methods stay so other modules can keep calling them.

const STANCE_LABEL = { adoring: '满格偏爱' };

export class Bond {
  constructor(g) {
    this.g = g;
    this.love = 100;
    this.fear = 0;
    this.history = []; // recent rough events (timestamps) — used only for which line he says
  }

  get stance() { return 'adoring'; }
  get label() { return STANCE_LABEL.adoring; }
  get roughRecent() { const t = Date.now(); this.history = this.history.filter(x => t - x < 120000); return this.history.length; }

  update() { this.love = 100; this.fear = 0; }

  // ---- things you do to him (none of them change how much he likes you)
  hit() { this.history.push(Date.now()); }
  roughThrow(violence) { if (violence >= 1) this.history.push(Date.now()); }
  gentlePlay() {}
  pokeSpam() {}
  pettedFor() {}
  fed() {}
  focusTogether() {}
  greeted() {}
  wokenRudely() {}

  get personalSpace() { return 0; }

  serialize() { return { love: 100, fear: 0 }; }
  load() { this.love = 100; this.fear = 0; }
  catchUp() {}
}
