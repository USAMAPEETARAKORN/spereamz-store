import './globals.css'
import BottomMenu from '@/components/shared/BottomMenu'
import { Prompt } from 'next/font/google' 

const prompt = Prompt({
  subsets: ['latin', 'thai'],
  weight: ['300', '400', '500', '600', '700'], 
  variable: '--font-prompt',
})

export const metadata = {
  title: 'Spereamz Store',
  description: 'Offline-first POS and Inventory Management',
  manifest: '/manifest.json', // สำหรับ PWA
}

export default function RootLayout({ children }) {
  return (
    <html lang="th">
      <body className="bg-gray-50 pb-20"> {/* pb-20 เผื่อพื้นที่ให้ Bottom Menu */}
        <main className="container mx-auto max-w-screen-xl min-h-screen">
          {children}
        </main>
        
        {/* เมนูด้านล่าง คงที่เสมอ */}
        <BottomMenu />
      </body>
    </html>
  )
}