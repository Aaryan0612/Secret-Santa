import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { getSupabaseServerClient } from '@/lib/supabase-server';
import { SANTA_COOKIE_NAME, verifySantaClaim } from '@/lib/session';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const cookieStore = await cookies();
    const claimedSantaFor = verifySantaClaim(cookieStore.get(SANTA_COOKIE_NAME)?.value);

    const supabase = getSupabaseServerClient();
    const { data, error } = await supabase
      .from('santa_letters')
      .select('id, name, role, initial, greeting, accent_theme, wishes, is_sealed, sealed_at, edit_count, edited_at, updated_at, sort_order')
      .order('sort_order', { ascending: true });

    if (error) {
      return NextResponse.json(
        { error: 'Could not read envelopes from the royal archive.' },
        { status: 500 }
      );
    }

    const letters = (data ?? []).map((row) => {
      const wishes = Array.isArray(row.wishes) ? row.wishes : [];
      const filledCount = wishes.filter(
        (w: { title?: string }) => typeof w?.title === 'string' && w.title.trim().length > 0
      ).length;

      return {
        id: row.id,
        name: row.name,
        role: row.role,
        initial: row.initial,
        greeting: row.greeting,
        accentTheme: row.accent_theme || 'burgundy',
        isSealed: Boolean(row.is_sealed),
        sealedAt: row.sealed_at,
        editCount: typeof row.edit_count === 'number' ? row.edit_count : 0,
        editedAt: row.edited_at ?? null,
        filledCount,
        updatedAt: row.updated_at,
      };
    });

    return NextResponse.json(
      { letters, claimedSantaFor },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch {
    return NextResponse.json(
      { error: 'The royal archive is momentarily unavailable.' },
      { status: 500 }
    );
  }
}
