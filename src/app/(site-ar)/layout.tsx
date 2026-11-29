import type { Metadata, Viewport } from "next";
import "../request.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://red-pied-tau.vercel.app"),
  title: "اطلب معاينة | ساحل البحر الأحمر للمقاولات العامة",
  description: "اطلب معاينة لموقعك من شركة ساحل البحر الأحمر للمقاولات العامة — هدم، حفر، إنشاءات عظم، وتشطيبات نهائية في مختلف مناطق المملكة.",
  icons: { icon: "/assets/favicon.svg", apple: "/assets/apple-touch-icon.png" },
  alternates: { canonical: "/request", languages: { ar: "/request", en: "/en/request" } },
  openGraph: { images: ["/assets/og.png"], locale: "ar_SA", type: "website" },
};
export const viewport: Viewport = { themeColor: "#161412", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function ArLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800&family=Inter:wght@400;500;600&family=Montserrat:wght@600;700;800&display=swap" rel="stylesheet" />
        <link rel="stylesheet" href="/assets/tokens.css" />
        <link rel="stylesheet" href="/assets/style.css" />
      </head>
      <body>{children}</body>
    </html>
  );
}
