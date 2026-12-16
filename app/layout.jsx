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
  manifest: "/manifest.json",
};

export default function RootLayout({ children }) {
  return (
    <html lang="th">
      <body className={`${prompt.className} bg-[#F9F9F9] text-gray-900 min-h-screen`}>
        <main className="w-full min-h-screen">
          {children}
        </main>
        <SyncManager />
        <BottomMenu />
      </body>
    </html>
  )
}