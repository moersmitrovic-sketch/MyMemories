/**
 * Low-level cryptographic primitives built exclusively on the Web Crypto API.
 *
 * - Key derivation: PBKDF2-HMAC-SHA-256 (the strongest KDF natively available in browsers).
 * - Encryption: AES-256-GCM with a random 96-bit IV per message and optional
 *   additional authenticated data (AAD) binding ciphertexts to their context.
 *
 * See SECURITY.md for the overall concept and its limitations.
 */
import { utf8Encode } from './encoding';

export const AES_KEY_LENGTH = 256;
export const GCM_IV_LENGTH = 12;
export const SALT_LENGTH = 16;

/**
 * Default PBKDF2 iteration count (OWASP 2023 recommendation for PBKDF2-HMAC-SHA256).
 * Stored together with every derived secret so it can be raised later without breaking old data.
 */
export const DEFAULT_PBKDF2_ITERATIONS = 600_000;

/**
 * Iterations used for new secrets. Unit tests run with a low count (Vite mode "test"),
 * production builds always use the full count.
 */
export function kdfIterations(): number {
  return import.meta.env.MODE === 'test' ? 1_000 : DEFAULT_PBKDF2_ITERATIONS;
}

export interface EncryptedBytes {
  iv: Uint8Array<ArrayBuffer>;
  ciphertext: ArrayBuffer;
}

export interface KdfParams {
  algorithm: 'PBKDF2-SHA256';
  iterations: number;
  salt: Uint8Array<ArrayBuffer>;
}

function subtle(): SubtleCrypto {
  if (!globalThis.crypto?.subtle) {
    throw new Error('Web Crypto API ist nicht verfügbar. Die App benötigt einen sicheren Kontext (HTTPS).');
  }
  return globalThis.crypto.subtle;
}

export function randomBytes(length: number): Uint8Array<ArrayBuffer> {
  return globalThis.crypto.getRandomValues(new Uint8Array(length));
}

export function createKdfParams(iterations: number = kdfIterations()): KdfParams {
  return { algorithm: 'PBKDF2-SHA256', iterations, salt: randomBytes(SALT_LENGTH) };
}

/**
 * Derives an AES-GCM key from a secret (PIN or password).
 * The resulting key is non-extractable and may be used for encryption and key wrapping.
 */
export async function deriveKey(secret: string, params: KdfParams): Promise<CryptoKey> {
  if (params.algorithm !== 'PBKDF2-SHA256') throw new Error(`Unbekannter KDF: ${params.algorithm}`);
  if (params.iterations < 1) throw new Error('Ungültige Iterationsanzahl');
  const baseKey = await subtle().importKey('raw', utf8Encode(secret.normalize('NFC')), 'PBKDF2', false, [
    'deriveKey',
  ]);
  return subtle().deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: params.salt, iterations: params.iterations },
    baseKey,
    { name: 'AES-GCM', length: AES_KEY_LENGTH },
    false,
    ['encrypt', 'decrypt', 'wrapKey', 'unwrapKey'],
  );
}

/** Generates a random data encryption key (DEK). Extractable only so it can be wrapped. */
export async function generateDataKey(): Promise<CryptoKey> {
  return subtle().generateKey({ name: 'AES-GCM', length: AES_KEY_LENGTH }, true, ['encrypt', 'decrypt']);
}

export async function encryptBytes(
  key: CryptoKey,
  plaintext: Uint8Array<ArrayBuffer> | ArrayBuffer,
  additionalData?: Uint8Array<ArrayBuffer>,
): Promise<EncryptedBytes> {
  const iv = randomBytes(GCM_IV_LENGTH);
  const ciphertext = await subtle().encrypt(
    { name: 'AES-GCM', iv, ...(additionalData ? { additionalData } : {}) },
    key,
    plaintext,
  );
  return { iv, ciphertext };
}

export async function decryptBytes(
  key: CryptoKey,
  encrypted: EncryptedBytes,
  additionalData?: Uint8Array<ArrayBuffer>,
): Promise<ArrayBuffer> {
  return subtle().decrypt(
    { name: 'AES-GCM', iv: encrypted.iv, ...(additionalData ? { additionalData } : {}) },
    key,
    encrypted.ciphertext,
  );
}

/** Wraps (encrypts) a data key with a key-encryption key derived from a secret. */
export async function wrapDataKey(dataKey: CryptoKey, wrappingKey: CryptoKey): Promise<EncryptedBytes> {
  const iv = randomBytes(GCM_IV_LENGTH);
  const ciphertext = await subtle().wrapKey('raw', dataKey, wrappingKey, { name: 'AES-GCM', iv });
  return { iv, ciphertext };
}

/**
 * Unwraps a data key. Throws if the secret was wrong. The key is non-extractable by default;
 * `extractable` is only used transiently to re-wrap the key when PIN/password change.
 */
export async function unwrapDataKey(wrapped: EncryptedBytes, wrappingKey: CryptoKey, extractable = false): Promise<CryptoKey> {
  return subtle().unwrapKey(
    'raw',
    wrapped.ciphertext,
    wrappingKey,
    { name: 'AES-GCM', iv: wrapped.iv },
    { name: 'AES-GCM', length: AES_KEY_LENGTH },
    extractable,
    ['encrypt', 'decrypt'],
  );
}

/** SHA-256 digest, e.g. for backup integrity checks. */
export async function sha256(data: Uint8Array<ArrayBuffer> | ArrayBuffer): Promise<Uint8Array<ArrayBuffer>> {
  return new Uint8Array(await subtle().digest('SHA-256', data));
}
