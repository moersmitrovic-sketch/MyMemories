/**
 * Payload codec: every piece of sensitive user content is stored inside an
 * "encoded payload". Until encryption is activated (phase 6) payloads are stored
 * as `{ enc: 'none' }`. Once a data key is unlocked, new payloads are written as
 * AES-GCM ciphertext and existing ones are migrated. Records therefore never need
 * a schema change when encryption is switched on.
 *
 * The additional authenticated data (AAD) binds each ciphertext to its table and
 * record id, so ciphertexts cannot be swapped between records unnoticed.
 */
import { decryptBytes, encryptBytes } from './crypto';
import { utf8Decode, utf8Encode } from './encoding';

export type EncodedPayload<T = unknown> =
  | { enc: 'none'; data: T }
  | { enc: 'aes-gcm'; v: 1; iv: Uint8Array<ArrayBuffer>; ct: ArrayBuffer };

export type EncodedBinary =
  | { enc: 'none'; data: ArrayBuffer }
  | { enc: 'aes-gcm'; v: 1; iv: Uint8Array<ArrayBuffer>; ct: ArrayBuffer };

export class LockedError extends Error {
  constructor() {
    super('Die Daten sind gesperrt. Bitte entsperre die App.');
    this.name = 'LockedError';
  }
}

export class PayloadCodec {
  constructor(private readonly key: CryptoKey | null = null) {}

  get encrypting(): boolean {
    return this.key !== null;
  }

  async encode<T>(value: T, aad: string): Promise<EncodedPayload<T>> {
    if (!this.key) return { enc: 'none', data: structuredClone(value) };
    const { iv, ciphertext } = await encryptBytes(this.key, utf8Encode(JSON.stringify(value)), utf8Encode(aad));
    return { enc: 'aes-gcm', v: 1, iv, ct: ciphertext };
  }

  async decode<T>(payload: EncodedPayload<T>, aad: string): Promise<T> {
    if (payload.enc === 'none') return payload.data;
    if (!this.key) throw new LockedError();
    const plain = await decryptBytes(this.key, { iv: payload.iv, ciphertext: payload.ct }, utf8Encode(aad));
    return JSON.parse(utf8Decode(plain)) as T;
  }

  async encodeBinary(data: ArrayBuffer, aad: string): Promise<EncodedBinary> {
    if (!this.key) return { enc: 'none', data };
    const { iv, ciphertext } = await encryptBytes(this.key, data, utf8Encode(aad));
    return { enc: 'aes-gcm', v: 1, iv, ct: ciphertext };
  }

  async decodeBinary(payload: EncodedBinary, aad: string): Promise<ArrayBuffer> {
    if (payload.enc === 'none') return payload.data;
    if (!this.key) throw new LockedError();
    return decryptBytes(this.key, { iv: payload.iv, ciphertext: payload.ct }, utf8Encode(aad));
  }
}

let activeCodec = new PayloadCodec();

/** Returns the codec used by all repositories. */
export function getCodec(): PayloadCodec {
  return activeCodec;
}

/** Activates encryption with an unlocked data key (phase 6) or resets to plain mode. */
export function setCodecKey(key: CryptoKey | null): void {
  activeCodec = new PayloadCodec(key);
}

export function aadFor(table: string, id: string): string {
  return `mymemories:${table}:${id}`;
}
