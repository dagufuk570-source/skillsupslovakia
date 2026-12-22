// Cloudflare Turnstile. Active only when both keys are set in .env; without them the
// forms work as before and the content filter in spam.js is the only protection.
export const turnstileSiteKey = process.env.TURNSTILE_SITE_KEY || '';
const secret = process.env.TURNSTILE_SECRET_KEY || '';

export async function verifyTurnstile(token, ip) {
  if (!turnstileSiteKey || !secret) return true;
  if (!token) return false;
  try {
    const body = new URLSearchParams({ secret, response: String(token) });
    if (ip) body.set('remoteip', ip);
    const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body, signal: AbortSignal.timeout(8000) });
    const data = await r.json();
    return data.success === true;
  } catch (e) {
    // Cloudflare unreachable: let the message through rather than lose a real inquiry.
    console.error('[turnstile] verification unavailable:', e.message);
    return true;
  }
}
