import type { Metadata } from "next";
import { Cormorant, Geist, Instrument_Serif } from "next/font/google";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const serif = Instrument_Serif({ variable: "--font-serif", subsets: ["latin"], weight: "400", style: ["normal", "italic"] });

/** Available to merchants whose theme asks for it. */
const heritage = Cormorant({ variable: "--font-heritage", subsets: ["latin"], weight: ["500", "600"], style: ["normal", "italic"], preload: false });

export const metadata: Metadata = {
  title: "Razorpay Muse demo",
  description: "A prototype of Razorpay Muse, an AI personal stylist for fashion merchants. Fictional stores and demo data only.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`${geistSans.variable} ${serif.variable} ${heritage.variable} h-full`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
