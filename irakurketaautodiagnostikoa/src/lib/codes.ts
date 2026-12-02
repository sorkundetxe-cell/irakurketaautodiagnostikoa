import { createHash, randomBytes, randomInt } from "crypto";

// Nahasgarriak ez diren karaktereak (0/O, 1/I/L kenduta)
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

export function randomCode(len = 5): string {
  let out = "";
  for (let i = 0; i < len; i++) out += ALPHABET[randomInt(ALPHABET.length)];
  return out;
}

/** Ikasle-kode iraunkorra: <ikastetxe-kodea>-XXXXX. Ez du maila ez izenik. */
export function studentCode(schoolCode: string): string {
  return `${schoolCode.toUpperCase()}-${randomCode(5)}`;
}

/** PIN ahulak: digitu berdinak, segidak (gorantz/beherantz) eta ohikoak. */
export function isWeakPin(pin: string): boolean {
  if (!/^\d{6}$/.test(pin)) return true;
  if (/^(\d)\1+$/.test(pin)) return true;
  const digits = pin.split("").map(Number);
  const asc = digits.every((d, i) => i === 0 || d === (digits[i - 1] + 1) % 10);
  const desc = digits.every((d, i) => i === 0 || d === (digits[i - 1] + 9) % 10);
  if (asc || desc) return true;
  const common = ["121212", "112233", "123123", "000111", "101010", "696969", "131313"];
  return common.includes(pin);
}

export function generatePin(): string {
  for (;;) {
    const pin = String(randomInt(0, 1_000_000)).padStart(6, "0");
    if (!isWeakPin(pin)) return pin;
  }
}

export function randomToken(): string {
  return randomBytes(32).toString("base64url");
}

export function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}
