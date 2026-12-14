import { supabase } from './supabase';
import { db } from './db';

export async function syncFromCloud(forceReset = false) {
  console.log('🚀 Mulai sinkronisasi...');

  try {
    // 1. Push item lokal yang pending
    const pendingItems = await db.items
      .filter((item: any) => item.sync_status === 'pending')
      .toArray();

    if (pendingItems.length > 0) {
      const cleanPending = pendingItems.map(({ sync_status, ...rest }) => rest);

      const { error: pushError } = await supabase
        .from('items')
        .upsert(cleanPending);

      if (!pushError) {
        for (const item of pendingItems) {
          await db.items.update(item.id, { sync_status: undefined } as any);
        }
      } else {
        console.warn('Gagal push items:', pushError.message);
      }
    }

    // 2. Push categories lokal ke Supabase
    const localCats = await db.categories.toArray();

    if (localCats.length > 0) {
      // 1. Hapus kategori cloud yang namanya sama tapi id-nya beda
      for (const c of localCats) {
        const { error: delError } = await supabase
          .from('categories')
          .delete()
          .eq('name', c.name)
          .neq('id', c.id);

        if (delError) {
          console.warn('Gagal bersihkan kategori duplikat:', c.name, delError.message);
        }
      }

      // 2. Baru upsert berdasarkan id
      const catPayload = localCats.map((c) => ({
        id: c.id,
        name: c.name,
        color: c.color,
        gcal_id: c.gcalId || null,
        created_at: c.created_at,
      }));

      const { error: catPushError } = await supabase
        .from('categories')
        .upsert(catPayload, { onConflict: 'id' });

      if (catPushError) {
        console.warn('Gagal push categories:', catPushError.message);
      }
    }

    // 3. Pull items dari Supabase
    const { data: cloudItems, error: itemsError } = await supabase
      .from('items')
      .select('*');

    if (itemsError) throw itemsError;

    if (cloudItems && cloudItems.length > 0) {
      const pendingIds = new Set(pendingItems.map((i) => i.id));

      const cleanData = cloudItems
        .filter((item) => !pendingIds.has(item.id))
        .map((item) => ({
          ...item,
          is_all_day: item.is_all_day || false,
        }));

      if (forceReset) {
        const pendingNow = await db.items
          .filter((item: any) => item.sync_status === 'pending')
          .toArray();
        const pendingNowIds = new Set(pendingNow.map((i) => i.id));

        const localItems = await db.items.toArray();
        const toDelete = localItems
          .filter((i) => !pendingNowIds.has(i.id))
          .map((i) => i.id);

        if (toDelete.length > 0) {
          await db.items.bulkDelete(toDelete);
        }
      }

      await db.items.bulkPut(cleanData);
      console.log(`✅ Items tersinkron: ${cleanData.length}`);
    }

    // 4. Pull categories dari Supabase
    const { data: cloudCats, error: catError } = await supabase
      .from('categories')
      .select('*');

    if (catError) {
      console.warn('Gagal pull categories:', catError.message);
    } else if (cloudCats && cloudCats.length > 0) {
      const mapped = cloudCats.map((c) => ({
        id: c.id,
        name: c.name,
        color: c.color || '#3B82F6',
        gcalId: c.gcal_id || undefined,
        created_at: c.created_at || new Date().toISOString(),
      }));

      await db.categories.bulkPut(mapped);
      console.log(`✅ Categories tersinkron: ${mapped.length}`);
    }
  } catch (error) {
    console.error('💥 Gagal sinkronisasi:', error);
  }
}