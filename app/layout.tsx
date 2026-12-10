import "./globals.css";
import type { Metadata, Viewport } from "next";
import { getSettings } from "@/lib/redis";
import { THEMES } from "@/lib/themes";
import Snow from "@/components/Snow";
import PwaRegister from "@/components/PwaRegister";

export const metadata: Metadata = {
  title: "FlashFrame by Cineflamma",
  description: "Digital photobooth: capture, customize, print, and share by QR.",
  appleWebApp: { capable: true, title: "FlashFrame", statusBarStyle: "black-translucent" },
  icons: { icon: "/icons/icon-192.png", apple: "/icons/apple-touch-icon.png" },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#0a0a0b" };
export const dynamic = "force-dynamic"; // the theme comes from the admin settings

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { theme } = await getSettings();
  const t = THEMES.find((x) => x.id === theme) ?? THEMES[0];
  return (
    <html lang="id" data-theme={t.id}>
      <head><link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;700;800&display=swap" rel="stylesheet" /></head>
      <body>{t.snow && <Snow />}{children}<PwaRegister /></body>
    </html>
  );
}
