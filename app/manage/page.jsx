"use client";
import { useState } from "react";
import { Tag, Building2, X } from "lucide-react";
import ManageEvent from "@/components/manage/ManageEvent";
import ManagePromotion from "@/components/manage/ManagePromotion";

export default function ManagePage() {
  const [activeMenu, setActiveMenu] = useState(null); 

  return (
    <div className="min-h-screen pt-14 pb-24 px-4 sm:px-6 bg-[#F9F9F9]">
      
      {/* Header */}
      <div className="fixed top-0 left-0 w-full h-14 bg-[#4A4A4A] text-white flex items-center px-4 sm:px-6 z-40">
        <h1 className="text-xl sm:text-[32px] font-black tracking-wide">Spereamz Store</h1>
      </div>

      {/* เงื่อนไข: ถ้ายังไม่ได้เลือกเมนู (activeMenu === null) ให้โชว์ปุ่ม 2 อัน */}
      {!activeMenu ? (
        <div className="max-w-4xl mx-auto mt-10 sm:mt-20 flex-col sm:flex-row items-center justify-center gap-6 sm:gap-10">
          <button 
            onClick={() => setActiveMenu('promotion')}
            className="w-64 h-40 rounded-2xl shadow-sm border border-gray-100 bg-white hover:shadow-md transition-all group flex flex-col items-center justify-center gap-4"
          >
            <div className="w-14 h-14 bg-gray-600 rounded-full flex items-center justify-center transition-transform group-hover:scale-105">
              <Tag size={28} className="text-white" />
            </div>
            <span className="text-lg font-bold text-gray-700">Promotion</span>
          </button>

          <button 
            onClick={() => setActiveMenu('event')}
            className="w-64 h-40 rounded-2xl shadow-sm border border-gray-100 bg-white hover:shadow-md transition-all group flex flex-col items-center justify-center gap-4"
          >
            <div className="w-14 h-14 bg-gray-600 rounded-full flex items-center justify-center transition-transform group-hover:scale-105">
              <Building2 size={28} className="text-white" />
            </div>
            <span className="text-lg font-bold text-gray-700">Manage event</span>
          </button>
        </div>
      ) : (
        // เงื่อนไข: ถ้าเลือกเมนูแล้ว ให้ซ่อนปุ่มด้านบน แล้วโชว์ Component นี้เต็มๆ
        <div className="max-w-5xl mx-auto mt-8">
          {activeMenu === 'event' && <ManageEvent onClose={() => setActiveMenu(null)} />}
          {activeMenu === 'promotion' && <ManagePromotion onClose={() => setActiveMenu(null)} />}
        </div>
      )}
    </div>
  );
}