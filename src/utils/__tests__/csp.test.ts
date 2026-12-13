import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cspFromNginx, directiveSources, inlineScriptSource } from "../csp";

const NGINX_CONF = readFileSync(new URL("../../../nginx.conf", import.meta.url), "utf8");
const THEME_SCRIPT = readFileSync(new URL("../../scripts/theme.js", import.meta.url), "utf8");

describe("cspFromNginx", () => {
  it("extracts the header value", () => {
    const conf = `add_header X-Other "1";\n    add_header Content-Security-Policy "default-src 'self'" always;`;
    expect(cspFromNginx(conf)).toBe("default-src 'self'");
  });

  it("fails loudly when there is no policy", () => {
    // A silent empty policy would let the e2e suite run with no CSP at all.
    expect(() => cspFromNginx('add_header X-Frame-Options "DENY";')).toThrow(/Content-Security/);
  });
});

describe("directiveSources", () => {
  const policy = "default-src 'self'; script-src 'sha256-abc' ; img-src 'self' data:";

  it("lists one directive's sources", () => {
    expect(directiveSources(policy, "script-src")).toEqual(["'sha256-abc'"]);
    expect(directiveSources(policy, "img-src")).toEqual(["'self'", "data:"]);
  });

  it("returns nothing for an absent directive", () => {
    expect(directiveSources(policy, "style-src")).toEqual([]);
  });
});

describe("inlineScriptSource", () => {
  it("matches the browser's hash of a known string", () => {
    // `printf 'alert(1)' | openssl dgst -sha256 -binary | base64`
    expect(inlineScriptSource("alert(1)")).toBe(
      "'sha256-bhHHL3z2vDgxUt0W3dWQOrprscmda2Y5pLsLg4GF+pI='",
    );
  });

  it("changes with a single byte of whitespace", () => {
    expect(inlineScriptSource("alert(1)\n")).not.toBe(inlineScriptSource("alert(1)"));
  });
});

describe("nginx.conf", () => {
  const scriptSrc = directiveSources(cspFromNginx(NGINX_CONF), "script-src");

  it("allows the theme script by its current hash", () => {
    const expected = inlineScriptSource(THEME_SCRIPT);
    // On failure, the message is the value to paste into nginx.conf.
    expect(scriptSrc, `set script-src in nginx.conf to ${expected}`).toEqual([expected]);
  });

  it("allows no other script", () => {
    // The theme script is the site's one exception to shipping no JavaScript.
    // Any broader source would let an injected script run.
    expect(scriptSrc).toHaveLength(1);
    expect(scriptSrc[0]).toMatch(/^'sha256-/);
  });
});
