import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const SCRYPT_KEYLEN = 64;
const PASSWORD_HASH_PREFIX = "scrypt";

export const hashPassword = (rawPassword: string): string => {
  const salt = randomBytes(16);
  const hash = scryptSync(rawPassword, salt, SCRYPT_KEYLEN);
  return `${PASSWORD_HASH_PREFIX}$${salt.toString("hex")}$${hash.toString("hex")}`;
};

export const verifyPassword = (
  rawPassword: string,
  storedPassword: string,
): boolean => {
  const [algo, saltHex, hashHex] = storedPassword.split("$");
  if (algo !== PASSWORD_HASH_PREFIX || !saltHex || !hashHex) {
    return storedPassword === rawPassword;
  }

  const expected = Buffer.from(hashHex, "hex");
  const actual = scryptSync(rawPassword, Buffer.from(saltHex, "hex"), expected.length);
  if (expected.length !== actual.length) {
    return false;
  }
  return timingSafeEqual(expected, actual);
};

