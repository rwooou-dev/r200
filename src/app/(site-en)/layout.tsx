import type { Metadata, Viewport } from "next";
import "../request.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://red-pied-tau.vercel.app"),
  title: "Book a Site Survey | Sahel Red Sea General Contracting",
  description: "Book a site survey with Sahel Red Sea General Contracting — demolition, excavation, structural works and final finishing across Saudi Arabia.",
  icons: { icon: "/assets/favicon.svg", apple: "/assets/apple-touch-icon.png" },
  alternates: { canonical: "/en/request", languages: { ar: "/request", en: "/en/request" } },
  openGraph: { images: ["/assets/og.png"], locale: "en_US", type: "website" },
};
export const viewport: Viewport = { themeColor: "#161412", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function EnLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" dir="ltr">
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
