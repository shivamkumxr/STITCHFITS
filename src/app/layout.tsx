import type { Metadata } from "next";
import { Inter, Fraunces } from "next/font/google";
import "./globals.css";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { SupportAssistantLoader } from "@/components/assistant/SupportAssistantLoader";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
});

const fraunces = Fraunces({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
  variable: "--font-fraunces",
});

export const metadata: Metadata = {
  title: "StitchFits — Style that knows you.",
  description: "AI-powered fashion discovery and styling platform for curated Indian D2C wardrobes.",
  openGraph: {
    title: "StitchFits — Style that knows you.",
    description: "Discover curated outfits, virtual try-on, and natural language fashion styling.",
    siteName: "StitchFits",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${inter.variable} ${fraunces.variable}`}>
      <body className="min-h-screen w-full flex flex-col bg-[#FAFAF8] text-[#141414] antialiased">
        <Navbar />
        <main className="flex-1">{children}</main>
        <SupportAssistantLoader />
        <Footer />
      </body>
    </html>
  );
}
