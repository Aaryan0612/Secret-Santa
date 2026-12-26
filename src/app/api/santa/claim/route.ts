import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { SANTA_COOKIE_NAME, signSantaClaim, verifySantaClaim } from '@/lib/session';
import { isValidMemberId } from '@/lib/validation';

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { memberId?: unknown };

  if (!isValidMemberId(body.memberId)) {
    return NextResponse.json({ error: 'Unknown family member.' }, { status: 400 });
  }

  const cookieStore = await cookies();
  const existing = verifySantaClaim(cookieStore.get(SANTA_COOKIE_NAME)?.value);

  if (existing && existing !== body.memberId) {
    return NextResponse.json(
      {
        error: `This browser session is already confirmed as Secret Santa for ${existing}. Reset your confirmation first if you selected the wrong letter.`,
      },
      { status: 409 }
    );
  }

  const res = NextResponse.json({ claimedSantaFor: body.memberId });
  res.cookies.set(SANTA_COOKIE_NAME, signSantaClaim(body.memberId), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 14,
  });

  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(SANTA_COOKIE_NAME);
  return res;
}
