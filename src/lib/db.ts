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
  type:
    | 'text' | 'long_text' | 'number' | 'select' | 'multi_select'
    | 'status' | 'date' | 'checkbox' | 'url' | 'email' | 'phone' | 'formula';
  options?: string[];
  optionColors?: Record<string, string>;
  formulaType?: 'days_left' | 'grade' | 'custom';
  formulaExpression?: string;
  created_at: string;
}

const DEFAULT_CATEGORIES: Category[] = [
  { id: 'cat-tests', name: 'TESTS', color: '#F43F5E', created_at: new Date().toISOString() },
  { id: 'cat-assignments', name: 'ASSIGNMENTS', color: '#F59E0B', created_at: new Date().toISOString() },
  { id: 'cat-clubs', name: 'CLUBS & ACTS', color: '#A855F7', created_at: new Date().toISOString() },
  { id: 'cat-comps', name: 'TO & COMPS', color: '#10B981', created_at: new Date().toISOString() },
  { id: 'cat-trainings', name: 'TRAININGS', color: '#3B82F6', created_at: new Date().toISOString() },
];

export class LifeOSDatabase extends Dexie {
  items!: Table<Item, string>;
  categories!: Table<Category, string>;
  fields!: Table<Field, string>;

  constructor() {
    super('LifeOSDatabase');

    this.version(1).stores({
      items: 'id, type, category, status, start_time, notion_id, gcal_event_id',
    });

    this.version(2).stores({
      items: 'id, type, category, status, start_time, notion_id, gcal_event_id',
      categories: 'id, name',
      fields: 'id, categoryName',
    }).upgrade(async (tx) => {
      const count = await tx.table('categories').count();
      if (count === 0) {
        await tx.table('categories').bulkAdd(DEFAULT_CATEGORIES);
      }
    });

    this.on('populate', () => {
      this.categories.bulkAdd(DEFAULT_CATEGORIES);
    });
  }
}

export const db = new Dexie('LifeOSDatabase') as LifeOSDatabase;

db.version(1).stores({
  items: 'id, type, category, status, start_time, notion_id, gcal_event_id',
});

db.version(2).stores({
  items: 'id, type, category, status, start_time, notion_id, gcal_event_id',
  categories: 'id, name',
  fields: 'id, categoryName',
}).upgrade(async (tx) => {
  const count = await tx.table('categories').count();
  if (count === 0) {
    await tx.table('categories').bulkAdd(DEFAULT_CATEGORIES);
  }
});

db.on('populate', () => {
  db.categories.bulkAdd(DEFAULT_CATEGORIES);
});

// Paksa seed aman kalau DB sudah terlanjur ada tapi categories kosong
export async function ensureDefaultCategories() {
  await db.transaction('rw', db.categories, async () => {
    const all = await db.categories.toArray();
    const seen = new Map<string, string>();

    // Hapus duplikat by name, sisakan satu
    for (const c of all) {
      const key = c.name.toUpperCase();
      if (seen.has(key)) {
        await db.categories.delete(c.id);
      } else {
        seen.set(key, c.id);
      }
    }

    const count = await db.categories.count();

    if (count === 0) {
      await db.categories.bulkAdd(DEFAULT_CATEGORIES);
      return;
    }

    for (const cat of DEFAULT_CATEGORIES) {
      const exists = await db.categories.where('name').equals(cat.name).first();
      if (!exists) {
        await db.categories.add(cat);
      }
    }
  });
}