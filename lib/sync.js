// lib/sync.js
import { db, setIsPullingFromCloud } from '@/db/dexie';
import { supabase } from '@/lib/supabase';

// แมปชื่อตารางกับ Primary Key ของแต่ละตาราง
const PK_MAP = {
  events: 'event_id',
  categories: 'cat_id',
  products: 'pro_id',
  promotions: 'promo_id',
  orders: 'order_id',
  order_items: 'id',
};

let isSyncing = false;

// 1. ส่งข้อมูลที่ค้างในเครื่อง (Offline Queue) ขึ้น Supabase
export async function pushToCloud() {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { ok: false, reason: 'offline' };
  }

  const queues = await db.sync_queue.orderBy('qid').toArray();
  if (queues.length === 0) return { ok: true, count: 0 };

  let syncedCount = 0;

  for (const q of queues) {
    const pk = PK_MAP[q.table_name];
    if (!pk) {
      await db.sync_queue.delete(q.qid);
      continue;
    }

    if (q.action === 'upsert') {
      const record = await db.table(q.table_name).get(q.record_id);
      if (record) {
        const { error } = await supabase
          .from(q.table_name)
          .upsert(record, { onConflict: pk });

        if (error) throw error;
      }
    } else if (q.action === 'delete') {
      const { error } = await supabase
        .from(q.table_name)
        .delete()
        .eq(pk, q.record_id);

      if (error) throw error;
    }

    // ส่งสำเร็จแล้วค่อยลบออกจากคิว
    await db.sync_queue.delete(q.qid);
    syncedCount++;
  }

  return { ok: true, count: syncedCount };
}

// 2. ดึงข้อมูลล่าสุดจาก Supabase ลงมาเก็บใน Dexie
export async function pullFromCloud() {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { ok: false, reason: 'offline' };
  }

  // ถ้ายังมีคิวค้างส่ง ห้ามดึงลงมาทับเด็ดขาด (กันข้อมูลที่เพิ่งขายตอนออฟไลน์หาย)
  const pending = await db.sync_queue.count();
  if (pending > 0) return { ok: false, reason: 'pending_push' };

  setIsPullingFromCloud(true);
  try {
    for (const tableName of Object.keys(PK_MAP)) {
      const { data, error } = await supabase.from(tableName).select('*');
      if (error) throw error;

      await db.transaction('rw', db.table(tableName), async () => {
        await db.table(tableName).clear();
        if (data && data.length > 0) {
          await db.table(tableName).bulkPut(data);
        }
      });
    }
    return { ok: true };
  } finally {
    setIsPullingFromCloud(false);
  }
}

// 3. ซิงค์ครบวงจร (Push ก่อน แล้วค่อย Pull)
export async function syncAll() {
  if (isSyncing) return { ok: false, reason: 'already_syncing' };
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { ok: false, reason: 'offline' };
  }

  isSyncing = true;
  try {
    await pushToCloud();
    await pullFromCloud();
    return { ok: true };
  } catch (err) {
    console.error('Sync error:', err);
    return { ok: false, error: err };
  } finally {
    isSyncing = false;
  }
}