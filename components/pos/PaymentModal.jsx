// components/pos/PaymentModal.jsx
"use client";
import { useState, useEffect } from "react";
import { QrCode, Banknote, X, CheckCircle2, Delete } from "lucide-react";

export default function PaymentModal({ isOpen, onClose, netTotal, onConfirm }) {
  const [method, setMethod] = useState("QR");
  const [isSuccess, setIsSuccess] = useState(false);
  const [receiveCash, setReceiveCash] = useState("0"); // จำนวนเงินที่รับมา

  // รีเซ็ตค่าทุกครั้งที่เปิด Modal
  useEffect(() => {
    if (isOpen) {
      setMethod("QR");
      setReceiveCash("0");
      setIsSuccess(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const numericReceiveCash = parseInt(receiveCash || 0, 10);
  const change = numericReceiveCash - netTotal; // คำนวณเงินทอน
  const isCashEnough = numericReceiveCash >= netTotal; // เงินพอจ่ายไหม

  const handleConfirm = async () => {
    if (method === "Cash" && !isCashEnough) return; // ถ้าเงินไม่พอห้ามกด

    await onConfirm(method);
    setIsSuccess(true);
    setTimeout(() => {
      onClose();
    }, 1500);
  };

  const handleNumpad = (val) => {
    if (val === "C") {
      setReceiveCash("0");
    } else if (val === "DEL") {
      setReceiveCash((prev) => (prev.length > 1 ? prev.slice(0, -1) : "0"));
    } else {
      setReceiveCash((prev) => (prev === "0" ? val : prev + val));
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      {isSuccess ? (
        <div className="bg-white rounded-2xl p-8 flex flex-col items-center shadow-xl">
          <h2 className="text-xl font-bold text-gray-900 mb-1">Payment Done</h2>
          <p className="text-xs text-gray-500 mb-4">ทำรายการชำระเงินเรียบร้อยแล้ว</p>
          <CheckCircle2 size={60} className="text-green-500" />
        </div>
      ) : (
        <div className="bg-white rounded-2xl w-full max-w-[400px] overflow-hidden shadow-xl flex flex-col max-h-[90vh]">
          <div className="p-4 flex justify-between items-center border-b border-gray-100 shrink-0">
            <div>
              <h2 className="text-lg font-bold text-gray-900">Payment</h2>
              <p className="text-xs text-gray-500">Select Payment Method</p>
            </div>
            <button onClick={onClose} className="text-gray-400 hover:text-gray-700"><X size={20} /></button>
          </div>

          <div className="p-5 overflow-y-auto">
            {/* เลือกวิธีชำระเงิน */}
            <div className="flex gap-4 mb-5">
              <button onClick={() => setMethod("QR")} className={`flex-1 py-3 border rounded-xl flex flex-col items-center gap-1 transition-all ${method === "QR" ? "border-black shadow-md bg-gray-50" : "border-gray-200"}`}>
                <QrCode size={20} className={method === "QR" ? "text-black" : "text-gray-400"} />
                <span className={`text-xs font-bold ${method === "QR" ? "text-black" : "text-gray-400"}`}>QR Pay</span>
              </button>
              <button onClick={() => setMethod("Cash")} className={`flex-1 py-3 border rounded-xl flex flex-col items-center gap-1 transition-all ${method === "Cash" ? "border-black shadow-md bg-gray-50" : "border-gray-200"}`}>
                <Banknote size={20} className={method === "Cash" ? "text-black" : "text-gray-400"} />
                <span className={`text-xs font-bold ${method === "Cash" ? "text-black" : "text-gray-400"}`}>Cash</span>
              </button>
            </div>

            {/* ส่วนแสดงยอดเงิน / สแกน / เครื่องคิดเลข */}
            <div className="mb-6">
              {method === "QR" ? (
                <div className="flex flex-col items-center">
                  <div className="w-32 h-32 bg-gray-100 rounded-xl flex items-center justify-center border border-gray-200 mb-4">
                    <QrCode size={40} className="text-gray-300" />
                  </div>
                  <div className="w-full bg-gray-50 py-3 rounded-lg border border-gray-200 text-center">
                    <p className="text-xs text-gray-500">Amount to Pay</p>
                    <p className="text-xl font-black text-gray-900">{netTotal} ฿</p>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  {/* ยอดที่ต้องจ่าย & เงินทอน */}
                  <div className="flex justify-between bg-gray-50 p-3 rounded-lg border border-gray-200">
                    <div>
                      <p className="text-[10px] text-gray-500">ยอดที่ต้องชำระ</p>
                      <p className="text-lg font-bold text-gray-900">{netTotal} ฿</p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] text-gray-500">เงินทอน</p>
                      <p className={`text-lg font-bold ${change >= 0 ? 'text-green-600' : 'text-red-500'}`}>
                        {change >= 0 ? change : 0} ฿
                      </p>
                    </div>
                  </div>

                  {/* ช่องแสดงเงินรับมา */}
                  <div className="text-right text-3xl font-bold text-gray-900 p-3 border-b-2 border-gray-200">
                    {receiveCash}
                  </div>

                  {/* Numpad (เครื่องคิดเลข) */}
                  <div className="grid grid-cols-3 gap-2 mt-2">
                    {["7", "8", "9", "4", "5", "6", "1", "2", "3", "C", "0", "DEL"].map((btn) => (
                      <button
                        key={btn}
                        onClick={() => handleNumpad(btn)}
                        className={`py-3 text-lg font-bold rounded-lg ${
                          btn === "C" ? "bg-red-50 text-red-500" : btn === "DEL" ? "bg-gray-100 text-gray-800" : "bg-gray-50 text-gray-900 hover:bg-gray-200 border border-gray-100"
                        }`}
                      >
                        {btn === "DEL" ? <Delete size={20} className="mx-auto" /> : btn}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* ปุ่ม Action */}
            <div className="flex gap-3 shrink-0">
              <button onClick={onClose} className="flex-1 py-3 border border-gray-200 text-gray-600 rounded-lg font-semibold hover:bg-gray-50">Cancel</button>
              <button 
                onClick={handleConfirm}
                disabled={method === "Cash" && !isCashEnough}
                className="flex-1 py-3 bg-[#00B127] text-white rounded-lg font-semibold hover:bg-green-600 disabled:bg-gray-300 disabled:cursor-not-allowed"
              >
                Confirm Payment
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}