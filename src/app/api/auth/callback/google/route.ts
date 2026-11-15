import { NextRequest, NextResponse } from 'next/server';
import { OAuth2Client } from 'google-auth-library';

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get('code');
  if (!code) return NextResponse.redirect('http://localhost:3000/settings?error=no_code');

  const oauth2Client = new OAuth2Client(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    'http://localhost:3000/api/auth/callback/google'
  );

  try {
    // Tukar kode dari Google menjadi Token Akses
    const { tokens } = await oauth2Client.getToken(code);
    
    // SEMENTARA: Kita simpan tokennya di cookie (untuk testing)
    // Nanti di production, token ini harus disimpan di Database dengan aman
    const response = NextResponse.redirect('http://localhost:3000/?success=true');
    
    response.cookies.set('gcal_access_token', tokens.access_token || '', { httpOnly: true, maxAge: 3600 });
    if (tokens.refresh_token) {
      response.cookies.set('gcal_refresh_token', tokens.refresh_token, { httpOnly: true, maxAge: 30 * 24 * 60 * 60 });
    }

    return response;
  } catch (error) {
    console.error("Error OAuth Callback:", error);
    return NextResponse.redirect('http://localhost:3000/settings?error=auth_failed');
  }
}