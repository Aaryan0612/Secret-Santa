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
  const validation = normalizeAndValidateWishes(body.wishes, shouldSeal);

  if (validation.error) {
    return NextResponse.json({ error: validation.error }, { status: 400 });
  }

  try {
    const supabase = getSupabaseServerClient();

    // Sealed letters are strictly read-only on the server.
    const { data: existing, error: fetchError } = await supabase
      .from('santa_letters')
      .select('is_sealed')
      .eq('id', body.id)
      .single();

    if (fetchError || !existing) {
      return NextResponse.json({ error: 'Letter not found.' }, { status: 404 });
    }

    if (existing.is_sealed) {
      return NextResponse.json(
        { error: 'This letter has already been sealed in crimson wax and can no longer be altered.' },
        { status: 409 }
      );
    }

    const now = new Date().toISOString();
    const { data, error } = await supabase
      .from('santa_letters')
      .update({
        wishes: validation.wishes,
        is_sealed: shouldSeal,
        sealed_at: shouldSeal ? now : null,
        updated_at: now,
      })
      .eq('id', body.id)
      .select('id, name, role, initial, greeting, accent_theme, wishes, is_sealed, sealed_at, updated_at')
      .single();

    if (error || !data) {
      return NextResponse.json(
        { error: 'Could not save your wishes right now.' },
        { status: 500 }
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
