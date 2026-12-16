export const DEFAULT_SETTINGS = {
  language: '',             // '' = not chosen yet (asked on first launch) | 'zh' | 'en'
  volume: 0.6,
  muted: false,
  size: 'XS',               // XXS | XS | S | M | L
  quietFocus: true,         // softer sounds & no chatter during focus
  perchOnWindows: true,
  wanderRange: 'screen',
  startWithWindows: false,
  hideInFullscreen: true,
  speechFrequency: 'normal',// off | less | normal | chatty
  reduceMotion: false,
  footsteps: true,
  scenes: true,             // draw the little sets (desk, counter, sofa, bed, window) around him
  hisBirthday: '',          // MM-DD, optional, editable in 设置
  yourBirthday: '',         // MM-DD, optional
};

export const SIZE_SCALE = { XXS: 1, XS: 1.5, S: 2, M: 3, L: 4 }; // XXS 超迷你 · XS 迷你
