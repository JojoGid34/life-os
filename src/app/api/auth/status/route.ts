import { NextRequest, NextResponse, connection } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export async function GET(req: NextRequest) {
  await connection();
  const cookieToken = req.cookies.get('gcal_access_token')?.value;
  const cookieRefresh = req.cookies.get('gcal_refresh_token')?.value;
  const cookieExpiry = req.cookies.get('gcal_expiry_date')?.value;

  // 1. Cek cookie browser dulu
  if (cookieToken || cookieRefresh) {
    return NextResponse.json({
      connected: true,
      source: 'cookie',
      expiry: cookieExpiry ? parseInt(cookieExpiry) : null,
      expired: cookieExpiry ? parseInt(cookieExpiry) < Date.now() : false,
    });
  }

  // 2. Fallback ke Supabase (biar local & Vercel berbagi status)
  try {
    const { data } = await supabase
      .from('gcal_tokens')
      .select('access_token, refresh_token, expiry_date, updated_at')
      .eq('id', '1')
      .maybeSingle();

    if (data && (data.access_token || data.refresh_token)) {
      return NextResponse.json({
        connected: true,
        source: 'supabase',
        expiry: data.expiry_date,
        expired: data.expiry_date ? Number(data.expiry_date) < Date.now() : false,
        updated_at: data.updated_at,
      });
    }
  } catch (error) {
    console.error('Status check error:', error);
  }

  return NextResponse.json({ connected: false });
}

export async function DELETE() {
  const res = NextResponse.json({ success: true });

  res.cookies.set('gcal_access_token', '', { maxAge: 0, httpOnly: true });
  res.cookies.set('gcal_refresh_token', '', { maxAge: 0, httpOnly: true });
  res.cookies.set('gcal_expiry_date', '', { maxAge: 0, httpOnly: true });

  try {
    await supabase.from('gcal_tokens').delete().eq('id', '1');
  } catch (error) {
    console.error('Disconnect error:', error);
  }

  return res;
}