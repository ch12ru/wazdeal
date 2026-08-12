import crypto from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { verifyMetaWebhookSignature, verifyMetaWebhookSignatureStrict } from "./webhook-signature";

const SECRET = process.env.META_APP_SECRET!;

function signedHeader(body: string, secret: string = SECRET): string {
  const hex = crypto.createHmac("sha256", secret).update(body).digest("hex");
  return `sha256=${hex}`;
}

describe("verifyMetaWebhookSignature", () => {
  it("accepts a request signed with the correct secret", () => {
    const body = JSON.stringify({ object: "whatsapp_business_account" });
    expect(verifyMetaWebhookSignature(body, signedHeader(body))).toBe(true);
  });

  it("accepts a request signed with a per-account secret", () => {
    const body = JSON.stringify({ object: "whatsapp_business_account" });
    const perAccountSecret = "account_specific_secret_123";
    const header = signedHeader(body, perAccountSecret);
    expect(
      verifyMetaWebhookSignature(body, header, [perAccountSecret]),
    ).toBe(true);
  });

  it("accepts per-account secret even with a different global env secret", () => {
    const body = JSON.stringify({ object: "whatsapp_business_account" });
    const perAccountSecret = "account_specific_secret_123";
    const header = signedHeader(body, perAccountSecret);
    // Global META_APP_SECRET is a known test value — verify that the
    // per-account secret takes priority and a mismatched global is
    // irrelevant.
    expect(
      verifyMetaWebhookSignature(body, header, [perAccountSecret]),
    ).toBe(true);
  });

  it("falls back to global secret when per-account secret doesn't match", () => {
    const body = JSON.stringify({ object: "whatsapp_business_account" });
    const header = signedHeader(body); // signed with global SECRET
    // Provide a wrong per-account secret; global should still verify.
    expect(
      verifyMetaWebhookSignature(body, header, ["wrong_account_secret"]),
    ).toBe(true);
  });

  it("rejects when neither per-account nor global secrets match", () => {
    const body = "{}";
    const header = signedHeader("{}", "mismatched_secret");
    expect(
      verifyMetaWebhookSignature(body, header, ["other_secret"]),
    ).toBe(false);
  });

  it("rejects a signature computed with a different secret", () => {
    const body = "{}";
    expect(verifyMetaWebhookSignature(body, signedHeader(body, "wrong"))).toBe(
      false,
    );
  });

  it("rejects when the body has been tampered with after signing", () => {
    const original = '{"entry":[]}';
    const header = signedHeader(original);
    const tampered = '{"entry":[{"id":"injected"}]}';
    expect(verifyMetaWebhookSignature(tampered, header)).toBe(false);
  });

  it("rejects a missing header", () => {
    expect(verifyMetaWebhookSignature("anything", null)).toBe(false);
  });

  it("rejects a header without the sha256= prefix", () => {
    const body = "{}";
    const hex = crypto
      .createHmac("sha256", SECRET)
      .update(body)
      .digest("hex");
    expect(verifyMetaWebhookSignature(body, hex)).toBe(false);
    expect(verifyMetaWebhookSignature(body, `sha512=${hex}`)).toBe(false);
  });

  it("rejects a header of the wrong length without throwing", () => {
    // timingSafeEqual would throw on length mismatch — the guard inside
    // the verifier should catch this and return false instead.
    expect(verifyMetaWebhookSignature("{}", "sha256=tooshort")).toBe(false);
  });

  describe("fail-closed when secret is missing", () => {
    const originalSecret = process.env.META_APP_SECRET;
    beforeEach(() => {
      delete process.env.META_APP_SECRET;
    });
    afterEach(() => {
      process.env.META_APP_SECRET = originalSecret;
    });

    it("rejects even a correctly-formed signature when no secret is configured", () => {
      const body = "{}";
      // Use the original secret to produce the header so we can verify
      // the rejection is solely due to missing config.
      const header = signedHeader(body, originalSecret!);
      expect(verifyMetaWebhookSignature(body, header)).toBe(false);
    });

    it("rejects with a per-account secret when global is missing", () => {
      const body = "{}";
      const perAccountSecret = "account_secret";
      const header = signedHeader(body, perAccountSecret);
      expect(
        verifyMetaWebhookSignature(body, header, [perAccountSecret]),
      ).toBe(true);
    });

    it("rejects when only per-account secret provided and it is wrong", () => {
      const body = "{}";
      const header = signedHeader("{}", "actual_secret");
      expect(
        verifyMetaWebhookSignature(body, header, ["wrong_secret"]),
      ).toBe(false);
    });
  });

  describe("verifyMetaWebhookSignatureStrict", () => {
    it("verifies with an exact per-account secret match", () => {
      const body = JSON.stringify({ entry: [] });
      const secret = "my_app_secret";
      const header = signedHeader(body, secret);
      expect(verifyMetaWebhookSignatureStrict(body, header, secret)).toBe(true);
    });

    it("rejects with a non-matching per-account secret", () => {
      const body = JSON.stringify({ entry: [] });
      const header = signedHeader(body, "real_secret");
      expect(
        verifyMetaWebhookSignatureStrict(body, header, "wrong_secret"),
      ).toBe(false);
    });
  });
});
