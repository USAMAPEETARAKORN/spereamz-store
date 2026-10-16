// utils/seedData.js
import { db } from '@/db/dexie';

export async function seedDummyData() {
  try {
    const productCount = await db.products.count();
    
    if (productCount > 0) {
      alert("มีข้อมูลอยู่แล้วครับ!");
      return;
    }

    // 1. เพิ่มงานอีเวนต์ (สถานะ Open = กำลังจัดงาน)
    await db.events.add({
      event_id: 'evt_001',
      event_name: 'Art Market @ MBK',
      start_date: '13/08/69',
      end_date: '15/08/69',
      location: 'MBK Center',
      booth_fee: 1500,
      status: 'Open' // สำคัญมาก
    });

    // 2. เพิ่มหมวดหมู่
    await db.categories.bulkAdd([
      { cat_id: 'c1', cat_name: 'Sticker' },
      { cat_id: 'c2', cat_name: 'Tattoo Temp' },
    ]);

    // 3. เพิ่มสินค้า
    await db.products.bulkAdd([
      { pro_id: 'p1', name: 'Cute Cat Sticker', cat_id: 'c1', qty_home: 50, qty_event: 20, sale_price: 69, total_cost: 20, profit: 49 },
      { pro_id: 'p2', name: 'Hologram Sticker', cat_id: 'c1', qty_home: 30, qty_event: 10, sale_price: 89, total_cost: 30, profit: 59 },
      { pro_id: 'p3', name: 'Minimal Tattoo', cat_id: 'c2', qty_home: 100, qty_event: 50, sale_price: 150, total_cost: 40, profit: 110 },
      { pro_id: 'p4', name: 'Dragon Tattoo', cat_id: 'c2', qty_home: 20, qty_event: 0, sale_price: 250, total_cost: 80, profit: 170 },
    ]);

    alert("เสกข้อมูลสำเร็จ! รีเฟรชหน้าเว็บได้เลย");
  } catch (error) {
    console.error("Error seeding data:", error);
  }
}