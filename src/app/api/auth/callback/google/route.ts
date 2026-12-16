import { NextRequest, NextResponse, connection } from 'next/server';
import { OAuth2Client } from 'google-auth-library';
import { saveTokensToSupabase } from '@/lib/google-auth';

export async function GET(req: NextRequest) {
  await connection();
  const code = req.nextUrl.searchParams.get('code');
  const url = new URL(req.url);
  const origin = url.origin;

  if (!code) return NextResponse.redirect(`${origin}/settings?error=no_code`);

  const oauth2Client = new OAuth2Client(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    `${origin}/api/auth/callback/google`
  );

  try {
    const { tokens } = await oauth2Client.getToken(code);
    const response = NextResponse.redirect(`${origin}/settings?success=true`);

    response.cookies.set('gcal_access_token', tokens.access_token || '', {
      httpOnly: true,
      maxAge: 3600,
    });

    if (tokens.expiry_date) {
      response.cookies.set('gcal_expiry_date', tokens.expiry_date.toString(), {
        httpOnly: true,
        maxAge: 365 * 24 * 60 * 60,
      });
    }

    if (tokens.refresh_token) {
      response.cookies.set('gcal_refresh_token', tokens.refresh_token, {
        httpOnly: true,
        maxAge: 365 * 24 * 60 * 60,
      });
    }

    // 🔥 Simpan ke Supabase biar local & Vercel berbagi token
    await saveTokensToSupabase(tokens);

    return response;
  } catch (error) {
    console.error('Error OAuth Callback:', error);
    return NextResponse.redirect(`${origin}/settings?error=auth_failed`);
  }
}