import crypto from 'node:crypto';
import type { MemberId } from './types';
import { isValidMemberId } from './validation';

export const SANTA_COOKIE_NAME = 'wish_vault_santa';

function getSessionSecret(): string {
  return (
    process.env.VAULT_SESSION_SECRET ||
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    'christmas-wish-vault-family-2026'
  );
}

export function signSantaClaim(memberId: MemberId): string {
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(`santa:${memberId}`)
    .digest('base64url');
  return `${memberId}.${sig}`;
}

export function verifySantaClaim(token: string | undefined): MemberId | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [memberId, sig] = parts;
  if (!isValidMemberId(memberId) || !sig) return null;

  const expected = crypto
    .createHmac('sha256', getSessionSecret())
    .update(`santa:${memberId}`)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return null;

  return crypto.timingSafeEqual(sigBuf, expBuf) ? memberId : null;
}
