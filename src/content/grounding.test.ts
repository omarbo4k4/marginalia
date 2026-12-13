import { describe, expect, test } from "vitest";
import { shape } from "./length";
import { isGrounded } from "./grounding";

const e =
  "The blue whale is the largest animal known to exist. It can reach thirty metres in length. Its heart alone is enormous.";

describe("isGrounded", () => {
  test("a shaped prefix of the source is grounded", () => {
    expect(isGrounded(shape(e, "short"), e)).toBe(true);
  });

  test("text with an added, unsupported clause is not grounded", () => {
    const altered = "The blue whale is the largest animal known to exist and also breathes fire.";
    expect(isGrounded(altered, e)).toBe(false);
  });

  test("whitespace and ellipsis differences are normalized", () => {
    const shown = "The blue whale is the largest animal known to exist.";
    const spaced = "The  blue   whale is the largest animal … known to exist.";
    expect(isGrounded(shown, spaced + " It can reach thirty metres.")).toBe(true);
  });

  test("a quote in NFD form grounds against NFC page text", () => {
    const nfc = "café société".normalize("NFC");
    const nfd = "café société".normalize("NFD");
    // NFD and NFC are different byte sequences; grounding must still hold.
    expect(nfd).not.toBe(nfc);
    expect(isGrounded(nfd, nfc)).toBe(true);
  });
});
