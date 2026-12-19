// The released version is bumped in the root package.json by scripts/bump-version.ps1,
// so the native version (and the one Settings shows, via src/utils/appVersion.ts) come
// from there. Everything else stays in app.json; Expo passes it in as `config`.
const { version } = require('../../package.json');

module.exports = ({ config }) => ({ ...config, version });
