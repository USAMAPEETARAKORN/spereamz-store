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

  const pendingCount = useLiveQuery(() => db.sync_queue.count()) || 0;

  const runSync = useCallback(async ({ pushOnly = false } = {}) => {
    if (typeof navigator === "undefined" || !navigator.onLine) return;
    setSyncing(true);
    setErrorMsg("");

    const res = await syncAll({ pushOnly });
    if (res && !res.ok && res.error) {
      setErrorMsg(res.error.message || "ซิงค์ไม่สำเร็จ");
    }
    setSyncing(false);
  }, []);

  useEffect(() => {
    setIsOnline(navigator.onLine);
    // เปิดเว็บมาครั้งแรก: ซิงค์ทั้ง Push และ Pull
    runSync({ pushOnly: false });

    // เมื่อมีการเพิ่ม/แก้/ลบข้อมูลในเครื่อง -> รอ 1 วินาทีแล้ว Push ขึ้น Cloud ทันที!
    const unsubscribe = subscribeLocalChanges(() => {
      if (!navigator.onLine) return;
      if (pushTimerRef.current) clearTimeout(pushTimerRef.current);
      pushTimerRef.current = setTimeout(() => {
        runSync({ pushOnly: true });
      }, 1000);
    });

    const onOnline = () => {
      setIsOnline(true);
      // หน่วง 1.5 วินาทีให้ Wi-Fi/4G เชื่อม DNS สมบูรณ์ก่อน ค่อย Push & Pull
      setTimeout(() => {
        runSync({ pushOnly: false });
      }, 1500);
    };

    const onOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    // ทุก 20 วินาที: เช็คส่งคิวที่ค้างอยู่ (Push Only จะได้ไม่ไปรบกวนข้อมูลในเครื่อง)
    const pushInterval = setInterval(() => {
      if (navigator.onLine) runSync({ pushOnly: true });
    }, 20000);

    // ทุก 3 นาที: ค่อยดึงข้อมูลรวมจาก Cloud (Pull) เผื่อมีเครื่องอื่นแก้
    const pullInterval = setInterval(() => {
      if (navigator.onLine) runSync({ pushOnly: false });
    }, 180000);

    return () => {
      unsubscribe();
      if (pushTimerRef.current) clearTimeout(pushTimerRef.current);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      clearInterval(pushInterval);
      clearInterval(pullInterval);
    };
  }, [runSync]);

  return (
    <button
      onClick={() => runSync({ pushOnly: false })}
      disabled={syncing || !isOnline}
      title={errorMsg || "กดเพื่อซิงค์ข้อมูลกับ Cloud"}
      className={`fixed top-16 right-3 md:top-auto md:right-auto md:bottom-4 md:left-4 z-30 flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold shadow-sm border transition-all ${
        !isOnline
          ? "bg-red-50 text-red-600 border-red-200"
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