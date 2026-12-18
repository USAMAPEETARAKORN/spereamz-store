// components/shared/SyncManager.jsx
"use client";
import { useEffect, useState, useCallback, useRef } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db, subscribeLocalChanges } from "@/db/dexie";
import { syncAll } from "@/lib/sync";
import { Cloud, CloudOff, RefreshCw } from "lucide-react";

export default function SyncManager() {
  const [isOnline, setIsOnline] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const pushTimerRef = useRef(null);
  const onlineTimerRef = useRef(null);
  const retryTimerRef = useRef(null);

  const pendingCount = useLiveQuery(() => db.sync_queue.count()) || 0;

  const clearTimers = () => {
    if (onlineTimerRef.current) clearTimeout(onlineTimerRef.current);
    if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
  };

  // ฟังก์ชันซิงค์พร้อมระบบลองใหม่ให้อัตโนมัติ (Auto Retry)
  const runSync = useCallback(async ({ pushOnly = false, attempt = 1 } = {}) => {
    if (typeof navigator === "undefined" || !navigator.onLine) return;

    setSyncing(true);
    setErrorMsg("");

    const res = await syncAll({ pushOnly });

    if (res && !res.ok && res.error) {
      // ถ้าเพิ่งลองรอบที่ 1 หรือ 2 แล้วเน็ตยังไม่พร้อม -> ไม่ต้องโชว์ Error ให้รอแล้วลองใหม่อัตโนมัติ
      if (attempt < 3 && navigator.onLine) {
        const retryDelay = attempt === 1 ? 3000 : 5000; // รอบ 2 รอ 3 วิ, รอบ 3 รอ 5 วิ
        retryTimerRef.current = setTimeout(() => {
          runSync({ pushOnly, attempt: attempt + 1 });
        }, retryDelay);
        return; // ค้างสถานะ syncing ไว้จนกว่าจะลองครบ
      }

      // ถ้าลองครบ 3 รอบแล้วยังไม่ได้จริงๆ ค่อยโชว์ Sync Error
      setErrorMsg(res.error.message || "ซิงค์ไม่สำเร็จ");
    }

    setSyncing(false);
  }, []);

  useEffect(() => {
    setIsOnline(navigator.onLine);
    runSync({ pushOnly: false });

    // เมื่อมีการเพิ่ม/แก้/ลบข้อมูลในเครื่อง -> รอ 1.2 วิแล้วส่งขึ้น Cloud ทันที
    const unsubscribe = subscribeLocalChanges(() => {
      if (!navigator.onLine) return;
      if (pushTimerRef.current) clearTimeout(pushTimerRef.current);
      pushTimerRef.current = setTimeout(() => {
        runSync({ pushOnly: true });
      }, 1200);
    });

    const onOnline = () => {
      setIsOnline(true);
      setErrorMsg("");
      setSyncing(true); // โชว์ว่ากำลังเตรียมซิงค์ทันทีที่เน็ตมา
      clearTimers();

      // รอ 3.5 วินาทีให้ Wi-Fi/4G เชื่อมต่ออินเทอร์เน็ตสมบูรณ์ก่อนค่อยเริ่มซิงค์
      onlineTimerRef.current = setTimeout(() => {
        runSync({ pushOnly: false, attempt: 1 });
      }, 3500);
    };

    const onOffline = () => {
      clearTimers();
      setSyncing(false);
      setIsOnline(false);
    };

    // เวลาสลับกลับเข้ามาเปิดหน้าจอแอป (เช่น ปลดล็อก iPad) ให้เช็คส่งคิวที่ค้างทันที
    const onVisible = () => {
      if (document.visibilityState === "visible" && navigator.onLine) {
        runSync({ pushOnly: true });
      }
    };

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    document.addEventListener("visibilitychange", onVisible);

    // ทุก 20 วินาที: เช็คส่งคิวที่ค้างอยู่
    const pushInterval = setInterval(() => {
      if (navigator.onLine) runSync({ pushOnly: true });
    }, 20000);

    // ทุก 3 นาที: ดึงข้อมูลรวมจาก Cloud
    const pullInterval = setInterval(() => {
      if (navigator.onLine) runSync({ pushOnly: false });
    }, 180000);

    return () => {
      unsubscribe();
      clearTimers();
      if (pushTimerRef.current) clearTimeout(pushTimerRef.current);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      document.removeEventListener("visibilitychange", onVisible);
      clearInterval(pushInterval);
      clearInterval(pullInterval);
    };
  }, [runSync]);

  return (
    <button
      onClick={() => {
        clearTimers();
        runSync({ pushOnly: false, attempt: 1 });
      }}
      disabled={syncing || !isOnline}
      title={errorMsg || "กดเพื่อซิงค์ข้อมูลกับ Cloud"}
      className={`fixed top-16 right-3 md:top-auto md:right-auto md:bottom-4 md:left-4 z-30 flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold shadow-sm border transition-all ${
        !isOnline
          ? "bg-red-50 text-red-600 border-red-200"
          : syncing
          ? "bg-blue-50 text-blue-600 border-blue-200"
          : errorMsg
          ? "bg-orange-50 text-orange-600 border-orange-200"
          : pendingCount > 0
          ? "bg-yellow-50 text-yellow-700 border-yellow-200"
          : "bg-white text-green-600 border-gray-200 hover:bg-gray-50"
      }`}
    >
      {syncing ? (
        <RefreshCw size={14} className="animate-spin" />
      ) : isOnline ? (
        <Cloud size={14} />
      ) : (
        <CloudOff size={14} />
      )}

      <span>
        {!isOnline
          ? `Offline${pendingCount > 0 ? ` (${pendingCount})` : ""}`
          : syncing
          ? "Syncing..."
          : errorMsg
          ? "Sync Error (กดลองใหม่)"
          : pendingCount > 0
          ? `รอซิงค์ (${pendingCount})`
          : "Synced"}
      </span>
    </button>
  );
}