import { hash, verify } from "@node-rs/argon2";

// @node-rs/argon2 defaults to Argon2id.
const settings = { memoryCost: 19_456, timeCost: 2, parallelism: 1 };

export function passwordFits(password: string) {
  return Buffer.byteLength(password, "utf8") <= 1024;
}

export function validNewPassword(password: string) {
  return passwordFits(password) && Array.from(password).length >= 12;
}

export function hashPassword(password: string) {
  return hash(password, settings);
}

// Same Argon2id cost for unknown addresses and wrong passwords.
const dummyHash = "$argon2id$v=19$m=19456,t=2,p=1$c2VjcmV0LXNhbnRhLWR1bW15$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";

export function verifyPassword(password: string, stored: string | undefined) {
  if (!passwordFits(password)) return Promise.resolve(false);
  return verify(stored ?? dummyHash, password);
}
