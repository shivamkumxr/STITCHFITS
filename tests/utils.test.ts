import { describe, it, expect } from "vitest";
import {
  formatPrice,
  calculateDiscount,
  getSafeExternalUrl,
  getSafeRedirectUrl,
} from "@/lib/utils";

describe("utils", () => {
  it("formats paise into INR currency without decimals", () => {
    expect(formatPrice(249000)).toBe("₹2,490");
    expect(formatPrice(99000)).toBe("₹990");
  });

  it("calculates percentage discount accurately", () => {
    expect(calculateDiscount(249000, 329000)).toBe(24);
    expect(calculateDiscount(249000, 249000)).toBeNull();
    expect(calculateDiscount(249000, null)).toBeNull();
  });

  it("allows only http/https external URLs", () => {
    expect(getSafeExternalUrl("https://www.ajio.com/test")).toBe("https://www.ajio.com/test");
    expect(getSafeExternalUrl("javascript:alert(1)")).toBeNull();
    expect(getSafeExternalUrl("data:text/html,<script>alert(1)</script>")).toBeNull();
    expect(getSafeExternalUrl("")).toBeNull();
  });

  it("prevents open-redirect attacks in getSafeRedirectUrl", () => {
    expect(getSafeRedirectUrl("/account")).toBe("/account");
    expect(getSafeRedirectUrl("/search?gender=Men")).toBe("/search?gender=Men");
    expect(getSafeRedirectUrl("https://evil.example/phish")).toBe("/");
    expect(getSafeRedirectUrl("//evil.example/phish")).toBe("/");
    expect(getSafeRedirectUrl("/\\evil.example")).toBe("/");
  });
});
