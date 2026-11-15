import { NextRequest, NextResponse } from 'next/server';
import { google } from 'googleapis';
import { createClient } from '@supabase/supabase-js';
import { OAuth2Client } from 'google-auth-library';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export async function GET(req: NextRequest) {
  // 1. Ambil token dari cookie (hasil login tadi)
  const accessToken = req.cookies.get('gcal_access_token')?.value;
  
  if (!accessToken) {
    return NextResponse.json({ error: 'Belum login Google' }, { status: 401 });
  }

  const oauth2Client = new OAuth2Client();
  oauth2Client.setCredentials({ access_token: accessToken });

  const calendar = google.calendar({ version: 'v3', auth: oauth2Client });

  try {
    // 2. Tarik event dari GCal (misal 1 bulan ke belakang dan 2 bulan ke depan)
    const timeMin = new Date();
    timeMin.setMonth(timeMin.getMonth() - 1);
    const timeMax = new Date();
    timeMax.setMonth(timeMax.getMonth() + 2);

    const response = await calendar.events.list({
      calendarId: 'primary', // Ambil dari kalender utama
      timeMin: timeMin.toISOString(),
      timeMax: timeMax.toISOString(),
      singleEvents: true,
      orderBy: 'startTime',
    });

    const events = response.data.items || [];
    let newCount = 0;
    let updateCount = 0;

    // 3. PROSES ANTI-DOBEL & SIMPAN KE SUPABASE
    for (const event of events) {
      if (!event.id) continue;

      // Cek apakah di deskripsi ada ID Notion (hasil sync Apps Script lama)
      let notionId = null;
      if (event.description) {
        const match = event.description.match(/\[ID:\s*([a-zA-Z0-9-]+)\]/);
        if (match) notionId = match[1];
      }

      const itemData = {
        title: event.summary || 'Untitled Event',
        type: 'event',
        category: 'GCAL', // Tandai kalau ini dari GCal
        start_time: event.start?.dateTime || event.start?.date,
        end_time: event.end?.dateTime || event.end?.date,
        is_all_day: !event.start?.dateTime,
        gcal_event_id: event.id,
        notion_id: notionId, // Kalau ada, kaitkan dengan data Notion
        updated_at: new Date().toISOString(),
      };

      // Cek apakah data ini sudah ada di Supabase
      const { data: existing } = await supabase
        .from('items')
        .select('id')
        .eq('gcal_event_id', event.id)
        .maybeSingle();

      if (existing) {
        // Kalau sudah ada, UPDATE (jangan insert baru)
        await supabase.from('items').update(itemData).eq('id', existing.id);
        updateCount++;
      } else {
        // Kalau belum ada, INSERT baru
        await supabase.from('items').insert([itemData]);
        newCount++;
      }
    }

    return NextResponse.json({ 
      success: true, 
      message: `Sync selesai. ${newCount} event baru, ${updateCount} event di-update.` 
    });

  } catch (error: any) {
    console.error("GCal Sync Error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}