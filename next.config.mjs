import withPWAInit from "@ducanh2912/next-pwa";

const withPWA = withPWAInit({
  dest: "public",
  cacheOnFrontEndNav: true,
  aggressiveFrontEndNavCaching: true,
  reloadOnOnline: true,
  disable: process.env.NODE_ENV === "development", // ปิดตอน dev เพื่อไม่ให้แคชกวนตอนแก้โค้ด
});

/** @type {import('next').NextConfig} */
const nextConfig = {};

export default withPWA(nextConfig);