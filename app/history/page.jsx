// app/history/page.jsx
"use client";
import { useState, useMemo } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/db/dexie";
import { 
  Files, Settings, ArrowLeft, Search, Trash2, X, 
  AlertTriangle, CheckCircle2 
} from "lucide-react";

export default function HistoryPage() {
  // === State สำหรับจัดการ View ===
  const [viewMode, setViewMode] = useState("current"); // "current" | "archive"
  const [actionMenuOpen, setActionMenuOpen] = useState(false);
  const [editMode, setEditMode] = useState("none"); // "none" | "edit" | "delete"
  
  // === State สำหรับ Modals ===
  const [endEventModal, setEndEventModal] = useState(false);
  const [successModal, setSuccessModal] = useState({ isOpen: false, message: "" });
  const [deleteConfirmModal, setDeleteConfirmModal] = useState({ isOpen: false, type: "", data: null });
  const [archiveDetailModal, setArchiveDetailModal] = useState({ isOpen: false, event: null });

  // === State สำหรับ ค้นหาประวัติเก่า ===
  const [searchQuery, setSearchQuery] = useState("");

  // ==========================================
  // DATA QUERIES (Current Event)
  // ==========================================
  const activeEvent = useLiveQuery(() => db.events.where('status').equals('Open').first());
  
  const currentOrders = useLiveQuery(() => 
    activeEvent ? db.orders.where('event_id').equals(activeEvent.event_id).reverse().toArray() : []
  , [activeEvent]) || [];

  const currentOrderItems = useLiveQuery(() => {
    if (!currentOrders.length) return [];
    const orderIds = currentOrders.map(o => o.order_id);
    return db.order_items.where('order_id').anyOf(orderIds).toArray();
  }, [currentOrders]) || [];

  // ==========================================
  // DATA QUERIES (Archive Events)
  // ==========================================
  const closedEvents = useLiveQuery(() => db.events.where('status').equals('Closed').reverse().toArray()) || [];
  const allOrders = useLiveQuery(() => db.orders.toArray()) || [];
  const allOrderItems = useLiveQuery(() => db.order_items.toArray()) || [];

  // ==========================================
  // CALCULATIONS (Current Event)
  // ==========================================
  const totalRevenue = currentOrders.reduce((sum, order) => sum + order.netTotal, 0);
  const boothFee = activeEvent?.booth_fee || 0;
  const netProfit = totalRevenue - boothFee;

  const getTopSellers = (items) => {
    const counts = {};
    items.forEach(item => {
      counts[item.name] = (counts[item.name] || 0) + item.qty;
    });
    return Object.entries(counts).sort((a,b) => b[1] - a[1]).slice(0, 3);
  };
  const currentTopSellers = getTopSellers(currentOrderItems);

  // ==========================================
  // HANDLERS
  // ==========================================
  const showSuccess = (message) => {
    setSuccessModal({ isOpen: true, message });
    setTimeout(() => setSuccessModal({ isOpen: false, message: "" }), 1500);
  };

  const formatDate = (isoString) => {
    if (!isoString) return "";
    const date = new Date(isoString);
    const d = String(date.getDate()).padStart(2, '0');
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const y = String(date.getFullYear() + 543).slice(2);
    const time = date.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
    return `${d}/${m}/${y} ${time}`;
  };

  // 1. ลบสินค้ารายชิ้น (Edit Mode) - ลบแล้วคืนสต็อกหน้างาน
  const handleRemoveItem = async (orderId, item) => {
    setDeleteConfirmModal({ isOpen: true, type: "item", data: { orderId, item } });
  };

  // 2. ลบทั้งบิล (Delete Mode) - ลบถาวร ไม่คืนสต็อก
  const handleDeleteBill = (order) => {
    setDeleteConfirmModal({ isOpen: true, type: "bill", data: order });
  };

  const confirmDelete = async () => {
    const { type, data } = deleteConfirmModal;
    
    try {
      if (type === "item") {
        // ลบชิ้นเดียว และ คืนสต็อก
        await db.transaction('rw', db.orders, db.order_items, db.products, async () => {
          await db.order_items.delete(data.item.id);
          
          // คืนสต็อกหน้างาน (qty_event)
          const product = await db.products.get(data.item.pro_id);
          if (product) {
            await db.products.update(product.pro_id, { qty_event: product.qty_event + data.item.qty });
          }

          // หักเงินออกจากบิล
          const order = await db.orders.get(data.orderId);
          const deductAmount = data.item.price * data.item.qty;
          const newNetTotal = Math.max(0, order.netTotal - deductAmount);
          const newTotal = Math.max(0, order.total - deductAmount);

          if (newNetTotal === 0) {
            await db.orders.delete(data.orderId); // ถ้าเงินเหลือ 0 ลบบิลทิ้งเลย
          } else {
            await db.orders.update(data.orderId, { total: newTotal, netTotal: newNetTotal });
          }
        });
      } else if (type === "bill") {
        // ลบทั้งบิลทิ้ง (ไม่คืนสต็อก)
        await db.transaction('rw', db.orders, db.order_items, async () => {
          await db.orders.delete(data.order_id);
          await db.order_items.where('order_id').equals(data.order_id).delete();
        });
      } else if (type === "archiveEvent") {
        // ลบงานประวัติศาสตร์ทิ้งถาวร
        await db.transaction('rw', db.events, db.orders, db.order_items, async () => {
          await db.events.delete(data.event_id);
          const eventOrders = await db.orders.where('event_id').equals(data.event_id).toArray();
          const orderIds = eventOrders.map(o => o.order_id);
          await db.orders.where('event_id').equals(data.event_id).delete();
          await db.order_items.where('order_id').anyOf(orderIds).delete();
        });
      }
      setDeleteConfirmModal({ isOpen: false, type: "", data: null });
    } catch (err) {
      console.error(err);
      alert("เกิดข้อผิดพลาด");
    }
  };

  // 3. จบงาน (End Event)
  const handleEndEvent = async () => {
    if (!activeEvent) return;
    await db.events.update(activeEvent.event_id, { status: 'Closed' });
    setEndEventModal(false);
    showSuccess("ปิดงานเรียบร้อย\nบันทึกประวัติการขายสำเร็จ");
    // รีเซ็ตโหมด
    setEditMode("none");
    setActionMenuOpen(false);
  };

  // ==========================================
  // RENDER HELPERS
  // ==========================================
  const filteredArchives = closedEvents.filter(e => 
    e.event_name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="min-h-screen pt-14 pb-32 bg-[#F9F9F9]">
      
      <div className="fixed top-0 left-0 w-full h-14 bg-[#4A4A4A] text-white flex items-center px-4 sm:px-6 z-40">
        <h1 className="text-xl sm:text-[32px] font-black tracking-wide">Spereamz Store</h1>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        
        {/* ========================================================= */}
        {/* VIEW 1: CURRENT EVENT (หน้าสรุปยอดขายปัจจุบัน)              */}
        {/* ========================================================= */}
        {viewMode === "current" && (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-300">
            {/* Header */}
            <div className="flex items-center gap-1 mb-6">
              <h1 className="text-[36px] font-black text-gray-800">สรุปยอดขาย</h1>
              <button 
                onClick={() => setViewMode("archive")}
                className="mt-1 text-gray-500 hover:text-black transition-colors"
              >
                <Files size={30} strokeWidth={2.3} />
              </button>
            </div>

            {/* Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-10">
              
              {/* Box ซ้าย: ยอดรวม, ทุน, กำไร */}
              <div className="flex flex-col gap-3">
                <div className="bg-gray-100 rounded-xl p-5 border border-gray-200">
                  <p className="text-base font-bold text-gray-700 mb-2">ยอดรวมทั้งหมด</p>
                  <p className="text-2xl font-black text-center text-gray-900 my-2">{totalRevenue} THB</p>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-gray-100 rounded-xl p-4 border border-gray-200 text-center">
                    <p className="text-base font-bold text-gray-600 mb-1">ค่าบูธ</p>
                    <p className="text-lg font-semibold text-gray-900">{boothFee} THB</p>
                  </div>
                  <div className="bg-gray-100 rounded-xl p-4 border border-gray-200 text-center">
                    <p className="text-base font-bold text-gray-600 mb-1">กำไรสุทธิ</p>
                    <p className={`text-lg font-semibold ${netProfit >= 0 ? 'text-green-600' : 'text-red-500'}`}>
                      {netProfit} THB
                    </p>
                  </div>
                </div>
              </div>

              {/* Box ขวา: สินค้าขายดี */}
              <div className="bg-gray-100 rounded-xl p-6 border border-gray-200">
                <p className="text-base font-bold text-gray-700 mb-4">สินค้าขายดี</p>
                <div className="space-y-3">
                  {currentTopSellers.length === 0 ? (
                    <p className="text-sm text-gray-400">ยังไม่มีข้อมูลการขาย</p>
                  ) : (
                    currentTopSellers.map(([name, qty], idx) => (
                      <div key={name} className="flex justify-between items-center">
                        <p className="text-[15px] font-semibold text-gray-800">{idx + 1}. {name}</p>
                        <p className="text-[15px] font-semibold text-gray-800">{qty} ชิ้น</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            {/* Table Section */}
            <div className="relative">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-3xl font-black text-gray-900">ประวัติการขาย</h2>
                
                <div className="relative">
                  <button onClick={() => setActionMenuOpen(!actionMenuOpen)} className="text-gray-700 hover:text-black">
                    <Settings size={32} strokeWidth={2.3} />
                  </button>

                  {/* Dropdown Menu */}
                  {actionMenuOpen && (
                    <div className="absolute top-full right-0 mt-2 w-36 bg-gray-100 border border-gray-200 rounded-xl shadow-xl z-10 py-1 overflow-x-auto">
                      <button onClick={() => { setEndEventModal(true); setActionMenuOpen(false); }} className="w-full text-center px-4 py-2.5 text-xs font-bold text-gray-700 hover:bg-gray-200 border-b border-gray-200">End Event</button>
                      <button onClick={() => { setEditMode(editMode === "edit" ? "none" : "edit"); setActionMenuOpen(false); }} className={`w-full text-center px-4 py-2.5 text-xs font-bold ${editMode === "edit" ? "bg-gray-300 text-black" : "text-gray-700 hover:bg-gray-200"} border-b border-gray-200`}>Edit</button>
                      <button onClick={() => { setEditMode(editMode === "delete" ? "none" : "delete"); setActionMenuOpen(false); }} className={`w-full text-center px-4 py-2.5 text-xs font-bold ${editMode === "delete" ? "bg-gray-300 text-black" : "text-gray-700 hover:bg-gray-200"}`}>Delete</button>
                    </div>
                  )}
                </div>
              </div>

              {/* Table */}
              <div className="bg-white rounded-xl border border-gray-100 overflow-x-auto shadow-sm">
                <table className="w-full min-w-[600px] text-center border-collapse">
                  <thead>
                    <tr className="bg-gray-100 border-b border-gray-200 text-gray-800 font-bold text-base">
                      <th className="py-3 px-4 w-[10%]">No.</th>
                      <th className="py-3 px-4 w-[20%]">Date</th>
                      <th className="py-3 px-4 w-[40%] text-left">Order</th>
                      <th className="py-3 px-4 w-[15%]">Total</th>
                      <th className="py-3 px-4 w-[15%]">Payment</th>
                    </tr>
                  </thead>
                  <tbody>
                    {currentOrders.length === 0 ? (
                      <tr><td colSpan="5" className="py-10 text-gray-400 font-medium">ยังไม่มีประวัติการขายในงานนี้</td></tr>
                    ) : (
                      currentOrders.map((order, idx) => {
                        const items = currentOrderItems.filter(i => i.order_id === order.order_id);
                        // ถ้าอยู่โหมด edit หรือ delete จะมีพื้นที่ให้ถังขยะ
                        const totalDiscounts = (order.autoPromoDiscount || 0) + (order.manualDiscountAmount || 0);

                        return (
                          <tr key={order.order_id} className="border-b border-gray-100 hover:bg-gray-50 group">
                            <td className="py-4 px-4 text-sm font-bold text-gray-700">{currentOrders.length - idx}</td>
                            <td className="py-4 px-4 text-xs font-bold text-gray-700">{formatDate(order.date)}</td>
                            <td className="py-4 px-4 text-left">
                              <div className="flex flex-col gap-1">
                                {items.map(item => (
                                  <div key={item.id} className="flex justify-between items-center group/item">
                                    <p className="text-[13px] font-bold text-gray-800">
                                      {item.name} <span className="text-gray-500 ml-1">x{item.qty}</span>
                                    </p>
                                    {editMode === "edit" && (
                                      <button onClick={() => handleRemoveItem(order.order_id, item)} className="text-gray-300 hover:text-red-500 mr-2">
                                        <Trash2 size={16} />
                                      </button>
                                    )}
                                  </div>
                                ))}
                                {totalDiscounts > 0 && (
                                  <p className="text-[12px] font-bold text-[#00B127] mt-1">
                                    Promotion Discount - {totalDiscounts} ฿
                                  </p>
                                )}
                              </div>
                            </td>
                            <td className="py-4 px-4 text-sm font-bold text-gray-900">{order.netTotal} ฿</td>
                            <td className="py-4 px-4 text-xs font-bold text-gray-700 relative">
                              {order.paymentMethod === 'QR' ? 'QR Scan' : 'Cash'}
                              
                              {/* ถังขยะลบบิล (Delete Mode) */}
                              {editMode === "delete" && (
                                <button onClick={() => handleDeleteBill(order)} className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-red-500">
                                  <Trash2 size={20} />
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* VIEW 2: ARCHIVE EVENTS (หน้ารวมประวัติงานที่จบไปแล้ว)         */}
        {/* ========================================================= */}
        {viewMode === "archive" && (
          <div className="animate-in fade-in slide-in-from-right-4 duration-300">
            {/* Header Archive */}
            <div className="flex justify-between items-center mb-8">
              <button onClick={() => setViewMode("current")} className="text-gray-700 hover:text-black">
                <ArrowLeft size={32} strokeWidth={2.3} />
              </button>
              
              <div className="relative">
                <Search flex-wrap gap-3 size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" strokeWidth={2.5} />
                <input 
                  type="text" 
                  placeholder="Search Event..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 pr-4 py-2 border border-gray-200 rounded-lg text-sm w-full sm:w-72 focus:outline-none focus:border-gray-400 shadow-sm"
                />
              </div>
            </div>

            {/* Archive Table */}
            <div className="bg-white rounded-xl border border-gray-100 overflow-x-auto shadow-sm max-w-5xl mx-auto">
              <table className="w-full text-center border-collapse">
                <thead>
                  <tr className="bg-gray-100 border-b border-gray-200 text-gray-800 font-bold text-base">
                    <th className="py-4 px-4 w-[10%]">No.</th>
                    <th className="py-4 px-4 w-[20%]">Date</th>
                    <th className="py-4 px-4 w-[30%]">EVENT NAME</th>
                    <th className="py-4 px-4 w-[20%] text-left">Total</th>
                    <th className="py-4 px-4 w-[10%]"></th>
                  </tr>
                </thead>
                <tbody>
                  {filteredArchives.length === 0 ? (
                    <tr><td colSpan="5" className="py-10 text-gray-400 font-medium">ไม่มีประวัติงาน</td></tr>
                  ) : (
                    filteredArchives.map((event, idx) => {
                      // คำนวณ Total ของงานนั้นๆ
                      const evOrders = allOrders.filter(o => o.event_id === event.event_id);
                      const evTotal = evOrders.reduce((sum, o) => sum + o.netTotal, 0);

                      return (
                        <tr key={event.event_id} className="border-b border-gray-100 hover:bg-gray-50 transition-colors">
                          <td className="py-4 px-4 text-[15px] font-bold text-gray-800">{filteredArchives.length - idx}</td>
                          <td className="py-4 px-4 text-xs font-bold text-gray-600">{formatDate(event.start_date).split(' ')[0]}</td>
                          <td className="py-4 px-4 text-sm font-black text-gray-800 uppercase">{event.event_name}</td>
                          <td className="py-4 px-4 text-sm font-bold text-[#00B127] text-left">{evTotal} THB</td>
                          <td className="py-4 px-4 flex items-center justify-center gap-4">
                            <button onClick={() => setArchiveDetailModal({ isOpen: true, event })} className="px-4 py-1.5 bg-gray-400 text-white rounded-full text-xs font-bold hover:bg-gray-500 transition-colors shadow-sm">Detail</button>
                            <button onClick={() => setDeleteConfirmModal({ isOpen: true, type: "archiveEvent", data: event })} className="text-gray-500 hover:text-red-500"><Trash2 size={22} /></button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

      </div>

      {/* ============================================================ */}
      {/* MODALS SECTION                                               */}
      {/* ============================================================ */}

      {/* 1. Modal: Archive Detail */}
      {archiveDetailModal.isOpen && archiveDetailModal.event && (() => {
        const ev = archiveDetailModal.event;
        const evOrders = allOrders.filter(o => o.event_id === ev.event_id).reverse();
        const evOrderItems = allOrderItems.filter(i => evOrders.some(o => o.order_id === i.order_id));
        
        const total = evOrders.reduce((sum, o) => sum + o.netTotal, 0);
        const cashTotal = evOrders.filter(o => o.paymentMethod === 'Cash').reduce((sum, o) => sum + o.netTotal, 0);
        const qrTotal = evOrders.filter(o => o.paymentMethod === 'QR').reduce((sum, o) => sum + o.netTotal, 0);
        const discountTotal = evOrders.reduce((sum, o) => sum + (o.autoPromoDiscount || 0) + (o.manualDiscountAmount || 0), 0);
        const topSellers = getTopSellers(evOrderItems);

        return (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-[24px] w-full max-w-3xl max-h-[90vh] flex flex-col shadow-2xl overflow-x-auto">
              
              <div className="p-6 pb-2 relative shrink-0">
                <button onClick={() => setArchiveDetailModal({ isOpen: false, event: null })} className="absolute top-6 right-6 text-gray-400 hover:text-gray-800"><X size={24} /></button>
                <h2 className="text-2xl font-black text-gray-900 uppercase">{ev.event_name}</h2>
                <p className="text-xs font-bold text-gray-500">{formatDate(ev.start_date)}</p>
                
                <div className="grid grid-cols-2 gap-6 mt-6">
                  <div>
                    <div className="flex gap-4 items-baseline mb-2">
                      <span className="text-sm font-bold text-gray-600">ยอดรวมทั้งหมด</span>
                      <span className="text-xl font-black text-gray-900">{total} THB</span>
                    </div>
                    <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-xs font-bold">
                      <span className="text-[#00B127]">Cash</span><span className="text-[#00B127] text-right">{cashTotal} ฿</span>
                      <span className="text-[#00B127]">QR Scan</span><span className="text-[#00B127] text-right">{qrTotal} ฿</span>
                      <span className="text-red-500 mt-1">ค่าบูธ</span><span className="text-red-500 mt-1 text-right">{ev.booth_fee} ฿</span>
                      <span className="text-gray-700">ส่วนลด</span><span className="text-gray-700 text-right">{discountTotal} ฿</span>
                    </div>
                  </div>
                  <div>
                     <p className="text-sm font-bold text-gray-700 mb-2">สินค้าขายดี</p>
                     <div className="space-y-1">
                       {topSellers.map(([name, qty], idx) => (
                         <div key={name} className="flex justify-between items-center text-xs font-bold text-gray-800">
                           <span>{idx + 1}. {name}</span>
                           <span>{qty} ชิ้น</span>
                         </div>
                       ))}
                     </div>
                  </div>
                </div>
              </div>

              <div className="p-6 overflow-y-auto flex-1 mt-4">
                <table className="w-full text-center border-collapse text-sm">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-200 text-gray-600 font-bold text-xs">
                      <th className="py-2 px-2 w-[10%]">No.</th>
                      <th className="py-2 px-2 w-[20%]">Date</th>
                      <th className="py-2 px-2 w-[40%] text-left">Order</th>
                      <th className="py-2 px-2 w-[15%]">Total</th>
                      <th className="py-2 px-2 w-[15%]">Payment</th>
                    </tr>
                  </thead>
                  <tbody>
                    {evOrders.map((order, idx) => {
                       const items = evOrderItems.filter(i => i.order_id === order.order_id);
                       const promoDiscount = (order.autoPromoDiscount || 0) + (order.manualDiscountAmount || 0);
                       return (
                         <tr key={order.order_id} className="border-b border-gray-100 hover:bg-gray-50">
                           <td className="py-3 px-2 font-bold text-gray-700">{evOrders.length - idx}</td>
                           <td className="py-3 px-2 text-[10px] font-bold text-gray-600">{formatDate(order.date)}</td>
                           <td className="py-3 px-2 text-left">
                             <div className="flex flex-col gap-0.5">
                               {items.map(item => (
                                 <p key={item.id} className="text-xs font-bold text-gray-800">{item.name} <span className="text-gray-500">x{item.qty}</span></p>
                               ))}
                               {promoDiscount > 0 && <p className="text-[10px] font-bold text-[#00B127]">Promotion - {promoDiscount} ฿</p>}
                             </div>
                           </td>
                           <td className="py-3 px-2 font-bold text-gray-900">{order.netTotal} ฿</td>
                           <td className="py-3 px-2 text-xs font-bold text-gray-600">{order.paymentMethod === 'QR' ? 'QR Scan' : 'Cash'}</td>
                         </tr>
                       );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        );
      })()}

      {/* 2. Modal: Delete Confirmations */}
      {deleteConfirmModal.isOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-[32px] p-8 flex flex-col items-center shadow-2xl max-w-[320px] w-full">
            <h2 className="text-2xl font-black text-gray-900 mb-1">Check sure!</h2>
            <p className="text-xs font-bold text-gray-500 mb-6 text-center whitespace-pre-line">
              {deleteConfirmModal.type === "item" ? "ต้องการลบสินค้านี้?\n(สินค้าจะกลับเข้าสต็อกหน้างาน)" : 
               deleteConfirmModal.type === "bill" ? "ต้องการลบบิลนี้?\n(สินค้าจะไม่คืนสต็อก)" : 
               "ต้องการลบประวัติงานนี้ถาวร?"}
            </p>
            <AlertTriangle size={70} className="text-[#FFD12D] mb-8" strokeWidth={1.5} />
            <div className="flex gap-4 w-full">
              <button onClick={confirmDelete} className="flex-1 py-3 bg-gray-400 text-white rounded-full text-sm font-bold hover:bg-gray-500 transition-colors">Confirm</button>
              <button onClick={() => setDeleteConfirmModal({ isOpen: false, type: "", data: null })} className="flex-1 py-3 bg-gray-100 text-gray-600 rounded-full text-sm font-bold hover:bg-gray-200 transition-colors">Cancel</button>
            </div>
          </div>
        </div>
      )}

      {/* 3. Modal: End Event Confirm */}
      {endEventModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
           <div className="bg-white rounded-[32px] p-8 flex flex-col items-center shadow-2xl max-w-[320px] w-full">
            <h2 className="text-2xl font-black text-gray-900 mb-1">End Event</h2>
            <p className="text-xs font-bold text-gray-500 mb-6 text-center">
              ยืนยันการจบงานวันนี้?<br/>(ประวัติการขายจะถูกเก็บเรียบร้อย)
            </p>
            <CheckCircle2 size={70} className="text-[#00B127] mb-8" strokeWidth={1.5} />
            <div className="flex gap-4 w-full">
              <button onClick={handleEndEvent} className="flex-1 py-3 bg-[#4A4A4A] text-white rounded-full text-sm font-bold hover:bg-gray-700 transition-colors">Confirm</button>
              <button onClick={() => setEndEventModal(false)} className="flex-1 py-3 bg-gray-100 text-gray-600 rounded-full text-sm font-bold hover:bg-gray-200 transition-colors">Cancel</button>
            </div>
          </div>
        </div>
      )}

      {/* 4. Modal: Success */}
      {successModal.isOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-[32px] p-8 flex flex-col items-center shadow-2xl min-w-[280px]">
            <h2 className="text-2xl font-black text-gray-900 mb-2">Event Done</h2>
            <p className="text-xs font-bold text-gray-500 mb-6 text-center whitespace-pre-line">{successModal.message}</p>
            <CheckCircle2 size={70} className="text-[#00B127]" strokeWidth={2} />
          </div>
        </div>
      )}

    </div>
  );
}