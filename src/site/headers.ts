/** Written to _headers for Cloudflare and used by the local preview, so both behave the same. */
export const HEADERS: Record<string, Record<string, string>> = {
  '/*': {
    'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    'Cross-Origin-Opener-Policy': 'same-origin',
  },
  // File names in /assets hold a hash of the content.
  '/assets/*': { 'Cache-Control': 'public, max-age=31536000, immutable' },
  '/icons/*': { 'Cache-Control': 'public, max-age=31536000, immutable' },
  '/data/*': { 'Access-Control-Allow-Origin': '*' },
  '/llms.txt': { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'text/plain; charset=utf-8' },
};
