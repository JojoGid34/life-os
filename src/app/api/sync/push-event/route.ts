import { NextRequest, NextResponse } from 'next/server';
import { google } from 'googleapis';
import { OAuth2Client } from 'google-auth-library';

export async function POST(req: NextRequest) {
  try {
    const accessToken = req.cookies.get('gcal_access_token')?.value;
    if (!accessToken) {
      return NextResponse.json({ error: 'Belum login Google' }, { status: 401 });
    }

    const { title, start_time, end_time, description, calendarId } = await req.json();

    if (!title || !start_time) {
      return NextResponse.json({ error: 'Judul dan waktu mulai wajib diisi' }, { status: 400 });
    }

    const oauth2Client = new OAuth2Client();
    oauth2Client.setCredentials({ access_token: accessToken });
    const calendar = google.calendar({ version: 'v3', auth: oauth2Client });

    // Tentukan target kalender. Kalau nggak ada ID spesifik, pakai 'primary'
    const targetCalendarId = calendarId || 'primary';

    const event = {
      summary: title,
      description: description || '',
      start: { dateTime: start_time, timeZone: 'Asia/Jakarta' },
      end: { dateTime: end_time || start_time, timeZone: 'Asia/Jakarta' }, // Fallback jika end_time kosong
    };

    const response = await calendar.events.insert({
      calendarId: targetCalendarId,
      requestBody: event,
    });

    return NextResponse.json({ 
      success: true, 
      gcalEventId: response.data.id 
    });

  } catch (error: any) {
    console.error("Error Push GCal Event:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}