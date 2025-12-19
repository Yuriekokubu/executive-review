// app/layout.tsx
import { Krub } from "next/font/google";
import "./globals.css";

const krub = Krub({
  subsets: ["thai", "latin"],
  weight: ["200", "300", "400", "500", "600", "700"],
  variable: "--font-krub", // ชื่อต้องตรงกับใน CSS
});

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th" className={krub.variable}>
      <body className="font-sans antialiased" suppressHydrationWarning={true}>
        {children}
      </body>
    </html>
  );
}