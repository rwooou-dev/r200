import type { Metadata, Viewport } from "next";
import { getDict } from "@/lib/i18n";
import "./admin.css";

export const metadata: Metadata = {
  title: { default: "لوحة الإدارة — ساحل البحر الأحمر", template: "%s — ساحل البحر الأحمر" },
  robots: { index: false, follow: false, nocache: true },
  icons: { icon: "/assets/favicon.svg", apple: "/assets/apple-touch-icon.png" },
};

export const viewport: Viewport = { themeColor: "#161412", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default async function AdminRoot({ children }: { children: React.ReactNode }) {
  const { lang, dir } = await getDict();
  return (
    <html lang={lang} dir={dir}>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800&family=Inter:wght@400;500;600;700&family=Montserrat:wght@700;800&display=swap" rel="stylesheet" />
      </head>
      <body>{children}</body>
    </html>
  );
}
