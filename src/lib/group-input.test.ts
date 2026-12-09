import { describe, expect, it } from "vitest";
import {
  cleanName,
  generateInviteCode,
  isUuid,
  isValidInviteCode,
  normalizeInviteCode,
  INVITE_CODE_LENGTH,
} from "./group-input";

describe("generateInviteCode", () => {
  it("génère des codes valides, sans caractère ambigu", () => {
    for (let i = 0; i < 500; i++) {
      const code = generateInviteCode();
      expect(code).toHaveLength(INVITE_CODE_LENGTH);
      expect(isValidInviteCode(code)).toBe(true);
      expect(code).not.toMatch(/[IO01]/);
    }
  });

  it("n'est pas constant", () => {
    const codes = new Set(Array.from({ length: 50 }, generateInviteCode));
    expect(codes.size).toBeGreaterThan(40);
  });
});

describe("normalizeInviteCode", () => {
  it("ignore la casse, les espaces et les tirets", () => {
    expect(normalizeInviteCode(" abc-d3f ")).toBe("ABCD3F");
  });
});

describe("isValidInviteCode", () => {
  it("rejette les codes mal formés", () => {
    expect(isValidInviteCode("ABC")).toBe(false);
    expect(isValidInviteCode("ABCDE0")).toBe(false);
    expect(isValidInviteCode("ABCDEFG")).toBe(false);
    expect(isValidInviteCode("ABCD3F")).toBe(true);
  });
});

describe("cleanName", () => {
  it("normalise les espaces", () => {
    expect(cleanName("  Léa   Martin ")).toBe("Léa Martin");
  });
  it("rejette vide ou trop long", () => {
    expect(cleanName("   ")).toBeNull();
    expect(cleanName("x".repeat(31))).toBeNull();
    expect(cleanName("x".repeat(30))).not.toBeNull();
    expect(cleanName("x".repeat(41), 40)).toBeNull();
  });
});

describe("isUuid", () => {
  it("reconnaît les UUID", () => {
    expect(isUuid("3f2b8c1e-5a4d-4e6f-9b0a-1c2d3e4f5a6b")).toBe(true);
    expect(isUuid("pas-un-uuid")).toBe(false);
  });
});
