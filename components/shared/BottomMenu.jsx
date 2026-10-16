// components/shared/BottomMenu.jsx
"use client";
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, Box, Clock, SlidersHorizontal} from 'lucide-react';

export default function BottomMenu() {
    const pathname = usePathname();

    const menuItems = [
        { name: 'หน้าหลัก', path: '/', icon: Home },
        { name: 'Stock', path: '/stock', icon: Box },
        { name: 'History', path: '/history', icon: Clock },
        { name: 'Manage', path: '/manage', icon: SlidersHorizontal },
    ];

    return (
        <div className="fixed bottom-3 left-0 right-0 z-50 flex justify-center px-4">
            <nav className="flex items-center justify-between w-fit h-[42px] px-3 gap-5 rounded-full bg-[#EEF0F1] shadow-sm">

                {menuItems.map((item) => {
                    const Icon = item.icon;

                    const isActive =
                        pathname === item.path ||
                        (item.path !== "/" && pathname.startsWith(item.path));

                    return (
                        <Link
                            key={item.path}
                            href={item.path}
                            className="flex-1 flex justify-center"
                        >
                            <div
                                className={`
                                    flex items-center justify-center gap-3
                                    h-[35px]
                                    rounded-full
                                    transition-all duration-200
                                    ${isActive
                                        ? "bg-white text-[#4A4A4A] shadow-sm"
                                        : "text-[#111111] hover:bg-white/60"
                                    }

                                    ${item.path === "/" ? "w-[110px]" : "px-4"}
                                `}
                            >
                                <Icon size={25} strokeWidth={2} />

                                {item.path !== "/" && (
                                    <span className="text-[15px] font-medium ">
                                        {item.name}
                                    </span>
                                )}
                            </div>
                        </Link>
                    );
                })}

            </nav>
        </div>
    );
}