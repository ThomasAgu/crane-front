import type { Metadata } from "next";
import localFont from "next/font/local";
import "@/globals.css";
import { Providers } from "@/context/providers";

const montserrat = localFont({
  src: [
    { path: "../assets/fonts/montserrat.woff2", weight: "400" },
    { path: "../assets/fonts/montserrat.woff2", weight: "700" },
  ],
  variable: "--font-montserrat",
});

const geistSans = localFont({
  src: "../assets/fonts/geist.woff2",
  weight: "100 900",
  variable: "--font-geist-sans",
});

const geistMono = localFont({
  src: "../assets/fonts/geist-mono.woff2",
  weight: "100 900",
  variable: "--font-geist-mono",
});

export const metadata: Metadata = {
  title: "CRANE",
  description: "Plataforma para crear y administrar aplicaciones con Docker",
   icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" }
    ],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <head />
      <body className={`${geistSans.variable} ${geistMono.variable} ${montserrat.variable} antialiased`}>
        <Providers>
          {children}
        </Providers>
      </body>
    </html>
  );
}
