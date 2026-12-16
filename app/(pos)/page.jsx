// app/(pos)/page.jsx
"use client";
import { useState, useEffect } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/db/dexie";
import { useCartStore } from "@/store/useCartStore";
import { Edit } from "lucide-react";
import PaymentModal from "@/components/pos/PaymentModal";
import CategoryModal from "@/components/pos/CategoryModal";
import { Edit } from "lucide-react";

export default function POSPage() {
  const [stockWarning, setStockWarning] = useState("");

  const showStockWarning = (message) => {
    setStockWarning(message);
    setTimeout(() => {
      setStockWarning((prev) => (prev === message ? "" : prev));
    }, 2500);
  };

  const handleAddToCart = (product) => {
    if (product.qty_event <= 0) return;
    const inCart = cartItems.find((item) => item.pro_id === product.pro_id);
    const currentQty = inCart ? inCart.qty : 0;

    if (currentQty >= product.qty_event) {
      showStockWarning(`⚠️ "${product.name}" มีสต็อกหน้างานแค่ ${product.qty_event} ชิ้น เพิ่มอีกไม่ได้แล้ว`);
      return;
    }
    addToCart(product);
  };

  const handleIncreaseQty = (item) => {
    const product = products.find((p) => p.pro_id === item.pro_id);
    const maxQty = product?.qty_event ?? 0;

    if (item.qty >= maxQty) {
      showStockWarning(`⚠️ "${item.name}" มีสต็อกหน้างานแค่ ${maxQty} ชิ้น เพิ่มอีกไม่ได้แล้ว`);
      return;
    }
    increaseQty(item.pro_id);
  };
  const [showMobileCart, setShowMobileCart] = useState(false);
  const [activeCategory, setActiveCategory] = useState("All");
  const [isPaymentOpen, setIsPaymentOpen] = useState(false);
  const [showCatDropdown, setShowCatDropdown] = useState(false);
  const [catModalConfig, setCatModalConfig] = useState({ isOpen: false, mode: "add", category: null });

  const activeEvent = useLiveQuery(() => db.events.where('status').equals('Open').first());

  const formatDateDisplay = (dateString) => {
    if (!dateString) return "";
    if (dateString.includes("/")) return dateString; 
    const [year, month, day] = dateString.split("-");
    if (!year || !month || !day) return dateString;
    return `${day}/${month}/${(parseInt(year) + 543).toString().slice(2)}`;
  };
  
  const percentPromotions = useLiveQuery(() => 
    db.promotions.filter(p => p.status === 'ON' && p.promo_type === 'percent').toArray()
  ) || [];
  const activePromotions = useLiveQuery(() => 
    db.promotions.filter(p => p.status === 'ON' && p.promo_type !== 'percent').toArray()
  ) || [];

  const categories = useLiveQuery(() => db.categories.toArray()) || [];
  const products = useLiveQuery(() => {
    if (activeCategory === "All") return db.products.toArray();
    return db.products.filter(p => p.cat_id === activeCategory).toArray();
  }, [activeCategory]) || [];

  const { 
    cartItems, netTotal, autoPromoDiscount, appliedPromos, promoHints, manualDiscountPercent, 
    manualDiscountAmount, setManualDiscount, setAutoPromoDiscount, addToCart, increaseQty, decreaseQty 
  } = useCartStore();

  useEffect(() => {
    if (cartItems.length === 0 || activePromotions.length === 0) {
      setAutoPromoDiscount(0, [], []);
      return;
    }

    let calculatedDiscount = 0;
    let appliedPromosList = []; // เก็บโปรทั้งหมดที่เข้าเงื่อนไข
    let hintsList = [];
    
    // 1. แตกสินค้าในตะกร้าออกมาเป็นชิ้นๆ (Pool) และคำนวณยอดรวมเพื่อใช้กับโปรแบบ "ยอดรวม"
    let itemPool = [];
    let cartTotal = 0;
    cartItems.forEach(item => {
      cartTotal += item.sale_price * item.qty;
      for (let i = 0; i < item.qty; i++) {
        itemPool.push({ id: item.pro_id, price: item.sale_price });
      }
    });

    // 2. ไล่เช็คทีละโปรโมชัน
    activePromotions.forEach(promo => {
      let promoDiscount = 0;

      if (promo.promo_type === 'bulk_price') {
        let eligibleItems = itemPool.filter(p => promo.eligible_products.includes(p.id));
        if (eligibleItems.length === 0) return;

        const { x_qty, y_price } = promo.conditions;

        // 🚨 เช็คแจ้งเตือน: ถ้าขาดอีก 1 หรือ 2 ชิ้น จะได้ราคาเหมา
        const remainder = eligibleItems.length % x_qty;
        if (remainder > 0 && x_qty - remainder <= 2) {
          hintsList.push(`💡 ${promo.promo_name}: หยิบเพิ่ม ${x_qty - remainder} ชิ้น ได้ราคาเหมา ${y_price} ฿`);
        }

        eligibleItems.sort((a, b) => b.price - a.price); // เรียงจากแพงไปถูก
        const sets = Math.floor(eligibleItems.length / x_qty);
        for (let i = 0; i < sets; i++) {
          let setTotal = 0;
          for (let j = 0; j < x_qty; j++) {
            const itemToUse = eligibleItems.shift();
            setTotal += itemToUse.price;
            const poolIdx = itemPool.findIndex(p => p === itemToUse);
            if (poolIdx > -1) itemPool.splice(poolIdx, 1);
          }
          if (setTotal > y_price) {
            promoDiscount += (setTotal - y_price);
          }
        }
      } 
      else if (promo.promo_type === 'buy_x_get_y') {
        let eligibleItems = itemPool.filter(p => promo.eligible_products.includes(p.id));
        if (eligibleItems.length === 0) return;

        const { x_qty, y_qty } = promo.conditions;
        const setSize = x_qty + y_qty; 
        const eligibleCount = eligibleItems.length;

        // 🚨 เช็คแจ้งเตือนโปร 1 แถม 1, 5 แถม 1 ฯลฯ
        const remainder = eligibleCount % setSize;
        if (remainder >= x_qty) {
          // ซื้อครบแล้ว แต่ยังไม่ได้หยิบของแถม!
          const missingFree = y_qty - (remainder - x_qty);
          if (missingFree > 0) {
            hintsList.push(`🔥 ${promo.promo_name}: ซื้อครบแล้ว! หยิบของแถมได้ฟรีอีก ${missingFree} ชิ้น`);
          }
        } else if (remainder > 0 && x_qty - remainder <= 2) {
          // ขาดอีกนิดจะครบเกณฑ์
          hintsList.push(`💡 ${promo.promo_name}: ซื้ออีก ${x_qty - remainder} ชิ้น ได้แถมฟรี ${y_qty} ชิ้น`);
        }

        eligibleItems.sort((a, b) => a.price - b.price); // เรียงจากถูกไปแพง (แถมของถูก)
        const sets = Math.floor(eligibleItems.length / setSize);
        for (let i = 0; i < sets; i++) {
          for (let j = 0; j < y_qty; j++) {
            const itemToUse = eligibleItems.shift();
            promoDiscount += itemToUse.price;
            const poolIdx = itemPool.findIndex(p => p === itemToUse);
            if (poolIdx > -1) itemPool.splice(poolIdx, 1);
          }
          for (let j = 0; j < x_qty; j++) {
            const itemToUse = eligibleItems.shift();
            const poolIdx = itemPool.findIndex(p => p === itemToUse);
            if (poolIdx > -1) itemPool.splice(poolIdx, 1);
          }
        }
      }
      else if (promo.promo_type === 'spend_x_get_y') {
        const { spend_amount, y_qty } = promo.conditions;
        let eligibleItems = itemPool.filter(p => promo.eligible_products.includes(p.id));
        
        if (cartTotal >= spend_amount) {
          const sets = Math.floor(cartTotal / spend_amount);
          const totalFreeQty = sets * y_qty; 
          const currentEligibleCount = eligibleItems.length;

          // 🚨 เช็คแจ้งเตือน: ยอดถึง แต่ยังหยิบของแถมไม่ครบ
          if (currentEligibleCount < totalFreeQty) {
            hintsList.push(`🔥 ${promo.promo_name}: ยอดถึงเกณฑ์! หยิบของแถมฟรีได้อีก ${totalFreeQty - currentEligibleCount} ชิ้น`);
          }

          if (eligibleItems.length > 0) {
            eligibleItems.sort((a, b) => a.price - b.price); 
            for (let i = 0; i < totalFreeQty && eligibleItems.length > 0; i++) {
              const itemToUse = eligibleItems.shift();
              promoDiscount += itemToUse.price;
              const poolIdx = itemPool.findIndex(p => p === itemToUse);
              if (poolIdx > -1) itemPool.splice(poolIdx, 1);
            }
          }
        } else {
           // 🚨 เช็คแจ้งเตือน: ขาดยอดอีกนิดหน่อย (ตั้งไว้ว่าถ้าขาดไม่เกิน 200 บาทให้เตือน)
           const diff = spend_amount - cartTotal;
           if (diff > 0 && diff <= 200) {
             hintsList.push(`💡 ${promo.promo_name}: ซื้อเพิ่มอีก ${diff} ฿ ได้รับแถมฟรี ${y_qty} ชิ้น`);
           }
        }
      }

      // ถ้าโปรนั้นได้ส่วนลด ให้เก็บชื่อและยอดส่วนลดเข้าไปใน List
      if (promoDiscount > 0) {
        calculatedDiscount += promoDiscount;
        appliedPromosList.push({ name: promo.promo_name, discount: promoDiscount });
      }
    });

    setAutoPromoDiscount(calculatedDiscount, appliedPromosList, hintsList);
  }, [cartItems, activePromotions]);

  // ฟังก์ชันชำระเงิน
  const processCheckout = async (paymentMethod) => {
    if (!activeEvent) {
      alert("กรุณาเลือกอีเวนต์ก่อนทำการขาย");
      return;
    }

    // สร้าง ID แบบไม่ซ้ำ (รองรับทั้ง HTTPS/localhost และทดสอบผ่าน IP มือถือ)
    const genId = (prefix) =>
      typeof crypto !== "undefined" && crypto.randomUUID
        ? `${prefix}_${crypto.randomUUID()}`
        : `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;

    try {
      await db.transaction('rw', db.orders, db.order_items, db.products, async () => {
        const orderId = genId('ord');

        await db.orders.add({
          order_id: orderId, // เพิ่ม order_id เข้าไปตรงๆ
          event_id: activeEvent.event_id, 
          total: netTotal + manualDiscountAmount + autoPromoDiscount, 
          autoPromoDiscount,
          manualDiscountAmount,
          netTotal,
          paymentMethod,
          date: new Date().toISOString(),
          status: 'completed'
        });

        for (const item of cartItems) {
          await db.order_items.add({
            id: genId('item'), // เพิ่ม id แบบไม่ซ้ำ เพื่อใช้ sync กับ Supabase
            order_id: orderId,
            pro_id: item.pro_id,
            name: item.name,
            price: item.sale_price,
            qty: item.qty
          });

          const product = await db.products.get(item.pro_id);
          if (product) {
            await db.products.update(item.pro_id, { 
              qty_event: Math.max(0, product.qty_event - item.qty) 
            });
          }
        }
      });

      useCartStore.getState().clearCart();
    } catch (error) {
      console.error("Checkout error:", error);
      alert("เกิดข้อผิดพลาดในการบันทึกบิล");
      throw error; // ส่งต่อ error เพื่อไม่ให้ Modal ขึ้นว่าชำระเงินสำเร็จทั้งที่พัง
    }
  };

  const safeTotal = isNaN(netTotal) ? 0 : (netTotal || 0);
 

  const openCatModal = (mode) => {
    setShowCatDropdown(false);
    const category = mode === "edit" ? categories.find(c => c.cat_id === activeCategory) : null;
    if (mode === "edit" && activeCategory === "All") return alert("กรุณาเลือกหมวดหมู่ที่ต้องการแก้ไขก่อน");
    setCatModalConfig({ isOpen: true, mode, category });
  };

  return (
    <div className="fixed inset-0 top-14 flex overflow-hidden bg-[#F9F9F9] pb-16"> 
      
      {/* Header */}
      <div className="fixed top-0 left-0 w-full h-14 bg-[#4A4A4A] text-white flex justify-between items-center px-4 sm:px-6 z-40">
        <h1 className="text-xl sm:text-[32px] font-black tracking-wide shrink-0">Spereamz Store</h1>
        <div className="text-right truncate ml-2">
          {activeEvent ? (
            <p className="text-xs sm:text-lg font-bold tracking-wide truncate">
              {formatDateDisplay(activeEvent.start_date)} <span className="ml-1 sm:ml-2 uppercase"> {activeEvent.event_name}</span>
            </p>
          ) : (
            <p className="text-xs sm:text-sm text-orange-300 font-medium">ยังไม่มี Event ที่เปิดอยู่</p>
          )}
        </div>
      </div>

      {/* แถบแจ้งเตือนเมื่อกดเกินสต็อก */}
      {stockWarning && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 bg-red-600 text-white px-4 py-2.5 rounded-xl shadow-xl text-xs sm:text-sm font-bold max-w-[92vw] text-center">
          {stockWarning}
        </div>
      )}

      {/* ฝั่งซ้าย: พื้นที่แสดงสินค้า */}
      <div className="flex-1 overflow-y-auto p-6">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 ">
            <p className="text-base sm:text-lg font-bold text-gray-700">Category</p>
            <div className="flex relative">
              <button onClick={() => setShowCatDropdown(!showCatDropdown)} className=" hover:bg-gray-200 rounded">
                <Edit size={18} className="text-gray-600" />
              </button>
              {showCatDropdown && (
                <div className="absolute top-full left-0 mt- w-30 bg-white shadow-lg border border-gray-100 rounded-lg overflow-hidden z-10">
                  <button onClick={() => openCatModal("add")} className="w-full text-left px-4 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-50 border-b border-gray-100">เพิ่มหมวดหมู่</button>
                  <button onClick={() => openCatModal("edit")} className="w-full text-left px-4 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-50">แก้ไขหมวดหมู่</button>
                </div>
              )}
            </div>
            <div className="flex justify-between bg-gray-100 p-1 gap-1  rounded-full w-fit ">
            <button onClick={() => setActiveCategory("All")} className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors ${activeCategory === "All" ? "bg-[#4A4A4A] text-white" : "text-gray-500 hover:bg-gray-200"}`}>All</button>
            {categories.map((cat) => (
              <button key={cat.cat_id} onClick={() => setActiveCategory(cat.cat_id)} className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors ${activeCategory === cat.cat_id ? "bg-[#4A4A4A] text-white" : "text-gray-500 hover:bg-gray-200"}`}>
                {cat.cat_name}
              </button>
            ))}
            </div>
          </div>
        </div>

        {/* Grid สินค้า */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
          {products.map((product) => {
            const isOutOfStock = product.qty_event <= 0;
            const inCartQty = cartItems.find((i) => i.pro_id === product.pro_id)?.qty || 0;
            const isMaxedOut = !isOutOfStock && inCartQty >= product.qty_event;
            return (
              <div key={product.pro_id} className={`bg-white p-3 rounded-[20px] border flex flex-col h-full transition-all ${isOutOfStock ? 'border-red-100 bg-red-50/20' : 'border-gray-100'}`}>
                
                <div className={`bg-gray-100 h-32 rounded-xl w-full mb-3 flex items-center justify-center text-gray-300 overflow-hidden ${isOutOfStock ? 'opacity-40' : ''}`}>
                  {product.image ? (
                    <img
                      src={product.image}
                      alt={product.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span>Image</span>
                  )}
                </div>

                
                
                <h3 className={`font-bold text-sm ${isOutOfStock ? 'text-gray-500' : 'text-gray-900'}`}>{product.name}</h3>
                
                <div className="flex items-baseline gap-1 mt-1 mb-3">
                  <span className={`font-bold ${isOutOfStock ? 'text-gray-400' : 'text-gray-900'}`}>฿ {product.sale_price}</span>
                  
                  {isOutOfStock ? (
                     <span className="text-xs text-red-600 font-black ml-1">(หมด)</span>
                  ) : (
                     <span className="text-[10px] text-gray-500 font-bold ml-1">(เหลือ {product.qty_event})</span>
                  )}
                </div>
                
                 <button
                  disabled={isOutOfStock}
                  onClick={() => handleAddToCart(product)}
                  className={`mt-auto w-full border font-medium text-xs py-2 rounded-lg transition-colors ${
                    isOutOfStock
                      ? "border-gray-200 text-gray-300 bg-gray-50 cursor-not-allowed"
                      : isMaxedOut
                      ? "border-orange-200 text-orange-600 bg-orange-50 hover:bg-orange-100"
                      : "border-gray-300 text-gray-700 hover:bg-gray-50"
                  }`}
                >
                  {isOutOfStock
                    ? "สินค้าหมด"
                    : isMaxedOut
                    ? `ครบจำนวนแล้ว (${inCartQty})`
                    : "Add to Cart"}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* ฝั่งขวา: ตะกร้าสินค้า (ขยายกว้างขึ้นเป็น 380-420px และตัวอักษรใหญ่กดง่ายขึ้น) */}
      <div
        className={`${
          showMobileCart ? "fixed inset-0 top-14 bottom-16 z-40 flex" : "hidden"
        } md:static md:flex w-full md:w-[380px] lg:w-[420px] bg-[#FAFAFA] flex-col border-l border-gray-200`}
      >
        {/* Header Order */}
        <div className="px-6 py-4 md:py-5">
          <div className="flex justify-between items-center border-b-2 border-gray-400 pb-2">
            <p className="text-2xl font-black text-gray-900">Order</p>
            <button
              onClick={() => setShowMobileCart(false)}
              className="md:hidden text-gray-500 hover:text-black p-1"
            >
              <X size={24} />
            </button>
          </div>
        </div>

        {/* รายการสินค้าในตะกร้า */}
        <div className="flex-1 overflow-y-auto px-6 space-y-4">
          {cartItems.length === 0 ? (
            <div className="h-full flex items-center justify-center text-gray-400 text-base">
              ยังไม่มีรายการ
            </div>
          ) : (
            cartItems.map((item) => (
              <div key={item.pro_id} className="flex justify-between items-center gap-2 py-1">
                <p className="font-semibold text-gray-900 text-base flex-1 line-clamp-2 leading-snug">
                  {item.name}
                </p>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => decreaseQty(item.pro_id)}
                    className="w-7 h-7 flex items-center justify-center rounded-md bg-gray-200/70 hover:bg-gray-300 text-gray-800 font-bold text-base"
                  >
                    −
                  </button>
                  <span className="min-w-[28px] text-center text-sm font-bold text-gray-900">
                    {item.qty}
                  </span>
                  <button
                    onClick={() => handleIncreaseQty(item)}
                    className={`w-7 h-7 flex items-center justify-center rounded-md font-bold text-base ${
                      item.qty >= (products.find((p) => p.pro_id === item.pro_id)?.qty_event ?? 0)
                        ? "bg-gray-100 text-gray-300 cursor-not-allowed"
                        : "bg-gray-200/70 hover:bg-gray-300 text-gray-800"
                    }`}
                  >
                    +
                  </button>
                </div>

                <p className="w-20 text-right font-bold text-gray-900 text-base shrink-0">
                  {item.sale_price * item.qty} ฿
                </p>
              </div>
            ))
          )}
        </div>

        {/* ส่วนลดโปรโมชัน (เส้นประ) */}
        <div className="px-6 pb-2 mt-4">
          <div className="border-t-2 border-dashed border-gray-300 pt-4 space-y-2">
            {appliedPromos &&
              appliedPromos.length > 0 &&
              appliedPromos.map((promo, idx) => (
                <div key={idx} className="flex justify-between items-center text-sm text-green-600 font-bold mb-1">
                  <span>{promo.name}</span>
                  <span>- {promo.discount} ฿</span>
                </div>
              ))}

            {promoHints && promoHints.length > 0 && (
              <div className="mt-2 bg-red-50 p-3 rounded-lg border border-red-100 space-y-1.5 shadow-sm">
                {promoHints.map((hint, idx) => (
                  <p
                    key={idx}
                    className={`text-xs font-bold leading-snug ${
                      hint.includes("🔥") ? "text-red-600" : "text-orange-600"
                    }`}
                  >
                    {hint}
                  </p>
                ))}
              </div>
            )}

            {/* Dropdown ส่วนลด % */}
            {cartItems.length > 0 && (
              <div className="flex items-center gap-2 mt-2 pt-1">
                <span className="text-gray-600 px-1 text-sm font-bold">%</span>
                <select
                  value={manualDiscountPercent}
                  onChange={(e) => setManualDiscount(Number(e.target.value))}
                  className="flex-1 bg-white border border-gray-300 text-gray-900 font-medium text-sm rounded-lg px-2.5 py-1.5 focus:outline-none"
                >
                  <option value={0}>ไม่ใช้ส่วนลด %</option>
                  {percentPromotions.map((promo) => {
                    const discountValue = promo.conditions?.percent || 0;
                    return (
                      <option key={promo.promo_id} value={discountValue}>
                        {promo.promo_name} (ลด {discountValue}%)
                      </option>
                    );
                  })}
                </select>
                {manualDiscountAmount > 0 && (
                  <span className="text-sm text-green-600 font-bold shrink-0">
                    - {manualDiscountAmount.toFixed(2)} ฿
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        {/* ยอดรวม & ปุ่ม Payment */}
        <div className="px-6 pb-6 pt-2 bg-[#FAFAFA]">
          <div className="flex justify-between items-center mb-4 font-black text-gray-900 border-t-2 border-dashed border-gray-300 pt-4">
            <span className="text-xl">Total :</span>
            <span className="text-xl">{safeTotal} ฿</span>
          </div>
          <button
            disabled={cartItems.length === 0 || !activeEvent}
            onClick={() => setIsPaymentOpen(true)}
            className="w-full bg-[#5A5A5A] text-white py-2.5 text-base font-bold rounded-xl disabled:bg-gray-300 disabled:cursor-not-allowed hover:bg-gray-700 transition-colors"
          >
            Payment
          </button>
        </div>
      </div>

      <PaymentModal isOpen={isPaymentOpen} onClose={() => setIsPaymentOpen(false)} netTotal={netTotal} onConfirm={processCheckout} />
      <CategoryModal isOpen={catModalConfig.isOpen} mode={catModalConfig.mode} editCategory={catModalConfig.category} onClose={() => setCatModalConfig({ ...catModalConfig, isOpen: false })} />
    </div>
  );
}