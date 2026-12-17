# Zé Capão Delivery — PWA do Cliente (iPhone/Safari)

Versão web instalável do app Cliente, mesmo código Flutter do Android
(`lib/main_catalog.dart`) e mesmo backend Supabase. Nenhuma mudança de banco.

## O que foi adicionado (branch `feat/pwa-cliente`)

- `zecapao_beta/web/index.html` — metas iOS (`apple-mobile-web-app-capable`,
  touch icon, título), tema da marca, tela de carregamento e **banner visual de
  instalação**: no Safari/iPhone orienta "Compartilhar → Adicionar à Tela de
  Início"; no Android/Chrome usa o prompt nativo (`beforeinstallprompt`).
  O banner some se já estiver instalado ou se o usuário fechar.
- `zecapao_beta/web/manifest.json` — nome, `display: standalone`, cores da
  marca (`#E72E27` / `#F8F5EF`), ícones 192/512 + maskable.
- `.github/workflows/zecapao-pwa.yml` — build de homologação que replica a
  montagem do build Android publicado (projeto limpo + `lib/` + assets +
  patches aprovados), gera os ícones a partir do ícone oficial já existente
  (`Ativos/Marca/zecapao_app_icon.png`) e roda
  `flutter build web --release --target=lib/main_catalog.dart`.
  **Não publica em produção**: entrega o artefato
  `zecapao-pwa-cliente-homologacao` (14 dias).

## Por que não deployar no GitHub Pages deste repo

O Pages de `zecafe/zecapaodelivery` já serve os painéis admin (raiz) e
parceiro (`/parceiro/`) via `admin-pages.yml`. Um deploy da PWA aqui
sobrescreveria os painéis. Homologação com URL pede um destino próprio
(ex.: subdomínio `app.zecapaodelivery.com.br` em Vercel/Cloudflare Pages, ou
repo separado de preview) — decisão da equipe antes de publicar.

## Checklist de validação (iPhone real, Safari)

1. Abrir a URL de homologação → splash da marca → catálogo carrega.
2. Banner de instalação aparece; Compartilhar → Adicionar à Tela de Início;
   abrir pelo ícone (tela cheia, sem barra do Safari) e o banner não volta.
3. Autenticação: cadastro/login e recuperação de senha. **Atenção:** se a
   recuperação usar link por e-mail, liberar a URL da PWA em
   Supabase → Authentication → URL Configuration (Redirect URLs).
4. Catálogo: lojas, produtos, busca, Explore o Vale, mapa (geolocalização
   pede permissão e exige HTTPS).
5. Carrinho → checkout → pedido com **retirada no estabelecimento** e com
   entrega; copiar código Pix; acompanhar status do pedido.
6. Fechar e reabrir pelo ícone: sessão mantida (o Safari pode limpar o
   armazenamento após semanas sem uso — login de novo é o comportamento
   esperado nesse caso).
7. Android/Chrome: prompt "Instalar agora" e abertura standalone.

## Limitações conhecidas no iOS

- Instalação manual (sem prompt automático) — resolvido com o banner.
- Push só em PWA instalada, iOS 16.4+ (o Cliente ainda não tem push no
  Android; evolução posterior, fora desta etapa).
- `--base-href /` pressupõe domínio/subdomínio próprio na raiz; se a
  homologação for em subcaminho, ajustar no workflow.
