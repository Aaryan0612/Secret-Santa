import { NextResponse } from 'next/server';
import { getSupabaseServerClient } from '@/lib/supabase-server';
import { isValidMemberId, normalizeAndValidateWishes } from '@/lib/validation';

export async function PUT(req: Request) {
  const body = (await req.json().catch(() => ({}))) as {
    id?: unknown;
    wishes?: unknown;
    seal?: unknown;
  };

  if (!isValidMemberId(body.id)) {
    return NextResponse.json({ error: 'Unknown family member.' }, { status: 400 });
  }

  const shouldSeal = body.seal === true;

  try {
    const supabase = getSupabaseServerClient();

    const { data: existing, error: fetchError } = await supabase
      .from('santa_letters')
      .select('is_sealed, edit_count, sealed_at')
      .eq('id', body.id)
      .single();

    if (fetchError || !existing) {
      return NextResponse.json({ error: 'Letter not found.' }, { status: 404 });
    }

    const wasSealed = Boolean(existing.is_sealed);
    const currentEditCount = typeof existing.edit_count === 'number' ? existing.edit_count : 0;

    // Already sealed letters allow EXACTLY ONE final edit/update (must include all 3 valid wishes & re-seal).
    if (wasSealed && currentEditCount >= 1) {
      return NextResponse.json(
        {
          error:
            'You have already used your one-time edit for this letter. It is now permanently sealed.',
        },
        { status: 409 }
      );
    }

    if (wasSealed && !shouldSeal) {
      return NextResponse.json(
        {
          error:
            'When updating a sealed letter, please provide all three wishes and re-seal it.',
        },
        { status: 400 }
      );
    }

    const validation = normalizeAndValidateWishes(body.wishes, wasSealed ? true : shouldSeal);
    if (validation.error) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const now = new Date().toISOString();

    let query;
    if (wasSealed) {
      // Atomic conditional update so concurrent requests can never exceed the 1-edit limit.
      query = supabase
        .from('santa_letters')
        .update({
          wishes: validation.wishes,
          is_sealed: true,
          edit_count: 1,
          edited_at: now,
          updated_at: now,
        })
        .eq('id', body.id)
        .eq('is_sealed', true)
        .eq('edit_count', 0);
    } else {
      query = supabase
        .from('santa_letters')
        .update({
          wishes: validation.wishes,
          is_sealed: shouldSeal,
          sealed_at: shouldSeal ? now : null,
          updated_at: now,
        })
        .eq('id', body.id)
        .eq('is_sealed', false);
    }

    const { data, error } = await query
      .select(
        'id, name, role, initial, greeting, accent_theme, wishes, is_sealed, sealed_at, edit_count, edited_at, updated_at'
      )
      .maybeSingle();

    if (error) {
      return NextResponse.json(
        { error: 'Could not save your wishes right now.' },
        { status: 500 }
      );
    }

    if (!data) {
      return NextResponse.json(
        {
          error: wasSealed
            ? 'You have already used your one-time edit for this letter.'
            : 'This letter was sealed while you were editing. Reopen it to use your one-time edit.',
        },
        { status: 409 }
      );
    }

    return NextResponse.json({
      letter: {
        id: data.id,
        name: data.name,
        role: data.role,
        initial: data.initial,
        greeting: data.greeting,
        accentTheme: data.accent_theme || 'burgundy',
        wishes: normalizeAndValidateWishes(data.wishes, false).wishes,
        isSealed: Boolean(data.is_sealed),
        sealedAt: data.sealed_at,
        editCount: typeof data.edit_count === 'number' ? data.edit_count : 0,
        editedAt: data.edited_at ?? null,
        updatedAt: data.updated_at,
      },
    });
  } catch {
    return NextResponse.json(
      { error: 'Could not save your wishes right now.' },
      { status: 500 }
    );
  }
}
