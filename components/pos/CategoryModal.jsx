// components/pos/CategoryModal.jsx
"use client";
import { useState, useEffect } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/db/dexie";
import { X, CheckCircle,Image } from "lucide-react";

export default function CategoryModal({ isOpen, onClose, mode = "add", editCategory = null }) {
  const [catName, setCatName] = useState("");
  const [sortType, setSortType] = useState("abc"); // abc, price_asc, price_desc
  const [selectedProducts, setSelectedProducts] = useState([]);
  const [isSuccess, setIsSuccess] = useState(false);

  // ดึงสินค้าทั้งหมด เพื่อมาโชว์ให้ติ๊ก
  const allProducts = useLiveQuery(() => db.products.toArray()) || [];

  // กรองสินค้าที่ "ไม่มีหมวดหมู่" หรือ "อยู่ในหมวดหมู่นี้อยู่แล้ว" (ซ่อนสินค้าที่อยู่หมวดหมู่อื่นไปแล้ว)
  const availableProducts = allProducts.filter(p => !p.cat_id || p.cat_id === editCategory?.cat_id);

  useEffect(() => {
    if (isOpen) {
      setIsSuccess(false);
      if (mode === "edit" && editCategory) {
        setCatName(editCategory.cat_name);
        // ดึงสินค้าที่ติ๊กไว้แล้ว
        const preSelected = allProducts.filter(p => p.cat_id === editCategory.cat_id).map(p => p.pro_id);
        setSelectedProducts(preSelected);
      } else {
        setCatName("");
        setSelectedProducts([]);
      }
    }
  }, [isOpen, mode, editCategory, allProducts]);

  if (!isOpen) return null;

  const toggleProduct = (pro_id) => {
    setSelectedProducts(prev => 
      prev.includes(pro_id) ? prev.filter(id => id !== pro_id) : [...prev, pro_id]
    );
  };

  const handleSave = async () => {
    try {
      let currentCatId;

      if (mode === "add") {
        currentCatId = `cat_${Date.now()}`;
        await db.categories.add({ cat_id: currentCatId, cat_name: catName });
      } else {
        currentCatId = editCategory.cat_id;
        await db.categories.update(currentCatId, { cat_name: catName });
        // เคลียร์หมวดหมู่ของสินค้าเดิมทั้งหมดในหมวดนี้ก่อน
        await db.products.where('cat_id').equals(currentCatId).modify({ cat_id: null });
      }

      // อัปเดต cat_id ให้กับสินค้าที่ถูกติ๊ก
      for (const pro_id of selectedProducts) {
        await db.products.update(pro_id, { cat_id: currentCatId });
      }

      setIsSuccess(true);
      setTimeout(() => { onClose(); }, 1500);
    } catch (error) {
      console.error(error);
    }
  };

  if (isSuccess) {
    return (
      <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center">
        <div className="bg-white rounded-2xl p-8 flex flex-col items-center">
          <h2 className="text-xl font-bold mb-1">{mode === "add" ? "Add Done" : "Update Done"}</h2>
          <p className="text-xs text-gray-500 mb-4">{mode === "add" ? "เพิ่มสำเร็จ" : "อัปเดตเรียบร้อย"}</p>
          <CheckCircle size={60} className="text-green-500" />
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-sm overflow-hidden flex flex-col max-h-[80vh]">
        <div className="p-4 flex justify-between items-center border-b border-gray-100">
          <h2 className="text-lg font-bold ">{mode === "add" ? "Add Catagory" : "Edit Catagory"}</h2>
          <button onClick={onClose}><X size={28} className="text-gray-400" /></button>
        </div>

        <div className="p-4 flex-1 overflow-y-auto">
          <div className="mb-4">
            <label className="block text-base font-semibold text-gray-700 mb-2">Catagory name</label>
            <input 
              type="text" 
              value={catName} 
              onChange={(e) => setCatName(e.target.value)}
              className="w-full bg-gray-100 border-none rounded-lg px-3 py-2 text-sm focus:ring-1 focus:ring-gray-300"
            />
          </div>

          <div className="mb-4">
            <select value={sortType} onChange={(e) => setSortType(e.target.value)} className="w-full bg-gray-100 border-none rounded-lg px-3 py-2 text-sm text-gray-600 appearance-none">
              <option value="abc">ABC order</option>
              <option value="price_asc">Price less to hight</option>
              <option value="price_desc">Price hight to less</option>
            </select>
          </div>

          <p className="text-base font-semibold text-gray-700 mb-3">Choose Product</p>
          <div className="space-y-3">
            {availableProducts.length === 0 && <p className="text-xs text-gray-400">ไม่มีสินค้าว่างให้เลือก</p>}
            {availableProducts.map(product => (
              <label key={product.pro_id} className="flex items-center gap-3 cursor-pointer">
                <input 
                  type="checkbox" 
                  checked={selectedProducts.includes(product.pro_id)}
                  onChange={() => toggleProduct(product.pro_id)}
                  className="w-4 h-4 rounded border-gray-300 text-gray-800 focus:ring-gray-800"
                />
                <div className="w-10 h-10 bg-gray-100 rounded-lg flex items-center justify-center shrink-0 overflow-hidden">
                  {product.image ? (
                    <img src={product.image} alt={product.name} className="w-full h-full object-cover" />
                  ) : (
                    <Image size={22} className="text-gray-400" strokeWidth={1.8} />
                  )}
                </div>
                <span className="text-sm font-medium">{product.name}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="p-4 border-t border-gray-100 flex gap-2">
          {mode === "edit" && (
            <button className="flex-1 py-1.5 bg-gray-100 text-gray-700 font-medium rounded-lg text-sm ">Delete</button>
          )}
          <button 
            onClick={handleSave}
            disabled={!catName}
            className="flex-1 py-1.5 bg-[#4A4A4A] text-white font-medium rounded-lg text-sm disabled:opacity-50"
          >
            {mode === "add" ? "Add" : "Update"}
          </button>
        </div>
      </div>
    </div>
  );
}