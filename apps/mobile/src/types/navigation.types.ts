// Local screen-name union for apps/mobile's flat, useState-based screen
// switcher (see App.tsx). Kept separate from App.tsx so screens can import it
// without a screens -> App -> screens import cycle.
export type Screen =
  | 'home'
  | 'local'
  | 'ai'
  | 'online'
  /** Online with the time chosen on Home, with no questions. */
  | 'quick'
  | 'ranking'
  | 'history'
  | 'friends'
  | 'achievements'
  | 'profile';
