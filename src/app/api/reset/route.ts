import { NextResponse } from 'next/server';
import { getSupabaseServerClient } from '@/lib/supabase-server';
import { SANTA_COOKIE_NAME } from '@/lib/session';
import { createEmptyWishes, VALID_MEMBER_IDS } from '@/lib/validation';

export async function POST() {
  try {
    const supabase = getSupabaseServerClient();
    const now = new Date().toISOString();

    const { error } = await supabase
      .from('santa_letters')
      .update({
        wishes: createEmptyWishes(),
        is_sealed: false,
        sealed_at: null,
        edit_count: 0,
        edited_at: null,
        chosen_wish_index: null,
        chosen_at: null,
        updated_at: now,
      })
      .in('id', [...VALID_MEMBER_IDS]);

    if (error) {
      return NextResponse.json(
        { error: 'Could not reset the Wish Vault.' },
        { status: 500 }
      );
    }

    const res = NextResponse.json({ ok: true });
    res.cookies.delete(SANTA_COOKIE_NAME);
    return res;
  } catch {
    return NextResponse.json(
      { error: 'Could not reset the Wish Vault.' },
      { status: 500 }
    );
  }
}
