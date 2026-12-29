import type { Metadata, Viewport } from "next";
import "./globals.css";

const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || "";

export const metadata: Metadata = {
  title: "LotoLab | Análise estatística — Lotofácil, Dia de Sorte e Mega-Sena",
  description:
    "Painel de análise histórica e geração estatística de jogos para Lotofácil, Dia de Sorte e Mega-Sena.",
  manifest: `${BASE_PATH}/manifest.webmanifest`,
  applicationName: "LotoLab",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "LotoLab",
  },
  formatDetection: {
    telephone: false,
  },
  icons: {
    icon: [
      { url: `${BASE_PATH}/favicon.svg`, type: "image/svg+xml" },
      { url: `${BASE_PATH}/icons/icon-192.png`, sizes: "192x192", type: "image/png" },
      { url: `${BASE_PATH}/icons/icon-512.png`, sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: `${BASE_PATH}/icons/apple-touch-icon.png`, sizes: "180x180", type: "image/png" },
    ],
  },
};

export const viewport: Viewport = {
  themeColor: "#191a31",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
