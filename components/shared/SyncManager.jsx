// components/shared/SyncManager.jsx
"use client";
import { useEffect, useState, useCallback } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/db/dexie";
import { syncAll } from "@/lib/sync";
import { Cloud, CloudOff, RefreshCw } from "lucide-react";

export default function SyncManager() {
  const [isOnline, setIsOnline] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [hasError, setHasError] = useState(false);

  // นับจำนวนรายการที่ยังรอซิงค์แบบ Real-time
  const pendingCount = useLiveQuery(() => db.sync_queue.count()) || 0;

  const handleSync = useCallback(async () => {
    if (typeof navigator === "undefined" || !navigator.onLine) return;
    setSyncing(true);
    setHasError(false);

    const res = await syncAll();
    if (res && !res.ok && res.error) {
      setHasError(true);
    }
    setSyncing(false);
  }, []);

  useEffect(() => {
    // เช็คสถานะเน็ตตอนโหลดหน้าครั้งแรก
    setIsOnline(navigator.onLine);
    handleSync();

    const onOnline = () => {
      setIsOnline(true);
      handleSync(); // เน็ตกลับมาปุ๊บ ซิงค์ขึ้น Supabase ทันที
    };

    const onOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    // ตั้งซิงค์อัตโนมัติทุกๆ 30 วินาที (เฉพาะตอนมีเน็ต)
    const interval = setInterval(() => {
      if (navigator.onLine) handleSync();
    }, 30000);

    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      clearInterval(interval);
    };
  }, [handleSync]);

  return (
    <button
      onClick={handleSync}
      disabled={syncing || !isOnline}
      title="กดเพื่อซิงค์ข้อมูลกับ Cloud"
      className={`fixed bottom-4 left-4 z-50 flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold shadow-sm border transition-all ${
        !isOnline
          ? "bg-red-50 text-red-600 border-red-200"
          : hasError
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
          : hasError
          ? "Sync Error (กดลองใหม่)"
          : pendingCount > 0
          ? `รอซิงค์ (${pendingCount})`
          : "Synced"}
      </span>
    </button>
  );
}