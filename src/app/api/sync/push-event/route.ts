import { NextRequest, NextResponse } from 'next/server';
import { google } from 'googleapis';
import { getGoogleAuthClient } from '@/lib/google-auth';

export async function POST(req: NextRequest) {
  try {
    // Buat response dummy dulu untuk nampung cookie baru
    const res = new NextResponse(); 
    const oauth2Client = await getGoogleAuthClient(req, res);
    
    // Kalau nggak ada access token & refresh token sama sekali, baru minta login
    if (!req.cookies.get('gcal_access_token') && !req.cookies.get('gcal_refresh_token')) {
      return NextResponse.json({ error: 'Belum login Google' }, { status: 401 });
    }

    const { title, start_time, end_time, description, calendarId } = await req.json();
    if (!title || !start_time) return NextResponse.json({ error: 'Data tidak lengkap' }, { status: 400 });

    const calendar = google.calendar({ version: 'v3', auth: oauth2Client });
    const targetCalendarId = calendarId || 'primary';

    const event = {
      summary: title,
      description: description || '',
      start: { dateTime: start_time, timeZone: 'Asia/Jakarta' },
      end: { dateTime: end_time || start_time, timeZone: 'Asia/Jakarta' },
    };

    const response = await calendar.events.insert({
      calendarId: targetCalendarId,
      requestBody: event,
    });

    // Kirim balik response beserta cookie baru (kalau token di-refresh)
    const jsonResponse = NextResponse.json({ success: true, gcalEventId: response.data.id });
    
    // Copy cookie dari res dummy ke jsonResponse
    res.cookies.getAll().forEach(cookie => {
      jsonResponse.cookies.set(cookie.name, cookie.value, cookie);
    });

    return jsonResponse;

  } catch (error: any) {
    console.error("Error Push GCal Event:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}