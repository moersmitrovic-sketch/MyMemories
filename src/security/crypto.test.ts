import {
  createKdfParams,
  decryptBytes,
  deriveKey,
  encryptBytes,
  generateDataKey,
  unwrapDataKey,
  wrapDataKey,
} from './crypto';
import { PayloadCodec, LockedError } from './codec';
import { utf8Decode, utf8Encode, bytesToBase64, base64ToBytes } from './encoding';
import { estimatePasswordStrength, validateBackupPassword, validatePin } from './passwordPolicy';

const FAST_ITERATIONS = 1_000;

describe('crypto primitives', () => {
  it('encrypts and decrypts with AES-GCM and AAD', async () => {
    const key = await generateDataKey();
    const aad = utf8Encode('ctx');
    const encrypted = await encryptBytes(key, utf8Encode('Geheimnis'), aad);
    expect(encrypted.iv).toHaveLength(12);
    expect(utf8Decode(await decryptBytes(key, encrypted, aad))).toBe('Geheimnis');
    await expect(decryptBytes(key, encrypted, utf8Encode('other'))).rejects.toBeTruthy();
  });

  it('uses a fresh IV for every encryption', async () => {
    const key = await generateDataKey();
    const a = await encryptBytes(key, utf8Encode('x'));
    const b = await encryptBytes(key, utf8Encode('x'));
    expect(bytesToBase64(a.iv)).not.toBe(bytesToBase64(b.iv));
  });

  it('wraps a data key with a password-derived key and rejects wrong passwords', async () => {
    const params = createKdfParams(FAST_ITERATIONS);
    const dataKey = await generateDataKey();
    const wrapped = await wrapDataKey(dataKey, await deriveKey('korrektes pferd batterie', params));

    const unwrapped = await unwrapDataKey(wrapped, await deriveKey('korrektes pferd batterie', params));
    const encrypted = await encryptBytes(dataKey, utf8Encode('Hallo'));
    expect(utf8Decode(await decryptBytes(unwrapped, encrypted))).toBe('Hallo');

    await expect(unwrapDataKey(wrapped, await deriveKey('falsch', params))).rejects.toBeTruthy();
  });

  it('round-trips base64', () => {
    const bytes = new Uint8Array([0, 1, 2, 250, 255]);
    expect(base64ToBytes(bytesToBase64(bytes))).toEqual(bytes);
  });
});

describe('PayloadCodec', () => {
  it('stores plain payloads without a key', async () => {
    const codec = new PayloadCodec();
    const payload = await codec.encode({ name: 'Test' }, 'persons:1');
    expect(payload.enc).toBe('none');
    expect(await codec.decode(payload, 'persons:1')).toEqual({ name: 'Test' });
  });

  it('encrypts payloads with a key and binds them to their record', async () => {
    const codec = new PayloadCodec(await generateDataKey());
    const payload = await codec.encode({ name: 'Test', n: 3 }, 'persons:1');
    expect(payload.enc).toBe('aes-gcm');
    expect(JSON.stringify(payload)).not.toContain('Test');
    expect(await codec.decode(payload, 'persons:1')).toEqual({ name: 'Test', n: 3 });
    await expect(codec.decode(payload, 'persons:2')).rejects.toBeTruthy();
  });

  it('refuses to decode encrypted payloads while locked', async () => {
    const payload = await new PayloadCodec(await generateDataKey()).encode('x', 'a');
    await expect(new PayloadCodec().decode(payload, 'a')).rejects.toBeInstanceOf(LockedError);
  });

  it('encrypts binary data', async () => {
    const codec = new PayloadCodec(await generateDataKey());
    const data = new Uint8Array([1, 2, 3]).buffer;
    const encoded = await codec.encodeBinary(data, 'photo:1');
    expect(new Uint8Array(await codec.decodeBinary(encoded, 'photo:1'))).toEqual(new Uint8Array([1, 2, 3]));
  });
});

describe('password policy', () => {
  it('validates PINs', () => {
    expect(validatePin('12')).not.toBeNull();
    expect(validatePin('123456')).not.toBeNull();
    expect(validatePin('111111')).not.toBeNull();
    expect(validatePin('48a193')).not.toBeNull();
    expect(validatePin('481937')).toBeNull();
  });

  it('requires strong backup passwords', () => {
    expect(validateBackupPassword('kurz')).not.toBeNull();
    expect(estimatePasswordStrength('Sonne-Berg-Kaffee-Fluss')).toBe('strong');
    expect(validateBackupPassword('Sonne-Berg-Kaffee-Fluss')).toBeNull();
  });
});
