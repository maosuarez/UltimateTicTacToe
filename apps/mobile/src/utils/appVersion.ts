// The released version, read from the same file app.config.js gives the native build,
// so Settings cannot drift from it (scripts/bump-version.ps1 bumps the root package.json).
import rootPackage from '../../../../package.json';

export const APP_VERSION: string = rootPackage.version;
