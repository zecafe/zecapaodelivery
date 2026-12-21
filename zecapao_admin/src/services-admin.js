// Gestão de Serviços (modelo híbrido) — Zé Capão ADMIN
// Interfaces completas com dados simulados (localStorage) enquanto o contrato
// de integração (tabelas/RLS) é definido pelo ChatGPT. Nenhuma tabela nova é
// criada aqui e nenhuma escrita vai ao Supabase: parceiros e categorias
// existentes são apenas LIDOS para reaproveitamento sem duplicidade.
import { createClient } from '@supabase/supabase-js'

const supabase = createClient('https://yovjbqtazkreruvxoawf.supabase.co', 'sb_publishable_qOQlqYHbhc1005WoMOZS6g__52vXAor')
const esc = (v = '') => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const money = v => `R$ ${Number(v || 0).toFixed(2).replace('.', ',')}`
const uid = () => crypto.randomUUID ? crypto.randomUUID() : `id-${Date.now()}-${Math.random().toString(16).slice(2)}`

const PRICE_TYPES = [['fixed', 'Preço fixo'], ['hourly', 'Por hora'], ['quote', 'Sob consulta']]
const CHANNELS = [['whatsapp', 'WhatsApp'], ['app', 'Pelo aplicativo'], ['both', 'WhatsApp e aplicativo']]
const REQUEST_STATUS = [['new', 'Nova'], ['contacted', 'Em contato'], ['scheduled', 'Agendada'], ['done', 'Concluída'], ['cancelled', 'Cancelada']]
const DAYS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']

const seed = {
  providers: [
    { id: 'sim-prov-1', store_id: null, name: 'Vidraçaria Exemplo (simulado)', phone: '', whatsapp: '', address: 'Vale do Capão', description: 'Prestador de exemplo para validar a interface.', photo_url: '', is_active: true, is_featured: false, availability: { days: [0, 1, 2, 3, 4], from: '08:00', to: '17:00', note: '' } }
  ],
  services: [
    { id: 'sim-svc-1', provider_id: 'sim-prov-1', name: 'Troca de vidro (simulado)', category: 'Manutenção', subcategory: 'Vidraçaria', description: 'Serviço de exemplo.', photo_url: '', price_type: 'quote', price: null, channel: 'both', is_active: true, is_featured: true }
  ],
  categories: [
    { id: 'sim-cat-1', name: 'Manutenção', subcategories: ['Vidraçaria', 'Elétrica', 'Hidráulica', 'Marcenaria'] },
    { id: 'sim-cat-2', name: 'Bem-estar', subcategories: ['Massagem', 'Terapias'] },
    { id: 'sim-cat-3', name: 'Transporte', subcategories: ['Transfer', 'Frete', 'Passeios'] }
  ],
  requests: [
    { id: 'sim-req-1', service_id: 'sim-svc-1', customer_name: 'Cliente Exemplo', customer_phone: '', channel: 'whatsapp', status: 'new', message: 'Solicitação simulada para validar a gestão.', created_at: new Date().toISOString() }
  ]
}

const KEY = 'zecapao-services-admin-sim-v1'
function loadSim() {
  try { const raw = localStorage.getItem(KEY); if (raw) return { ...structuredClone(seed), ...JSON.parse(raw) } } catch (_) {}
  return structuredClone(seed)
}
let db = loadSim()
const saveSim = () => { try { localStorage.setItem(KEY, JSON.stringify(db)) } catch (_) {} }

let realStores = []
let realCategories = []
let tab = 'providers'
let editingProvider = null
let editingService = null

async function loadReal() {
  try {
    const [stores, cats] = await Promise.all([
      supabase.from('stores').select('id,name,slug,phone,address,logo_url,cover_url,is_active,category_id').order('name'),
      supabase.from('categories').select('id,name,slug,is_active').order('sort_order')
    ])
    realStores = stores.data || []
    realCategories = cats.data || []
  } catch (_) { realStores = []; realCategories = [] }
}

const providerName = id => db.providers.find(p => p.id === id)?.name || '—'
const priceLabel = s => s.price_type === 'quote' ? 'Sob consulta' : `${money(s.price)}${s.price_type === 'hourly' ? '/hora' : ''}`
const channelLabel = c => CHANNELS.find(([v]) => v === c)?.[1] || c

function options(list, current) {
  return list.map(([v, l]) => `<option value="${v}" ${v === current ? 'selected' : ''}>${l}</option>`).join('')
}

function providersView() {
  const linked = new Set(db.providers.map(p => p.store_id).filter(Boolean))
  const availableStores = realStores.filter(s => !linked.has(s.id))
  const p = editingProvider || { availability: { days: [0, 1, 2, 3, 4], from: '08:00', to: '17:00', note: '' } }
  return `<section class="panel">
    <div class="panel-head"><div><h2>Prestadores de serviço</h2>
    <p class="muted">Reaproveite um parceiro já cadastrado (sem duplicar) ou cadastre um prestador novo. Dados simulados até o contrato de integração.</p></div></div>
    <article class="editor-card"><h3>${editingProvider ? 'Editar prestador' : 'Novo prestador'}</h3>
      <div class="form-grid">
        <label class="wide">Vincular parceiro existente (opcional)
          <select id="svStore"><option value="">— Prestador novo, sem vínculo —</option>
          ${availableStores.map(s => `<option value="${s.id}" ${p.store_id === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}
          ${p.store_id && !availableStores.find(s => s.id === p.store_id) ? `<option value="${p.store_id}" selected>${esc(realStores.find(s => s.id === p.store_id)?.name || p.name)} (vinculado)</option>` : ''}
          </select></label>
        <label>Nome<input id="svName" value="${esc(p.name || '')}"></label>
        <label>Telefone<input id="svPhone" value="${esc(p.phone || '')}"></label>
        <label>WhatsApp<input id="svWhatsapp" value="${esc(p.whatsapp || '')}" placeholder="5575..."></label>
        <label>Endereço / área de atendimento<input id="svAddress" value="${esc(p.address || '')}"></label>
        <label class="wide">Foto (URL)<input id="svPhoto" value="${esc(p.photo_url || '')}" placeholder="https://..."></label>
        <label class="wide">Descrição<textarea id="svDesc" rows="3">${esc(p.description || '')}</textarea></label>
      </div>
      <h4>Disponibilidade</h4>
      <div class="row" style="flex-wrap:wrap;gap:8px">${DAYS.map((d, i) => `<label class="sv-day"><input type="checkbox" data-sv-day="${i}" ${(p.availability?.days || []).includes(i) ? 'checked' : ''}> ${d}</label>`).join('')}</div>
      <div class="form-grid">
        <label>Das<input id="svFrom" type="time" value="${esc(p.availability?.from || '08:00')}"></label>
        <label>Às<input id="svTo" type="time" value="${esc(p.availability?.to || '17:00')}"></label>
        <label class="wide">Observação de horário<input id="svAvailNote" value="${esc(p.availability?.note || '')}" placeholder="Ex.: emergências 24h"></label>
      </div>
      <div class="row">
        <label class="sv-day"><input type="checkbox" id="svActive" ${p.is_active !== false ? 'checked' : ''}> Ativo</label>
        <label class="sv-day"><input type="checkbox" id="svFeatured" ${p.is_featured ? 'checked' : ''}> Destaque</label>
        <button class="save" id="svSaveProvider">${editingProvider ? 'Salvar prestador' : 'Cadastrar prestador'}</button>
        ${editingProvider ? '<button class="secondary" id="svCancelProvider">Cancelar edição</button>' : ''}
      </div>
    </article>
    ${db.providers.map(x => `<article class="editor-card"><div class="row"><div><b>${esc(x.name)}</b>
      <small>${x.store_id ? 'parceiro existente vinculado' : 'prestador avulso'} · ${x.is_active ? 'ativo' : 'desativado'}${x.is_featured ? ' · ★ destaque' : ''}</small></div>
      <label class="switch"><input type="checkbox" data-sv-toggle-provider="${x.id}" ${x.is_active ? 'checked' : ''}><span></span></label></div>
      <p class="muted">${esc(x.description || '')}</p>
      <small>${(x.availability?.days || []).map(i => DAYS[i]).join(', ')} · ${esc(x.availability?.from || '')}–${esc(x.availability?.to || '')} ${esc(x.availability?.note || '')}</small>
      <div class="row"><button class="secondary" data-sv-edit-provider="${x.id}">Editar</button>
      <button class="secondary" data-sv-feature-provider="${x.id}">${x.is_featured ? 'Tirar destaque' : 'Destacar'}</button></div></article>`).join('') || '<p class="muted">Nenhum prestador ainda.</p>'}
  </section>`
}

function servicesView() {
  const s = editingService || { price_type: 'fixed', channel: 'both' }
  const subcats = db.categories.flatMap(c => c.subcategories.map(sub => [c.name, sub]))
  return `<section class="panel">
    <div class="panel-head"><div><h2>Serviços</h2><p class="muted">Preço fixo, por hora ou sob consulta · contratação por WhatsApp, pelo app ou ambas.</p></div></div>
    <article class="editor-card"><h3>${editingService ? 'Editar serviço' : 'Novo serviço'}</h3>
      <div class="form-grid">
        <label>Prestador<select id="svcProvider">${db.providers.map(p => `<option value="${p.id}" ${s.provider_id === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>
        <label>Nome do serviço<input id="svcName" value="${esc(s.name || '')}"></label>
        <label>Categoria<select id="svcCategory">${db.categories.map(c => `<option ${s.category === c.name ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
        <label>Subcategoria<select id="svcSubcategory"><option value="">—</option>${subcats.map(([c, sub]) => `<option value="${esc(sub)}" data-cat="${esc(c)}" ${s.subcategory === sub ? 'selected' : ''}>${esc(c)} › ${esc(sub)}</option>`).join('')}</select></label>
        <label>Tipo de preço<select id="svcPriceType">${options(PRICE_TYPES, s.price_type)}</select></label>
        <label>Preço (R$)<input id="svcPrice" type="number" step="0.01" value="${s.price ?? ''}"></label>
        <label>Contratação<select id="svcChannel">${options(CHANNELS, s.channel)}</select></label>
        <label>Foto (URL)<input id="svcPhoto" value="${esc(s.photo_url || '')}" placeholder="https://..."></label>
        <label class="wide">Descrição<textarea id="svcDesc" rows="3">${esc(s.description || '')}</textarea></label>
      </div>
      <div class="row">
        <label class="sv-day"><input type="checkbox" id="svcActive" ${s.is_active !== false ? 'checked' : ''}> Ativo</label>
        <label class="sv-day"><input type="checkbox" id="svcFeatured" ${s.is_featured ? 'checked' : ''}> Destaque</label>
        <button class="save" id="svSaveService">${editingService ? 'Salvar serviço' : 'Cadastrar serviço'}</button>
        ${editingService ? '<button class="secondary" id="svCancelService">Cancelar edição</button>' : ''}
      </div>
    </article>
    <div class="product-grid">${db.services.map(x => `<article class="editor-card product-card">
      ${x.photo_url ? `<div class="media-preview" style="aspect-ratio:16/9"><img src="${esc(x.photo_url)}" alt=""></div>` : ''}
      <b>${esc(x.name)}</b><small>${esc(providerName(x.provider_id))} · ${esc(x.category || '')}${x.subcategory ? ' › ' + esc(x.subcategory) : ''}</small>
      <p class="muted">${esc(x.description || '')}</p>
      <small><b>${priceLabel(x)}</b> · ${channelLabel(x.channel)} · ${x.is_active ? 'ativo' : 'desativado'}${x.is_featured ? ' · ★ destaque' : ''}</small>
      <div class="row"><button class="secondary" data-sv-edit-service="${x.id}">Editar</button>
      <button class="secondary" data-sv-toggle-service="${x.id}">${x.is_active ? 'Desativar' : 'Ativar'}</button>
      <button class="secondary" data-sv-feature-service="${x.id}">${x.is_featured ? 'Tirar destaque' : 'Destacar'}</button></div>
    </article>`).join('') || '<p class="muted">Nenhum serviço ainda.</p>'}</div>
  </section>`
}

function categoriesView() {
  const svcCat = realCategories.find(c => c.slug === 'servicos')
  return `<section class="panel"><div class="panel-head"><div><h2>Categorias de serviços</h2>
    <p class="muted">Categoria “Serviços” no banco: ${svcCat ? `<b>${esc(svcCat.name)}</b> (slug servicos, ${svcCat.is_active === false ? 'inativa' : 'ativa'})` : '<b>não encontrada</b> — depende do ChatGPT garantir a categoria ativa com slug <code>servicos</code>.'}</p></div></div>
    <article class="editor-card"><h3>Nova categoria (simulada)</h3>
      <div class="form-grid"><label>Nome<input id="svCatName"></label>
      <label>Subcategorias (separadas por vírgula)<input id="svCatSubs" placeholder="Ex.: Elétrica, Hidráulica"></label></div>
      <button class="save" id="svAddCategory">Adicionar categoria</button></article>
    ${db.categories.map(c => `<article class="editor-card"><b>${esc(c.name)}</b>
      <p class="muted">${c.subcategories.map(esc).join(' · ') || 'Sem subcategorias'}</p>
      <div class="form-grid"><label>Nova subcategoria<input data-sv-new-sub="${c.id}"></label></div>
      <button class="secondary" data-sv-add-sub="${c.id}">Adicionar subcategoria</button></article>`).join('')}
  </section>`
}

function requestsView() {
  return `<section class="panel"><div class="panel-head"><div><h2>Solicitações</h2>
    <p class="muted">Pedidos de contratação recebidos pelo app ou registrados do WhatsApp (simulados até a integração).</p></div></div>
    ${db.requests.map(r => {
      const svc = db.services.find(s => s.id === r.service_id)
      return `<article class="editor-card"><div class="row"><div><b>${esc(r.customer_name)}</b>
        <small>${esc(svc?.name || 'Serviço')} · ${esc(providerName(svc?.provider_id))} · via ${channelLabel(r.channel)} · ${new Date(r.created_at).toLocaleString('pt-BR')}</small></div></div>
        <p class="muted">${esc(r.message || '')}</p>
        <div class="form-grid"><label>Status<select data-sv-request-status="${r.id}">${options(REQUEST_STATUS, r.status)}</select></label>
        <label>Telefone do cliente<input value="${esc(r.customer_phone || '')}" data-sv-request-phone="${r.id}"></label></div>
        ${r.customer_phone ? `<a class="secondary" target="_blank" rel="noopener" href="https://wa.me/${esc(String(r.customer_phone).replace(/\D/g, ''))}">Abrir WhatsApp</a>` : ''}
      </article>`
    }).join('') || '<p class="muted">Nenhuma solicitação ainda.</p>'}
  </section>`
}

function render() {
  const main = document.querySelector('main')
  if (!main) return
  const views = { providers: providersView, services: servicesView, categories: categoriesView, requests: requestsView }
  main.innerHTML = `<header><div><p class="eyebrow">ZÉ CAPÃO ADMIN</p><h1>Gestão de Serviços</h1></div><div class="status">● híbrido · simulado</div></header>
    <nav class="sv-tabs">${[['providers', 'Prestadores'], ['services', 'Serviços'], ['categories', 'Categorias'], ['requests', `Solicitações (${db.requests.filter(r => r.status === 'new').length})`]].map(([id, l]) => `<button data-sv-tab="${id}" class="${tab === id ? 'active' : ''}">${l}</button>`).join('')}</nav>
    ${(views[tab] || providersView)()}`
  bind()
}

function bind() {
  document.querySelectorAll('[data-sv-tab]').forEach(b => b.onclick = () => { tab = b.dataset.svTab; render() })

  const storeSel = document.querySelector('#svStore')
  if (storeSel) storeSel.onchange = () => {
    const store = realStores.find(s => s.id === storeSel.value)
    if (!store) return
    const set = (id, v) => { const el = document.querySelector(id); if (el && !el.value) el.value = v || '' }
    set('#svName', store.name); set('#svPhone', store.phone); set('#svAddress', store.address); set('#svPhoto', store.logo_url || store.cover_url)
  }

  const saveProvider = document.querySelector('#svSaveProvider')
  if (saveProvider) saveProvider.onclick = () => {
    const name = document.querySelector('#svName').value.trim()
    if (!name) return alert('Informe o nome do prestador')
    const data = {
      store_id: document.querySelector('#svStore').value || null,
      name,
      phone: document.querySelector('#svPhone').value.trim(),
      whatsapp: document.querySelector('#svWhatsapp').value.trim(),
      address: document.querySelector('#svAddress').value.trim(),
      photo_url: document.querySelector('#svPhoto').value.trim(),
      description: document.querySelector('#svDesc').value.trim(),
      is_active: document.querySelector('#svActive').checked,
      is_featured: document.querySelector('#svFeatured').checked,
      availability: {
        days: [...document.querySelectorAll('[data-sv-day]:checked')].map(el => Number(el.dataset.svDay)),
        from: document.querySelector('#svFrom').value,
        to: document.querySelector('#svTo').value,
        note: document.querySelector('#svAvailNote').value.trim()
      }
    }
    if (editingProvider) Object.assign(editingProvider, data)
    else db.providers.unshift({ id: uid(), ...data })
    editingProvider = null; saveSim(); render()
  }
  const cancelProvider = document.querySelector('#svCancelProvider')
  if (cancelProvider) cancelProvider.onclick = () => { editingProvider = null; render() }
  document.querySelectorAll('[data-sv-edit-provider]').forEach(b => b.onclick = () => { editingProvider = db.providers.find(p => p.id === b.dataset.svEditProvider); render(); window.scrollTo(0, 0) })
  document.querySelectorAll('[data-sv-toggle-provider]').forEach(el => el.onchange = () => { const p = db.providers.find(x => x.id === el.dataset.svToggleProvider); if (p) { p.is_active = el.checked; saveSim(); render() } })
  document.querySelectorAll('[data-sv-feature-provider]').forEach(b => b.onclick = () => { const p = db.providers.find(x => x.id === b.dataset.svFeatureProvider); if (p) { p.is_featured = !p.is_featured; saveSim(); render() } })

  const saveService = document.querySelector('#svSaveService')
  if (saveService) saveService.onclick = () => {
    const name = document.querySelector('#svcName').value.trim()
    if (!name) return alert('Informe o nome do serviço')
    const priceType = document.querySelector('#svcPriceType').value
    const data = {
      provider_id: document.querySelector('#svcProvider').value,
      name,
      category: document.querySelector('#svcCategory').value,
      subcategory: document.querySelector('#svcSubcategory').value,
      description: document.querySelector('#svcDesc').value.trim(),
      photo_url: document.querySelector('#svcPhoto').value.trim(),
      price_type: priceType,
      price: priceType === 'quote' ? null : Number(document.querySelector('#svcPrice').value) || 0,
      channel: document.querySelector('#svcChannel').value,
      is_active: document.querySelector('#svcActive').checked,
      is_featured: document.querySelector('#svcFeatured').checked
    }
    if (editingService) Object.assign(editingService, data)
    else db.services.unshift({ id: uid(), ...data })
    editingService = null; saveSim(); render()
  }
  const cancelService = document.querySelector('#svCancelService')
  if (cancelService) cancelService.onclick = () => { editingService = null; render() }
  document.querySelectorAll('[data-sv-edit-service]').forEach(b => b.onclick = () => { editingService = db.services.find(s => s.id === b.dataset.svEditService); render(); window.scrollTo(0, 0) })
  document.querySelectorAll('[data-sv-toggle-service]').forEach(b => b.onclick = () => { const s = db.services.find(x => x.id === b.dataset.svToggleService); if (s) { s.is_active = !s.is_active; saveSim(); render() } })
  document.querySelectorAll('[data-sv-feature-service]').forEach(b => b.onclick = () => { const s = db.services.find(x => x.id === b.dataset.svFeatureService); if (s) { s.is_featured = !s.is_featured; saveSim(); render() } })

  const addCategory = document.querySelector('#svAddCategory')
  if (addCategory) addCategory.onclick = () => {
    const name = document.querySelector('#svCatName').value.trim()
    if (!name) return alert('Informe o nome da categoria')
    db.categories.push({ id: uid(), name, subcategories: document.querySelector('#svCatSubs').value.split(',').map(x => x.trim()).filter(Boolean) })
    saveSim(); render()
  }
  document.querySelectorAll('[data-sv-add-sub]').forEach(b => b.onclick = () => {
    const input = document.querySelector(`[data-sv-new-sub="${b.dataset.svAddSub}"]`)
    const cat = db.categories.find(c => c.id === b.dataset.svAddSub)
    if (cat && input.value.trim()) { cat.subcategories.push(input.value.trim()); saveSim(); render() }
  })

  document.querySelectorAll('[data-sv-request-status]').forEach(el => el.onchange = () => {
    const r = db.requests.find(x => x.id === el.dataset.svRequestStatus)
    if (r) { r.status = el.value; saveSim(); render() }
  })
  document.querySelectorAll('[data-sv-request-phone]').forEach(el => el.onchange = () => {
    const r = db.requests.find(x => x.id === el.dataset.svRequestPhone)
    if (r) { r.customer_phone = el.value.trim(); saveSim() }
  })
}

function injectMenu() {
  const nav = document.querySelector('aside nav')
  if (!nav || nav.querySelector('[data-sv-menu]')) return
  const btn = document.createElement('button')
  btn.dataset.svMenu = '1'
  btn.innerHTML = '<i>✦</i>Serviços'
  btn.onclick = async () => {
    nav.querySelectorAll('button').forEach(b => b.classList.remove('active'))
    btn.classList.add('active')
    await loadReal()
    render()
  }
  nav.appendChild(btn)
  // Ao trocar de aba pelos botões originais, o main.js redesenha a tela;
  // o botão Serviços é reinjetado pelo MutationObserver abaixo.
}

const style = document.createElement('style')
style.textContent = `.sv-tabs{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 16px}.sv-tabs button{padding:10px 16px;border-radius:999px;border:1px solid #e3ded6;background:#fff;font-weight:800;cursor:pointer}.sv-tabs button.active{background:#E72E27;color:#fff;border-color:#E72E27}.sv-day{display:inline-flex;align-items:center;gap:6px;font-weight:700}`
document.head.appendChild(style)

new MutationObserver(() => injectMenu()).observe(document.body, { childList: true, subtree: true })
setTimeout(injectMenu, 500)
