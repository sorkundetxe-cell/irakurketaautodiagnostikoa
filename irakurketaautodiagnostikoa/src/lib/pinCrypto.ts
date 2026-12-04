import crypto from "node:crypto";

/**
 * Ikasleen PINak zifratuta gordetzeko (AES-256-GCM), zuzendaritzak txartelak berriz inprimatu ahal izateko.
 * Gakoa PIN_KEY ingurune-aldagaian dago (datu-basetik kanpo): datu-basea bakarrik filtratuz gero, PINak ez dira irakurgarriak.
 * PIN_KEY ez badago, PINak ez dira gordetzen (hash-a bakarrik, lehen bezala).
 */
function key(): Buffer | null {
  const raw = process.env.PIN_KEY?.trim();
  if (!raw || raw.length < 16) return null;
  return crypto.createHash("sha256").update(raw).digest();
}

export function pinKeyConfigured(): boolean {
  return key() !== null;
}

export function encryptPin(pin: string): string | null {
  const k = key();
  if (!k) return null;
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", k, iv);
  const enc = Buffer.concat([c.update(pin, "utf8"), c.final()]);
  return ["v1", iv.toString("base64url"), c.getAuthTag().toString("base64url"), enc.toString("base64url")].join(".");
}

export function decryptPin(value: string | null | undefined): string | null {
  const k = key();
  if (!k || !value) return null;
  try {
    const [v, iv, tag, data] = value.split(".");
    if (v !== "v1") return null;
    const d = crypto.createDecipheriv("aes-256-gcm", k, Buffer.from(iv, "base64url"));
    d.setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([d.update(Buffer.from(data, "base64url")), d.final()]).toString("utf8");
  } catch {
    return null;
  }
}
