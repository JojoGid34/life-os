import { NextRequest, NextResponse } from 'next/server';
import { google } from 'googleapis';
import { OAuth2Client } from 'google-auth-library';

export async function POST(req: NextRequest) {
  try {
    const accessToken = req.cookies.get('gcal_access_token')?.value;
    if (!accessToken) {
      return NextResponse.json({ error: 'Belum login Google' }, { status: 401 });
    }

    const { calendarId } = await req.json();
    if (!calendarId) {
      return NextResponse.json({ error: 'ID kalender kosong' }, { status: 400 });
    }

    const oauth2Client = new OAuth2Client();
    oauth2Client.setCredentials({ access_token: accessToken });
    const calendar = google.calendar({ version: 'v3', auth: oauth2Client });

    // Hapus kalender di Google
    await calendar.calendars.delete({ calendarId });

    return NextResponse.json({ success: true });

  } catch (error: any) {
    console.error("Error Delete GCal:", error);
    
    // Kalau errornya 404 (kalender udah nggak ada di GCal), anggap sukses aja
    if (error.code === 404) {
      return NextResponse.json({ success: true });
    }
    
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}