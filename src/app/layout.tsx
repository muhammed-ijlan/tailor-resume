import type { Metadata, Viewport } from "next";
import { Geist_Mono, Inter } from "next/font/google";
import { BRAND } from "@/lib/brand";
import "./globals.css";

// Inter is the reference template's typeface — keeping it makes the rendered
// document match the layout the resume was designed against.
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const title = `${BRAND.name} — ${BRAND.tagline}`;

export const metadata: Metadata = {
  metadataBase: new URL(BRAND.url),
  title: {
    default: title,
    // Sub-pages (e.g. /admin) get "Admin · Resumatic" instead of repeating
    // the full tagline every time.
    template: `%s · ${BRAND.name}`,
  },
  description: BRAND.description,
  openGraph: {
    title,
    description: BRAND.description,
    siteName: BRAND.name,
    type: "website",
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    title,
    description: BRAND.description,
  },
};

// Explicit so zoom is never disabled and the layout tracks device width.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#ffffff",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
