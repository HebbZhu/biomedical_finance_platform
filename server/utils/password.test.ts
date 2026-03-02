import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "./password";

describe("password utils", () => {
  it("hashes password with scrypt format", () => {
    const hashed = hashPassword("MySecretPass123");
    expect(hashed.startsWith("scrypt$")).toBe(true);
    expect(hashed.split("$")).toHaveLength(3);
  });

  it("verifies generated hash correctly", () => {
    const raw = "AnotherSecretPass456";
    const hashed = hashPassword(raw);
    expect(verifyPassword(raw, hashed)).toBe(true);
    expect(verifyPassword("wrong-password", hashed)).toBe(false);
  });

  it("keeps compatibility with legacy plain text values", () => {
    expect(verifyPassword("plain-pass", "plain-pass")).toBe(true);
    expect(verifyPassword("plain-pass", "other")).toBe(false);
  });
});

