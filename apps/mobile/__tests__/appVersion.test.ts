// The version has one source: the root package.json, which scripts/bump-version.ps1 bumps.
// The native build (app.config.js) and Settings both read it.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { APP_VERSION } from '../src/utils/appVersion';

const rootVersion = (JSON.parse(readFileSync(join(__dirname, '../../../package.json'), 'utf8')) as { version: string }).version;
const appJson = JSON.parse(readFileSync(join(__dirname, '../app.json'), 'utf8')) as { expo: Record<string, unknown> };
// eslint-disable-next-line @typescript-eslint/no-require-imports
const appConfig = require('../app.config.js') as (ctx: { config: Record<string, unknown> }) => Record<string, unknown>;

describe('app version', () => {
  it('Settings shows the version the native build gets', () => {
    expect(APP_VERSION).toBe(rootVersion);
    expect(appConfig({ config: appJson.expo }).version).toBe(APP_VERSION);
  });

  it('is not hardcoded in app.json, where it would drift', () => {
    expect(appJson.expo.version).toBeUndefined();
  });

  it('keeps the rest of the static config and adds no build numbers', () => {
    const config = appConfig({ config: appJson.expo });
    expect(config).toMatchObject({ name: 'Ultimate Tic Tac Toe', slug: 'ultimatetictactoe' });
    expect(JSON.stringify(config)).not.toMatch(/versionCode|buildNumber/);
  });
});
