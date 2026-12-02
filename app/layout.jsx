// app/layout.jsx
import './globals.css'
import BottomMenu from '@/components/shared/BottomMenu'
import SyncManager from "@/components/shared/SyncManager";
import { Prompt } from 'next/font/google' 

const prompt = Prompt({
  subsets: ['latin', 'thai'],
  weight: ['300', '400', '500', '600', '700'], 
  variable: '--font-prompt',
})

export const metadata = {
  title: "Spereamz Store",
  description: "POS & Stock Management",
  manifest: "/manifest.json", // (ใส่ไว้สำหรับ Step PWA ด้วยเลย)
};

export default function RootLayout({ children }) {
  return (
    <html lang="th">
      <body className="bg-gray-50 pb-20"> {/* pb-20 เผื่อพื้นที่ให้ Bottom Menu */}
        <main className="container mx-auto max-w-screen-xl min-h-screen">
          {children}
        </main>
        <SyncManager />
        {/* เมนูด้านล่าง คงที่เสมอ */}
        <BottomMenu />
      </body>
    </html>
  )
}