import CryptoJS from "crypto-js";
import { describe, expect, it } from "vitest";

import { buildVhostUrlWithPassword } from "../schema";

const key = CryptoJS.enc.Utf8.parse(
  CryptoJS.MD5("ZStack open source").toString(),
);

describe("vhost password transport", () => {
  it.each([
    ["plain", "fixture"],
    ["prefix", "crypt_key_for_v1::fixture"],
    ["repeated prefix", "crypt_key_for_v1::crypt_key_for_v1::fixture"],
    ["URL characters", "fixture+ %2B%252B:@/中文"],
  ])("frames the complete raw input for BFF decryption: %s", (_label, value) => {
    const url = new URL(
      buildVhostUrlWithPassword("http://fixture:*****@example.invalid:443/pool", value),
    );
    const plaintext = CryptoJS.AES.decrypt(decodeURIComponent(url.password), key, {
      mode: CryptoJS.mode.ECB,
      padding: CryptoJS.pad.Pkcs7,
    }).toString(CryptoJS.enc.Utf8);

    expect(plaintext).toBe(`crypt_key_for_v1::${value}`);
    expect(url.username).toBe("fixture");
    expect(url.pathname).toBe("/pool");
  });

  it("rejects missing URLs and missing usernames", () => {
    expect(() => buildVhostUrlWithPassword("", "fixture")).toThrow(
      "Vhost storage URL is required.",
    );
    expect(() => buildVhostUrlWithPassword("http://example.invalid/pool", "fixture")).toThrow(
      "Vhost storage URL must include username.",
    );
  });
});
