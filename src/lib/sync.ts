import { supabase } from './supabase';
import { db } from './db';

export async function syncFromCloud() {
  console.log("🚀 Mulai sinkronisasi...");
  
  try {
    // ==========================================
    // 1. PUSH: Kirim data lokal yang belum ke-cloud (Offline Mode)
    // ==========================================
    // Cari data yang ditambah/diedit secara offline (kita tandai nanti di form input)
    const pendingItems = await db.items.filter((item: any) => item.sync_status === 'pending').toArray();
    
    if (pendingItems.length > 0) {
      console.log(`📤 Mengirim ${pendingItems.length} data offline ke Supabase...`);
      
      // Buang field 'sync_status' karena kolom itu nggak ada di Supabase
      const cleanPending = pendingItems.map(({ sync_status, ...rest }) => rest);

      const { error: pushError } = await supabase.from('items').upsert(cleanPending);
      
      if (pushError) {
        console.error("❌ Gagal push data offline:", pushError);
      } else {
        // Kalau sukses, hapus tanda 'pending' di lokal
        for (const item of pendingItems) {
          await db.items.update(item.id, { sync_status: undefined } as any);
        }
        console.log("✅ Push data offline sukses!");
      }
    }

    // ==========================================
    // 2. PULL: Tarik data terbaru dari Cloud ke Lokal
    // ==========================================
    const { data, error } = await supabase.from('items').select('*');
    
    if (error) throw error;

    if (data && data.length > 0) {
      const cleanData = data.map(item => ({
        ...item,
        is_all_day: item.is_all_day || false,
      }));

      await db.items.bulkPut(cleanData);
      console.log(`✅ Sukses menyimpan ${cleanData.length} data terbaru ke lokal!`);
    }
  } catch (error) {
    console.error("💥 Gagal sinkronisasi (Mungkin lagi offline):", error);
  }
}