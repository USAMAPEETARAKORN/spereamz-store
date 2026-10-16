import { create } from 'zustand';

export const useCartStore = create((set, get) => ({
  cartItems: [],
  autoPromoDiscount: 0,
  appliedPromos: [], 
  promoHints: [],
  manualDiscountPercent: 0,
  subTotal: 0,
  manualDiscountAmount: 0,
  netTotal: 0,

  // 1. ฟังก์ชันคำนวณยอดหลัก
  calculateTotal: () => {
    const { cartItems, autoPromoDiscount, manualDiscountPercent } = get();
    const subTotal = cartItems.reduce((sum, item) => sum + (item.sale_price * item.qty), 0);
    
    // หักโปรออโต้ก่อน
    const netBeforeManual = Math.max(0, subTotal - autoPromoDiscount);
    
    // หักส่วนลดเปอร์เซ็นต์
    const manualDiscountAmount = netBeforeManual * (manualDiscountPercent / 100);
    const netTotal = Math.max(0, netBeforeManual - manualDiscountAmount);

    set({ subTotal, manualDiscountAmount, netTotal });
  },

  // 2. ฟังก์ชันเปลี่ยน % ส่วนลดมือ 
  setManualDiscount: (percent) => {
    set({ manualDiscountPercent: percent });
    get().calculateTotal();
  },

  // 3. ฟังก์ชันเซ็ตส่วนลดออโต้จากโปรโมชัน (รองรับหลายโปรโมชัน)
  setAutoPromoDiscount: (discountAmount, promos = [], hints = []) => {
    const state = get();
    // เช็คก่อนว่าค่าเปลี่ยนจริงไหม ป้องกัน Infinite Loop
    if (state.autoPromoDiscount === discountAmount && JSON.stringify(state.appliedPromos) === JSON.stringify(promos) && JSON.stringify(state.promoHints) === JSON.stringify(hints)) {
      return;
    }

    set({ autoPromoDiscount: discountAmount, appliedPromos: promos, promoHints: hints });
    get().calculateTotal();
  },

  // เพิ่มสินค้าลงตะกร้า
  addToCart: (product) => {
    set((state) => {
      const existing = state.cartItems.find(item => item.pro_id === product.pro_id);
      let newCart = [];
      if (existing) {
        newCart = state.cartItems.map(item => 
          item.pro_id === product.pro_id 
            ? { ...item, qty: Math.min(item.qty + 1, product.qty_event) } 
            : item
        );
      } else {
        newCart = [...state.cartItems, { ...product, qty: 1 }];
      }
      return { cartItems: newCart };
    });
    get().calculateTotal();
  },

  increaseQty: (pro_id) => {
    set((state) => ({
      cartItems: state.cartItems.map(item => item.pro_id === pro_id ? { ...item, qty: item.qty + 1 } : item)
    }));
    get().calculateTotal();
  },

  decreaseQty: (pro_id) => {
    set((state) => ({
      cartItems: state.cartItems.map(item => item.pro_id === pro_id ? { ...item, qty: item.qty - 1 } : item).filter(item => item.qty > 0)
    }));
    get().calculateTotal();
  },
  
  // เคลียร์ตะกร้า
  clearCart: () => {
    set({ cartItems: [], autoPromoDiscount: 0, appliedPromos: [], promoHints: [], manualDiscountPercent: 0, subTotal: 0, manualDiscountAmount: 0, netTotal: 0 });
  }
}));