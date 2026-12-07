import Dexie, { type Table } from 'dexie';

export interface Item {
  id: string;
  notion_id?: string | null;
  title: string;
  content?: string | null;
  type: 'event' | 'task' | 'note';
  category: string;
  status: string;
  priority: string;
  start_time?: string | null;
  end_time?: string | null;
  is_all_day: boolean;
  metadata: any;
  created_at: string;
  updated_at: string;
  deleted_at?: string | null;
  sync_status?: 'pending' | 'synced';
  gcal_event_id?: string | null;
  gcal_calendar_id?: string | null;
}

export interface Category {
  id: string;
  name: string;
  color: string;
  gcalId?: string | null;
  created_at: string;
}

export interface Field {
  id: string;
  categoryName: string;
  name: string;
  type: 'text' | 'number' | 'select' | 'multi_select' | 'date';
  options?: string[];
  created_at: string;
}

export class LifeOSDatabase extends Dexie {
  items!: Table<Item, string>;
  categories!: Table<Category, string>;
  fields!: Table<Field, string>;

  constructor() {
    super('LifeOSDatabase');
    
    // Versi 1 (Tabel awal)
    this.version(1).stores({
      items: 'id, type, category, status, start_time, notion_id, gcal_event_id',
      categories: 'id, name'
    });

    // 🛠️ PERBAIKAN: Versi 2 (Tambahan tabel fields agar tidak crash)
    this.version(2).stores({
      items: 'id, type, category, status, start_time, notion_id, gcal_event_id',
      categories: 'id, name',
      fields: 'id, categoryName'
    });

    this.on('populate', () => {
      this.categories.bulkAdd([
        { id: 'cat-1', name: 'TESTS', color: '#F43F5E', created_at: new Date().toISOString() },
        { id: 'cat-2', name: 'ASSIGNMENTS', color: '#F59E0B', created_at: new Date().toISOString() },
        { id: 'cat-3', name: 'CLUBS & ACTS', color: '#A855F7', created_at: new Date().toISOString() },
        { id: 'cat-4', name: 'TO & COMPS', color: '#10B981', created_at: new Date().toISOString() },
        { id: 'cat-5', name: 'TRAININGS', color: '#3B82F6', created_at: new Date().toISOString() },
      ]);
    });
  }
}

export const db = new Dexie('LifeOSDatabase') as LifeOSDatabase;
db.version(1).stores({
  items: 'id, type, category, status, start_time, notion_id, gcal_event_id',
  categories: 'id, name'
});
db.version(2).stores({
  items: 'id, type, category, status, start_time, notion_id, gcal_event_id',
  categories: 'id, name',
  fields: 'id, categoryName'
});

// Daftarkan event populate untuk instance db utama
db.on('populate', () => {
  db.categories.bulkAdd([
    { id: 'cat-1', name: 'TESTS', color: '#F43F5E', created_at: new Date().toISOString() },
    { id: 'cat-2', name: 'ASSIGNMENTS', color: '#F59E0B', created_at: new Date().toISOString() },
    { id: 'cat-3', name: 'CLUBS & ACTS', color: '#A855F7', created_at: new Date().toISOString() },
    { id: 'cat-4', name: 'TO & COMPS', color: '#10B981', created_at: new Date().toISOString() },
    { id: 'cat-5', name: 'TRAININGS', color: '#3B82F6', created_at: new Date().toISOString() },
  ]);
});