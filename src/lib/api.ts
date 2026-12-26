import type {
  LetterDetail,
  LetterSummary,
  LetterViewMode,
  MemberId,
  WishItem,
} from './types';

async function parseJson<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || 'The royal correspondence desk could not complete your request.');
  }
  return data;
}

export interface LettersResponse {
  letters: LetterSummary[];
  claimedSantaFor: MemberId | null;
}

export async function fetchVaultState(): Promise<LettersResponse> {
  const res = await fetch('/api/letters', { cache: 'no-store' });
  return parseJson<LettersResponse>(res);
}

export async function claimSantaRecipient(
  memberId: MemberId
): Promise<{ claimedSantaFor: MemberId }> {
  const res = await fetch('/api/santa/claim', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ memberId }),
  });
  return parseJson(res);
}

export async function clearSantaClaim(): Promise<void> {
  const res = await fetch('/api/santa/claim', {
    method: 'DELETE',
  });
  await parseJson<{ ok: boolean }>(res);
}

export async function fetchLetter(id: MemberId, mode: LetterViewMode): Promise<LetterDetail> {
  const res = await fetch(
    `/api/letter?id=${encodeURIComponent(id)}&mode=${encodeURIComponent(mode)}`,
    { cache: 'no-store' }
  );
  const data = await parseJson<{ letter: LetterDetail }>(res);
  return data.letter;
}

export async function saveWishes(
  id: MemberId,
  wishes: WishItem[],
  seal: boolean
): Promise<LetterDetail> {
  const res = await fetch('/api/wishes', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, wishes, seal }),
  });
  const data = await parseJson<{ letter: LetterDetail }>(res);
  return data.letter;
}

export async function pickWish(
  id: MemberId,
  wishIndex: 0 | 1 | 2 | null
): Promise<{ id: MemberId; chosenWishIndex: number | null; chosenAt: string | null }> {
  const res = await fetch('/api/pick', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, wishIndex }),
  });
  return parseJson(res);
}

export async function resetVault(): Promise<void> {
  const res = await fetch('/api/reset', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  });
  await parseJson<{ ok: boolean }>(res);
}
