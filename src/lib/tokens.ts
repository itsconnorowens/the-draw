import { createHash, randomBytes, randomInt } from "node:crypto";

/** A private link's secret: 32 random bytes, base64url. Only its hash is stored. */
export function newToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** A row id. Not secret; never the only thing standing between a stranger and a page. */
export function newId(): string {
  return randomBytes(12).toString("base64url");
}

const CODE_ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";

/** The join link's code: shared in the group chat, so short and easy to read, not secret. */
export function newJoinCode(): string {
  let code = "";
  for (let i = 0; i < 10; i++) code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  return code;
}
