import Dexie from 'dexie';

export const db = new Dexie('SpereamzDB');

db.version(1).stores({
  events: 'event_id, event_name, start_date, end_date, location, booth_fee, status',
  categories: 'cat_id, cat_name',
  inventory: 'inv_id, inv_name, category, inv_price, inv_num, price_per_each',
  products: 'pro_id, name, cat_id, qty_home, qty_event, sale_price, total_cost, profit',
  promotions: 'promo_id, promo_name, status, promo_type, conditions, eligible_products',
  orders: 'order_id, event_id, total, autoPromoDiscount, manualDiscountAmount, netTotal, paymentMethod, date, status',
  order_items: '++id, order_id, pro_id, name, price, qty',
});