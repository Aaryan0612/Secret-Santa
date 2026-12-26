import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { getSupabaseServerClient } from '@/lib/supabase-server';
import { SANTA_COOKIE_NAME, verifySantaClaim } from '@/lib/session';
import { isValidMemberId, normalizeAndValidateWishes } from '@/lib/validation';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id');
  const mode = searchParams.get('mode');

  if (!isValidMemberId(id)) {
    return NextResponse.json({ error: 'Unknown family member.' }, { status: 400 });
  }

  if (mode !== 'owner' && mode !== 'santa') {
    return NextResponse.json({ error: 'Invalid correspondence mode.' }, { status: 400 });
  }

  // Enforce backend recipient confirmation check for Secret Santa viewing.
  if (mode === 'santa') {
    const cookieStore = await cookies();
    const claimed = verifySantaClaim(cookieStore.get(SANTA_COOKIE_NAME)?.value);
    if (!claimed || claimed !== id) {
      return NextResponse.json(
        {
          error:
            'Please confirm you are this person’s Secret Santa before breaking their royal wax seal.',
        },
        { status: 403 }
      );
    }
  }

  try {
    const supabase = getSupabaseServerClient();
    const columns =
      mode === 'santa'
        ? 'id, name, role, initial, greeting, accent_theme, wishes, is_sealed, sealed_at, edit_count, edited_at, chosen_wish_index, chosen_at, updated_at'
        : 'id, name, role, initial, greeting, accent_theme, wishes, is_sealed, sealed_at, edit_count, edited_at, updated_at';

    const { data, error } = await supabase
      .from('santa_letters')
      .select(columns)
      .eq('id', id)
      .single();

    if (error || !data) {
      return NextResponse.json({ error: 'Letter not found.' }, { status: 404 });
    }

    const row = data as unknown as Record<string, unknown>;
    const normalized = normalizeAndValidateWishes(row.wishes, false);

    const payload: Record<string, unknown> = {
      id: row.id,
      name: row.name,
      role: row.role,
      initial: row.initial,
      greeting: row.greeting,
      accentTheme: row.accent_theme || 'burgundy',
      wishes: normalized.wishes,
      isSealed: Boolean(row.is_sealed),
      sealedAt: row.sealed_at ?? null,
      editCount: typeof row.edit_count === 'number' ? row.edit_count : 0,
      editedAt: row.edited_at ?? null,
      updatedAt: row.updated_at,
    };

    if (mode === 'santa') {
      payload.chosenWishIndex =
        typeof row.chosen_wish_index === 'number' ? row.chosen_wish_index : null;
      payload.chosenAt = row.chosen_at ?? null;
    }

    return NextResponse.json(
      { letter: payload },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch {
    return NextResponse.json(
      { error: 'Could not open this royal letter.' },
      { status: 500 }
    );
  }
}
