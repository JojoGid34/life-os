import { NextRequest, NextResponse } from 'next/server';
import { google } from 'googleapis';
import { getGoogleAuthClient } from '@/lib/google-auth';

export async function POST(req: NextRequest) {
  try {
    const res = new NextResponse();
    const oauth2Client = await getGoogleAuthClient(req, res);

    if (!req.cookies.get('gcal_access_token') && !req.cookies.get('gcal_refresh_token')) {
      return NextResponse.json({ error: 'Belum login Google' }, { status: 401 });
    }

    const { calendarId } = await req.json();
    if (!calendarId) return NextResponse.json({ error: 'ID kalender kosong' }, { status: 400 });

    const calendar = google.calendar({ version: 'v3', auth: oauth2Client });

    await calendar.calendars.delete({ calendarId });

    const jsonResponse = NextResponse.json({ success: true });
    
    res.cookies.getAll().forEach(cookie => {
      jsonResponse.cookies.set(cookie.name, cookie.value, cookie);
    });

    return jsonResponse;

  } catch (error: any) {
    console.error("Error Delete GCal:", error);
    // Kalau 404, berarti kalender udah nggak ada di GCal
    if (error.code === 404) return NextResponse.json({ success: true });
    
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}