import { NextRequest, NextResponse } from 'next/server';
import { syncNotionToSupabase } from '@/lib/notion-sync';

export const maxDuration = 60;
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    if (!process.env.NOTION_TOKEN) {
      return NextResponse.json(
        { success: false, error: 'NOTION_TOKEN belum diset di Vercel Environment Variables.' },
        { status: 400 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const result = await syncNotionToSupabase({
      forceOverwrite: !!body.forceOverwrite,
      onlyCategory: body.onlyCategory,
    });

    return NextResponse.json({ success: true, result });
  } catch (error: any) {
    console.error('Notion sync error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}