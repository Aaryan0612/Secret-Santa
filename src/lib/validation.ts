import { BUDGET_LIMIT_INR, type MemberId, type WishItem } from './types';

export const VALID_MEMBER_IDS: readonly MemberId[] = ['aryan', 'manisha', 'ganesh'];

export function isValidMemberId(value: unknown): value is MemberId {
  return typeof value === 'string' && VALID_MEMBER_IDS.includes(value as MemberId);
}

export function sanitizeSafeUrl(value: unknown): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim().slice(0, 500);
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function isLikelyImageUrl(url: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return /\.(png|jpe?g|webp|gif|avif|svg)(\?.*)?$/i.test(parsed.pathname) ||
      /images\.unsplash\.com|m\.media-amazon\.com|rukminim|cdn\.shopify\.com|imgur\.com/i.test(parsed.hostname);
  } catch {
    return false;
  }
}

export function createEmptyWishes(): WishItem[] {
  return [
    { title: '', description: '', price: null, imageUrl: '' },
    { title: '', description: '', price: null, imageUrl: '' },
    { title: '', description: '', price: null, imageUrl: '' },
  ];
}

export interface WishValidationResult {
  wishes: WishItem[];
  filledCount: number;
  error: string | null;
}

export function normalizeAndValidateWishes(
  input: unknown,
  requireAllThree: boolean
): WishValidationResult {
  const arr = Array.isArray(input) ? input : [];
  let error: string | null = null;

  const wishes: WishItem[] = [0, 1, 2].map((idx) => {
    const raw = (arr[idx] ?? {}) as Record<string, unknown>;
    const title = typeof raw.title === 'string' ? raw.title.trim().slice(0, 120) : '';
    const description =
      typeof raw.description === 'string'
        ? raw.description.trim().slice(0, 360)
        : typeof raw.note === 'string'
        ? raw.note.trim().slice(0, 360)
        : '';

    let price: number | null = null;
    if (raw.price !== null && raw.price !== undefined && raw.price !== '') {
      const parsed = Number(raw.price);
      if (!Number.isFinite(parsed) || parsed < 0) {
        error = error ?? `Wish ${idx + 1}: please enter a valid price in ₹.`;
      } else if (parsed > BUDGET_LIMIT_INR) {
        error =
          error ??
          `Wish ${idx + 1} exceeds the ₹${BUDGET_LIMIT_INR.toLocaleString('en-IN')} family Secret Santa budget.`;
      } else {
        price = Math.round(parsed);
      }
    }

    const rawUrl = typeof raw.imageUrl === 'string' ? raw.imageUrl.trim() : '';
    const imageUrl = sanitizeSafeUrl(rawUrl);
    if (rawUrl && !imageUrl) {
      error = error ?? `Wish ${idx + 1}: reference URL must start with https:// or http://.`;
    }

    return { title, description, price, imageUrl };
  });

  const filledCount = wishes.filter((w) => w.title.length > 0).length;

  if (!error && requireAllThree && filledCount < 3) {
    error = 'Please inscribe all three wishes before sealing your royal letter.';
  }

  return { wishes, filledCount, error };
}

export function formatINR(price: number | null): string {
  if (price === null || !Number.isFinite(price)) return '';
  return `₹${Math.round(price).toLocaleString('en-IN')}`;
}
