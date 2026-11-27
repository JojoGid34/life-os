import { NextRequest, NextResponse } from 'next/server';
import { OAuth2Client } from 'google-auth-library';

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get('code');
  const url = new URL(req.url);
  const origin = url.origin; // Otomatis mendeteksi localhost atau link Vercel

  if (!code) return NextResponse.redirect(`${origin}/settings?error=no_code`);

  const oauth2Client = new OAuth2Client(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    `${origin}/api/auth/callback/google` // Pakai URL dinamis
  );

  try {
    const { tokens } = await oauth2Client.getToken(code);
    const response = NextResponse.redirect(`${origin}/?success=true`);
    
    response.cookies.set('gcal_access_token', tokens.access_token || '', { httpOnly: true, maxAge: 3600 });
    if (tokens.refresh_token) {
      response.cookies.set('gcal_refresh_token', tokens.refresh_token, { httpOnly: true, maxAge: 30 * 24 * 60 * 60 });
    }

    return response;
  } catch (error) {
    console.error("Error OAuth Callback:", error);
    return NextResponse.redirect(`${origin}/settings?error=auth_failed`);
  }
}