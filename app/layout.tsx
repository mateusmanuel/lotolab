import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "LotoLab | Análise estatística — Lotofácil, Dia de Sorte e Mega-Sena",
  description:
    "Painel de análise histórica e geração estatística de jogos para Lotofácil, Dia de Sorte e Mega-Sena.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
