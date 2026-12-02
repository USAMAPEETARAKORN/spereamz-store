"use client";
import { useState, useEffect } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/db/dexie";
import { Edit, Trash2, Plus, X, AlertTriangle, CheckCircle2, Image as ImageIcon } from "lucide-react";

export default function ManagePromotion({ onClose }) {
  const [modalConfig, setModalConfig] = useState({ isOpen: false, mode: "add", promo: null });
  const [deleteModal, setDeleteModal] = useState({ isOpen: false, id: null });
  const [successModal, setSuccessModal] = useState({ isOpen: false, message: "" });

  const [formData, setFormData] = useState({
    promo_name: "",
    status: "ON",
    promo_type: "bulk_price",
    // conditions เก็บตัวแปรของทุกโปรโมชันรวมกัน
    conditions: { x_qty: "", y_price: "", y_qty: "", spend_amount: "", percent: "" },
    eligible_products: [] // เก็บ pro_id ที่ถูกติ๊ก
  });

  const promotions = useLiveQuery(() => db.promotions.toArray()) || [];
  const products = useLiveQuery(() => db.products.toArray()) || [];

  const openModal = (mode, promo = null) => {
    if (mode === "edit" && promo) {
      setFormData({
        promo_name: promo.promo_name,
        status: promo.status,
        promo_type: promo.promo_type,
        conditions: { ...promo.conditions },
        eligible_products: promo.eligible_products || []
      });
    } else {
      setFormData({
        promo_name: "", status: "ON", promo_type: "bulk_price",
        conditions: { x_qty: "", y_price: "", y_qty: "", spend_amount: "", percent: "" },
        eligible_products: []
      });
    }
    setModalConfig({ isOpen: true, mode, promo });
  };

  const handleSave = async () => {
    try {
      const dataToSave = {
        promo_name: formData.promo_name,
        status: formData.status,
        promo_type: formData.promo_type,
        conditions: formData.conditions,
        eligible_products: formData.eligible_products
      };

      if (modalConfig.mode === "add") {
        await db.promotions.add({ ...dataToSave, promo_id: `promo_${Date.now()}` });
      } else {
        await db.promotions.update(modalConfig.promo.promo_id, dataToSave);
      }
      setModalConfig({ isOpen: false, mode: "add", promo: null });
      showSuccess(modalConfig.mode === "add" ? "เพิ่ม Promotion เรียบร้อย" : "Update เรียบร้อย");
    } catch (error) {
      console.error("Error saving promo:", error);
    }
  };

  const confirmDelete = async () => {
    await db.promotions.delete(deleteModal.id);
    setDeleteModal({ isOpen: false, id: null });
  };

  const showSuccess = (message) => {
    setSuccessModal({ isOpen: true, message });
    setTimeout(() => setSuccessModal({ isOpen: false, message: "" }), 1500);
  };

  const toggleProduct = (pro_id) => {
    setFormData(prev => ({
      ...prev,
      eligible_products: prev.eligible_products.includes(pro_id)
        ? prev.eligible_products.filter(id => id !== pro_id)
        : [...prev.eligible_products, pro_id]
    }));
  };

  // ฟังก์ชันช่วยแปลประเภทโปรโมชันเป็นภาษาไทยตอนแสดงโชว์
  const getPromoDescription = (promo) => {
    const { promo_type, conditions } = promo;
    if (promo_type === "bulk_price") return `ซื้อ ${conditions.x_qty} ชิ้น เหมาในราคา ${conditions.y_price} บาท`;
    if (promo_type === "buy_x_get_y") return `ซื้อ ${conditions.x_qty} ชิ้น แถม ${conditions.y_qty} ชิ้น (ตัวถูกสุดฟรี)`;
    if (promo_type === "spend_x_get_y") return `ยอดซื้อรวม ${conditions.spend_amount} บาท แถมสินค้าฟรี ${conditions.y_qty} ชิ้น`;
    if (promo_type === "percent") return `ส่วนลด ${conditions.percent}%`;
    return "";
  };

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6 relative min-h-[500px]">
      
      {/* Header */}
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-gray-800">Manage Promotion</h2>
        {onClose && (
          <button onClick={onClose} className="text-gray-400 hover:text-gray-800 transition-colors p-1">
            <X size={28} />
          </button>
        )}
      </div>

      {/* รายการ Promotion */}
      <div className="space-y-4 max-h-[500px] overflow-y-auto pr-2">
        {promotions.length === 0 ? (
          <div className="text-center py-10 text-gray-400">ยังไม่มีโปรโมชัน</div>
        ) : (
          promotions.map((promo) => (
            <div key={promo.promo_id} className="border border-gray-200 rounded-xl p-4 flex justify-between items-center hover:shadow-sm transition-all bg-gray-50">
              <div>
                <h3 className="font-bold text-gray-800 text-base">{promo.promo_name}</h3>
                <p className="text-xs text-gray-500 mt-1">
                  {getPromoDescription(promo)}
                  <span className={`ml-3 font-bold ${promo.status === 'ON' ? 'text-green-500' : 'text-red-500'}`}>
                    ({promo.status})
                  </span>
                </p>
              </div>
              <div className="flex gap-3">
                <button onClick={() => openModal("edit", promo)} className="text-gray-400 hover:text-gray-800"><Edit size={18} /></button>
                <button onClick={() => setDeleteModal({ isOpen: true, id: promo.promo_id })} className="text-gray-400 hover:text-red-500"><Trash2 size={18} /></button>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="flex justify-center mt-6">
        <button onClick={() => openModal("add")} className="w-10 h-10 bg-white border border-gray-300 rounded-full flex items-center justify-center text-gray-600 hover:bg-gray-50 hover:text-black transition-all shadow-sm">
          <Plus size={20} strokeWidth={2.5} />
        </button>
      </div>

      {/* Modal Add / Edit */}
      {modalConfig.isOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg overflow-hidden shadow-xl flex flex-col max-h-[90vh]">
            <div className="p-4 flex justify-between items-center border-b border-gray-100">
              <h2 className="text-lg font-bold">{modalConfig.mode === "add" ? "Add Promotion" : "Edit Promotion"}</h2>
              <button onClick={() => setModalConfig({ isOpen: false })}><X size={24} className="text-gray-400" /></button>
            </div>
            
            <div className="p-5 overflow-y-auto space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Promotion Name</label>
                  <input type="text" value={formData.promo_name} onChange={e => setFormData({...formData, promo_name: e.target.value})} className="w-full bg-gray-100 border-none rounded-lg px-3 py-2 text-sm focus:ring-1" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Status</label>
                  <select value={formData.status} onChange={e => setFormData({...formData, status: e.target.value})} className="w-full bg-gray-100 border-none rounded-lg px-3 py-2 text-sm focus:ring-1">
                    <option value="ON">ON</option>
                    <option value="OFF">OFF</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Promotion Type</label>
                <select 
                  value={formData.promo_type} 
                  onChange={e => setFormData({...formData, promo_type: e.target.value, eligible_products: []})} 
                  className="w-full bg-gray-100 border-none rounded-lg px-3 py-2 text-sm focus:ring-1"
                >
                  <option value="bulk_price">ซื้อ x ชิ้น ในราคาเหมา y บาท</option>
                  <option value="buy_x_get_y">ซื้อ x แถม y (ตัวที่ราคาถูกสุดฟรี)</option>
                  <option value="spend_x_get_y">ยอดซื้อรวม x บาท แถมสินค้า y</option>
                  <option value="percent">ส่วนลดเปอร์เซ็นต์ %</option>
                </select>
              </div>

              {/* Dynamic Inputs Based on Type */}
              <div className="bg-blue-50/50 p-4 rounded-xl border border-blue-100/50 space-y-3">
                
                {formData.promo_type === "bulk_price" && (
                  <div className="flex items-center gap-2 text-sm">
                    <span>ซื้อครบ</span>
                    <input type="number" value={formData.conditions.x_qty} onChange={e => setFormData({...formData, conditions: {...formData.conditions, x_qty: Number(e.target.value)}})} className="w-16 bg-white border border-gray-200 rounded px-2 py-1 text-center" />
                    <span>ชิ้น ราคาเหมา</span>
                    <input type="number" value={formData.conditions.y_price} onChange={e => setFormData({...formData, conditions: {...formData.conditions, y_price: Number(e.target.value)}})} className="w-20 bg-white border border-gray-200 rounded px-2 py-1 text-center" />
                    <span>บาท</span>
                  </div>
                )}

                {formData.promo_type === "buy_x_get_y" && (
                  <div className="flex items-center gap-2 text-sm">
                    <span>ซื้อครบ</span>
                    <input type="number" value={formData.conditions.x_qty} onChange={e => setFormData({...formData, conditions: {...formData.conditions, x_qty: Number(e.target.value)}})} className="w-16 bg-white border border-gray-200 rounded px-2 py-1 text-center" />
                    <span>ชิ้น แถมฟรี</span>
                    <input type="number" value={formData.conditions.y_qty} onChange={e => setFormData({...formData, conditions: {...formData.conditions, y_qty: Number(e.target.value)}})} className="w-16 bg-white border border-gray-200 rounded px-2 py-1 text-center" />
                    <span>ชิ้น</span>
                  </div>
                )}

                {formData.promo_type === "spend_x_get_y" && (
                  <div className="flex items-center gap-2 text-sm">
                    <span>ยอดรวม</span>
                    <input type="number" value={formData.conditions.spend_amount} onChange={e => setFormData({...formData, conditions: {...formData.conditions, spend_amount: Number(e.target.value)}})} className="w-20 bg-white border border-gray-200 rounded px-2 py-1 text-center" />
                    <span>บาท แถมฟรี</span>
                    <input type="number" value={formData.conditions.y_qty} onChange={e => setFormData({...formData, conditions: {...formData.conditions, y_qty: Number(e.target.value)}})} className="w-16 bg-white border border-gray-200 rounded px-2 py-1 text-center" />
                    <span>ชิ้น</span>
                  </div>
                )}

                {formData.promo_type === "percent" && (
                  <div className="flex items-center gap-2 text-sm">
                    <span>ส่วนลด</span>
                    <input type="number" value={formData.conditions.percent} onChange={e => setFormData({...formData, conditions: {...formData.conditions, percent: Number(e.target.value)}})} className="w-16 bg-white border border-gray-200 rounded px-2 py-1 text-center" />
                    <span>%</span>
                  </div>
                )}
              </div>

              {/* เลือกสินค้าที่เข้าร่วมโปร */}
              <div>
                <p className="text-xs font-semibold text-gray-600 mb-2 mt-4">
                  {formData.promo_type === "spend_x_get_y" ? "เลือกสินค้าที่ใช้แถมฟรีได้ (ติ๊กอย่างน้อย 1 ชิ้น)" : "เลือกสินค้าที่เข้าร่วมโปรโมชัน"}
                </p>
                <div className="border border-gray-200 rounded-xl p-3 h-48 overflow-y-auto space-y-2 bg-gray-50">
                  {products.map(product => (
                    <label key={product.pro_id} className="flex items-center gap-3 cursor-pointer p-1 hover:bg-gray-100 rounded">
                      <input 
                        type="checkbox" 
                        checked={formData.eligible_products.includes(product.pro_id)}
                        onChange={() => toggleProduct(product.pro_id)}
                        className="w-4 h-4 rounded border-gray-300 text-gray-800"
                      />
                      <div className="w-8 h-8 bg-gray-200 rounded flex items-center justify-center shrink-0 overflow-hidden">
                        {product.image ? (
                          <img src={product.image} alt={product.name} className="w-full h-full object-cover" />
                        ) : (
                          <ImageIcon size={16} className="text-gray-400" />
                        )}
                      </div>
                      <span className="text-sm text-gray-800">{product.name}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-gray-100">
              <button 
                onClick={handleSave} 
                disabled={!formData.promo_name}
                className="w-full py-2.5 bg-[#4A4A4A] text-white font-medium rounded-lg text-sm disabled:opacity-50"
              >
                {modalConfig.mode === "add" ? "Add" : "Update"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Delete & Success (โค้ดเดิมจาก Event) */}
      {deleteModal.isOpen && (
         <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
           <div className="bg-white rounded-3xl p-8 flex flex-col items-center shadow-xl max-w-[300px] w-full">
             <h2 className="text-xl font-bold mb-1">Check sure!</h2>
             <p className="text-xs text-gray-500 mb-6">ต้องการลบ Promotion นี้ทิ้ง?</p>
             <AlertTriangle size={60} className="text-yellow-400 mb-6" strokeWidth={1.5} />
             <div className="flex gap-3 w-full">
               <button onClick={confirmDelete} className="flex-1 py-2 bg-gray-400 text-white rounded-full text-sm font-semibold hover:bg-gray-500">Confirm</button>
               <button onClick={() => setDeleteModal({ isOpen: false, id: null })} className="flex-1 py-2 bg-gray-100 text-gray-600 rounded-full text-sm font-semibold hover:bg-gray-200">Cancel</button>
             </div>
           </div>
         </div>
       )}
 
       {successModal.isOpen && (
         <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
           <div className="bg-white rounded-3xl p-8 flex flex-col items-center shadow-xl min-w-[280px]">
             <h2 className="text-xl font-bold mb-1">{successModal.message.includes("เพิ่ม") ? "Add Done" : "Update Done"}</h2>
             <p className="text-xs text-gray-500 mb-5">{successModal.message}</p>
             <CheckCircle2 size={60} className="text-green-500" strokeWidth={2} />
           </div>
         </div>
       )}

    </div>
  );
}