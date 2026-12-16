// components/pos/PaymentModal.jsx
"use client";
import { useState, useEffect } from "react";
import { QrCode, Banknote, X, CheckCircle2, Delete } from "lucide-react";

export default function PaymentModal({ isOpen, onClose, netTotal, onConfirm }) {
  const [method, setMethod] = useState("QR");
  const [isSuccess, setIsSuccess] = useState(false);
  const [receiveCash, setReceiveCash] = useState("0");

  useEffect(() => {
    if (isOpen) {
      setMethod("QR");
      setReceiveCash("0");
      setIsSuccess(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const numericReceiveCash = parseInt(receiveCash || 0, 10);
  const change = numericReceiveCash - netTotal;
  const isCashEnough = numericReceiveCash >= netTotal;

  const handleConfirm = async () => {
    if (method === "Cash" && !isCashEnough) return;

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
    /* เพิ่ม pb-20 บนจอเล็กเพื่อเว้นระยะเหนือ Bottom Menu และใช้ dvh ป้องกันล้นจอ */
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-3 pb-20 sm:p-4">
      {isSuccess ? (
        <div className="bg-white rounded-2xl p-8 flex flex-col items-center shadow-xl">
          <h2 className="text-xl font-bold text-gray-900 mb-1">Payment Done</h2>
          <p className="text-xs text-gray-500 mb-4">ทำรายการชำระเงินเรียบร้อยแล้ว</p>
          <CheckCircle2 size={60} className="text-green-500" />
        </div>
      ) : (
        <div className="bg-white rounded-2xl w-full max-w-[360px] overflow-hidden shadow-xl flex flex-col max-h-[calc(100dvh-6rem)] sm:max-h-[90dvh]">
          {/* Header */}
          <div className="px-4 py-2.5 flex justify-between items-center border-b border-gray-100 shrink-0">
            <div className="flex items-baseline gap-2">
              <h2 className="text-base font-bold text-gray-900">Payment</h2>
              <p className="text-[11px] text-gray-400">Select Payment Method</p>
            </div>
            <button onClick={onClose} className="text-gray-400 hover:text-gray-700 p-1">
              <X size={18} />
            </button>
          </div>

          {/* Body */}
          <div className="p-3 overflow-y-auto flex-1">
            {/* เลือกวิธีชำระเงิน */}
            <div className="flex gap-2 mb-2.5">
              <button
                onClick={() => setMethod("QR")}
                className={`flex-1 py-1.5 border rounded-xl flex items-center justify-center gap-1.5 transition-all ${
                  method === "QR" ? "border-black shadow-sm bg-gray-50" : "border-gray-200"
                }`}
              >
                <QrCode size={16} className={method === "QR" ? "text-black" : "text-gray-400"} />
                <span className={`text-xs font-bold ${method === "QR" ? "text-black" : "text-gray-400"}`}>
                  QR Pay
                </span>
              </button>
              <button
                onClick={() => setMethod("Cash")}
                className={`flex-1 py-1.5 border rounded-xl flex items-center justify-center gap-1.5 transition-all ${
                  method === "Cash" ? "border-black shadow-sm bg-gray-50" : "border-gray-200"
                }`}
              >
                <Banknote size={16} className={method === "Cash" ? "text-black" : "text-gray-400"} />
                <span className={`text-xs font-bold ${method === "Cash" ? "text-black" : "text-gray-400"}`}>
                  Cash
                </span>
              </button>
            </div>

            {method === "QR" ? (
              <div className="flex flex-col items-center py-2">
                <div className="w-32 h-32 bg-gray-100 rounded-xl flex items-center justify-center border border-gray-200 mb-3">
                  <QrCode size={40} className="text-gray-300" />
                </div>
                <div className="w-full bg-gray-50 py-2.5 rounded-lg border border-gray-200 text-center">
                  <p className="text-xs text-gray-500">Amount to Pay</p>
                  <p className="text-xl font-black text-gray-900">{netTotal} ฿</p>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-1.5">
                {/* ยอดที่ต้องจ่าย & เงินทอน */}
                <div className="flex justify-between bg-gray-50 px-3 py-1.5 rounded-lg border border-gray-200">
                  <div>
                    <p className="text-[10px] text-gray-500 leading-tight">ยอดที่ต้องชำระ</p>
                    <p className="text-sm font-bold text-gray-900">{netTotal} ฿</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] text-gray-500 leading-tight">เงินทอน</p>
                    <p className={`text-sm font-bold ${change >= 0 ? "text-green-600" : "text-red-500"}`}>
                      {change >= 0 ? change : 0} ฿
                    </p>
                  </div>
                </div>

                {/* ช่องแสดงเงินรับมา + ปุ่มกดจ่ายพอดี */}
                <div className="flex items-center justify-between border-b-2 border-gray-200 px-2 py-1">
                  <button
                    type="button"
                    onClick={() => setReceiveCash(String(Math.ceil(netTotal)))}
                    className="text-[11px] font-bold bg-gray-100 hover:bg-gray-200 text-gray-700 px-2.5 py-1 rounded-md transition-colors"
                  >
                    จ่ายพอดี
                  </button>
                  <div className="text-right text-xl font-bold text-gray-900 leading-none">
                    {receiveCash}
                  </div>
                </div>

                {/* Numpad ขนาดกะทัดรัด */}
                <div className="grid grid-cols-3 gap-1.5 mt-0.5">
                  {["7", "8", "9", "4", "5", "6", "1", "2", "3", "C", "0", "DEL"].map((btn) => (
                    <button
                      key={btn}
                      onClick={() => handleNumpad(btn)}
                      className={`h-9 text-sm font-bold rounded-lg transition-colors flex items-center justify-center ${
                        btn === "C"
                          ? "bg-red-50 text-red-500 hover:bg-red-100"
                          : btn === "DEL"
                          ? "bg-gray-100 text-gray-800 hover:bg-gray-200"
                          : "bg-gray-50 text-gray-900 hover:bg-gray-200 border border-gray-100"
                      }`}
                    >
                      {btn === "DEL" ? <Delete size={16} /> : btn}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Footer ปุ่ม Action อยู่ด้านล่างเสมอ */}
          <div className="flex gap-2 p-2.5 border-t border-gray-100 bg-white shrink-0">
            <button
              onClick={onClose}
              className="flex-1 py-2 border border-gray-200 text-gray-600 rounded-lg text-sm font-semibold hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              onClick={handleConfirm}
              disabled={method === "Cash" && !isCashEnough}
              className="flex-1 py-2 bg-[#00B127] text-white rounded-lg text-sm font-semibold hover:bg-green-600 disabled:bg-gray-300 disabled:cursor-not-allowed"
            >
              Confirm Payment
            </button>
          </div>
        </div>
      )}
    </div>
  );
}