// Mocks the native AsyncStorage module for unit tests (no device/simulator
// available in this environment — see storage.service.test.ts).
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

// The library's own mock: insets and frame are zero unless a test passes initialMetrics.
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

// The native module is absent in Node: an English phone by default; tests change getLocales.
jest.mock('expo-localization', () => ({ getLocales: jest.fn(() => [{ languageTag: 'en-US', languageCode: 'en' }]) }));
