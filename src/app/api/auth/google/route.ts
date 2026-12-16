import { NextResponse, connection } from 'next/server';
import { OAuth2Client } from 'google-auth-library';

export async function GET(req: Request) {
  await connection();
  const url = new URL(req.url);
  const origin = url.origin; // Otomatis mendeteksi localhost atau link Vercel

  const oauth2Client = new OAuth2Client(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    `${origin}/api/auth/callback/google` // Pakai URL dinamis
  );

  const authorizeUrl = oauth2Client.generateAuthUrl({
    access_type: 'offline', 
    scope: ['https://www.googleapis.com/auth/calendar'],
    prompt: 'consent'
  });

  return NextResponse.redirect(authorizeUrl);
}