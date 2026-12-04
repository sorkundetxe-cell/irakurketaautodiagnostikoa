import { afterEach, describe, expect, it } from "vitest";
import { decryptPin, encryptPin, pinKeyConfigured } from "../src/lib/pinCrypto";

describe("PIN zifratua", () => {
  afterEach(() => { delete process.env.PIN_KEY; });
  it("gakorik gabe ez du ezer gordetzen", () => {
    delete process.env.PIN_KEY;
    expect(pinKeyConfigured()).toBe(false);
    expect(encryptPin("123456")).toBeNull();
  });
  it("zifratu eta deszifratu", () => {
    process.env.PIN_KEY = "proba-gakoa-luzea-1234567890";
    const e = encryptPin("046898")!;
    expect(e).not.toContain("046898");
    expect(decryptPin(e)).toBe("046898");
    expect(encryptPin("046898")).not.toBe(e); // IV ausazkoa
  });
  it("beste gako batekin ezin da irakurri", () => {
    process.env.PIN_KEY = "lehen-gakoa-1234567890";
    const e = encryptPin("111222");
    process.env.PIN_KEY = "bigarren-gakoa-1234567890";
    expect(decryptPin(e)).toBeNull();
  });
});
