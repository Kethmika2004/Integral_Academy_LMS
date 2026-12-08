import { randomBytes, createHash, scrypt as derive, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { TOTP, Secret } from "otpauth";
const scrypt = promisify(derive);
export const random = () => randomBytes(32).toString("hex");
export const digest = (s) => createHash("sha256").update(s).digest("hex");
export async function passwordHash(password, salt = randomBytes(16).toString("hex")) {
  const key = await scrypt(password, salt, 64, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
  return salt + ":" + key.toString("hex");
}
export async function matches(password, encoded) {
  const [salt] = encoded.split(":");
  return timingSafeEqual(Buffer.from(await passwordHash(password, salt)), Buffer.from(encoded));
}
export const newSecret = () => new Secret({ size: 20 }).base32;
export const authenticator = (secret, label) =>
  new TOTP({ issuer: "Integral Academy", label, secret, period: 30, digits: 6, algorithm: "SHA1" });
