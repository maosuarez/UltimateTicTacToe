/** @type {import('jest').Config} */
// jest-expo's preset already ships the transformIgnorePatterns needed for its
// bundled RN/Expo version's ESM-only node_modules — overriding it with a
// hand-rolled pattern (as many older RN boilerplates do) breaks that. Only
// setupFiles is added on top, for the AsyncStorage mock this app's tests need.
module.exports = {
  preset: 'jest-expo',
  // Both are needed to load Animated. The preset maps every react-native path to a file and misses
  // the private interface, whose file is under src/; and the native renderer is slow to load and unused.
  moduleNameMapper: {
    '^react-native/react-private-interface$': '<rootDir>/node_modules/react-native/src/react-private-interface.js',
    '/ReactNative/RendererImplementation$': '<rootDir>/jest.renderer.js',
  },
  // The first test of a file also loads React Native, which can pass 5 s on a busy CI machine.
  testTimeout: 20000,
  setupFiles: ['./jest.setup.js'],
  setupFilesAfterEnv: ['./jest.setupAfterEnv.js'],
};
