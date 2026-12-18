// lib/sync.js
import {
  db,
  setIsPullingFromCloud,
  getPendingQueueWrites,
  getLastLocalWriteAt,
} from '@/db/dexie';
import { supabase } from '@/lib/supabase';

const PK_MAP = {
  events: 'event_id',
  categories: 'cat_id',
  products: 'pro_id',
  promotions: 'promo_id',
  orders: 'order_id',
  order_items: 'id',
};

let isSyncing = false;

// แปลงชนิดข้อมูลให้สะอาดก่อนส่งเข้า Supabase (กัน error เช่น "" ในช่องตัวเลข)
function sanitizeRecord(tableName, record) {
  const clean = { ...record };

  if (tableName === 'events') {
    clean.booth_fee = Number(clean.booth_fee) || 0;
  } else if (tableName === 'products') {
    clean.qty_home = Number(clean.qty_home) || 0;
    clean.qty_event = Number(clean.qty_event) || 0;
    clean.sale_price = Number(clean.sale_price) || 0;
    clean.total_cost = Number(clean.total_cost) || 0;
    clean.profit = Number(clean.profit) || 0;
  } else if (tableName === 'orders') {
    clean.total = Number(clean.total) || 0;
    clean.autoPromoDiscount = Number(clean.autoPromoDiscount) || 0;
    clean.manualDiscountAmount = Number(clean.manualDiscountAmount) || 0;
    clean.netTotal = Number(clean.netTotal) || 0;
  } else if (tableName === 'order_items') {
    clean.id = String(clean.id);
    clean.order_id = String(clean.order_id);
    clean.price = Number(clean.price) || 0;
    clean.qty = Number(clean.qty) || 1;
  }

  return clean;
}

// ช่วยเช็คให้แน่ใจว่าข้อมูลตัวแม่ (เช่น Event ของ Order) ถูกส่งขึ้น Supabase ก่อนตัวลูก
async function ensureParentExists(tableName, record) {
  if (tableName === 'orders' && record.event_id) {
    const ev = await db.events.get(record.event_id);
    if (ev) {
      await supabase.from('events').upsert(sanitizeRecord('events', ev), { onConflict: 'event_id' });
    }
  }
  if (tableName === 'order_items' && record.order_id) {
    const ord = await db.orders.get(record.order_id);
    if (ord) {
      await ensureParentExists('orders', ord);
      await supabase.from('orders').upsert(sanitizeRecord('orders', ord), { onConflict: 'order_id' });
    }
  }
}

// 1. ส่งข้อมูลที่ค้างในเครื่องขึ้น Supabase
export async function pushToCloud() {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { ok: false, reason: 'offline' };
  }

  const queues = await db.sync_queue.orderBy('qid').toArray();
  if (queues.length === 0) return { ok: true, count: 0 };

  let syncedCount = 0;

  for (const q of queues) {
    const pk = PK_MAP[q.table_name];
    if (!pk || !q.record_id) {
      await db.sync_queue.delete(q.qid);
      continue;
    }

    if (q.action === 'upsert') {
      const record = await db.table(q.table_name).get(q.record_id);
      if (record) {
        const cleanRecord = sanitizeRecord(q.table_name, record);
        let { error } = await supabase
          .from(q.table_name)
          .upsert(cleanRecord, { onConflict: pk });

        // ถ้าติด Foreign Key (ตัวแม่ยังไม่ขึ้นคลาวด์) ให้ส่งตัวแม่ขึ้นก่อนแล้วลองใหม่ 1 ครั้ง
        if (error && error.code === '23503') {
          await ensureParentExists(q.table_name, cleanRecord);
          const retry = await supabase
            .from(q.table_name)
            .upsert(cleanRecord, { onConflict: pk });
          error = retry.error;
        }

        if (error) {
          // ถ้าเป็นข้อมูลเสียถาวร (เช่น parent ถูกลบไปแล้วจริงๆ) ให้ข้ามคิวนี้เพื่อไม่ให้บล็อกคิวอื่น
          if (error.code === '23503' || error.code === '22P02') {
            console.warn('Skipped invalid queue item:', q, error);
            await db.sync_queue.delete(q.qid);
            continue;
          }
          throw error;
        }
      }
    } else if (q.action === 'delete') {
      const { error } = await supabase
        .from(q.table_name)
        .delete()
        .eq(pk, q.record_id);

      if (error) throw error;
    }

    await db.sync_queue.delete(q.qid);
    syncedCount++;
  }

  return { ok: true, count: syncedCount };
}

// 2. ดึงข้อมูลล่าสุดจาก Supabase ลงมาเก็บใน Dexie (แบบปลอดภัย ข้อมูลที่เพิ่งเพิ่มไม่มีทางหาย)
export async function pullFromCloud() {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { ok: false, reason: 'offline' };
  }

  // ถ้ายังมีคิวรอส่ง หรือผู้ใช้เพิ่งกดเพิ่ม/แก้ไขใน 3 วินาทีที่ผ่านมา ห้ามดึงมาทับเด็ดขาด!
  if (getPendingQueueWrites() > 0 || Date.now() - getLastLocalWriteAt() < 3000) {
    return { ok: false, reason: 'recent_local_write' };
  }
  if ((await db.sync_queue.count()) > 0) {
    return { ok: false, reason: 'pending_push' };
  }

  // ดึงข้อมูลจากเน็ตให้เสร็จก่อน (ระหว่างนี้ isPullingFromCloud ยังเป็น false ผู้ใช้เพิ่มข้อมูลได้ปกติ!)
  const fetched = {};
  for (const tableName of Object.keys(PK_MAP)) {
    const { data, error } = await supabase.from(tableName).select('*');
    if (error) throw error;
    fetched[tableName] = data || [];
  }

  // เช็คอีกรอบหลังโหลดเน็ตเสร็จ ว่ามีอะไรใหม่ถูกเพิ่มเข้ามาในเครื่องระหว่างที่โหลดไหม
  if (
    getPendingQueueWrites() > 0 ||
    Date.now() - getLastLocalWriteAt() < 3000 ||
    (await db.sync_queue.count()) > 0
  ) {
    return { ok: false, reason: 'user_wrote_during_fetch' };
  }

  // เขียนลง Dexie รวดเดียวใน Transaction เดียว (ใช้เวลาแค่ ~5ms ปลอดภัย 100%)
  setIsPullingFromCloud(true);
  try {
    await db.transaction(
      'rw',
      [db.events, db.categories, db.products, db.promotions, db.orders, db.order_items, db.sync_queue],
      async () => {
        if ((await db.sync_queue.count()) > 0) return;
        for (const tableName of Object.keys(PK_MAP)) {
          await db.table(tableName).clear();
          if (fetched[tableName].length > 0) {
            await db.table(tableName).bulkPut(fetched[tableName]);
          }
        }
      }
    );
    return { ok: true };
  } finally {
    setIsPullingFromCloud(false);
  }
}

// 3. ซิงค์ครบวงจร
export async function syncAll({ pushOnly = false } = {}) {
  if (isSyncing) return { ok: false, reason: 'already_syncing' };
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { ok: false, reason: 'offline' };
  }

  isSyncing = true;
  try {
    await pushToCloud();
    if (!pushOnly) {
      await pullFromCloud();
    }
    return { ok: true };
  } catch (err) {
    console.error('Sync error:', err);
    return { ok: false, error: err };
  } finally {
    isSyncing = false;
  }
}