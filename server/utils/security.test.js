import test from 'node:test';
import assert from 'node:assert/strict';
import {
  hashPassword,
  verifyPassword,
  verifyConstantTimeSecret,
  signSessionToken,
  verifySessionToken,
  isSafeHttpUrl,
  isPdfBuffer,
} from './security.js';

test('scrypt password hashing verifies matching password and rejects wrong password', () => {
  const hashed = hashPassword('S3cureInterview!2026');
  assert.ok(hashed.includes(':'));
  assert.equal(verifyPassword('S3cureInterview!2026', hashed), true);
  assert.equal(verifyPassword('WrongPassword', hashed), false);
});

test('verifyConstantTimeSecret matches exact secret and rejects mismatches or empty values', () => {
  assert.equal(verifyConstantTimeSecret('AdminPass!2026', 'AdminPass!2026'), true);
  assert.equal(verifyConstantTimeSecret('AdminPass!2025', 'AdminPass!2026'), false);
  assert.equal(verifyConstantTimeSecret('short', 'AdminPass!2026'), false);
  assert.equal(verifyConstantTimeSecret('', ''), false);
});

test('HMAC session token signs and verifies payload and rejects tampered tokens', () => {
  const token = signSessionToken({ sub: 'user-123', role: 'user' }, 3600);
  const decoded = verifySessionToken(token);
  assert.equal(decoded?.sub, 'user-123');
  assert.equal(decoded?.role, 'user');

  const tampered = `${token.slice(0, -2)}xx`;
  assert.equal(verifySessionToken(tampered), null);
});

test('isSafeHttpUrl allows http/https and blocks javascript/data schemes', () => {
  assert.equal(isSafeHttpUrl('https://careers.google.com/jobs/123'), true);
  assert.equal(isSafeHttpUrl('http://example.com'), true);
  assert.equal(isSafeHttpUrl(''), true);
  assert.equal(isSafeHttpUrl('javascript:alert(1)'), false);
  assert.equal(isSafeHttpUrl('data:text/html,<h1>x</h1>'), false);
});

test('isPdfBuffer checks %PDF- magic header', () => {
  assert.equal(isPdfBuffer(Buffer.from('%PDF-1.7 sample')), true);
  assert.equal(isPdfBuffer(Buffer.from('Not a PDF file')), false);
});
