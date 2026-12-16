import { supabase } from './supabase';
import { db } from './db';

let isSyncing = false;

export async function syncFromCloud(forceReset = false) {
  if (isSyncing) {
    console.log('⏭️ Sync sudah berjalan, skip panggilan ini.');
    return;
  }
  isSyncing = true;
  console.log('🚀 Mulai sinkronisasi...');

  try {
    // 1. Push items pending
    const pendingItems = await db.items
      .filter((item: any) => item.sync_status === 'pending')
      .toArray();

    if (pendingItems.length > 0) {
      const cleanPending = pendingItems.map(({ sync_status, ...rest }) => rest);
      const { error: pushError } = await supabase.from('items').upsert(cleanPending);
      if (!pushError) {
        for (const item of pendingItems) {
          await db.items.update(item.id, { sync_status: undefined } as any);
        }
      } else {
        console.warn('Gagal push items:', pushError.message);
      }
    }

    // 2. Push categories
    const localCats = await db.categories.toArray();
    if (localCats.length > 0) {
      for (const c of localCats) {
        await supabase.from('categories').delete().eq('name', c.name).neq('id', c.id);
      }
      const catPayload = localCats.map((c) => ({
        id: c.id, name: c.name, color: c.color,
        gcal_id: c.gcalId || null, created_at: c.created_at,
      }));
      const { error: catPushError } = await supabase.from('categories').upsert(catPayload, { onConflict: 'id' });
      if (catPushError) console.warn('Gagal push categories:', catPushError.message);
    }

    // 3. Pull items
    const { data: cloudItems, error: itemsError } = await supabase.from('items').select('*');
    if (itemsError) throw itemsError;

    if (cloudItems && cloudItems.length > 0) {
      const pendingIds = new Set(pendingItems.map((i) => i.id));
      const cleanData = cloudItems
        .filter((item) => !pendingIds.has(item.id))
        .map((item) => ({ ...item, is_all_day: item.is_all_day || false }));

      if (forceReset) {
        const pendingNow = await db.items.filter((i: any) => i.sync_status === 'pending').toArray();
        const pendingNowIds = new Set(pendingNow.map((i) => i.id));
        const localItems = await db.items.toArray();
        const toDelete = localItems.filter((i) => !pendingNowIds.has(i.id)).map((i) => i.id);
        if (toDelete.length > 0) await db.items.bulkDelete(toDelete);
      }

      await db.items.bulkPut(cleanData);
    }

    // 4. Pull categories
    const { data: cloudCats, error: catError } = await supabase.from('categories').select('*');
    if (!catError && cloudCats && cloudCats.length > 0) {
      const mapped = cloudCats.map((c) => ({
        id: c.id, name: c.name, color: c.color || '#3B82F6',
        gcalId: c.gcal_id || undefined,
        created_at: c.created_at || new Date().toISOString(),
      }));
      await db.categories.bulkPut(mapped);
    }
  } catch (error) {
    console.error('💥 Gagal sinkronisasi:', error);
  } finally {
    isSyncing = false;
  }
}

// 🔥 Cross-device live sync: setiap perubahan di Supabase → langsung masuk Dexie
export function subscribeRealtimeSync() {
  const channel = supabase
    .channel('orbit-realtime-sync')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'items' },
      async (payload) => {
        try {
          if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
            const remote = payload.new as any;
            const local = await db.items.get(remote.id);
            if (local?.sync_status === 'pending') return; // jangan timpa editan lokal
            await db.items.put({ ...remote, is_all_day: remote.is_all_day || false });
          } else if (payload.eventType === 'DELETE') {
            const old = payload.old as any;
            await db.items.delete(old.id);
          }
        } catch (err) {
          console.warn('Realtime apply error:', err);
        }
      }
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'categories' },
      async (payload) => {
        try {
          if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
            const remote = payload.new as any;
            await db.categories.put({
              id: remote.id, name: remote.name, color: remote.color || '#3B82F6',
              gcalId: remote.gcal_id || undefined,
              created_at: remote.created_at || new Date().toISOString(),
            });
          } else if (payload.eventType === 'DELETE') {
            const old = payload.old as any;
            await db.categories.delete(old.id);
          }
        } catch (err) {
          console.warn('Realtime categories error:', err);
        }
      }
    )
    .subscribe();

  return channel;
}