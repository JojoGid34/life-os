import Dexie, { type Table } from 'dexie';

export interface Item {
    id: string;
    notion_id?: string;
    title: string;
    content?: string;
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
    deleted_at: string | null;
    sync_status?: 'pending' | 'synced';
}

export class LifeOSDatabase extends Dexie {
    items!: Table<Item, string>;

    constructor() {
        super('LifeOSDatabase');
        this.version(1).stores({
            items: 'id, type, category, status, start_time, notion_id'
        });
    }
}

export const db = new Dexie('LifeOSDatabase') as LifeOSDatabase;
db.version(1).stores({
    items: 'id, type, category, status, start_time, notion_id'
});