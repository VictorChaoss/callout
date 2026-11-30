import type { Metadata } from "next";
import "./globals.css";
import { SolanaWalletProvider } from "@/components/WalletContextProvider";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";

export const metadata: Metadata = {
  title: "$CALLOUT — Pump.fun Callout Bounty Protocol",
  description:
    "Deploy on Pump.fun with 80% of creator fees routed to verified 5x+ native callers. No 5x? Fees automatically buy back & burn $CALLOUT.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <head>
        <link rel="icon" type="image/png" href="/logo.png" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600;700&family=Syne:wght@700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="flex min-h-screen flex-col bg-black font-sans text-[#F5F7F6] antialiased">
        <SolanaWalletProvider>
          <Navbar />
          <main className="mx-auto w-full max-w-[1380px] flex-1 px-5 pb-20 pt-8 sm:px-7">
            {children}
          </main>
          <Footer />
        </SolanaWalletProvider>
      </body>
    </html>
  );
}
