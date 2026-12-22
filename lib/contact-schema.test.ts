import { test } from 'node:test';
import assert from 'node:assert/strict';
import { contactSchema, contactFieldErrors } from './contact-schema';

const ok = { fullName: 'Ada Lovelace', email: 'ada@example.com', phoneNumber: '+971501234567', message: 'Hello, I have a question.' };
const errorsOf = (over: Record<string, unknown>) => {
  const r = contactSchema.safeParse({ ...ok, ...over });
  return r.success ? {} : contactFieldErrors(r.error);
};

test('valid input passes and is normalised', () => {
  const r = contactSchema.safeParse({ ...ok, fullName: '  Ada  ', email: '  ADA@Example.COM ' });
  assert.ok(r.success);
  assert.equal(r.data.fullName, 'Ada');
  assert.equal(r.data.email, 'ada@example.com');
});

test('phone is optional but validated when given', () => {
  assert.deepEqual(errorsOf({ phoneNumber: undefined }), {});
  assert.deepEqual(errorsOf({ phoneNumber: '' }), {});
  assert.deepEqual(errorsOf({ phoneNumber: '   ' }), {});
  assert.ok(errorsOf({ phoneNumber: 'abc' }).phoneNumber);
  assert.ok(errorsOf({ phoneNumber: '123' }).phoneNumber);
  assert.ok(errorsOf({ phoneNumber: '1'.repeat(16) }).phoneNumber);
});

test('name: whitespace, digits only, control characters and length are rejected', () => {
  assert.ok(errorsOf({ fullName: '     ' }).fullName);
  assert.ok(errorsOf({ fullName: '12345' }).fullName);
  assert.ok(errorsOf({ fullName: 'Ada\r\nBcc: x@y.com' }).fullName);
  assert.ok(errorsOf({ fullName: 'a'.repeat(101) }).fullName);
});

test('email: bad formats and overlong values are rejected', () => {
  assert.ok(errorsOf({ email: 'nope' }).email);
  assert.ok(errorsOf({ email: '' }).email);
  assert.ok(errorsOf({ email: `${'a'.repeat(250)}@x.com` }).email);
});

test('message: whitespace padding, length and control characters', () => {
  assert.ok(errorsOf({ message: '          short   ' }).message);
  assert.ok(errorsOf({ message: 'x'.repeat(5001) }).message);
  assert.ok(errorsOf({ message: 'hello there\u0000 friend' }).message);
  assert.deepEqual(errorsOf({ message: 'line one\nline two\r\nline three' }), {});
});

test('email template escapes visitor input', async () => {
  const { getContactFormTemplate } = await import('./email-templates/contact-form-template');
  const html = getContactFormTemplate({
    fullName: '<script>alert(1)</script>',
    email: 'a@b.com',
    phoneNumber: '"><img src=x>',
    message: '<a href="https://evil.example">click</a>',
  });
  assert.ok(!html.includes('<script>alert(1)'));
  assert.ok(!html.includes('<img src=x>'));
  assert.ok(!html.includes('<a href="https://evil.example">'));
  assert.ok(html.includes('&lt;script&gt;'));
});
