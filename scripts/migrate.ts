import { Client } from "@notionhq/client";
import { createClient } from "@supabase/supabase-js";
import * as dotenv from "dotenv";

dotenv.config({ path: ".env.local" });

const notion = new Client({ auth: process.env.NOTION_TOKEN });
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

const databases = [
  { id: process.env.NOTION_DB_TESTS, category: "TESTS" },
  { id: process.env.NOTION_DB_ASSIGNMENTS, category: "ASSIGNMENTS" },
  { id: process.env.NOTION_DB_CLUBS, category: "CLUBS & ACTS" },
  { id: process.env.NOTION_DB_COMPS, category: "TO & COMPS" },
  { id: process.env.NOTION_DB_TRAININGS, category: "TRAININGS" },
];

// 🛠️ FUNGSI SUPER: Membedah 100% Tipe Data Notion
function parseNotionProperty(prop: any) {
  if (!prop || !prop.type) return null;
  
  switch (prop.type) {
    case "title": 
      return prop.title.map((t: any) => t.plain_text).join("");
    case "rich_text": 
      return prop.rich_text.map((t: any) => t.plain_text).join("");
    case "number": 
      return prop.number; // Tetap angka
    case "checkbox": 
      return prop.checkbox; // True/False
    case "url": 
      return prop.url;
    case "email": 
      return prop.email;
    case "phone_number": 
      return prop.phone_number;
    case "select": 
      return prop.select?.name || null;
    case "status": 
      return prop.status?.name || null;
    case "multi_select": 
      return prop.multi_select.map((s: any) => s.name); // Array of strings
    case "date": 
      return { start: prop.date?.start, end: prop.date?.end, time_zone: prop.date?.time_zone }; 
    case "people": 
      return prop.people.map((p: any) => p.name || p.id);
    case "files": 
      return prop.files.map((f: any) => f.name || f.external?.url || f.file?.url);
    case "relation": 
      return prop.relation.map((r: any) => r.id);
    case "formula": 
      return prop.formula?.string || prop.formula?.number || prop.formula?.boolean || null;
    case "rollup": 
      return prop.rollup?.number || prop.rollup?.string || null;
    case "created_time": 
      return prop.created_time;
    case "created_by": 
      return prop.created_by?.name || prop.created_by?.id;
    case "last_edited_time": 
      return prop.last_edited_time;
    case "last_edited_by": 
      return prop.last_edited_by?.name || prop.last_edited_by?.id;
    default: 
      return null;
  }
}

async function migrate() {
  console.log("🚀 Memulai migrasi data dari Notion...");

  for (const db of databases) {
    if (!db.id) continue;
    console.log(`\n📦 Menyedot database: ${db.category}...`);
    
    let hasMore = true;
    let nextCursor: string | undefined = undefined;

    while (hasMore) {
      const response: any = await notion.dataSources.query({
        data_source_id: db.id, 
        start_cursor: nextCursor,
        page_size: 100, 
      });

      for (const page of response.results) {
        const props = (page as any).properties;
        
        let title = "Untitled";
        let status = "Not Started";
        let dateProp: any = null;
        const metadata: any = {}; // Kantong ajaib buat semua field lain

        // Bedah semua properti
        for (const key in props) {
          const value = parseNotionProperty(props[key]);
          
          // Logika penentuan field utama
          if (props[key].type === "title") {
            title = value as string;
          } else if (key.toLowerCase() === "status" || key.toLowerCase() === "progress") {
            status = (value as string) || "Not Started";
          } else if (props[key].type === "date") {
            dateProp = value;
          } else {
            // Sisa field (Number, Checkbox, URL, Multi-tag, dll) masuk ke JSONB
            metadata[key] = value;
          }
        }

        // Tentukan tipe: Event (kalau ada tanggal), Task (kalau nggak ada)
        const itemType = dateProp?.start ? "event" : "task";

        const itemData = {
          notion_id: page.id,
          title: title,
          type: itemType,
          category: db.category,
          status: status,
          start_time: dateProp?.start || null,
          end_time: dateProp?.end || null,
          metadata: metadata, 
          created_at: (page as any).created_time,
          updated_at: (page as any).last_edited_time,
        };

        // Upsert ke Supabase
        const { error } = await supabase
          .from("items")
          .upsert(itemData, { onConflict: "notion_id" });

        if (error) {
          console.error(`❌ Gagal insert [${db.category}]: ${title}`, error.message);
        } else {
          console.log(`✅ Masuk [${db.category}]: ${title}`);
        }
      }

      hasMore = response.has_more;
      nextCursor = response.next_cursor;
    }
  }

  console.log("\n🎉 MIGRASI SELESAI! Semua data Notion sudah masuk ke Supabase dengan aman.");
}

migrate().catch(console.error);