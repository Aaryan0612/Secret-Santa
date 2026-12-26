import { NextResponse } from 'next/server';

const SUPABASE_ASSETS_BASE =
  'https://yechnycytrywrdpermuq.supabase.co/storage/v1/object/public/assets';

const ALLOWED_ASSETS: Record<string, string> = {
  'room-dark.jpg': 'image/jpeg',
  'room-lit.jpg': 'image/jpeg',
};

export async function GET(
  _req: Request,
  context: { params: Promise<{ name: string }> }
) {
  const { name } = await context.params;
  const contentType = ALLOWED_ASSETS[name];
  if (!contentType) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  try {
    const upstream = await fetch(`${SUPABASE_ASSETS_BASE}/${name}`, {
      next: { revalidate: 86400 },
    });
    if (!upstream.ok) {
      return NextResponse.json({ error: 'Asset unavailable' }, { status: 502 });
    }
    const bytes = await upstream.arrayBuffer();
    return new NextResponse(bytes, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    });
  } catch {
    return NextResponse.json({ error: 'Asset fetch failed' }, { status: 502 });
  }
}
