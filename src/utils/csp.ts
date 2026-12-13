/**
 * Reading the Content Security Policy out of nginx.conf, and hashing inline
 * scripts the way a browser does.
 *
 * nginx.conf is the single source of the policy. The e2e static server sends
 * the header this extracts, so the suite runs under exactly what production
 * sends, and the unit tests use it to prove the theme script's hash is the one
 * nginx allows. Never imported by the site itself.
 */
import { createHash } from "node:crypto";

const CSP_DIRECTIVE = /add_header\s+Content-Security-Policy\s+"([^"]+)"/;

/** The policy nginx sends, from the text of nginx.conf. */
export function cspFromNginx(conf: string): string {
  const match = CSP_DIRECTIVE.exec(conf);
  const policy = match?.[1];

  if (policy === undefined) {
    throw new Error('nginx.conf has no `add_header Content-Security-Policy "..."` directive');
  }

  return policy;
}

/** The sources listed for one directive, e.g. `script-src`. Empty if absent. */
export function directiveSources(policy: string, directive: string): string[] {
  for (const part of policy.split(";")) {
    const [name, ...sources] = part.trim().split(/\s+/);
    if (name === directive) {
      return sources;
    }
  }

  return [];
}

/**
 * The CSP source expression allowing an inline script with this exact text.
 * Browsers hash the element's text content as UTF-8, byte for byte, so any
 * whitespace change produces a different value.
 */
export function inlineScriptSource(text: string): string {
  return `'sha256-${createHash("sha256").update(text, "utf8").digest("base64")}'`;
}
