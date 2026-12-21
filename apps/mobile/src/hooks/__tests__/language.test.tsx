// First launch, a change, a restart, an unsupported phone language and a failing store.
import { act, renderHook } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';
import i18n, { detectLanguage } from '../../services/i18n';
import { storageService } from '../../services/storage.service';
import { applyInitialLanguage, useInitialLanguage } from '../useInitialLanguage';
import { useLanguage } from '../useLanguage';

const phone = (...tags: string[]): void => {
  (getLocales as jest.Mock).mockReturnValue(tags.map((languageTag) => ({ languageTag, languageCode: languageTag.split('-')[0] })));
};

beforeEach(async () => {
  await AsyncStorage.clear();
  phone('en-US');
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  await i18n.changeLanguage('en');
});
afterEach(() => jest.restoreAllMocks());

describe('detectLanguage', () => {
  it('takes the first supported language, whatever the region', () => {
    expect(detectLanguage(['fr-FR', 'es-CO', 'en-US'])).toBe('es');
    expect(detectLanguage(['EN_gb'])).toBe('en');
    expect(detectLanguage(['de-DE', 'ja'])).toBeNull();
    expect(detectLanguage([])).toBeNull();
  });
});

describe('first launch', () => {
  it('uses the phone language when it is Spanish, in any region, and does not save it as a choice', async () => {
    phone('es-CO');
    const save = jest.spyOn(storageService, 'setLanguagePreference');
    await applyInitialLanguage();
    expect(i18n.language).toBe('es');
    expect(save).not.toHaveBeenCalled();
    expect(await storageService.getLanguagePreference()).toBeNull();
  });

  it('uses English when the phone speaks another language', async () => {
    phone('fr-FR', 'de-DE');
    await i18n.changeLanguage('es');
    await applyInitialLanguage();
    expect(i18n.language).toBe('en');
  });

  it('uses English when the phone language cannot be read', async () => {
    (getLocales as jest.Mock).mockImplementation(() => { throw new Error('no native module'); });
    await applyInitialLanguage();
    expect(i18n.language).toBe('en');
  });

  it('a saved choice wins over the phone language, also English on a Spanish phone', async () => {
    phone('es-ES');
    await storageService.setLanguagePreference('en');
    await applyInitialLanguage();
    expect(i18n.language).toBe('en');
  });

  it('ignores a stored value that is not a language', async () => {
    phone('es-MX');
    await AsyncStorage.setItem('@ultimate-tricki/language', 'klingon');
    await applyInitialLanguage();
    expect(i18n.language).toBe('es');
  });

  it('a user who never touched the switch stores nothing, so the phone language applies', async () => {
    expect(await AsyncStorage.getItem('@ultimate-tricki/language')).toBeNull();
  });
});

describe('storage failures', () => {
  it('falls back to the phone language when reading fails', async () => {
    phone('es-CO');
    jest.spyOn(storageService, 'getLanguagePreference').mockRejectedValue(new Error('disk'));
    await applyInitialLanguage();
    expect(i18n.language).toBe('es');
  });

  it('does not hang when the store never answers', async () => {
    phone('es-CO');
    jest.spyOn(storageService, 'getLanguagePreference').mockReturnValue(new Promise(() => undefined));
    await applyInitialLanguage(20);
    expect(i18n.language).toBe('es');
  });

  it('keeps the choice for the session when saving fails', async () => {
    jest.spyOn(storageService, 'setLanguagePreference').mockRejectedValue(new Error('disk full'));
    const { result } = await renderHook(() => useLanguage());
    await act(async () => { await result.current.choose('es'); });
    expect(i18n.language).toBe('es');
    expect(result.current.language).toBe('es');
  });

  it('the hook turns ready even when everything fails', async () => {
    jest.spyOn(storageService, 'getLanguagePreference').mockRejectedValue(new Error('disk'));
    (getLocales as jest.Mock).mockImplementation(() => { throw new Error('x'); });
    const { result } = await renderHook(() => useInitialLanguage());
    await act(async () => {});
    expect(result.current).toBe(true);
  });
});

describe('changing and restarting', () => {
  it('applies the choice at once and keeps it after a restart', async () => {
    const { result } = await renderHook(() => useLanguage());
    expect(result.current.language).toBe('en');
    await act(async () => { await result.current.choose('es'); });
    expect(result.current.language).toBe('es');
    expect(i18n.t('settings.title')).toBe('Ajustes');
    expect(await storageService.getLanguagePreference()).toBe('es');

    // Restart: the app starts in English again, then reads what was saved.
    await i18n.changeLanguage('en');
    phone('en-US');
    await applyInitialLanguage();
    expect(i18n.language).toBe('es');

    await act(async () => { await result.current.choose('en'); });
    expect(i18n.t('settings.title')).toBe('Settings');
    expect(await storageService.getLanguagePreference()).toBe('en');
  });
});
