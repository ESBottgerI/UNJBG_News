import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { Inter } from "next/font/google";
import { ACCESSIBILITY_INIT_SCRIPT } from "@/components/public/AccessibilityTools";
import {
  SITE_DESCRIPTION,
  SITE_FULL_NAME,
  SITE_NAME,
  SITE_URL,
} from "@/lib/site";
import "./globals.css";

// Fase 11: Inter autohospedada por next/font (cero peticiones al navegador).
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

export const viewport: Viewport = {
  colorScheme: "light dark",
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "NCA UNJBG",
    template: "%s | NCA UNJBG",
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_FULL_NAME,
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    title: "NCA UNJBG",
    description: SITE_DESCRIPTION,
    url: "/",
    locale: "es_PE",
  },
  twitter: {
    card: "summary_large_image",
    title: "NCA UNJBG",
    description: SITE_DESCRIPTION,
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es"
      className={`${inter.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="flex min-h-full flex-col">
        <Script
          id="nca-accessibility-init"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{ __html: ACCESSIBILITY_INIT_SCRIPT }}
        />
        <a href="#main" className="skip-link">
          Saltar al contenido
        </a>
        {children}
      </body>
    </html>
  );
}
