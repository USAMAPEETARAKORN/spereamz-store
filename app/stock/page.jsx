// app/stock/page.jsx
"use client";
import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/db/dexie";
import { 
  Search, Edit, Trash2, X, 
  AlertTriangle, CheckCircle2, ChevronDown, Image as ImageIcon,
  CopyPlus, Camera
} from "lucide-react";

export default function StockPage() {
  const [activeTab, setActiveTab] = useState("Product");
  const [searchQuery, setSearchQuery] = useState("");
  const [catFilter, setCatFilter] = useState("All");
  const [openDropdownId, setOpenDropdownId] = useState(null);

  // === Modal States ===
  const [productModal, setProductModal] = useState({ isOpen: false, mode: "add", data: null });
  const [stockModal, setStockModal] = useState({ isOpen: false, data: null });
  const [catModal, setCatModal] = useState({ isOpen: false, mode: "add", data: null });
  const [deleteModal, setDeleteModal] = useState({ isOpen: false, type: "", id: null });
  const [successModal, setSuccessModal] = useState({ isOpen: false, message: "" });

  // === Form States ===
  // เพิ่ม image เข้าไปใน State
  const [productForm, setProductForm] = useState({
    pro_id: "", name: "", cat_id: "", qty_home: "", sale_price: "", image: ""
  });
  const [catForm, setCatForm] = useState({ cat_id: "", cat_name: "" });
  
  const [stockType, setStockType] = useState("Restock");
  const [stockAmount, setStockAmount] = useState("");

  // === Queries ===
  const categories = useLiveQuery(() => db.categories.toArray()) || [];
  const products = useLiveQuery(() => {
    let collection = db.products;
    if (catFilter !== "All") {
      collection = collection.where("cat_id").equals(catFilter);
    }
    return collection.toArray();
  }, [catFilter]) || [];

  const filteredProducts = products.filter(p => 
    p.name.toLowerCase().includes(searchQuery.toLowerCase()) || p.pro_id.includes(searchQuery)
  );
  const filteredCategories = categories.filter(c => 
    c.cat_name.toLowerCase().includes(searchQuery.toLowerCase()) || c.cat_id.includes(searchQuery)
  );

  const showSuccess = (message) => {
    setSuccessModal({ isOpen: true, message });
    setTimeout(() => setSuccessModal({ isOpen: false, message: "" }), 1500);
  };

  const closeDropdown = () => setOpenDropdownId(null);

  // === ฟังก์ชันช่วยย่อและบีบอัดรูปภาพ ===
  const compressImage = (file, maxSize = 400, quality = 0.75) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = (event) => {
        const img = new window.Image();
        img.src = event.target.result;
        img.onload = () => {
          let width = img.width;
          let height = img.height;

          // ย่อสัดส่วนให้ด้านที่ยาวที่สุดไม่เกิน 400px (ชัดพอดีสำหรับการ์ดสินค้า)
          if (width > height) {
            if (width > maxSize) {
              height = Math.round((height * maxSize) / width);
              width = maxSize;
            }
          } else {
            if (height > maxSize) {
              width = Math.round((width * maxSize) / height);
              height = maxSize;
            }
          }

          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");

          // เติมพื้นหลังสีขาว (ป้องกันรูป PNG พื้นหลังโปร่งใสกลายเป็นสีดำ)
          ctx.fillStyle = "#FFFFFF";
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);

          // แปลงเป็น JPEG คุณภาพ 75% (ไฟล์จะเหลือแค่ ~15-40 KB)
          const compressedBase64 = canvas.toDataURL("image/jpeg", quality);
          resolve(compressedBase64);
        };
        img.onerror = (err) => reject(err);
      };
      reader.onerror = (err) => reject(err);
    });
  };

  // === Image Upload Handler ===
   const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const compressed = await compressImage(file);
      setProductForm((prev) => ({ ...prev, image: compressed }));
    } catch (err) {
      console.error("Image compression error:", err);
      alert("ไม่สามารถโหลดรูปภาพได้ กรุณาลองไฟล์อื่น");
    }
  };

  // === Product Actions ===
  const openProductModal = (mode, data = null) => {
    closeDropdown();
    if (mode === "editPrice") {
      // ดึงข้อมูลภาพเดิมมาด้วย (ถ้ามี)
      setProductForm({ ...data, image: data.image || "" });
    } else {
      setProductForm({ pro_id: "", name: "", cat_id: categories[0]?.cat_id || "Uncategorized", qty_home: "", sale_price: "", image: "" });
    }
    setProductModal({ isOpen: true, mode, data });
  };

  const saveProduct = async () => {
    if (!productForm.pro_id || !productForm.name) return alert("กรุณากรอกข้อมูลให้ครบถ้วน");

    const dataToSave = {
      name: productForm.name,
      cat_id: productForm.cat_id,
      sale_price: Number(productForm.sale_price) || 0,
      image: productForm.image // บันทึกรูปภาพลงไปด้วย
    };

    if (productModal.mode === "add") {
      const exists = await db.products.get(productForm.pro_id);
      if (exists) return alert("รหัสสินค้านี้มีอยู่แล้ว");
      
      await db.products.add({
        ...dataToSave,
        pro_id: productForm.pro_id,
        qty_home: Number(productForm.qty_home) || 0,
        qty_event: 0
      });
      showSuccess("เพิ่ม สินค้าเรียบร้อย");
    } else {
      if (productForm.pro_id !== productModal.data.pro_id) {
        const exists = await db.products.get(productForm.pro_id);
        if (exists) return alert("รหัสสินค้านี้มีอยู่แล้ว กรุณาใช้รหัสอื่น");

        await db.transaction('rw', db.products, async () => {
          await db.products.add({
            ...productModal.data,
            ...dataToSave,
            pro_id: productForm.pro_id
          });
          await db.products.delete(productModal.data.pro_id);
        });
      } else {
        await db.products.update(productModal.data.pro_id, dataToSave);
      }
      showSuccess("Update เรียบร้อย");
    }
    setProductModal({ isOpen: false, mode: "add", data: null });
  };

  // === Stock Actions ===
  const openStockModal = (product) => {
    closeDropdown();
    setStockType("Restock");
    setStockAmount("");
    setStockModal({ isOpen: true, data: product });
  };

  const saveStock = async () => {
    const amount = Number(stockAmount);
    if (!amount || amount <= 0) return alert("กรุณาใส่จำนวนที่ถูกต้อง");
    
    let newHome = stockModal.data.qty_home || 0;
    let newEvent = stockModal.data.qty_event || 0;

    if (stockType === "Transfer") {
      if (amount > newHome) return alert("จำนวนสต็อกในบ้านมีไม่พอ");
      newHome -= amount;
      newEvent += amount;
    } else if (stockType === "Return") {
      if (amount > newEvent) return alert("จำนวนหน้างานมีไม่พอให้คืน");
      newHome += amount;
      newEvent -= amount;
    } else if (stockType === "Restock") {
      newHome += amount;
    }

    await db.products.update(stockModal.data.pro_id, { qty_home: newHome, qty_event: newEvent });
    setStockModal({ isOpen: false, data: null });
    showSuccess("Update เรียบร้อย");
  };

  // === Category Actions ===
  const openCatModal = (mode, data = null) => {
    if (mode === "edit") {
      setCatForm({ ...data });
    } else {
      setCatForm({ cat_id: "", cat_name: "" });
    }
    setCatModal({ isOpen: true, mode, data });
  };

  const saveCategory = async () => {
    if (catModal.mode === "add") {
      const exists = await db.categories.get(catForm.cat_id);
      if (exists) return alert("รหัสหมวดหมู่นี้มีอยู่แล้ว");
      await db.categories.add(catForm);
      showSuccess("เพิ่มหมวดหมู่เรียบร้อย");
    } else {
      await db.categories.update(catModal.data.cat_id, catForm);
      showSuccess("Update เรียบร้อย");
    }
    setCatModal({ isOpen: false, mode: "add", data: null });
  };

  const confirmDelete = async () => {
    if (deleteModal.type === "product") {
      await db.products.delete(deleteModal.id);
    } else if (deleteModal.type === "category") {
      await db.transaction('rw', db.categories, db.products, async () => {
        await db.categories.delete(deleteModal.id);
        await db.products.where('cat_id').equals(deleteModal.id).modify({ cat_id: 'Uncategorized' });
      });
    }
    setDeleteModal({ isOpen: false, type: "", id: null });
    closeDropdown();
  };

  return (
    <div className="min-h-screen pt-14 pb-32 bg-[#F9F9F9]">
      
      {/* 1. Header แถบสีดำด้านบนสุด */}
      <div className="fixed top-0 left-0 w-full h-14 bg-[#4A4A4A] text-white flex items-center px-6 z-40">
        <h1 className="text-xl sm:text-[32px] font-black tracking-wide">Spereamz Store</h1>
      </div>
      
      <div className="max-w-6xl mx-auto px-6 py-8 bg-transparent">
        
        {/* หัวข้อ Stock & Tabs */}
        <div className="flex flex-wrap justify-between items-center gap-3 mb-6">
          <div className="flex items-center gap-1">
            <h1 className="text-2xl sm:text-[36px] font-black text-gray-800">Stock</h1>
            <button 
              onClick={() => activeTab === "Product" ? openProductModal("add") : openCatModal("add")}
              className="mt-1 text-gray-700 hover:text-black transition-colors"
            >
              <CopyPlus size={28} strokeWidth={2.3} />
            </button>
          </div>

          <div className="flex gap-2">
            <button 
              onClick={() => setActiveTab("Product")}
              className={`px-5 sm:px-6 py-2 rounded-full text-sm font-semibold transition-all ${activeTab === "Product" ? "bg-[#4A4A4A] text-white shadow-sm" : "bg-gray-400 text-white hover:bg-gray-500"}`}
            >
              Product
            </button>
            <button 
              onClick={() => setActiveTab("Categories")}
              className={`px-5 sm:px-6 py-2 rounded-full text-sm font-semibold transition-all ${activeTab === "Categories" ? "bg-[#4A4A4A] text-white shadow-sm" : "bg-gray-400 text-white hover:bg-gray-500"}`}
            >
              Categories
            </button>
          </div>
        </div>

        {/* Search & Filters */}
         <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3 mb-6">
          <div className="relative">
            <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" strokeWidth={2.5} />
            <input 
              type="text" 
              placeholder="Search..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 pr-4 py-1.5 border border-gray-200 rounded-lg text-sm w-full sm:w-64 bg-white focus:outline-none focus:border-gray-400"
            />
          </div>
          
          {activeTab === "Product" && (
            <div className="relative">
              <select 
                value={catFilter}
                onChange={(e) => setCatFilter(e.target.value)}
                className="w-full sm:w-auto appearance-none py-1.5 pl-4 pr-10 border border-gray-200 rounded-lg text-sm bg-white text-gray-700 font-semibold focus:outline-none cursor-pointer"
              >
                <option value="All">Category</option>
                <option value="Uncategorized">ไม่มีหมวดหมู่</option>
                {categories.map(c => <option key={c.cat_id} value={c.cat_id}>{c.cat_name}</option>)}
              </select>
              <ChevronDown size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none" />
            </div>
          )}
        </div>

        {/* ============================== */}
        {/* TAB: PRODUCT                     */}
        {/* ============================== */}
        {activeTab === "Product" && (
          <div className="w-full overflow-x-auto pb-32">
            <table className="w-full min-w-[750px] text-center border-collapse">
              <thead>
                <tr className="border-b-2 border-gray-300 text-gray-800 font-bold text-[15px]">
                  <th className="py-4 px-2 w-[10%] text-center">Cat_ID</th>
                  <th className="py-4 px-2 w-[10%] text-center">Pro_ID</th>
                  <th className="py-4 px-4 w-[25%] text-left">Product</th>
                  <th className="py-4 px-2 text-center">Qty_Total</th>
                  <th className="py-4 px-2 text-center">Qty_Home</th>
                  <th className="py-4 px-2 text-center">Qty_Event</th>
                  <th className="py-4 px-2 text-center">Price</th>
                  <th className="py-4 px-4 text-center">Manage</th>
                </tr>
              </thead>
              <tbody>
                {filteredProducts.map(product => {
                  const qtyTotal = (product.qty_home || 0) + (product.qty_event || 0);
                  const isEventLow = product.qty_event === 0;
                  const isDropdownOpen = openDropdownId === product.pro_id;

                  return (
                    <tr key={product.pro_id} className="border-b border-gray-100 hover:bg-gray-50 transition-colors">
                      <td className="py-3 px-2 text-sm text-gray-800 font-bold text-center">{product.cat_id}</td>
                      <td className="py-3 px-2 text-sm text-gray-800 font-bold text-center">{product.pro_id}</td>
                      <td className="py-3 px-4 text-left">
                        <div className="flex items-center gap-4">
                          {/* โชว์รูปภาพในตาราง */}
                          <div className="w-10 h-10 bg-gray-200 rounded-xl flex items-center justify-center shrink-0 overflow-hidden">
                            {product.image ? (
                               <img src={product.image} alt={product.name} className="w-full h-full object-cover" />
                            ) : (
                               <ImageIcon size={18} className="text-gray-400" />
                            )}
                          </div>
                          <span className="font-bold text-[15px] text-gray-900">{product.name}</span>
                        </div>
                      </td>
                      <td className="py-3 px-2 text-center font-bold text-gray-900">{qtyTotal}</td>
                      <td className="py-3 px-2 text-center font-bold text-gray-900">{product.qty_home}</td>
                      <td className={`py-3 px-2 text-center font-bold ${isEventLow ? 'text-red-500' : 'text-gray-900'}`}>{product.qty_event}</td>
                      <td className="py-3 px-2 text-center font-bold text-gray-900">{product.sale_price} ฿</td>
                      
                      <td className={`py-3 px-4 text-center relative ${isDropdownOpen ? 'z-50' : 'z-0'}`}>
                        <button 
                          onClick={() => setOpenDropdownId(isDropdownOpen ? null : product.pro_id)}
                          className="bg-gray-100 text-gray-600 px-4 py-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 mx-auto hover:bg-gray-200 transition-colors"
                        >
                          Select <ChevronDown size={14} />
                        </button>
                        
                        {isDropdownOpen && (
                          <div className="absolute top-[80%] right-1/2 translate-x-1/2 mt-1 w-32 bg-white border border-gray-200 rounded-xl shadow-xl z-50 py-1">
                            <button onClick={() => openStockModal(product)} className="w-full text-center px-4 py-2 text-xs font-bold text-gray-700 hover:bg-gray-100 border-b border-gray-100">Edit Stock</button>
                            <button onClick={() => openProductModal("editPrice", product)} className="w-full text-center px-4 py-2 text-xs font-bold text-gray-700 hover:bg-gray-100 border-b border-gray-100">Edit price</button>
                            <button onClick={() => { setDeleteModal({ isOpen: true, type: "product", id: product.pro_id }); closeDropdown(); }} className="w-full text-center px-4 py-2 text-xs font-bold text-gray-700 hover:bg-gray-100 text-red-600">Delete</button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {filteredProducts.length === 0 && <div className="text-center py-10 text-gray-400 font-medium">ไม่พบสินค้า</div>}
          </div>
        )}

        {/* ============================== */}
        {/* TAB: CATEGORIES                */}
        {/* ============================== */}
        {activeTab === "Categories" && (
          <div className="w-full overflow-x-auto pb-32">
            <table className="w-full min-w-[750px] text-center border-collapse">
              <thead>
                <tr className="border-b-2 border-gray-300 text-gray-800 font-bold text-[15px]">
                  <th className="py-4 px-6 w-[25%] text-center">Cat_ID</th>
                  <th className="py-4 px-6 w-[55%] text-left">Category Name</th>
                  <th className="py-4 px-6 text-center">Manage</th>
                </tr>
              </thead>
              <tbody>
                {filteredCategories.map(cat => (
                  <tr key={cat.cat_id} className="border-b border-gray-100 hover:bg-gray-50 transition-colors">
                    <td className="py-4 px-6 text-[15px] font-bold text-gray-800 text-center">{cat.cat_id}</td>
                    <td className="py-4 px-6 text-[15px] font-bold text-gray-900 text-left">{cat.cat_name}</td>
                    <td className="py-4 px-6 flex justify-center gap-4">
                      <button onClick={() => openCatModal("edit", cat)} className="text-gray-400 hover:text-gray-800 transition-colors"><Edit size={18} /></button>
                      <button onClick={() => setDeleteModal({ isOpen: true, type: "category", id: cat.cat_id })} className="text-gray-400 hover:text-red-500 transition-colors"><Trash2 size={18} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filteredCategories.length === 0 && <div className="text-center py-10 text-gray-400 font-medium">ไม่พบหมวดหมู่</div>}
          </div>
        )}
      </div>

      {/* ============================================================ */}
      {/* MODALS SECTION                                               */}
      {/* ============================================================ */}

      {/* 1. Modal: Add Product & Edit Price */}
      {productModal.isOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-[24px] w-full max-w-sm overflow-hidden shadow-2xl">
            <div className="p-5 flex justify-between items-center border-b border-gray-100">
              <h2 className="text-xl font-bold text-gray-900">{productModal.mode === "add" ? "Add Product" : "Edit Price"}</h2>
              <button onClick={() => setProductModal({ isOpen: false })}><X size={24} className="text-gray-400 hover:text-gray-700" /></button>
            </div>
            
            <div className="p-6 space-y-5">
              <div className="flex gap-4 items-start mb-2">
                
                {/* กล่องอัปโหลดภาพ เปลี่ยนเป็น label เพื่อให้กดได้ */}
                <label className="w-22 h-22 bg-gray-100 rounded-xl flex items-center justify-center shrink-0 border border-gray-200 cursor-pointer overflow-hidden relative group">
                  <input 
                    type="file" 
                    accept="image/*" 
                    onChange={handleImageUpload} 
                    className="hidden" 
                  />
                  
                  {productForm.image ? (
                    <>
                      <img src={productForm.image} alt="Preview" className="w-full h-full object-cover" />
                      <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                         <Camera size={20} className="text-white" />
                      </div>
                    </>
                  ) : (
                    <ImageIcon size={30} className="text-gray-300 group-hover:text-gray-400 transition-colors" />
                  )}
                </label>

                <div className="flex-1 flex flex-col items-center">
                  <label className="block text-sm font-bold text-gray-700 mb-1">Product name</label>
                  <input 
                    type="text" value={productForm.name} onChange={e => setProductForm({...productForm, name: e.target.value})} 
                    className="w-full bg-gray-100 rounded-lg px-4 py-1 text-base font-medium border-none text-center focus:outline-none focus:ring-1 focus:ring-gray-300" 
                  />
                </div>
              </div>
              
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <label className="w-[85px] text-sm font-bold text-gray-700">Cat_ID</label>
                  <select 
                    value={productForm.cat_id} onChange={e => setProductForm({...productForm, cat_id: e.target.value})}
                    className="flex-1 bg-gray-100 rounded-lg px-4 py-2 text-sm font-medium border-none focus:outline-none"
                  >
                    <option value="Uncategorized">ไม่มีหมวดหมู่</option>
                    {categories.map(c => <option key={c.cat_id} value={c.cat_id}>{c.cat_name}</option>)}
                  </select>
                </div>
                
                <div className="flex items-center gap-3">
                  <label className="w-[85px] text-sm font-bold text-gray-700">Pro_ID</label>
                  <input 
                    type="text" value={productForm.pro_id} onChange={e => setProductForm({...productForm, pro_id: e.target.value})}
                    className="flex-1 bg-gray-100 rounded-lg px-4 py-2 text-sm font-medium border-none focus:outline-none"
                  />
                </div>

                {productModal.mode === "add" && (
                  <div className="flex items-center gap-3">
                    <label className="w-[85px] text-sm font-bold text-gray-700">Num_Stock</label>
                    <div className="flex-1 flex items-center gap-2">
                      <input 
                        type="number" value={productForm.qty_home} onChange={e => setProductForm({...productForm, qty_home: e.target.value})}
                        className="w-full bg-gray-100 rounded-lg px-4 py-2 text-sm font-medium border-none focus:outline-none"
                      />
                      <span className="text-sm font-bold text-gray-600 w-8">ชิ้น</span>
                    </div>
                  </div>
                )}

                <div className="flex items-center gap-3">
                  <label className="w-[85px] text-sm font-bold text-gray-700">Price</label>
                  <div className="flex-1 flex items-center gap-2">
                    <input 
                      type="number" value={productForm.sale_price} onChange={e => setProductForm({...productForm, sale_price: e.target.value})}
                      className="w-full bg-gray-100 rounded-lg px-4 py-2 text-sm font-medium border-none focus:outline-none "
                    />
                    <span className="text-sm font-bold text-gray-600 w-8">บาท</span>
                  </div>
                </div>
              </div>
            </div>
            
            <div className="p-4 border-t border-gray-100">
              <button onClick={saveProduct} className="w-full py-2 bg-[#4A4A4A] text-white rounded-full text-sm font-semibold hover:bg-gray-600 transition-colors">
                {productModal.mode === "add" ? "Add" : "Update"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. Modal: Edit Stock */}
      {stockModal.isOpen && stockModal.data && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-[24px] w-full max-w-sm overflow-hidden shadow-2xl">
            <div className="p-5 flex justify-between items-center border-b border-gray-100">
              <h2 className="text-xl font-bold text-gray-900">Edit Stock</h2>
              <button onClick={() => setStockModal({ isOpen: false })}><X size={24} className="text-gray-400 hover:text-gray-700" /></button>
            </div>
            
            <div className="p-6 space-y-6">
              <div className="flex gap-4 items-center justify-center">
                {/* โชว์รูปภาพใน Edit Stock */}
                <div className="w-22 h-22 bg-gray-100 rounded-xl flex items-center justify-center shrink-0 border border-gray-200 overflow-hidden">
                  {stockModal.data.image ? (
                     <img src={stockModal.data.image} alt={stockModal.data.name} className="w-full h-full object-cover" />
                  ) : (
                     <ImageIcon size={30} className="text-gray-300" />
                  )}
                </div>
                <div className="flex-1 flex flex-col items-center">
                   <label className="block text-sm font-bold text-gray-700 mb-1">Product name</label>
                   <div className="w-full bg-gray-100 rounded-lg px-4 py-1 text-base font-medium text-gray-700 text-center min-w-[120px]">{stockModal.data.name}</div>
                </div>
              </div>

              <div className="bg-gray-100 p-5 rounded-2xl space-y-4">
                <div className="flex items-center gap-3 border-b border-gray-200 pb-4">
                  <label className="text-sm font-bold text-gray-800 w-10">Type</label>
                  <select 
                    value={stockType} onChange={e => { setStockType(e.target.value); setStockAmount(""); }}
                    className="flex-1 bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm font-medium focus:outline-none shadow-sm"
                  >
                    <option value="Restock">Restock (เติมของเข้าบ้าน)</option>
                    <option value="Transfer">Transfer (โอนไปหน้างาน)</option>
                    <option value="Return">Return (โอนกลับเข้าบ้าน)</option>
                  </select>
                </div>

                <div className="pt-1">
                  {stockType === "Restock" && (
                    <div className="flex flex-wrap items-center gap-2 text-sm font-medium text-gray-600 leading-5">
                      <span>ปัจจุบันมีอยู่</span>
                      <span className="bg-white px-1 py-1 rounded-md text-gray-800 min-w-[32px] text-center shadow-sm">{stockModal.data.qty_home}</span>
                      <span>ชิ้น เติมเพิ่มจำนวน</span>
                      <input type="number" value={stockAmount} onChange={e => setStockAmount(e.target.value)} className="w-16 bg-white px-1 py-1 rounded-md text-center focus:outline-none shadow-sm" />
                      <span>ชิ้น</span>
                    </div>
                  )}

                  {stockType === "Transfer" && (
                    <div className="flex flex-wrap items-center gap-2 text-sm font-medium text-gray-600 leading-5">
                      <span>หน้างานมีอยู่</span>
                      <span className="bg-white px-1 py-1 rounded-md text-red-500 min-w-[32px] text-center shadow-sm">{stockModal.data.qty_event}</span>
                      <span>ชิ้น เพิ่มไปจำนวน</span>
                      <input type="number" value={stockAmount} onChange={e => setStockAmount(e.target.value)} className="w-16 bg-white px-1 py-1 rounded-md text-center focus:outline-none shadow-sm" />
                      <span>ชิ้น สต็อกในบ้าน</span>
                      <span className="bg-white px-1 py-1 rounded-md text-gray-800 min-w-[32px] text-center shadow-sm">{stockModal.data.qty_home}</span>
                      <span>ชิ้น</span>
                    </div>
                  )}

                  {stockType === "Return" && (
                    <div className="flex flex-wrap items-center gap-2 text-sm font-medium text-gray-600 leading-5">
                      <span>โอนกลับจำนวน</span>
                      <input type="number" value={stockAmount} onChange={e => setStockAmount(e.target.value)} className="w-16 bg-white px-1 py-1 rounded-md text-center focus:outline-none shadow-sm" />
                      <span>ชิ้น จาก</span>
                      <span className="bg-white px-1 py-1 rounded-md text-red-500 min-w-[32px] text-center shadow-sm">{stockModal.data.qty_event}</span>
                      <span>ชิ้น</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
            
            <div className="p-4 border-t border-gray-100">
              <button onClick={saveStock} className="w-full py-2 bg-[#4A4A4A] text-white rounded-full text-sm font-semibold hover:bg-gray-600 transition-colors">
                Update
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3. Modal: Add / Edit Category */}
      {catModal.isOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-[24px] w-full max-w-xs overflow-hidden shadow-2xl">
            <div className="p-5 flex justify-between items-center border-b border-gray-100">
              <h2 className="text-xl font-bold text-gray-900">{catModal.mode === "add" ? "Add Category" : "Edit Category"}</h2>
              <button onClick={() => setCatModal({ isOpen: false })}><X size={24} className="text-gray-400 hover:text-gray-700" /></button>
            </div>
            <div className="p-6 space-y-5">
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-2">Category ID <span className="text-xs text-gray-400">(EN)</span></label>
                <input 
                  type="text" value={catForm.cat_id} onChange={e => setCatForm({...catForm, cat_id: e.target.value})} 
                  disabled={catModal.mode === "edit"}
                  className="w-full bg-gray-100 rounded-lg px-4 py-2 text-sm font-semibold border-none disabled:opacity-60 focus:outline-none" 
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-2">Category Name</label>
                <input 
                  type="text" value={catForm.cat_name} onChange={e => setCatForm({...catForm, cat_name: e.target.value})} 
                  className="w-full bg-gray-100 rounded-lg px-4 py-2 text-sm font-semibold border-none focus:outline-none" 
                />
              </div>
            </div>
            <div className="p-4 border-t border-gray-100">
              <button onClick={saveCategory} disabled={!catForm.cat_id || !catForm.cat_name} className="w-full py-2 bg-[#4A4A4A] text-white rounded-full text-sm font-semibold hover:bg-gray-600 transition-colors">
                {catModal.mode === "add" ? "Add" : "Update"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. Modal: Delete Confirmation */}
      {deleteModal.isOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-[32px] p-5 flex flex-col items-center shadow-2xl max-w-[320px] w-full">
            <h2 className="text-2xl font-black text-gray-900 mb-1">Check sure!</h2>
            <p className="text-xs font-medium text-gray-500 mb-6 text-center">
              {deleteModal.type === "product" ? "ต้องการลบ สินค้านี้ทิ้ง?" : "ต้องการลบ หมวดหมู่นี้ทิ้ง?"}
            </p>
            <AlertTriangle size={70} className="text-[#FFD12D] mb-7" strokeWidth={1.5} />
            <div className="flex gap-4 w-full">
              <button onClick={confirmDelete} className="flex-1 py-3 bg-gray-400 text-white rounded-full text-sm font-medium hover:bg-gray-500 transition-colors">Confirm</button>
              <button onClick={() => setDeleteModal({ isOpen: false, type: "", id: null })} className="flex-1 py-3 bg-gray-100 text-gray-600 rounded-full text-sm font-medium hover:bg-gray-200 transition-colors">Cancel</button>
            </div>
          </div>
        </div>
      )}

      {/* 5. Modal: Success */}
      {successModal.isOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-[32px] p-5 flex flex-col items-center shadow-2xl min-w-[280px]">
            <h2 className="text-2xl font-black text-gray-900 mb-2">{successModal.message.includes("เพิ่ม") ? "Add Done" : "Update Done"}</h2>
            <p className="text-xs font-mediumtext-gray-500 mb-6">{successModal.message}</p>
            <CheckCircle2 size={70} className="text-[#00B127]" strokeWidth={2} />
          </div>
        </div>
      )}

    </div>
  );
}