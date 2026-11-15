import { NextResponse } from 'next/server';
import { OAuth2Client } from 'google-auth-library';

export async function GET() {
  const oauth2Client = new OAuth2Client(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    'http://localhost:3000/api/auth/callback/google'
  );

  // Minta izin untuk baca/tulis calendar
  const authorizeUrl = oauth2Client.generateAuthUrl({
    access_type: 'offline', // Supaya dapat refresh token (biar ga login terus)
    scope: ['https://www.googleapis.com/auth/calendar'],
    prompt: 'consent'
  });

  return NextResponse.redirect(authorizeUrl);
}