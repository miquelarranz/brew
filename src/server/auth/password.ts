import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

const N = 16384;
const R = 8;
const P = 1;
const KEY_LENGTH = 64;

function derive(password: string, salt: Buffer, n: number, r: number, p: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, KEY_LENGTH, { N: n, r, p }, (err, key) =>
      err ? reject(err) : resolve(key),
    );
  });
}

/** `scrypt:N:r:p:salt:hash` (salt and hash base64url). Safe to keep in an env file. */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await derive(password, salt, N, R, P);
  return `scrypt:${N}:${R}:${P}:${salt.toString("base64url")}:${key.toString("base64url")}`;
}

/** Constant-time check; a malformed stored hash is simply a mismatch. */
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [tag, n, r, p, salt, hash, ...rest] = stored.split(":");
  if (tag !== "scrypt" || !n || !r || !p || !salt || !hash || rest.length > 0) return false;
  const params = [n, r, p].map(Number);
  if (params.some((v) => !Number.isInteger(v) || v <= 0)) return false;
  const expected = Buffer.from(hash, "base64url");
  if (expected.length !== KEY_LENGTH) return false;
  try {
    const key = await derive(
      password,
      Buffer.from(salt, "base64url"),
      params[0] as number,
      params[1] as number,
      params[2] as number,
    );
    return timingSafeEqual(key, expected);
  } catch {
    return false;
  }
}
