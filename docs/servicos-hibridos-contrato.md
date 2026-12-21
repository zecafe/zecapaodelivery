# Setor de Serviços — modelo híbrido (branch feat/admin-servicos-hibridos)

Status: interfaces do ADMIN prontas com dados simulados (localStorage).
Nenhuma tabela criada, main intacta, nada publicado em produção.

## O que foi implementado no ADMIN
Arquivo novo `zecapao_admin/src/services-admin.js` (mesmo padrão dos módulos
hospitality/drivers: script injetado via `index.html`, identidade visual
existente, item "Serviços" no menu lateral). Abas:

1. **Prestadores** — cadastro/edição, vínculo opcional a parceiro existente
   de `stores` (leitura real, sem duplicar cadastro; parceiro já vinculado
   some da lista), foto (URL), descrição, telefone/WhatsApp, endereço/área,
   disponibilidade (dias da semana + horário + observação), ativo/destaque.
2. **Serviços** — cadastro/edição por prestador, categoria/subcategoria,
   foto/descrição, preço fixo | por hora | sob consulta, contratação via
   WhatsApp | pelo aplicativo | ambas, ativar/desativar, destaque.
3. **Categorias** — lista simulada editável (categoria + subcategorias) e
   conferência em leitura da categoria real slug `servicos` em `categories`.
4. **Solicitações** — lista com status (nova, em contato, agendada,
   concluída, cancelada), canal de origem e atalho de WhatsApp do cliente.

## Contrato de integração — para o ChatGPT (banco/segurança/Android)
A interface já usa estes nomes de campos; basta mapear para as tabelas:

- `service_providers`: id, store_id (FK opcional p/ stores), name, phone,
  whatsapp, address, description, photo_url, is_active, is_featured,
  availability (jsonb: days int[], from, to, note), created_at, updated_at.
- `services`: id, provider_id (FK), name, category, subcategory,
  description, photo_url, price_type (fixed|hourly|quote), price numeric
  (null se quote), channel (whatsapp|app|both), is_active, is_featured,
  sort_order, created_at, updated_at.
- `service_requests`: id, service_id (FK), customer_name, customer_phone,
  channel (whatsapp|app), status (new|contacted|scheduled|done|cancelled),
  message, created_at, updated_at.
- Garantir categoria ativa slug `servicos` em `categories` + subcategorias
  iniciais (o app cliente já lê esse slug no hub Serviços).
- RLS: leitura pública só de prestadores/serviços ativos; escrita só admin;
  solicitação criada pelo cliente autenticado e lida por admin/prestador.
- Upload de fotos: reaproveitar bucket `zecapao-media` (pastas
  `servicos/prestadores`, `servicos/itens`) no lugar do campo URL atual.

Quando o contrato estiver no ar, a troca é localizada: substituir
`loadSim/saveSim` pelas consultas Supabase mantendo os mesmos campos.

## PWA iPhone (continuação)
Branch `feat/pwa-cliente` já existe com build de homologação com sucesso.
Falta hospedar na Locaweb em subdomínio próprio com HTTPS e validar em
iPhone real (instalação, login, catálogo, carrinho, pedido/retirada, Pix).
Nada muda nesta branch; a PWA não depende do setor de serviços.

## Site oficial — acessos Android/iPhone (preparação)
- Preservar a URL atual das placas NFC: ela continua sendo a porta de
  entrada; a página de destino ganha dois acessos claros:
  Android → Play Store (com.zecapao.entrega); iPhone → PWA (URL de
  homologação quando hospedada, com instrução "Compartilhar → Adicionar à
  Tela de Início").
- Não trocar domínio/URL das placas; só atualizar o conteúdo da página.
- Publicação só após validação da PWA em iPhone real e revisão conjunta,
  para não prometer iPhone disponível antes da hora.
