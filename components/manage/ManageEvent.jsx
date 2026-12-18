"use client";
import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/db/dexie";
import { Edit, Trash2, Plus, X, AlertTriangle, CheckCircle2 } from "lucide-react";

// รับ prop 'onClose' จากหน้าหลัก
export default function ManageEvent({ onClose }) {
  const [modalConfig, setModalConfig] = useState({ isOpen: false, mode: "add", event: null });
  const [deleteModal, setDeleteModal] = useState({ isOpen: false, id: null });
  const [successModal, setSuccessModal] = useState({ isOpen: false, message: "" });

  const [formData, setFormData] = useState({
    event_name: "",
    start_date: "",
    end_date: "",
    location: "",
    booth_fee: "",
    status: "Coming",
  });

  const events = useLiveQuery(() => db.events.toArray()) || [];

  const formatDateDisplay = (dateString) => {
    if (!dateString) return "";
    // ถ้าข้อมูลเก่าเป็น 13/08/69 อยู่แล้ว ให้โชว์เลย
    if (dateString.includes("/")) return dateString; 
    
    // แปลง 2025-10-13 -> 13/10/25 (หรือ 68 ถ้าบวก 43 ปีแบบ พ.ศ.)
    const [year, month, day] = dateString.split("-");
    if (!year || !month || !day) return dateString;
    
    // ถ้าอยากให้แสดงปี พ.ศ. เอา year + 543 ได้ครับ แต่ถ้าแค่เอา 2 หลักท้ายใช้ year.slice(2)
    return `${day}/${month}/${(parseInt(year) + 543).toString().slice(2)}`;
  };

  const openModal = (mode, event = null) => {
    if (mode === "edit" && event) {
      setFormData(event);
    } else {
      setFormData({ event_name: "", start_date: "", end_date: "", location: "", booth_fee: "", status: "Coming" });
    }
    setModalConfig({ isOpen: true, mode, event });
  };

  const handleSave = async () => {
    try {
      const payload = {
        ...formData,
        booth_fee: Number(formData.booth_fee) || 0,
      };
      if (modalConfig.mode === "add") {
        const newId = `ev_${Date.now()}`;
        await db.events.add({ ...payload, event_id: newId });
      } else {
        await db.events.update(modalConfig.event.event_id, payload);
      }
      setModalConfig({ isOpen: false, mode: "add", event: null });
      showSuccess(modalConfig.mode === "add" ? "เพิ่ม Event เรียบร้อย" : "Update เรียบร้อย");
    } catch (error) {
      console.error("Error saving event:", error);
    }
  };

  const confirmDelete = async () => {
    try {
      await db.events.delete(deleteModal.id);
      setDeleteModal({ isOpen: false, id: null });
    } catch (error) {
      console.error("Error deleting event:", error);
    }
  };

  const showSuccess = (message) => {
    setSuccessModal({ isOpen: true, message });
    setTimeout(() => setSuccessModal({ isOpen: false, message: "" }), 1500);
  };

  return (
    // กล่องหลักสำหรับ Manage Event
    <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6 relative min-h-[500px]">
      
      {/* Header + ปุ่มกากบาทปิดหน้า (X) */}
      <div className="flex justify-between items-center mb-8">
        <h2 className="text-2xl font-bold text-gray-800">Manage event</h2>
        
        {/* ปุ่มกากบาทที่รับฟังก์ชันมาจาก ManagePage */}
        {onClose && (
          <button 
            onClick={onClose} 
            className="text-gray-400 hover:text-gray-800 transition-colors p-1"
          >
            <X size={28} />
          </button>
        )}
      </div>

      {/* ตารางแสดงข้อมูล */}
      <div className="overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="text-xs text-gray-500 uppercase bg-gray-50 border-b">
            <tr>
              <th className="px-4 py-3 font-semibold">Start-End Date</th>
              <th className="px-4 py-3 font-semibold">Event Name</th>
              <th className="px-4 py-3 font-semibold text-center">Place</th>
              <th className="px-4 py-3 font-semibold text-center">Booth Fee</th>
              <th className="px-4 py-3 font-semibold text-center">Status</th>
              <th className="px-4 py-3 font-semibold text-center">Manage</th>
            </tr>
          </thead>
          <tbody>
            {events.length === 0 ? (
              <tr>
                <td colSpan="6" className="text-center py-10 text-gray-400">ยังไม่มีข้อมูล Event</td>
              </tr>
            ) : (
              events.map((ev) => (
                <tr key={ev.event_id} className="border-b last:border-0 hover:bg-gray-50 transition-colors">
                  <td className="px-4 py-4 font-medium text-gray-800"> {formatDateDisplay(ev.start_date)} {ev.end_date ? ` - ${formatDateDisplay(ev.end_date)}` : ''} </td>
                  <td className="px-4 py-4 font-medium text-gray-800">{ev.event_name}</td>
                  <td className="px-4 py-4 text-center text-gray-600">{ev.location}</td>
                  <td className="px-4 py-4 text-center font-bold text-gray-800">{ev.booth_fee} ฿</td>
                  <td className="px-4 py-4 text-center">
                    <span className={`text-[11px] font-bold px-2 py-1 rounded-md 
                      ${ev.status === 'Open' ? 'text-green-600 bg-green-50' : 
                        ev.status === 'Closed' ? 'text-gray-500 bg-gray-100' : 'text-orange-500 bg-orange-50'}`}>
                      {ev.status.toUpperCase()}
                    </span>
                  </td>
                  <td className="px-4 py-4 text-center">
                    <div className="flex justify-center gap-3">
                      <button onClick={() => openModal("edit", ev)} className="text-gray-400 hover:text-gray-800 transition-colors"><Edit size={18} /></button>
                      <button onClick={() => setDeleteModal({ isOpen: true, id: ev.event_id })} className="text-gray-400 hover:text-red-500 transition-colors"><Trash2 size={18} /></button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* ปุ่ม Plus เพิ่ม Event ตรงกลางด้านล่างตาราง */}
      <div className="flex justify-center mt-6">
        <button 
          onClick={() => openModal("add")}
          className="w-10 h-10 bg-white border border-gray-300 rounded-full flex items-center justify-center text-gray-600 hover:bg-gray-50 hover:text-black transition-all shadow-sm"
        >
          <Plus size={20} strokeWidth={2.5} />
        </button>
      </div>

      {/* ================= MODALS (Popup เพิ่ม/แก้/ลบ) เหมือนเดิมเป๊ะ ================= */}
      
      {/* 1. Modal Add / Edit */}
      {modalConfig.isOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md overflow-hidden shadow-xl flex flex-col">
            <div className="p-4 flex justify-between items-center border-b border-gray-100">
              <h2 className="text-lg font-bold">{modalConfig.mode === "add" ? "Add Event" : "Edit Event"}</h2>
              <button onClick={() => setModalConfig({ isOpen: false })}><X size={24} className="text-gray-400" /></button>
            </div>
            
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Event Name</label>
                <input type="text" value={formData.event_name} onChange={e => setFormData({...formData, event_name: e.target.value})} className="w-full bg-gray-100 border-none rounded-lg px-3 py-2 text-sm focus:ring-1 focus:ring-gray-400" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Start Date</label>
                  <input  type="date"  value={formData.start_date} onChange={e => setFormData({...formData, start_date: e.target.value})} onClick={(e) => e.target.showPicker()}  onKeyDown={(e) => e.preventDefault()} className="w-full bg-gray-100 border-none rounded-lg px-3 py-2 text-sm focus:ring-1 focus:ring-gray-400 cursor-pointer" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">End Date</label>
                  <input  type="date"  value={formData.end_date} onChange={e => setFormData({...formData, end_date: e.target.value})} onClick={(e) => e.target.showPicker()}  onKeyDown={(e) => e.preventDefault()} className="w-full bg-gray-100 border-none rounded-lg px-3 py-2 text-sm focus:ring-1 focus:ring-gray-400 cursor-pointer" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Place (สถานที่)</label>
                  <input type="text" value={formData.location} onChange={e => setFormData({...formData, location: e.target.value})} className="w-full bg-gray-100 border-none rounded-lg px-3 py-2 text-sm focus:ring-1 focus:ring-gray-400" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Booth Fee (บาท)</label>
                  <input type="number" value={formData.booth_fee} onChange={e => setFormData({...formData, booth_fee: Number(e.target.value)})} className="w-full bg-gray-100 border-none rounded-lg px-3 py-2 text-sm focus:ring-1 focus:ring-gray-400" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Status</label>
                <select value={formData.status} onChange={e => setFormData({...formData, status: e.target.value})} className="w-full bg-gray-100 border-none rounded-lg px-3 py-2 text-sm focus:ring-1 focus:ring-gray-400 appearance-none">
                  <option value="Coming">Coming</option>
                  <option value="Open">Open</option>
                  <option value="Closed">Closed</option>
                </select>
              </div>
            </div>

            <div className="p-4 border-t border-gray-100 flex gap-2">
              <button 
                onClick={handleSave} 
                disabled={!formData.event_name || !formData.start_date}
                className="w-full py-2 bg-[#4A4A4A] text-white font-medium rounded-lg text-sm disabled:opacity-50"
              >
                {modalConfig.mode === "add" ? "Add" : "Update"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. Delete Confirmation Modal */}
      {deleteModal.isOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-8 flex flex-col items-center shadow-xl max-w-[300px] w-full">
            <h2 className="text-xl font-bold mb-1">Check sure!</h2>
            <p className="text-xs text-gray-500 mb-6">ต้องการลบ Event นี้ทิ้ง?</p>
            <AlertTriangle size={60} className="text-yellow-400 mb-6" strokeWidth={1.5} />
            <div className="flex gap-3 w-full">
              <button onClick={confirmDelete} className="flex-1 py-2 bg-gray-400 text-white rounded-full text-sm font-semibold hover:bg-gray-500">Confirm</button>
              <button onClick={() => setDeleteModal({ isOpen: false, id: null })} className="flex-1 py-2 bg-gray-100 text-gray-600 rounded-full text-sm font-semibold hover:bg-gray-200">Cancel</button>
            </div>
          </div>
        </div>
      )}

      {/* 3. Success Modal */}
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