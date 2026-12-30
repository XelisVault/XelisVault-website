import type { Metadata } from "next";
import { Inter, JetBrains_Mono, Fraunces } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const jetbrains = JetBrains_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin"],
  display: "swap",
});

// Fraunces — editorial serif with optical sizing, the private-banking voice
// of the new skin (Julius Baer / Pictet style display typography).
const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
  display: "swap",
  style: ["normal", "italic"],
  axes: ["opsz", "SOFT", "WONK"],
});

const SITE_URL = "https://xelisvault.xyz";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "XELIS Vault · Sovereign Confidential Finance on XELIS BlockDAG",
  description:
    "Native confidential DeFi on the XELIS BlockDAG. PrivacyMixer V6.2.1 live on mainnet with Ristretto255 ring signatures, Daily 1 XEL Giveaway, LaunchDEX v2 security upgrade, and Core v20 (xUSD, VLT, StakedOracle, VaultChat) engineered for XELIS 1.26.",
  applicationName: "XELIS Vault",
  keywords: [
    "XELIS Vault",
    "Confidential DeFi",
    "PrivacyMixer",
    "Ristretto255",
    "xUSD",
    "VLT",
    "XELIS BlockDAG",
    "Privacy",
    "Stablecoin",
    "Homomorphic Encryption",
    "Twisted ElGamal",
    "Zero Knowledge",
  ],
  authors: [{ name: "Xelis Vault" }],
  creator: "Xelis Vault",
  alternates: { canonical: "/" },
  icons: {
    icon: [
      { url: "/favicon.ico?v=3", sizes: "any" },
      { url: "/icon.svg?v=3", type: "image/svg+xml" },
      { url: "/icon.png?v=3", sizes: "32x32", type: "image/png" },
      { url: "/icon-192.png?v=3", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png?v=3", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/apple-icon.png?v=3", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    title: "XELIS Vault · Sovereign Confidential Finance on XELIS BlockDAG",
    description:
      "Native confidential DeFi on the XELIS BlockDAG. Encrypted balances, Ristretto255 ring mixing, xUSD stability, and verifiable open-source contracts.",
    url: SITE_URL,
    siteName: "XELIS Vault",
    type: "website",
    locale: "en_US",
    images: [
      {
        url: "/og/xelisvault-og.png",
        width: 1200,
        height: 630,
        alt: "XELIS Vault — Sovereign Confidential Finance on XELIS BlockDAG",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "XELIS Vault · Sovereign Confidential Finance on XELIS BlockDAG",
    description:
      "Native confidential DeFi on XELIS BlockDAG. PrivacyMixer V6.2.1 live on mainnet; Core v20 (xUSD, VLT, StakedOracle, VaultChat) engineered for XELIS 1.26.",
    images: ["/og/xelisvault-og.png"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${SITE_URL}/#organization`,
        name: "XELIS Vault",
        url: SITE_URL,
        logo: `${SITE_URL}/icon-512.png`,
        description:
          "Sovereign confidential finance native to the XELIS BlockDAG. Open-source under MIT.",
        sameAs: [
          "https://github.com/XelisVault/xelis-vault",
          "https://discord.gg/UHpYAWbG",
          "https://x.com/xelisvault",
        ],
      },
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        url: SITE_URL,
        name: "XELIS Vault",
        publisher: { "@id": `${SITE_URL}/#organization` },
        inLanguage: "en",
      },
    ],
  };

  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body
        className={`${inter.variable} ${jetbrains.variable} ${fraunces.variable} antialiased bg-background text-foreground`}
      >
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>
        {children}
        <Toaster />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </body>
    </html>
  );
}
