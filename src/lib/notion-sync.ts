import { Client } from '@notionhq/client';
import { createClient } from '@supabase/supabase-js';

function parseNotionProperty(prop: any) {
  if (!prop || !prop.type) return null;
  switch (prop.type) {
    case 'title': return prop.title.map((t: any) => t.plain_text).join('');
    case 'rich_text': return prop.rich_text.map((t: any) => t.plain_text).join('');
    case 'number': return prop.number;
    case 'checkbox': return prop.checkbox;
    case 'url': return prop.url;
    case 'email': return prop.email;
    case 'phone_number': return prop.phone_number;
    case 'select': return prop.select?.name || null;
    case 'status': return prop.status?.name || null;
    case 'multi_select': return prop.multi_select.map((s: any) => s.name);
    case 'date': return { start: prop.date?.start, end: prop.date?.end, time_zone: prop.date?.time_zone };
    case 'people': return prop.people.map((p: any) => p.name || p.id);
    case 'files': return prop.files.map((f: any) => f.name || f.external?.url || f.file?.url);
    case 'relation': return prop.relation.map((r: any) => r.id);
    case 'formula': return prop.formula?.string || prop.formula?.number || prop.formula?.boolean || null;
    case 'rollup': return prop.rollup?.number || prop.rollup?.string || null;
    case 'created_time': return prop.created_time;
    case 'created_by': return prop.created_by?.name || prop.created_by?.id;
    case 'last_edited_time': return prop.last_edited_time;
    case 'last_edited_by': return prop.last_edited_by?.name || prop.last_edited_by?.id;
    default: return null;
  }
}

export type NotionSyncResult = {
  inserted: number;
  updated: number;
  skipped: number;
  errors: string[];
  perCategory: { category: string; inserted: number; updated: number; skipped: number }[];
};

export async function syncNotionToSupabase(options?: { forceOverwrite?: boolean; onlyCategory?: string }): Promise<NotionSyncResult> {
  if (!process.env.NOTION_TOKEN) {
    throw new Error('NOTION_TOKEN belum diset di environment.');
  }

  const notion = new Client({ auth: process.env.NOTION_TOKEN });
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );

  const databases = [
    { id: process.env.NOTION_DB_TESTS, category: 'TESTS' },
    { id: process.env.NOTION_DB_ASSIGNMENTS, category: 'ASSIGNMENTS' },
    { id: process.env.NOTION_DB_CLUBS, category: 'CLUBS & ACTS' },
    { id: process.env.NOTION_DB_COMPS, category: 'TO & COMPS' },
    { id: process.env.NOTION_DB_TRAININGS, category: 'TRAININGS' },
  ];

  const result: NotionSyncResult = {
    inserted: 0, updated: 0, skipped: 0, errors: [], perCategory: [],
  };

  for (const db of databases) {
    if (!db.id) continue;
    if (options?.onlyCategory && db.category !== options.onlyCategory) continue;

    let catInserted = 0, catUpdated = 0, catSkipped = 0;
    let hasMore = true;
    let nextCursor: string | undefined = undefined;

    while (hasMore) {
      try {
        const response: any = await notion.dataSources.query({
          data_source_id: db.id,
          start_cursor: nextCursor,
          page_size: 100,
        });

        for (const page of response.results) {
          const props = (page as any).properties;
          let title = 'Untitled';
          let status = 'Not Started';
          let dateProp: any = null;
          const metadata: any = {};

          for (const key in props) {
            const value = parseNotionProperty(props[key]);
            if (props[key].type === 'title') title = value as string;
            else if (key.toLowerCase() === 'status' || key.toLowerCase() === 'progress') status = (value as string) || 'Not Started';
            else if (props[key].type === 'date') dateProp = value;
            else metadata[key] = value;
          }

          const itemType = dateProp?.start ? 'event' : 'task';
          const notionEditedAt = new Date((page as any).last_edited_time).getTime();

          const { data: existing } = await supabase
            .from('items')
            .select('id, updated_at')
            .eq('notion_id', page.id)
            .maybeSingle();

          // 🔥 Smart conflict: kalau Orbit diedit lebih baru, skip
          if (existing && !options?.forceOverwrite && existing.updated_at) {
            const orbitTime = new Date(existing.updated_at).getTime();
            if (orbitTime > notionEditedAt) {
              catSkipped++;
              continue;
            }
          }

          const itemData = {
            notion_id: page.id,
            title,
            type: itemType,
            category: db.category,
            status,
            start_time: dateProp?.start || null,
            end_time: dateProp?.end || null,
            metadata,
            created_at: (page as any).created_time,
            updated_at: (page as any).last_edited_time,
          };

          if (existing) {
            const { error } = await supabase.from('items').update(itemData).eq('id', existing.id);
            if (error) result.errors.push(`${db.category}: ${title} — ${error.message}`);
            else catUpdated++;
          } else {
            const { error } = await supabase.from('items').insert([itemData]);
            if (error) result.errors.push(`${db.category}: ${title} — ${error.message}`);
            else catInserted++;
          }
        }

        hasMore = response.has_more;
        nextCursor = response.next_cursor;
      } catch (err: any) {
        result.errors.push(`${db.category}: ${err.message}`);
        hasMore = false;
      }
    }

    result.perCategory.push({ category: db.category, inserted: catInserted, updated: catUpdated, skipped: catSkipped });
    result.inserted += catInserted;
    result.updated += catUpdated;
    result.skipped += catSkipped;
  }

  return result;
}