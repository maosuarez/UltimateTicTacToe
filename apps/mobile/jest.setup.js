// Mocks the native AsyncStorage module for unit tests (no device/simulator
// available in this environment — see storage.service.test.ts).
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);
