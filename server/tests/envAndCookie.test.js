import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { COOKIE_MODES } from '../src/config/constants.js';
import { parseEnvConfig } from '../src/config/env.js';
import { buildCookieOptions } from '../src/utils/cookie.js';

const BASE_PROD_ENV = {
  PORT: '5000',
  NODE_ENV: 'production',
  MONGODB_URI: 'mongodb://127.0.0.1:27017/masjid_unit_test',
  CLIENT_URL: 'https://masjid-al-noor-dun.vercel.app',
  JWT_SECRET: 'a'.repeat(40),
  JWT_EXPIRES_IN: '7d',
  COOKIE_MODE: 'proxy',
  AUTH_RATE_LIMIT_MAX: '10',
};

describe('env.parseEnvConfig production guards & cookie options', () => {
  it('accepts valid production configuration', () => {
    const res = parseEnvConfig(BASE_PROD_ENV);
    assert.equal(res.ok, true);
    assert.equal(res.config.isProd, true);
    assert.equal(res.config.cookieMode, COOKIE_MODES.PROXY);
    assert.equal(res.config.trustProxy, 1);
  });

  it('rejects weak JWT_SECRET, missing COOKIE_MODE, excessive AUTH_RATE_LIMIT_MAX, http CLIENT_URL, and placeholder DB in production', () => {
    assert.equal(
      parseEnvConfig({ ...BASE_PROD_ENV, JWT_SECRET: 'short_secret' }).ok,
      false
    );
    assert.equal(
      parseEnvConfig({ ...BASE_PROD_ENV, JWT_SECRET: 'change_this_to_a_long_random_string' }).ok,
      false
    );
    assert.equal(
      parseEnvConfig({ ...BASE_PROD_ENV, AUTH_RATE_LIMIT_MAX: '25' }).ok,
      false
    );
    assert.equal(
      parseEnvConfig({ ...BASE_PROD_ENV, CLIENT_URL: 'http://localhost:5173' }).ok,
      false
    );
    assert.equal(
      parseEnvConfig({
        ...BASE_PROD_ENV,
        CLIENT_URL: 'http://localhost:5173',
        ALLOW_INSECURE_LOCAL: 'true',
      }).ok,
      true
    );
    assert.equal(
      parseEnvConfig({
        ...BASE_PROD_ENV,
        MONGODB_URI: 'your_mongodb_atlas_connection_string_here',
      }).ok,
      false
    );

    const noCookieMode = { ...BASE_PROD_ENV };
    delete noCookieMode.COOKIE_MODE;
    assert.equal(parseEnvConfig(noCookieMode).ok, false);

    const badStorage = parseEnvConfig({
      ...BASE_PROD_ENV,
      STORAGE_PROVIDER: 'memory',
    });
    assert.equal(badStorage.ok, false);
    assert.match(badStorage.issues, /STORAGE_PROVIDER/);
  });

  it('builds cookie options accurately for proxy, cross-site, and development modes', () => {
    assert.deepEqual(
      buildCookieOptions({ isProd: true, cookieMode: COOKIE_MODES.PROXY }),
      { httpOnly: true, path: '/', secure: true, sameSite: 'lax' }
    );
    assert.deepEqual(
      buildCookieOptions({ isProd: true, cookieMode: COOKIE_MODES.CROSS_SITE }),
      { httpOnly: true, path: '/', secure: true, sameSite: 'none' }
    );
    assert.deepEqual(
      buildCookieOptions({ isProd: false, cookieMode: COOKIE_MODES.PROXY }),
      { httpOnly: true, path: '/', secure: false, sameSite: 'lax' }
    );
  });
});
