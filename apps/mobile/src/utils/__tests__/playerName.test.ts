import i18n from '../../services/i18n';
import { DEFAULT_NAME_O, DEFAULT_NAME_X, displayLocalName, displayPlayerName } from '../playerName';

afterEach(async () => { await i18n.changeLanguage('en'); });

describe('displayPlayerName', () => {
  it('shows a built-in AI difficulty in the language on screen, whichever words an older build stored', async () => {
    await i18n.changeLanguage('es');
    expect(displayPlayerName('Flattie (Easy)', i18n.t)).toBe('Flattie (Fácil)');
    expect(displayPlayerName('Strategist (Difícil)', i18n.t)).toBe('Strategist (Difícil)');
    await i18n.changeLanguage('en');
    expect(displayPlayerName('Strategist (Difícil)', i18n.t)).toBe('Strategist (Hard)');
    expect(displayPlayerName('Tactician (Expert)', i18n.t)).toBe('Tactician (Expert)');
  });

  it('never changes a real player\'s name, even one that looks like a bot', async () => {
    await i18n.changeLanguage('es');
    for (const name of ['Alex (Difícil)', 'Alex (Easy)', 'Jugador', 'Player', 'Opponent', 'Player X', 'Ana']) {
      expect(displayPlayerName(name, i18n.t)).toBe(name);
    }
  });
});

describe('displayLocalName', () => {
  it('translates only the two default names of this phone', async () => {
    await i18n.changeLanguage('es');
    expect(displayLocalName(DEFAULT_NAME_X, i18n.t)).toBe('Jugador X');
    expect(displayLocalName(DEFAULT_NAME_O, i18n.t)).toBe('Jugador O');
    expect(displayLocalName('Ana', i18n.t)).toBe('Ana');
    expect(displayLocalName('Flattie (Easy)', i18n.t)).toBe('Flattie (Fácil)');
  });
});
