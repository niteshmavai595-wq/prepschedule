// Web Crypto API (AES-GCM 256-bit & Salted SHA-256) security utilities

const DEVICE_CIPHER_KEY_STORAGE = 'cadence-device-cipher-v1';
const VAULT_PIN_STORAGE_KEY = 'cadence-vault-pin-v1';

export interface HashedPinRecord {
  saltHex: string;
  hashHex: string;
  updatedAt: string;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function sha256Hex(input: string): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error('Web Crypto API is unavailable in this browser.');
  }
  const encoded = new TextEncoder().encode(input);
  const digest = await subtle.digest('SHA-256', encoded);
  return bytesToHex(new Uint8Array(digest));
}

// --- Salted SHA-256 PIN Hashing (4-digit Study Vault PIN & Admin PIN) ---
export async function hashPinSha256(
  pin: string,
  saltHexOverride?: string,
): Promise<HashedPinRecord> {
  const cleanPin = pin.trim();
  const saltBytes = new Uint8Array(16);
  if (!saltHexOverride) {
    globalThis.crypto.getRandomValues(saltBytes);
  }
  const saltHex = saltHexOverride || bytesToHex(saltBytes);
  const hashHex = await sha256Hex(`${saltHex}:cadence-pin-v1:${cleanPin}`);
  return {
    saltHex,
    hashHex,
    updatedAt: new Date().toISOString(),
  };
}

export async function verifyPinSha256(
  pin: string,
  record: Pick<HashedPinRecord, 'saltHex' | 'hashHex'>,
): Promise<boolean> {
  if (!record.saltHex || !record.hashHex) return false;
  const candidate = await sha256Hex(`${record.saltHex}:cadence-pin-v1:${pin.trim()}`);
  return constantTimeEqual(candidate, record.hashHex);
}

export function loadStoredVaultPinRecord(): HashedPinRecord | null {
  try {
    const raw = localStorage.getItem(VAULT_PIN_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<HashedPinRecord>;
    if (
      parsed &&
      typeof parsed.saltHex === 'string' &&
      typeof parsed.hashHex === 'string' &&
      /^[0-9a-f]{16,64}$/i.test(parsed.saltHex) &&
      /^[0-9a-f]{64}$/i.test(parsed.hashHex)
    ) {
      return {
        saltHex: parsed.saltHex,
        hashHex: parsed.hashHex,
        updatedAt:
          typeof parsed.updatedAt === 'string'
            ? parsed.updatedAt
            : new Date().toISOString(),
      };
    }
  } catch {
    // ignore malformed entry
  }
  return null;
}

export function saveStoredVaultPinRecord(record: HashedPinRecord | null): void {
  try {
    if (!record) {
      localStorage.removeItem(VAULT_PIN_STORAGE_KEY);
      return;
    }
    localStorage.setItem(VAULT_PIN_STORAGE_KEY, JSON.stringify(record));
  } catch {
    // ignore storage quota errors
  }
}

// --- AES-GCM 256-bit Encryption for Sensitive Local Payloads & Backup Metadata ---
async function getOrCreateDeviceAesKey(): Promise<CryptoKey | null> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) return null;

  try {
    const existing = localStorage.getItem(DEVICE_CIPHER_KEY_STORAGE);
    if (existing) {
      const jwk = JSON.parse(existing) as JsonWebKey;
      return await subtle.importKey(
        'jwk',
        jwk,
        { name: 'AES-GCM', length: 256 },
        false,
        ['encrypt', 'decrypt'],
      );
    }

    const generated = await subtle.generateKey(
      { name: 'AES-GCM', length: 256 },
      true,
      ['encrypt', 'decrypt'],
    );
    const exported = await subtle.exportKey('jwk', generated);
    localStorage.setItem(DEVICE_CIPHER_KEY_STORAGE, JSON.stringify(exported));
    return generated;
  } catch {
    return null;
  }
}

interface AesGcmEnvelope {
  v: 1;
  alg: 'AES-GCM';
  iv: string;
  ct: string;
}

function isAesGcmEnvelope(val: unknown): val is AesGcmEnvelope {
  if (!val || typeof val !== 'object' || Array.isArray(val)) return false;
  const o = val as Record<string, unknown>;
  return (
    o.v === 1 &&
    o.alg === 'AES-GCM' &&
    typeof o.iv === 'string' &&
    typeof o.ct === 'string'
  );
}

export async function encryptAesGcmString(
  plaintext: string,
  customKeyMaterial?: string,
): Promise<string | null> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) return null;

  let key: CryptoKey | null = null;
  if (customKeyMaterial) {
    const digest = await subtle.digest(
      'SHA-256',
      new TextEncoder().encode(`cadence-aes-v1:${customKeyMaterial}`),
    );
    key = await subtle.importKey('raw', digest, { name: 'AES-GCM' }, false, ['encrypt']);
  } else {
    key = await getOrCreateDeviceAesKey();
  }
  if (!key) return null;

  const iv = new Uint8Array(12);
  globalThis.crypto.getRandomValues(iv);
  const encoded = new TextEncoder().encode(plaintext);
  const cipherBuf = await subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded);

  const envelope: AesGcmEnvelope = {
    v: 1,
    alg: 'AES-GCM',
    iv: bytesToBase64(iv),
    ct: bytesToBase64(new Uint8Array(cipherBuf)),
  };
  return JSON.stringify(envelope);
}

export async function decryptAesGcmString(
  serializedEnvelope: string,
  customKeyMaterial?: string,
): Promise<string | null> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) return null;

  try {
    const parsed: unknown = JSON.parse(serializedEnvelope);
    if (!isAesGcmEnvelope(parsed)) return null;

    let key: CryptoKey | null = null;
    if (customKeyMaterial) {
      const digest = await subtle.digest(
        'SHA-256',
        new TextEncoder().encode(`cadence-aes-v1:${customKeyMaterial}`),
      );
      key = await subtle.importKey('raw', digest, { name: 'AES-GCM' }, false, ['decrypt']);
    } else {
      key = await getOrCreateDeviceAesKey();
    }
    if (!key) return null;

    const iv = new Uint8Array(base64ToBytes(parsed.iv));
    const ct = new Uint8Array(base64ToBytes(parsed.ct));
    const plainBuf = await subtle.decrypt({ name: 'AES-GCM', iv }, key, ct);
    return new TextDecoder().decode(plainBuf);
  } catch {
    return null;
  }
}

export async function saveEncryptedLocalJson(
  storageKey: string,
  value: unknown,
): Promise<void> {
  try {
    const rawJson = JSON.stringify(value);
    const encrypted = await encryptAesGcmString(rawJson);
    if (encrypted) {
      localStorage.setItem(storageKey, encrypted);
    } else {
      localStorage.setItem(storageKey, rawJson);
    }
  } catch {
    // ignore storage errors
  }
}

export async function loadEncryptedLocalJson<T>(storageKey: string): Promise<T | null> {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (isAesGcmEnvelope(parsed)) {
      const decrypted = await decryptAesGcmString(raw);
      if (!decrypted) return null;
      return JSON.parse(decrypted) as T;
    }
    // Transparent migration support for older plain localStorage entries
    return parsed as T;
  } catch {
    return null;
  }
}

export async function buildSealedBackupMetadata(
  payloadWithoutMeta: Record<string, unknown>,
  accountInfo: Record<string, unknown> | string,
): Promise<{
  algorithm: 'AES-GCM+SHA-256';
  integritySha256: string;
  sealedAccountCipher: string | null;
}> {
  const canonicalJson = JSON.stringify(payloadWithoutMeta);
  const integritySha256 = await sha256Hex(canonicalJson);
  const sealedAccountCipher = await encryptAesGcmString(
    JSON.stringify({
      account: accountInfo,
      sealedAt: new Date().toISOString(),
    }),
    'cadence-backup-meta-seal',
  );
  return {
    algorithm: 'AES-GCM+SHA-256',
    integritySha256,
    sealedAccountCipher,
  };
}

export async function verifyBackupMetadataIntegrity(
  parsed: Record<string, unknown>,
): Promise<{ valid: boolean; hasMeta: boolean }> {
  const meta = parsed.securityMeta;
  if (!meta || typeof meta !== 'object' || Array.isArray(meta)) {
    return { valid: true, hasMeta: false };
  }
  const metaObj = meta as Record<string, unknown>;
  if (typeof metaObj.integritySha256 !== 'string') {
    return { valid: true, hasMeta: false };
  }
  const clone = { ...parsed };
  delete clone.securityMeta;
  try {
    const computed = await sha256Hex(JSON.stringify(clone));
    return {
      valid: constantTimeEqual(computed, metaObj.integritySha256),
      hasMeta: true,
    };
  } catch {
    return { valid: false, hasMeta: true };
  }
}

export function isTrustedRuntimeHost(): boolean {
  if (typeof window === 'undefined') return true;
  const host = window.location.hostname.toLowerCase();
  return (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host.endsWith('.run.app') ||
    host.endsWith('.web.app') ||
    host.endsWith('.firebaseapp.com') ||
    host.endsWith('.googleusercontent.com')
  );
}
