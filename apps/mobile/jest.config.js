/** @type {import('jest').Config} */
// jest-expo's preset already ships the transformIgnorePatterns needed for its
// bundled RN/Expo version's ESM-only node_modules — overriding it with a
// hand-rolled pattern (as many older RN boilerplates do) breaks that. Only
// setupFiles is added on top, for the AsyncStorage mock this app's tests need.
module.exports = {
  preset: 'jest-expo',
  setupFiles: ['./jest.setup.js'],
  setupFilesAfterEnv: ['./jest.setupAfterEnv.js'],
};
