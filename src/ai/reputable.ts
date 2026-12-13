/** Registrable domains (and their subdomains) accepted as reputable sources. */
export const REPUTABLE_DOMAINS: string[] = [
  "wikipedia.org",
  "britannica.com",
  "nature.com",
  "science.org",
  "si.edu",
  "nasa.gov",
  "bbc.com",
  "bbc.co.uk",
  "nationalgeographic.com",
  "smithsonianmag.com",
  "scientificamerican.com",
  "nih.gov",
  "who.int",
  // TLD-suffix rules
  "edu",
  "gov",
  "ac.uk",
];

/** True only for https URLs whose host is, or is a subdomain of, an allowlisted domain. */
export function isReputable(url: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  if (parsed.protocol !== "https:") return false;
  const host = parsed.hostname.toLowerCase().replace(/\.$/, "");
  if (!host) return false;
  return REPUTABLE_DOMAINS.some((d) => host === d || host.endsWith("." + d));
}
