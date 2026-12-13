import { describe, it, expect } from "vitest";
import { isReputable, REPUTABLE_DOMAINS } from "./reputable";

describe("isReputable", () => {
  it("accepts allowlisted domains and subdomains over https", () => {
    expect(isReputable("https://en.wikipedia.org/wiki/X")).toBe(true);
    expect(isReputable("https://wikipedia.org/")).toBe(true);
    expect(isReputable("https://www.nasa.gov/x")).toBe(true);
  });
  it("accepts .edu, .gov and .ac.uk hosts", () => {
    expect(isReputable("https://cs.stanford.edu/a")).toBe(true);
    expect(isReputable("https://www.cdc.gov/a")).toBe(true);
    expect(isReputable("https://www.ox.ac.uk/a")).toBe(true);
  });
  it("rejects unknown domains", () => {
    expect(isReputable("https://random-blog.example.com/x")).toBe(false);
  });
  it("rejects non-https", () => {
    expect(isReputable("http://en.wikipedia.org/wiki/X")).toBe(false);
    expect(isReputable("ftp://en.wikipedia.org/x")).toBe(false);
  });
  it("rejects malformed URLs", () => {
    expect(isReputable("not a url")).toBe(false);
    expect(isReputable("")).toBe(false);
  });
  it("rejects lookalike domains", () => {
    expect(isReputable("https://notwikipedia.org/x")).toBe(false);
    expect(isReputable("https://wikipedia.org.evil.com/x")).toBe(false);
    expect(isReputable("https://evil.com/wikipedia.org")).toBe(false);
    expect(isReputable("https://edu.evil.com/")).toBe(false);
    expect(isReputable("https://fakeedu/")).toBe(false);
    expect(isReputable("https://user@evil.com@wikipedia.org.evil.com/")).toBe(false);
  });
  it("exposes the allowlist", () => {
    expect(REPUTABLE_DOMAINS).toContain("wikipedia.org");
  });
});
