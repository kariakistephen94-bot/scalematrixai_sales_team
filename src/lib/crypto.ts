import "server-only"
import { createCipheriv, randomBytes } from "node:crypto"

/** AES-256-GCM with TEAM_TOKEN_KEY (base64, 32 bytes). The engine decrypts with the same key (app/team.py). */
export function encryptToken(plain: string): string {
  const key = Buffer.from(process.env.TEAM_TOKEN_KEY || "", "base64")
  if (key.length !== 32) throw new Error("TEAM_TOKEN_KEY must be 32 random bytes, base64 encoded")
  const iv = randomBytes(12)
  const c = createCipheriv("aes-256-gcm", key, iv)
  const body = Buffer.concat([c.update(plain, "utf8"), c.final()])
  return "v1:" + Buffer.concat([iv, body, c.getAuthTag()]).toString("base64")
}
