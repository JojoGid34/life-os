import { NextRequest, NextResponse } from 'next/server';
import { google } from 'googleapis';
import { OAuth2Client } from 'google-auth-library';

export async function POST(req: NextRequest) {
  try {
    // 1. Ambil access token dari cookie (hasil login Google tadi)
    const accessToken = req.cookies.get('gcal_access_token')?.value;
    if (!accessToken) {
      return NextResponse.json({ error: 'Belum login Google' }, { status: 401 });
    }

    // 2. Ambil nama kategori dari body request
    const { categoryName } = await req.json();
    if (!categoryName) {
      return NextResponse.json({ error: 'Nama kategori kosong' }, { status: 400 });
    }

    // 3. Setup Google Auth
    const oauth2Client = new OAuth2Client();
    oauth2Client.setCredentials({ access_token: accessToken });
    const calendar = google.calendar({ version: 'v3', auth: oauth2Client });

    // 4. Bikin kalender baru di Google Calendar
    const response = await calendar.calendars.insert({
      requestBody: {
        summary: `Orbit - ${categoryName}`, // Nama kalender di GCal
        timeZone: 'Asia/Jakarta',
      },
    });

    // 5. Kembalikan ID kalender yang baru dibuat
    return NextResponse.json({ 
      success: true, 
      gcalId: response.data.id 
    });

  } catch (error: any) {
    console.error("Error Create GCal:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}