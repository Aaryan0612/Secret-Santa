import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { getSupabaseServerClient } from '@/lib/supabase-server';
import { SANTA_COOKIE_NAME, verifySantaClaim } from '@/lib/session';
import { isValidMemberId, normalizeAndValidateWishes } from '@/lib/validation';

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as {
    id?: unknown;
    wishIndex?: unknown;
  };

  if (!isValidMemberId(body.id)) {
    return NextResponse.json({ error: 'Unknown family member.' }, { status: 400 });
  }

  if (
    body.wishIndex !== null &&
    body.wishIndex !== 0 &&
    body.wishIndex !== 1 &&
    body.wishIndex !== 2
  ) {
    return NextResponse.json(
      { error: 'Please select wish I, II, or III.' },
      { status: 400 }
    );
  }

  const cookieStore = await cookies();
  const claimed = verifySantaClaim(cookieStore.get(SANTA_COOKIE_NAME)?.value);
  if (!claimed || claimed !== body.id) {
    return NextResponse.json(
      { error: 'Only the confirmed Secret Santa for this letter may select a wish.' },
      { status: 403 }
    );
  }

  try {
    const supabase = getSupabaseServerClient();

    if (typeof body.wishIndex === 'number') {
      const { data: current, error: fetchError } = await supabase
        .from('santa_letters')
        .select('wishes')
        .eq('id', body.id)
        .single();

      if (fetchError || !current) {
        return NextResponse.json({ error: 'Letter not found.' }, { status: 404 });
      }

      const normalized = normalizeAndValidateWishes(current.wishes, false);
      if (!normalized.wishes[body.wishIndex]?.title) {
        return NextResponse.json(
          { error: 'Cannot choose an empty wish slot.' },
          { status: 400 }
        );
      }
    }

    const now = new Date().toISOString();
    const { data, error } = await supabase
      .from('santa_letters')
      .update({
        chosen_wish_index: body.wishIndex,
        chosen_at: body.wishIndex === null ? null : now,
        updated_at: now,
      })
      .eq('id', body.id)
      .select('id, chosen_wish_index, chosen_at')
      .single();

    if (error || !data) {
      return NextResponse.json(
        { error: 'Could not record your Secret Santa selection.' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      id: data.id,
      chosenWishIndex: data.chosen_wish_index,
      chosenAt: data.chosen_at,
    });
  } catch {
    return NextResponse.json(
      { error: 'Could not record your Secret Santa selection.' },
      { status: 500 }
    );
  }
}
