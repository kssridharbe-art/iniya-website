import { randomBytes, scryptSync, timingSafeEqual } from "crypto";

const KEYLEN = 64;
const PREFIX = "scrypt";

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, KEYLEN).toString("hex");
  return `${PREFIX}$${salt}$${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  if (!stored || !stored.startsWith(`${PREFIX}$`)) return false;
  const parts = stored.split("$");
  if (parts.length !== 3) return false;
  const [, salt, expected] = parts;
  try {
    const derived = scryptSync(password, salt, KEYLEN);
    const expectedBuf = Buffer.from(expected, "hex");
    if (expectedBuf.length !== derived.length) return false;
    return timingSafeEqual(derived, expectedBuf);
  } catch {
    return false;
  }
}

export function looksHashed(value: string): boolean {
  return value.startsWith(`${PREFIX}$`);
}
