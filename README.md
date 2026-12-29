# LotoLab — Análise Estatística de Loterias

Aplicação web em **Next.js + TypeScript** (100% estática, pronta para **GitHub Pages**) para análise histórica e geração estatística de jogos da **Lotofácil**, **Dia de Sorte** e **Mega-Sena**.

## Funcionalidades
- **Seletor de modalidades** com tema visual próprio para cada jogo:
  - **Lotofácil** — 25 dezenas · 15 sorteadas (volante 5×5 · apostas de 15 a 20 dezenas)
  - **Dia de Sorte** — 31 dezenas · 7 sorteadas + análise e geração do **Mês da Sorte** (apostas de 7 a 15 dezenas)
  - **Mega-Sena** — 60 dezenas · 6 sorteadas (volante 6×10 · apostas de 6 a 15 dezenas)
- Links diretos por modalidade: `?jogo=lotofacil`, `?jogo=diadesorte`, `?jogo=megasena`
- Visão geral, estatísticas detalhadas, frequência completa, gerador de jogos e histórico
- Mapa de calor, distribuição par × ímpar, distribuição das somas, repetição entre concursos, pares e trios mais recorrentes
- Análise exclusiva do **Mês da Sorte** no Dia de Sorte (gráfico, tabela de frequência/atraso e seleção no gerador)
- Gerador com perfil equilibrado padrão, 8 pesos estatísticos configuráveis, janela recente, simulações (1.000 a 25.000), filtros de paridade/repetição e controle de diversidade
- Exportação CSV do histórico completo
- **PWA instalável (Android, iOS e Desktop)** com ícones próprios, atalhos para as três loterias e **funcionamento offline** via Service Worker (`public/sw.js`)

## Como os dados funcionam no GitHub Pages
Como o GitHub Pages hospeda apenas arquivos estáticos, o projeto combina duas camadas:
1. **Snapshots pré-gerados (`public/data/*.json`)**: gerados por `npm run fetch-data` e atualizados automaticamente todos os dias pelo workflow do GitHub Actions (`.github/workflows/deploy.yml`), garantindo carregamento instantâneo.
2. **Sincronização ao vivo no navegador**: ao abrir o site ou clicar em atualizar, o navegador consulta a API da CAIXA (com CORS liberado) e mescla automaticamente concursos novos que tenham saído após o último build.

## Executar localmente
```bash
npm install
npm run fetch-data   # opcional: atualiza public/data/*.json localmente
npm run dev
```
Acesse `http://localhost:3000`.

## Build estático (GitHub Pages)
```bash
npm run build
```
O site estático pronto para publicação é gerado na pasta `out/`.
Para testar com subcaminho (como em `usuario.github.io/nome-do-repo`):
```bash
NEXT_PUBLIC_BASE_PATH=/nome-do-repo npm run build
```

## Publicar no GitHub e GitHub Pages
1. Crie um repositório vazio no GitHub (por exemplo, `lotolab` ou `lotofacil-analise`).
2. Conecte e envie o código:
   ```bash
   git remote add origin https://github.com/SEU-USUARIO/SEU-REPO.git
   git push -u origin main
   ```
3. No repositório no GitHub, vá em **Settings → Pages → Build and deployment → Source** e selecione **GitHub Actions**.
4. O workflow **Deploy to GitHub Pages** rodará automaticamente (e também todas as noites às 00h BRT para atualizar os resultados). O `basePath` é detectado automaticamente a partir do nome do repositório.

## Observação estatística
Cada combinação válida possui a mesma probabilidade em um sorteio justo. Frequência passada, atraso e padrões históricos são métricas descritivas para organizar e diversificar jogos — não representam previsão nem vantagem matemática sobre o sorteio.
