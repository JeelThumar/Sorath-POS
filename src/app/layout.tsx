import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import "./globals.css";
import { ToastProvider } from "@/components/ui/Toast";
import { AppShell } from "@/components/AppShell";

export const metadata: Metadata = {
  title: "SORATH POS — Sorath Khajur Doodh",
  description:
    "Mobile-first Point of Sale & Business Management System for SORATH KHAJUR DOODH — Farms to Family",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "SORATH POS",
  },
  icons: {
    icon: "/icon.png",
    apple: "/apple-icon.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: "#111214",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${GeistSans.variable} h-full antialiased`} suppressHydrationWarning>
      <body
        suppressHydrationWarning
        className={`${GeistSans.className} min-h-full bg-[var(--color-bg-canvas)] text-[var(--color-text-primary)] selection:bg-[#ee5d16]/20`}
      >
        <ToastProvider>
          <AppShell>{children}</AppShell>
        </ToastProvider>
      </body>
    </html>
  );
}
