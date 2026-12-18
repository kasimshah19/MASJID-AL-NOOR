import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  applySoftDeleteAggregate,
  applySoftDeleteFilter,
} from '../src/models/plugins/softDelete.js';
import { sanitizeMetadata } from '../src/services/audit.service.js';
import { createDisabledProvider } from '../src/services/storage/disabled.provider.js';
import { createMemoryProvider } from '../src/services/storage/memory.provider.js';
import { validateFile } from '../src/utils/fileValidation.js';

const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64'
);
const TINY_JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const TINY_WEBP = Buffer.from([
  0x52, 0x49, 0x46, 0x46, 0x12, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
]);
const TINY_PDF = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n', 'utf8');

const runStorageContractSuite = async (provider) => {
  assert.equal(provider.isConfigured(), true);

  const publicRes = await provider.upload({
    buffer: TINY_PNG,
    folder: 'test-folder',
    kind: 'settings-hero',
    mimeType: 'image/png',
    visibility: 'public',
  });
  assert.ok(publicRes.key);
  assert.ok(publicRes.url.startsWith('https://'));
  assert.equal(provider.getUrl(publicRes.key), publicRes.url);

  const privateRes = await provider.upload({
    buffer: TINY_PDF,
    folder: 'test-folder',
    kind: 'generic',
    mimeType: 'application/pdf',
    visibility: 'private',
  });
  assert.equal(privateRes.url, '');
  const signedUrl = provider.getSignedUrl(privateRes.key, { expiresInSeconds: 120 });
  assert.ok(signedUrl.includes('expires=') || signedUrl.includes('https://'));

  const deletedFirst = await provider.remove(publicRes.key);
  assert.equal(deletedFirst, true);
  const deletedSecond = await provider.remove(publicRes.key);
  assert.equal(deletedSecond, false);

  await provider.remove(privateRes.key);
};

describe('audit.sanitizeMetadata', () => {
  it('strips sensitive keys, truncates strings, caps depth at 3, and caps arrays at 20', () => {
    const dirty = {
      changedFields: Array.from({ length: 25 }, (_, idx) => `f_${idx}`),
      password: 'plain',
      temporaryPassword: 'Temp',
      jwtToken: 'abc',
      apiSecret: 'xyz',
      cookieHeader: 'c=1',
      authorization: 'Bearer x',
      email: 'user@example.com',
      phoneNumber: '+91123456',
      passwordHash: '$2b$12$x',
      longText: 'A'.repeat(250),
      deep: { l1: { l2: { l3: { l4: 'too deep' } } } },
    };

    const clean = sanitizeMetadata(dirty);
    assert.equal(clean.changedFields.length, 20);
    assert.equal(clean.longText.length, 200);
    assert.equal('password' in clean, false);
    assert.equal('temporaryPassword' in clean, false);
    assert.equal('jwtToken' in clean, false);
    assert.equal('apiSecret' in clean, false);
    assert.equal('cookieHeader' in clean, false);
    assert.equal('authorization' in clean, false);
    assert.equal('email' in clean, false);
    assert.equal('phoneNumber' in clean, false);
    assert.equal('passwordHash' in clean, false);
    assert.equal(clean.deep.l1.l2, '[MaxDepth]');
  });
});

describe('softDelete pure query helpers', () => {
  it('injects deletedAt: null by default and handles withDeleted / onlyDeleted modes', () => {
    assert.deepEqual(applySoftDeleteFilter({ category: 'NOTICE' }, 'default'), {
      category: 'NOTICE',
      deletedAt: null,
    });
    assert.deepEqual(applySoftDeleteFilter({ category: 'NOTICE' }, 'withDeleted'), {
      category: 'NOTICE',
    });
    assert.deepEqual(applySoftDeleteFilter({ category: 'NOTICE' }, 'onlyDeleted'), {
      category: 'NOTICE',
      deletedAt: { $ne: null },
    });

    assert.deepEqual(applySoftDeleteAggregate([{ $group: { _id: '$category' } }]), [
      { $match: { deletedAt: null } },
      { $group: { _id: '$category' } },
    ]);
    assert.deepEqual(
      applySoftDeleteAggregate([{ $group: { _id: '$category' } }], { withDeleted: true }),
      [{ $group: { _id: '$category' } }]
    );
  });
});

describe('fileValidation & storage providers', () => {
  it('detects PNG, JPEG, WebP, and PDF magic bytes and rejects fake or empty buffers', () => {
    assert.equal(
      validateFile({ buffer: TINY_PNG, allowedTypes: ['png'] }).mimeType,
      'image/png'
    );
    assert.equal(
      validateFile({ buffer: TINY_JPEG, allowedTypes: ['jpeg'] }).mimeType,
      'image/jpeg'
    );
    assert.equal(
      validateFile({ buffer: TINY_WEBP, allowedTypes: ['webp'] }).mimeType,
      'image/webp'
    );
    assert.equal(
      validateFile({ buffer: TINY_PDF, allowedTypes: ['pdf'] }).mimeType,
      'application/pdf'
    );

    assert.throws(
      () =>
        validateFile({
          buffer: TINY_PDF,
          allowedTypes: ['jpeg', 'png', 'webp'],
        }),
      /Invalid file content/
    );
    assert.throws(
      () =>
        validateFile({
          buffer: Buffer.from('not a real jpg'),
          allowedTypes: ['jpeg', 'png', 'webp'],
        }),
      /Invalid file content/
    );
    assert.throws(
      () => validateFile({ buffer: Buffer.alloc(0), allowedTypes: ['png'] }),
      /empty or missing/
    );
  });

  it('passes shared StorageProvider contract suite on memory provider & returns 503 when disabled', async () => {
    const memory = createMemoryProvider();
    await runStorageContractSuite(memory);

    const disabled = createDisabledProvider();
    assert.equal(disabled.isConfigured(), false);
    assert.equal(await disabled.remove('missing'), false);
    await assert.rejects(
      () => disabled.upload({ buffer: TINY_PNG, mimeType: 'image/png' }),
      (err) => err.statusCode === 503
    );
  });
});
