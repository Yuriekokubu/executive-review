// tailwind.config.ts
import type { Config } from "tailwindcss";

const config: Config = {
    content: [
        "./app/**/*.{js,ts,jsx,tsx,mdx}",
        "./components/**/*.{js,ts,jsx,tsx,mdx}",
        // เพิ่มบรรทัดด้านล่างนี้เพื่อให้มั่นใจว่ามันอ่านทุกไฟล์ในโปรเจกต์
        "./src/**/*.{js,ts,jsx,tsx,mdx}",
    ],
    theme: {
        extend: {
            fontFamily: {
                // ต้องเป็น --font-krub (ขีด 2 ตัว) ตามที่ตั้งไว้ใน layout
                sans: ["var(--font-krub)", "sans-serif"],
            },
        },
    },
    plugins: [],
};
export default config;