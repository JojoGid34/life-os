import { OAuth2Client } from 'google-auth-library';
import { NextRequest, NextResponse } from 'next/server';

export function getGoogleAuthClient(req: NextRequest, res: NextResponse) {
  const accessToken = req.cookies.get('gcal_access_token')?.value;
  const refreshToken = req.cookies.get('gcal_refresh_token')?.value;
  const expiryDate = req.cookies.get('gcal_expiry_date')?.value;

  const origin = new URL(req.url).origin;
  const oauth2Client = new OAuth2Client(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    `${origin}/api/auth/callback/google`
  );

  oauth2Client.setCredentials({
    access_token: accessToken,
    refresh_token: refreshToken,
    expiry_date: expiryDate ? parseInt(expiryDate) : undefined,
  });

  // 🛠️ Event listener ini akan otomatis jalan kalau token expired & di-refresh
  oauth2Client.on('tokens', (tokens) => {
    if (tokens.access_token) {
      res.cookies.set('gcal_access_token', tokens.access_token, { httpOnly: true, maxAge: 3600 });
    }
    if (tokens.refresh_token) {
      res.cookies.set('gcal_refresh_token', tokens.refresh_token, { httpOnly: true, maxAge: 365 * 24 * 60 * 60 });
    }
    if (tokens.expiry_date) {
      res.cookies.set('gcal_expiry_date', tokens.expiry_date.toString(), { httpOnly: true, maxAge: 365 * 24 * 60 * 60 });
    }
  });

  return oauth2Client;
}