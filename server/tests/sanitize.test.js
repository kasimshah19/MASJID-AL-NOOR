import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  requireJsonContentType,
  sanitizeInput,
  sanitizeValue,
} from '../src/middleware/sanitize.js';

describe('sanitize middleware (Express 5 safe)', () => {
  it('strips keys starting with $ or containing . recursively while preserving safe values', () => {
    const payload = {
      email: 'user@example.com',
      nested: {
        $gt: '',
        'user.role': 'ADMIN',
        safe: 'hello',
      },
      items: [{ $ne: 1, title: 'Ok' }],
    };

    const { clean, dangerousKey } = sanitizeValue(payload);
    assert.equal(dangerousKey, null);
    assert.deepEqual(clean, {
      email: 'user@example.com',
      nested: { safe: 'hello' },
      items: [{ title: 'Ok' }],
    });
  });

  it('rejects prototype pollution keys (__proto__, constructor, prototype)', () => {
    const protoPayload = JSON.parse('{"__proto__": {"polluted": true}}');
    assert.equal(sanitizeValue(protoPayload).dangerousKey, '__proto__');
    assert.equal(sanitizeValue({ constructor: { x: 1 } }).dangerousKey, 'constructor');
    assert.equal(sanitizeValue({ nested: { prototype: {} } }).dangerousKey, 'prototype');

    let forwardedErr = null;
    sanitizeInput(
      { body: protoPayload, params: {}, query: {} },
      {},
      (err) => {
        forwardedErr = err;
      }
    );
    assert.equal(forwardedErr?.statusCode, 400);
  });

  it('replaces read-only Express 5 query getter safely with sanitized copy', () => {
    const req = { body: {}, params: {} };
    Object.defineProperty(req, 'query', {
      get: () => ({ page: '1', 'role[$ne]': 'ADMIN', $where: '1==1' }),
      configurable: true,
    });

    sanitizeInput(req, {}, (err) => assert.equal(err, undefined));
    assert.deepEqual(req.query, { page: '1', 'role[$ne]': 'ADMIN' });

    const reqNested = { body: {}, params: {} };
    Object.defineProperty(reqNested, 'query', {
      get: () => ({ page: '2', role: { $ne: 'ADMIN' } }),
      configurable: true,
    });
    sanitizeInput(reqNested, {}, (err) => assert.equal(err, undefined));
    assert.deepEqual(reqNested.query, { page: '2', role: {} });
  });

  it('enforces JSON Content-Type (415) while allowing multipart uploads and empty body posts', () => {
    let statusCode = null;
    let bodyOut = null;
    const makeRes = () => ({
      status(code) {
        statusCode = code;
        return this;
      },
      json(data) {
        bodyOut = data;
        return this;
      },
    });

    // Reject text/plain POST
    let nextCalled = false;
    requireJsonContentType(
      {
        method: 'POST',
        path: '/api/auth/login',
        headers: { 'content-type': 'text/plain', 'content-length': '12' },
        is: () => false,
      },
      makeRes(),
      () => {
        nextCalled = true;
      }
    );
    assert.equal(nextCalled, false);
    assert.equal(statusCode, 415);
    assert.equal(bodyOut.success, false);

    // Allow empty logout POST without Content-Type
    nextCalled = false;
    requireJsonContentType(
      {
        method: 'POST',
        path: '/api/auth/logout',
        headers: {},
        is: () => false,
      },
      makeRes(),
      () => {
        nextCalled = true;
      }
    );
    assert.equal(nextCalled, true);

    // Allow multipart image upload route
    nextCalled = false;
    requireJsonContentType(
      {
        method: 'POST',
        path: '/api/settings/images/hero',
        headers: { 'content-type': 'multipart/form-data; boundary=abc', 'content-length': '50' },
        is: () => false,
      },
      makeRes(),
      () => {
        nextCalled = true;
      }
    );
    assert.equal(nextCalled, true);
  });
});
