// db/dexie.js
import Dexie from 'dexie';

export const db = new Dexie('SpereamzDB');

db.version(1).stores({
  events: 'event_id, event_name, start_date, end_date, location, booth_fee, status',
  categories: 'cat_id, cat_name',
  inventory: 'inv_id, inv_name, category, inv_price, inv_num, price_per_each',
  products: 'pro_id, name, cat_id, qty_home, qty_event, sale_price, total_cost, profit',
  promotions: 'promo_id, promo_name, status, promo_type, conditions, eligible_products',
  orders: 'order_id, event_id, total, autoPromoDiscount, manualDiscountAmount, netTotal, paymentMethod, date, status',
  order_items: 'id, order_id, pro_id, name, price, qty',
  sync_queue: '++qid, table_name, action, record_id, created_at',
});

// ตัวแปรควบคุมความปลอดภัยระหว่าง Pull
let isPullingFromCloud = false;
let pendingQueueWrites = 0; // นับคิวที่กำลังเขียนลง IndexedDB
let lastLocalWriteAt = 0;   // เวลาล่าสุดที่ผู้ใช้แก้ข้อมูลในเครื่อง
const changeListeners = new Set();

export const setIsPullingFromCloud = (val) => {
  isPullingFromCloud = val;
};
export const getPendingQueueWrites = () => pendingQueueWrites;
export const getLastLocalWriteAt = () => lastLocalWriteAt;

export const subscribeLocalChanges = (cb) => {
  changeListeners.add(cb);
  return () => changeListeners.delete(cb);
};

const notifyLocalChange = () => {
  changeListeners.forEach((cb) => {
    try { cb(); } catch {}
  });
};

const SYNC_TABLES = [
  { name: 'events', pk: 'event_id' },
  { name: 'categories', pk: 'cat_id' },
  { name: 'products', pk: 'pro_id' },
  { name: 'promotions', pk: 'promo_id' },
  { name: 'orders', pk: 'order_id' },
  { name: 'order_items', pk: 'id' },
];

function enqueueChange(tableName, action, recordId, trans) {
  if (!recordId) return;
  pendingQueueWrites++;
  lastLocalWriteAt = Date.now();

  const writeQueue = async () => {
    try {
      await db.sync_queue.add({
        table_name: tableName,
        action,
        record_id: String(recordId),
        created_at: Date.now(),
      });
      lastLocalWriteAt = Date.now();
    } finally {
      pendingQueueWrites = Math.max(0, pendingQueueWrites - 1);
      notifyLocalChange();
    }
  };

  if (trans) {
    trans.on('complete', writeQueue);
    trans.on('abort', () => {
      pendingQueueWrites = Math.max(0, pendingQueueWrites - 1);
    });
  } else {
    writeQueue();
  }
}

SYNC_TABLES.forEach(({ name, pk }) => {
  const table = db.table(name);

  table.hook('creating', function (primKey, obj, trans) {
    if (isPullingFromCloud) return;
    const recordId = primKey || obj[pk];
    enqueueChange(name, 'upsert', recordId, trans);
  });

  table.hook('updating', function (modifications, primKey, obj, trans) {
    if (isPullingFromCloud) return;
    enqueueChange(name, 'upsert', primKey, trans);
  });

  table.hook('deleting', function (primKey, obj, trans) {
    if (isPullingFromCloud) return;
    enqueueChange(name, 'delete', primKey, trans);
  });
});