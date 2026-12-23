import AsyncStorage from '@react-native-async-storage/async-storage';
import { usePrefsStore } from '../prefsStore';

const KEY = '@ultimate-tricki/game-prefs';
const prefs = () => { const { vibrate, confirmMoves } = usePrefsStore.getState(); return { vibrate, confirmMoves }; };

beforeEach(async () => {
  await AsyncStorage.clear();
  usePrefsStore.setState({ vibrate: true, confirmMoves: false });
});

describe('game preferences', () => {
  it('keeps a choice between sessions', async () => {
    usePrefsStore.getState().setPref('confirmMoves', true);
    await Promise.resolve();
    usePrefsStore.setState({ confirmMoves: false });
    await usePrefsStore.getState().load();
    expect(prefs()).toEqual({ vibrate: true, confirmMoves: true });
  });

  it('keeps the defaults when what was stored cannot be read', async () => {
    for (const raw of ['{', 'null', '[]', '{"vibrate":"no","confirmMoves":1}']) {
      await AsyncStorage.setItem(KEY, raw);
      await usePrefsStore.getState().load();
      expect(prefs()).toEqual({ vibrate: true, confirmMoves: false });
    }
  });
});
