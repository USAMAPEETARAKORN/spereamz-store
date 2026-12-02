import Dexie from 'dexie';

export const db = new Dexie('SpereamzDB');

db.version(1).stores({
  events: 'event_id, event_name, start_date, end_date, location, booth_fee, status',
  categories: 'cat_id, cat_name',
  inventory: 'inv_id, inv_name, category, inv_price, inv_num, price_per_each',
  products: 'pro_id, name, cat_id, qty_home, qty_event, sale_price, total_cost, profit', // image เก็บได้โดยไม่ต้องใส่ในนี้
  promotions: 'promo_id, promo_name, status, promo_type, conditions, eligible_products',
  orders: 'order_id, event_id, total, autoPromoDiscount, manualDiscountAmount, netTotal, paymentMethod, date, status',
  order_items: 'id, order_id, pro_id, name, price, qty', // เปลี่ยนจาก ++id เป็น id
  sync_queue: '++qid, table_name, action, record_id, created_at', // ตารางเก็บคิวรอซิงค์ขึ้น Supabase
});

// ตัวแปรป้องกันการซิงค์วนลูปตอนดึงข้อมูลจาก Supabase ลงมาเก็บในเครื่อง
export let isPullingFromCloud = false;
export const setIsPullingFromCloud = (val) => {
  isPullingFromCloud = val;
};

// รายชื่อตารางที่ต้องการซิงค์กับ Supabase
const SYNC_TABLES = [
  { name: 'events', pk: 'event_id' },
  { name: 'categories', pk: 'cat_id' },
  { name: 'products', pk: 'pro_id' },
  { name: 'promotions', pk: 'promo_id' },
  { name: 'orders', pk: 'order_id' },
  { name: 'order_items', pk: 'id' },
];

// ดักจับทุกการ Add / Update / Delete เพื่อนำไปเข้าคิวซิงค์อัตโนมัติ
SYNC_TABLES.forEach(({ name, pk }) => {
  const table = db.table(name);

  table.hook('creating', function (primKey, obj, trans) {
    if (isPullingFromCloud) return;
    const recordId = primKey || obj[pk];
    trans.on('complete', () => {
      db.sync_queue.add({
        table_name: name,
        action: 'upsert',
        record_id: recordId,
        created_at: Date.now(),
      });
    });
  });

  table.hook('updating', function (modifications, primKey, obj, trans) {
    if (isPullingFromCloud) return;
    trans.on('complete', () => {
      db.sync_queue.add({
        table_name: name,
        action: 'upsert',
        record_id: primKey,
        created_at: Date.now(),
      });
    });
  });

  table.hook('deleting', function (primKey, obj, trans) {
    if (isPullingFromCloud) return;
    trans.on('complete', () => {
      db.sync_queue.add({
        table_name: name,
        action: 'delete',
        record_id: primKey,
        created_at: Date.now(),
      });
    });
  });
});