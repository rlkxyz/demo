/* ============================================================
   Chapa 22 · lógica do site
   pedido rápido · cardápio · comanda · monte o seu · entrega no mapa
   · fechar pedido (com a mensagem que cairia no WhatsApp) · rastreio
   Loja fictícia, demonstração da Geada Tech. Motor herdado da demo
   da Oliv Burgers (grupos de opção, mapa real, horário calculado).
   ============================================================ */
(() => {
'use strict';

const $  = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const BRL = n => 'R$ ' + n.toFixed(2).replace('.', ',');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
document.documentElement.classList.add('js');

/* tudo que vira HTML passa por esc(); tudo que a pessoa digita passa por
   limpo() (tira caractere invisível e de inverter texto, corta o tamanho).
   A regex é montada com fromCharCode de propósito: escrita com escape, a
   ferramenta de edição trocava pelo caractere de verdade. */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const INVIS = new RegExp('[' + [[0, 31], [127, 159], [0x200B, 0x200F], [0x202A, 0x202E], [0x2060, 0x206F], [0xFEFF, 0xFEFF]]
  .map(([a, b]) => String.fromCharCode(a) + '-' + String.fromCharCode(b)).join('') + ']', 'g');
const limpo = (s, max = 80) => String(s ?? '').replace(INVIS, '').replace(/\s+/g, ' ').trim().slice(0, max);
const store = {
  get(k, f) { try { return JSON.parse(localStorage.getItem(k)) ?? f; } catch { return f; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  del(k) { try { localStorage.removeItem(k); } catch {} }
};

/* ============================================================
   DADOS (loja fictícia: nome, cardápio e preços são de exemplo)
   ============================================================ */
const STORE = { place: 'Centro de Cabo Frio', city: 'Cabo Frio' };
const MIN_ORDER = 25;     // pedido mínimo pra entrega
const FREE_SHIP = 90;     // acima disso a entrega sai grátis
const PICKUP = { min: 15, max: 25 };

/* grupos de opção da ficha. type: qty = repete até `max`;
   one = escolhe um (o primeiro é o padrão) */
const G = {
  add: { title: 'Adicionais', sub: 'pode repetir', type: 'qty', max: 4, items: [
    { id: 'smash', name: 'Smash 90g + cheddar', price: 7 },
    { id: 'bacon', name: 'Bacon em tira', price: 5 },
    { id: 'cheddar', name: 'Cheddar extra', price: 3 },
    { id: 'ovo', name: 'Ovo com gema mole', price: 3 },
    { id: 'cebola', name: 'Cebola tostada na chapa', price: 3 },
    { id: 'picles', name: 'Picles da casa', price: 2 }
  ]},
  molho: { title: 'Molho extra', sub: 'vai à parte, 40 ml', type: 'qty', max: 4, items: [
    { id: 'm22', name: 'Molho 22', sub: 'maionese, picles e páprica', price: 3 },
    { id: 'defumada', name: 'Maionese defumada', price: 3 },
    { id: 'bbq', name: 'Barbecue', price: 3 },
    { id: 'cheddar-cremoso', name: 'Cheddar cremoso', price: 5 }
  ]},
  combo: { title: 'Vira combo?', sub: 'opcional', type: 'one', items: [
    { id: 'solo', name: 'Só o burger', price: 0 },
    { id: 'p-lata', name: 'Batata P + refri lata', price: 14 },
    { id: 'm-lata', name: 'Batata M + refri lata', price: 19 }
  ]}
};

const I = id => `img/menu/${id}.webp`;
const TODOS = ['add', 'molho', 'combo'];
/* best = um dos 3 mais pedidos (vão pra comanda da primeira tela) */
const MENU = [
  { id: 'smash-duplo', cat: 'smash', name: 'Smash Duplo', price: 29.9, best: 1, img: I('smash-duplo'), groups: TODOS,
    desc: 'Duas bolinhas de 90g prensadas na chapa, cheddar duplo, picles, cebola roxa e molho 22 no pão brioche.' },
  { id: 'duplo-cebola', cat: 'smash', name: 'Duplo Cebola Tostada', price: 32.9, best: 2, img: I('duplo-cebola'), groups: TODOS,
    desc: 'Dois smash de 90g, cheddar, cebola caramelizada na própria chapa e maionese defumada.' },
  { id: 'duplo-salada', cat: 'smash', name: 'Duplo Salada', price: 31.9, img: I('duplo-salada'), groups: TODOS,
    desc: 'Dois smash de 90g, queijo prato, alface, tomate, cebola roxa, picles e molho 22.' },
  { id: 'x-salada', cat: 'smash', name: 'X-Salada 22', price: 24.9, img: I('x-salada'), groups: TODOS,
    desc: 'Um smash de 90g, queijo prato, alface, tomate e maionese da casa. O de sempre, bem feito.' },
  { id: 'bacon', cat: 'artesanal', name: 'Bacon da Chapa', price: 33.9, best: 3, img: I('bacon'), groups: TODOS,
    desc: 'Blend de 150g, bacon em tira grossa, cheddar, alface, tomate e barbecue.' },
  { id: 'classico', cat: 'artesanal', name: 'Clássico 22', price: 27.9, img: I('classico'), groups: TODOS,
    desc: 'Blend de 150g ao ponto, queijo prato, alface, tomate, cebola roxa e maionese da casa.' },
  { id: 'egg-bacon', cat: 'artesanal', name: 'Egg Bacon', price: 34.9, novo: 1, img: I('egg-bacon'), groups: TODOS,
    desc: 'Blend de 150g, ovo com gema mole, bacon, cheddar, alface e tomate.' },
  { id: 'frango', cat: 'outros', name: 'Frango Crocante', price: 32.9, img: I('frango'), groups: ['molho'],
    desc: 'Sobrecoxa empanada na hora, alface e maionese de limão. Já vem com batata pequena.' },
  { id: 'veggie', cat: 'outros', name: 'Veggie de Grão-de-Bico', price: 29.9, img: I('veggie'), groups: ['molho', 'combo'],
    desc: 'Burger de grão-de-bico na chapa, guacamole, tomate, rúcula e maionese verde.' }
];
const CATS = [
  { id: 'all', name: 'Tudo' },
  { id: 'smash', name: 'Smash', head: 'Smash na chapa' },
  { id: 'artesanal', name: 'Artesanal', head: 'Artesanal de 150g' },
  { id: 'outros', name: 'Frango e veggie', head: 'Frango e veggie' }
];

/* batata, bebida e molho: cada lista do HTML (#id) recebe um grupo */
const EXTRAS = {
  friesList: [
    { id: 'batata-p', name: 'Batata pequena', sub: '150 g, sal e alecrim', price: 12 },
    { id: 'batata-m', name: 'Batata média', sub: '300 g, dá pra dois', price: 19 },
    { id: 'batata-cb', name: 'Batata cheddar e bacon', sub: '350 g, cheddar cremoso e bacon picado', price: 27 },
    { id: 'aneis', name: 'Anéis de cebola', sub: '10 unidades, empanados na hora', price: 18 }
  ],
  drinksList: [
    { id: 'coca', name: 'Coca-Cola lata', sub: '350 ml', price: 7 },
    { id: 'coca-zero', name: 'Coca-Cola Zero lata', sub: '350 ml', price: 7 },
    { id: 'guarana', name: 'Guaraná Antarctica lata', sub: '350 ml', price: 7 },
    { id: 'mate', name: 'Mate gelado da casa', sub: '500 ml, com limão', price: 9 },
    { id: 'agua', name: 'Água com ou sem gás', sub: '500 ml', price: 5 }
  ],
  saucesList: G.molho.items.map(i => ({ id: 'molho-' + i.id, name: i.name, sub: i.sub || '40 ml, vai à parte', price: i.price }))
};
const EXTRA_ITEMS = Object.values(EXTRAS).flat();
const UPSELL = EXTRA_ITEMS.find(x => x.id === 'batata-p');
const MENU_MAP = Object.fromEntries(MENU.map(m => [m.id, m]));
const EXTRA_MAP = Object.fromEntries(EXTRA_ITEMS.map(x => [x.id, x]));

/* "Monte o seu": base de pão + smash 90g + cheddar. `layers` = camadas que
   entram na pilha do burger.js; sem layers só soma no preço */
const BUILD = { name: 'Monte o seu', price: 19.9, img: I('smash-duplo') };
const ING = [
  { group: 'A base, já vem', items: [
    { id: 'bun_bottom', name: 'Pão brioche', locked: true, layers: ['bun_bottom', 'bun_top'] },
    { id: 'patty', name: 'Smash 90g', locked: true, layers: ['patty'] },
    { id: 'cheese', name: 'Cheddar', locked: true, layers: ['cheese'] }
  ]},
  { group: 'Entra na pilha', items: [
    { id: 'smash2', name: 'Mais um smash + cheddar', price: 7, layers: ['patty2', 'cheese2'] },
    { id: 'smash3', name: 'O terceiro smash + cheddar', price: 7, layers: ['patty3', 'cheese3'] },
    { id: 'bacon', name: 'Bacon em tira', price: 5, layers: ['bacon'] },
    { id: 'cheddar', name: 'Cheddar cremoso', price: 4, layers: ['cheddar_cream'] },
    { id: 'alface', name: 'Alface', price: 1, layers: ['lettuce'] },
    { id: 'tomate', name: 'Tomate', price: 1.5, layers: ['tomato'] },
    { id: 'cebola', name: 'Cebola roxa', price: 1.5, layers: ['onion_red'] },
    { id: 'picles', name: 'Picles da casa', price: 2, layers: ['pickle'] }
  ]},
  { group: 'Molho dentro do pão', items: [
    { id: 'm22', name: 'Molho 22', price: 0 },
    { id: 'mdef', name: 'Maionese defumada', price: 2 }
  ]}
];
const ING_LIST = ING.flatMap(g => g.items);
const ING_MAP = Object.fromEntries(ING_LIST.map(i => [i.id, i]));
const LOCKED = ING_LIST.filter(i => i.locked).map(i => i.id);

/* entrega por raio: distância em linha reta da loja (fictícia, no Centro)
   até o ponto do endereço. O primeiro raio que contém o ponto é o que vale */
const MAP = window.CHAPA_MAPA;
const kmTxt = km => String(km).replace('.', ',');
const ZONES = (MAP?.aneis || []).map((a, i) => ({ ...a, id: 'z' + i, name: `até ${kmTxt(a.km)} km`, time: `${a.min} a ${a.max} min` }));
const feeTxt = f => f ? BRL(f) : 'grátis';

/* horário em minutos desde a meia-noite (0 = domingo); 1440 = meia-noite */
const HOURS = [
  [[17 * 60, 23 * 60]], [], [[18 * 60, 23 * 60 + 30]], [[18 * 60, 23 * 60 + 30]], [[18 * 60, 23 * 60 + 30]],
  [[18 * 60, 24 * 60]], [[18 * 60, 24 * 60]]
];
const DAY = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const hm = m => m >= 1440 ? 'meia-noite' : Math.floor(m / 60) + 'h' + (m % 60 ? String(m % 60).padStart(2, '0') : '');
const ate = m => m >= 1440 ? 'até meia-noite' : 'até ' + hm(m);

/* ============================================================
   COMANDA: guarda só a "receita" de cada linha (o que foi escolhido).
   Nome, descrição e preço são sempre refeitos pela tabela daqui, então
   mexer no localStorage não muda preço nem injeta texto.
   ============================================================ */
function lineOf(spec) {
  if (!spec || typeof spec !== 'object') return null;
  if (spec.t === 'x') {
    const x = EXTRA_MAP[spec.id]; if (!x) return null;
    return { spec: { t: 'x', id: x.id }, key: 'x:' + x.id, name: x.name, desc: x.sub || '', price: x.price, img: null };
  }
  if (spec.t === 'b') {
    const ids = Array.isArray(spec.ids) ? spec.ids : [];
    const extras = ING_LIST.filter(i => !i.locked && ids.includes(i.id));
    const price = BUILD.price + extras.reduce((a, i) => a + i.price, 0);
    return {
      spec: { t: 'b', ids: extras.map(i => i.id) }, key: 'b:' + extras.map(i => i.id).join('+'),
      name: BUILD.name, desc: buildDesc(extras), price, img: BUILD.img
    };
  }
  if (spec.t === 'm') {
    const m = MENU_MAP[spec.id]; if (!m) return null;
    const src = spec.sel && typeof spec.sel === 'object' ? spec.sel : {};
    const sel = {}, parts = { add: [], molho: [], combo: '' };
    let extra = 0;
    for (const gid of m.groups || []) {
      const g = G[gid];
      let picked = false;
      for (const it of g.items) {
        const k = gid + ':' + it.id;
        let v = Math.floor(Number(src[k]) || 0);
        v = g.type === 'qty' ? clamp(v, 0, g.max) : (v && !picked ? 1 : 0);
        if (!v) continue;
        if (g.type === 'one') { picked = true; if (!it.price) continue; parts.combo = it.name; }
        else (gid === 'molho' ? parts.molho : parts.add).push((v > 1 ? v + 'x ' : '') + it.name);
        sel[k] = v;
        extra += it.price * v;
      }
    }
    const note = limpo(spec.note, 80);
    const bits = [];
    if (parts.add.length) bits.push('com ' + parts.add.join(', '));
    if (parts.molho.length) bits.push('molho extra: ' + parts.molho.join(', '));
    if (parts.combo) bits.push('combo: ' + parts.combo);
    if (note) bits.push('obs: ' + note);
    const selKey = Object.keys(sel).sort().map(k => k + '=' + sel[k]).join(',');
    return {
      spec: { t: 'm', id: m.id, sel, note }, key: 'm:' + m.id + '|' + selKey + '|' + note,
      name: m.name, desc: bits.join(' · '), price: Math.round((m.price + extra) * 100) / 100, img: m.img, plain: !selKey && !note
    };
  }
  return null;
}
function buildDesc(extras) {
  return 'pão brioche, smash 90g, cheddar' + (extras.length ? ', ' + extras.map(i => i.name.toLowerCase()).join(', ') : '');
}
function loadCart() {
  const raw = store.get('c22_cart', []);
  const out = [];
  (Array.isArray(raw) ? raw : []).slice(0, 40).forEach(r => {
    const l = lineOf(r?.spec), q = Math.floor(Number(r?.qty));
    if (!l || !(q >= 1)) return;
    const f = out.find(c => c.key === l.key);
    if (f) f.qty = Math.min(f.qty + q, 20); else out.push({ ...l, qty: Math.min(q, 20) });
  });
  return out;
}
let cart = loadCart();
const saveCart = () => store.set('c22_cart', cart.map(c => ({ spec: c.spec, qty: c.qty })));
const cartCount = () => cart.reduce((a, i) => a + i.qty, 0);
const subtotal = () => Math.round(cart.reduce((a, i) => a + i.price * i.qty, 0) * 100) / 100;

/* ============================================================
   HORÁRIO
   ============================================================ */
function storeStatus(d = new Date()) {
  const day = d.getDay(), m = d.getHours() * 60 + d.getMinutes();
  const today = HOURS[day];
  const cur = today.find(([a, b]) => m >= a && m < b);
  if (cur) return { open: true, long: `Aberto agora, ${ate(cur[1])}`, short: ate(cur[1]) };
  const later = today.find(([a]) => m < a);
  if (later) return { open: false, long: `Fechado agora, abre hoje às ${hm(later[0])}`, short: `abre hoje às ${hm(later[0])}`, when: `hoje às ${hm(later[0])}` };
  for (let k = 1; k <= 7; k++) {
    const dd = (day + k) % 7;
    if (!HOURS[dd].length) continue;
    const when = (k === 1 ? 'amanhã' : DAY[dd]) + ' às ' + hm(HOURS[dd][0][0]);
    return { open: false, when, long: (today.length ? 'Fechado agora, abre ' : 'Fechado hoje, abre ') + when, short: 'abre ' + when };
  }
  return { open: false, long: 'Fechado', short: 'fechado', when: '' };
}

/* ============================================================
   AVISOS (toasts)
   ============================================================ */
function toast(msg, ok = false) {
  const box = $('#toasts'); if (!box) return;
  const t = document.createElement('div');
  t.className = 'toast' + (ok ? ' ok' : '');
  t.textContent = msg;
  box.appendChild(t);
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 320); }, 2200);
  while (box.children.length > 2) box.firstChild.remove();
}

/* ============================================================
   CARDÁPIO
   ============================================================ */
const ICO_MAIS = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z"/></svg>';
function hintOf(m) {
  const gs = m.groups || [];
  if (gs.includes('combo')) return `combo com batata + ${BRL(14)}`;
  if (gs.includes('add')) return `adicional desde ${BRL(2)}`;
  if (gs.includes('molho')) return `molho extra ${BRL(3)}`;
  return '';
}
const artOf = m => `<img src="${m.img}" alt="${esc(m.name)}" loading="lazy" decoding="async" width="640" height="480">`;
function cardHTML(m) {
  const stamp = m.best ? '<span class="carimbo">Mais pedido</span>' : (m.novo ? '<span class="carimbo novo">Novo</span>' : '');
  return `
    <article class="card reveal" data-id="${m.id}">
      <div class="card-art" data-open="${m.id}">${artOf(m)}${stamp}</div>
      <h3 class="card-name"><button type="button" class="card-link" data-open="${m.id}">${esc(m.name)}</button></h3>
      <p class="card-desc">${esc(m.desc)}</p>
      <div class="card-foot">
        <div class="price">${BRL(m.price)}<small>${hintOf(m)}</small></div>
        <button class="card-add" type="button" data-add="${m.id}" aria-label="Pôr ${esc(m.name)} na comanda">${ICO_MAIS}<span class="ca-txt">Pôr na comanda</span></button>
      </div>
    </article>`;
}
function renderMenu(cat = 'all') {
  const grid = $('#menuGrid'); if (!grid) return;
  const cats = cat === 'all' ? CATS.slice(1) : CATS.filter(c => c.id === cat);
  grid.innerHTML = cats.map(c => {
    const items = MENU.filter(m => m.cat === c.id);
    return `<h3 class="menu-cat">${c.head}<small>${items.length} ${items.length === 1 ? 'burger' : 'burgers'}</small></h3>` + items.map(cardHTML).join('');
  }).join('');
  observeReveals(grid);
}
function renderFilters() {
  const box = $('#menuFilters'); if (!box) return;
  box.innerHTML = CATS.map((c, i) => `<button type="button" role="tab" aria-selected="${!i}" data-cat="${c.id}">${c.name}</button>`).join('');
  box.addEventListener('click', e => {
    const b = e.target.closest('[data-cat]'); if (!b) return;
    $$('[data-cat]', box).forEach(c => c.setAttribute('aria-selected', String(c === b)));
    renderMenu(b.dataset.cat);
  });
}
function renderExtras() {
  const row = it => `<li>
      <span class="lx-nome"><b>${esc(it.name)}</b></span>
      <span class="lx-preco">${BRL(it.price)}</span>
      <button type="button" data-addx="${it.id}" aria-label="Pôr ${esc(it.name)} na comanda">+</button>
      <span class="lx-sub">${esc(it.sub)}</span>
    </li>`;
  Object.entries(EXTRAS).forEach(([id, list]) => { const el = document.getElementById(id); if (el) el.innerHTML = list.map(row).join(''); });
}

/* "pôr na comanda" de qualquer lugar: o burger sem escolha vai direto */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-add],[data-addx]'); if (!b) return;
  if (b.dataset.addx) { addToCart({ t: 'x', id: b.dataset.addx }); return; }
  addToCart({ t: 'm', id: b.dataset.add });
  if (b.classList.contains('card-add')) {
    b.classList.add('done');
    const t = $('.ca-txt', b); if (t) t.textContent = 'Na comanda';
    setTimeout(() => { b.classList.remove('done'); if (t) t.textContent = 'Pôr na comanda'; }, 1400);
  }
});

/* ============================================================
   PEDIDO RÁPIDO (a comanda da primeira tela)
   ============================================================ */
const BEST = MENU.filter(m => m.best).sort((a, b) => a.best - b.best);
function renderQuick() {
  const box = $('#quickList'); if (!box) return;
  box.innerHTML = BEST.map(m => `
    <li data-q="${m.id}">
      <img src="${m.img}" alt="" width="640" height="480" decoding="async">
      <span class="ql-txt"><b>${esc(m.name)}</b><span>${BRL(m.price)}</span></span>
      <span class="ql-ctl">
        <button type="button" class="ql-menos" data-qm="${m.id}" aria-label="Tirar um ${esc(m.name)}" hidden>−</button>
        <b data-qn="${m.id}" hidden>0</b>
        <button type="button" data-qp="${m.id}" aria-label="Pôr um ${esc(m.name)} na comanda">+</button>
      </span>
    </li>`).join('');
  box.addEventListener('click', e => {
    const p = e.target.closest('[data-qp]'), m = e.target.closest('[data-qm]');
    if (p) addToCart({ t: 'm', id: p.dataset.qp });
    if (m) {
      const i = cart.findIndex(c => c.plain && c.spec.id === m.dataset.qm);
      if (i < 0) return;
      cart[i].qty -= 1;
      if (cart[i].qty < 1) cart.splice(i, 1);
      saveCart(); renderCart();
    }
  });
}
function syncQuick() {
  BEST.forEach(m => {
    const n = cart.filter(c => c.plain && c.spec.id === m.id).reduce((a, c) => a + c.qty, 0);
    const qn = $(`[data-qn="${m.id}"]`), qm = $(`[data-qm="${m.id}"]`);
    if (qn) { qn.hidden = !n; qn.textContent = n; }
    if (qm) qm.hidden = !n;
  });
  const n = cartCount(), sub = subtotal();
  const c = $('#quickCount'), t = $('#quickTotal'), go = $('#quickGo');
  if (c) c.textContent = n ? `${n} ${n === 1 ? 'item' : 'itens'} na comanda` : 'comanda vazia';
  if (t) t.textContent = BRL(sub);
  if (go) { go.disabled = !n; go.textContent = n ? 'Fechar pedido' : 'Escolhe um aí em cima'; }
}
$('#quickGo')?.addEventListener('click', () => { if (cart.length) openCheckout(); });
$('#quickOpen')?.addEventListener('click', () => openCart(true));

/* ============================================================
   FICHA DO PRODUTO
   ============================================================ */
const pd = { item: null, qty: 1, sel: {} };
const pdLine = () => lineOf({ t: 'm', id: pd.item.id, sel: pd.sel, note: $('#pdNote').value });
function optHTML(gid, g, it) {
  const k = gid + ':' + it.id;
  const price = it.price ? '+ ' + BRL(it.price) : (g.type === 'one' ? '' : 'grátis');
  const txt = `<span class="opt-txt"><b>${esc(it.name)}</b>${it.sub ? `<small>${esc(it.sub)}</small>` : ''}</span><span class="opt-price">${price}</span>`;
  if (g.type === 'qty') return `<div class="opt opt-qty" data-k="${k}">${txt}
      <span class="oq"><button type="button" data-oq="-1" aria-label="Tirar ${esc(it.name)}">−</button><b>0</b><button type="button" data-oq="1" aria-label="Pôr ${esc(it.name)}">+</button></span></div>`;
  return `<button type="button" class="opt opt-one" data-k="${k}" role="radio" aria-checked="false">${txt}<span class="opt-box" aria-hidden="true"></span></button>`;
}
function pdSync() {
  $('#pdQty').textContent = pd.qty;
  $('#pdTotal').textContent = BRL(pdLine().price * pd.qty);
  $$('#pdOpts [data-k]').forEach(el => {
    const v = pd.sel[el.dataset.k] || 0;
    el.classList.toggle('on', !!v);
    if (el.classList.contains('opt-qty')) el.querySelector('.oq b').textContent = v;
    else el.setAttribute('aria-checked', String(!!v));
  });
}
function openProduct(id) {
  const m = MENU_MAP[id]; if (!m) return;
  Object.assign(pd, { item: m, qty: 1, sel: {} });
  (m.groups || []).forEach(gid => { if (G[gid].type === 'one') pd.sel[gid + ':' + G[gid].items[0].id] = 1; });
  $('#pdArt').innerHTML = artOf(m);
  $('#pdName').textContent = m.name;
  $('#pdDesc').textContent = m.desc;
  $('#pdPrice').textContent = BRL(m.price);
  $('#pdOpts').innerHTML = (m.groups || []).map(gid => {
    const g = G[gid];
    return `<div class="pd-group" ${g.type === 'one' ? 'role="radiogroup"' : ''} aria-label="${esc(g.title)}"><h4>${esc(g.title)}${g.sub ? ` <small>${esc(g.sub)}</small>` : ''}</h4>
      ${g.items.map(it => optHTML(gid, g, it)).join('')}</div>`;
  }).join('');
  $('#pdNote').value = '';
  pdSync();
  openModal($('#product'));
  $('.modal-card', $('#product')).scrollTop = 0;
}
document.addEventListener('click', e => {
  const o = e.target.closest('[data-open]');
  if (o && !e.target.closest('[data-add]')) openProduct(o.dataset.open);
});
$('#pdOpts')?.addEventListener('click', e => {
  const el = e.target.closest('[data-k]'); if (!el) return;
  const k = el.dataset.k, [gid] = k.split(':'), g = G[gid];
  if (g.type === 'qty') {
    const b = e.target.closest('[data-oq]');
    const d = b ? +b.dataset.oq : (pd.sel[k] ? 0 : 1);    // tocar na linha põe 1
    if (!d) return;
    pd.sel[k] = clamp((pd.sel[k] || 0) + d, 0, g.max);
  } else {
    Object.keys(pd.sel).filter(x => x.startsWith(gid + ':')).forEach(x => delete pd.sel[x]);
    pd.sel[k] = 1;
  }
  pdSync();
});
$('#pdNote')?.addEventListener('input', pdSync);
$$('[data-pq]').forEach(b => b.addEventListener('click', () => { pd.qty = clamp(pd.qty + +b.dataset.pq, 1, 20); pdSync(); }));
$('#pdClose')?.addEventListener('click', () => closeModal($('#product')));
$('#product')?.addEventListener('click', e => { if (e.target.id === 'product') closeModal($('#product')); });
$('#pdAdd')?.addEventListener('click', () => {
  addToCart({ t: 'm', id: pd.item.id, sel: pd.sel, note: $('#pdNote').value }, pd.qty);
  closeModal($('#product'));
});

/* ============================================================
   COMANDA (gaveta)
   ============================================================ */
function addToCart(spec, qty = 1) {
  const l = lineOf(spec); if (!l) return;
  const found = cart.find(c => c.key === l.key);
  if (found) found.qty = Math.min(found.qty + qty, 20);
  else cart.push({ ...l, qty });
  saveCart(); renderCart();
  toast(`${l.name} na comanda`, true);
  bump();
}
function renderCart() {
  const n = cartCount(), sub = subtotal();
  $('#cartCount').textContent = n;
  const body = $('#cartBody'), empty = $('#cartEmpty'), foot = $('#cartFoot'), ups = $('#cartUpsell');
  if (!cart.length) {
    body.innerHTML = '';
    empty.hidden = false; foot.hidden = true; ups.hidden = true;
  } else {
    empty.hidden = true; foot.hidden = false;
    ups.hidden = cart.some(c => (c.spec.t === 'x' && /^batata|^aneis/.test(c.spec.id)) || /combo/.test(c.desc) || c.spec.id === 'frango');
    body.innerHTML = cart.map((c, i) => `
      <div class="ci">
        <div class="ci-art">${c.img ? `<img src="${c.img}" alt="" loading="lazy" width="640" height="480">` : '<span class="ci-sem">22</span>'}</div>
        <div class="ci-main">
          <b>${esc(c.name)}</b>
          ${c.desc ? `<div class="ci-desc">${esc(c.desc)}</div>` : ''}
          <div class="ci-bottom">
            <div class="ci-qty"><button type="button" data-q="${i}|-1" aria-label="Tirar um">−</button><b>${c.qty}</b><button type="button" data-q="${i}|1" aria-label="Pôr mais um">+</button></div>
            <button type="button" class="ci-del" data-del="${i}">tirar</button>
            <span class="ci-price">${BRL(c.price * c.qty)}</span>
          </div>
        </div>
      </div>`).join('');
    $('#cartSubtotal').textContent = BRL(sub);
    $('#cartTotal').textContent = BRL(sub);
    /* a barra mede primeiro o mínimo da entrega, depois a entrega grátis */
    const bar = $('#shipProgress .sp-bar i'), txt = $('#shipProgress .sp-txt');
    if (sub < MIN_ORDER) {
      bar.style.width = clamp(sub / MIN_ORDER * 100, 0, 100) + '%';
      txt.className = 'sp-txt';
      txt.textContent = `Pra entrega o mínimo é ${BRL(MIN_ORDER)}. Faltam ${BRL(MIN_ORDER - sub)}.`;
    } else if (sub < FREE_SHIP) {
      bar.style.width = clamp(sub / FREE_SHIP * 100, 0, 100) + '%';
      txt.className = 'sp-txt';
      txt.textContent = `Faltam ${BRL(FREE_SHIP - sub)} pra entrega sair grátis.`;
    } else {
      bar.style.width = '100%';
      txt.className = 'sp-txt free';
      txt.textContent = 'Entrega grátis liberada.';
    }
    $('#upsellTxt').textContent = `${UPSELL.name}, ${UPSELL.sub.split(',')[0]}, por ${BRL(UPSELL.price)}`;
  }
  const mt = $('#mobileCartTxt'), mc = $('#mobileCartCount');
  if (mt) mt.textContent = n ? `Comanda · ${BRL(sub)}` : 'Ver comanda';
  if (mc) { mc.hidden = !n; mc.textContent = n; }
  syncQuick();
}
function bump() {
  const el = $('#cartCount'); if (!el || REDUCED) return;
  el.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.4)' }, { transform: 'scale(1)' }], { duration: 380, easing: 'ease-out' });
}
$('#cartBody')?.addEventListener('click', e => {
  const q = e.target.closest('[data-q]'), d = e.target.closest('[data-del]');
  if (q) {
    const [i, delta] = q.dataset.q.split('|').map(Number);
    if (!cart[i]) return;
    cart[i].qty = Math.min(cart[i].qty + delta, 20);
    if (cart[i].qty < 1) cart.splice(i, 1);
    saveCart(); renderCart();
  } else if (d && cart[+d.dataset.del]) {
    cart.splice(+d.dataset.del, 1); saveCart(); renderCart();
  }
});
$('#upsellAdd')?.addEventListener('click', () => addToCart({ t: 'x', id: UPSELL.id }));

const scrim = $('#scrim');
let lastFocus = null;
function openCart(on = true) {
  const c = $('#cart');
  if (on) lastFocus = document.activeElement;
  c.classList.toggle('on', on);
  c.setAttribute('aria-hidden', String(!on));
  toggleScrim(on);
  if (on) setTimeout(() => $('#cartClose')?.focus({ preventScroll: true }), 60);
  else lastFocus?.focus?.({ preventScroll: true });
}
function toggleScrim(on) {
  if (on) { scrim.hidden = false; requestAnimationFrame(() => scrim.classList.add('on')); document.body.classList.add('no-scroll'); }
  else {
    scrim.classList.remove('on');
    if (!$$('.modal.on').length) document.body.classList.remove('no-scroll');
    setTimeout(() => { if (!scrim.classList.contains('on')) scrim.hidden = true; }, 320);
  }
}
$('#cartBtn')?.addEventListener('click', () => openCart(true));
$('#mobileCart')?.addEventListener('click', () => openCart(true));
$('#cartClose')?.addEventListener('click', () => openCart(false));
scrim?.addEventListener('click', () => openCart(false));
$$('[data-close-cart]').forEach(a => a.addEventListener('click', () => openCart(false)));
addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  const top = $$('.modal.on').pop();
  if (top) return closeModal(top);
  if ($('#cart').classList.contains('on')) openCart(false);
});

/* ============================================================
   MONTE O SEU
   ============================================================ */
let build = { ids: [...LOCKED], qty: 1 };
function renderBuilder() {
  const box = $('#builderGroups'); if (!box) return;
  box.innerHTML = ING.map(g => `
    <div class="bp-group">
      <h4>${esc(g.group)}</h4>
      ${g.items.map(i => `
        <button type="button" class="ing" data-ing="${i.id}" ${i.locked ? 'data-locked="1" aria-disabled="true"' : 'aria-pressed="false"'}>
          <span class="ing-box" aria-hidden="true"></span><span>${esc(i.name)}</span><s>${i.locked ? 'já vem' : (i.price ? '+ ' + BRL(i.price) : 'grátis')}</s>
        </button>`).join('')}
    </div>`).join('');
}
const buildExtras = () => ING_LIST.filter(i => !i.locked && build.ids.includes(i.id));
const buildLayers = () => ING_LIST.filter(i => build.ids.includes(i.id)).flatMap(i => i.layers || []);
function syncBuilder() {
  const l = lineOf({ t: 'b', ids: build.ids });
  $('#builderPrice').textContent = BRL(l.price * build.qty);
  $('#builderQty').textContent = build.qty;
  $('#builderStackTxt').textContent = l.desc.charAt(0).toUpperCase() + l.desc.slice(1);
  const h = $('#builderHeight'), n = buildExtras().length;
  if (h) { h.querySelector('b').textContent = n; h.querySelector('span').textContent = n === 1 ? 'adicional' : 'adicionais'; }
  $$('[data-ing]').forEach(b => {
    const on = build.ids.includes(b.dataset.ing);
    b.classList.toggle('on', on);
    if (!b.dataset.locked) b.setAttribute('aria-pressed', String(on));
  });
  window.Burger3D?.setStack?.(buildLayers());
}
$('#builderGroups')?.addEventListener('click', e => {
  const b = e.target.closest('[data-ing]'); if (!b) return;
  const id = b.dataset.ing;
  if (ING_MAP[id]?.locked) { toast('Essa parte é a base, ela já vem'); return; }
  build.ids = build.ids.includes(id) ? build.ids.filter(x => x !== id) : [...build.ids, id];
  syncBuilder();
});
$$('[data-bq]').forEach(b => b.addEventListener('click', () => { build.qty = clamp(build.qty + Number(b.dataset.bq), 1, 20); syncBuilder(); }));
$('#builderReset')?.addEventListener('click', () => { build = { ids: [...LOCKED], qty: 1 }; syncBuilder(); });
$('#builderAdd')?.addEventListener('click', () => {
  addToCart({ t: 'b', ids: build.ids }, build.qty);
  build.qty = 1; syncBuilder();
});

/* ============================================================
   ENTREGA: mapa, raios e "quanto fica pra mim"
   ============================================================ */
const SVGNS = 'http://www.w3.org/2000/svg';
const LOJA = MAP ? MAP.loja : [0, 0];
const toXY = (lat, lng) => [(lng - MAP.W) * MAP.K * MAP.SC, (MAP.N - lat) * MAP.SC];
function inPoly([x, y], poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
}
const distPx = p => Math.hypot(p[0] - LOJA[0], p[1] - LOJA[1]);
const kmOf = p => distPx(p) / MAP.KM;
const zoneAt = p => ZONES.find(z => distPx(p) <= z.r) || null;
const naAgua = p => MAP.agua.some(q => inPoly(p, q)) && !MAP.terra.some(q => inPoly(p, q));
const pinLoja = s => `<g class="pin-loja" transform="translate(${LOJA[0]} ${LOJA[1]}) scale(${s.toFixed(2)})">
    <circle class="pl-anel" r="24"/><rect class="pl-bg" x="-17" y="-14" width="34" height="28"/><text class="pl-num" y="6">22</text></g>`;
const pinHome = ([x, y], s = 1) => `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${s.toFixed(2)})">
    <path d="M0 0c-9-11-14-17-14-24a14 14 0 0 1 28 0c0 7-5 13-14 24Z" class="ph-bg"/>
    <path d="M-6-23 0-29l6 6v6a1 1 0 0 1-1 1h-10a1 1 0 0 1-1-1z" class="ph-ico"/></g>`;
/* onde vai a etiqueta da taxa de cada raio: na direção que tem terra */
const ETQ_ANG = [150, 150, 150, -140];

/* No celular o mapa inteiro cabe em ~350px: etiqueta e pino crescem na
   mesma proporção que o mapa encolhe, senão viram pontinhos */
let mapK = 1, lastHome = null;
function renderMap() {
  const layer = $('#zonesLayer'), svg = $('#deliveryMap'); if (!layer || !MAP) return;
  mapK = clamp(640 / (svg.clientWidth || 640), 1, 2.4);
  const circles = [...ZONES].reverse().map(z => `<circle class="anel" data-zone="${z.id}" cx="${LOJA[0]}" cy="${LOJA[1]}" r="${z.r}"/>`).join('');
  const labels = ZONES.map((z, i) => {
    const r = i ? (ZONES[i - 1].r + z.r) / 2 : z.r * .62, a = ETQ_ANG[i] * Math.PI / 180;
    const x = clamp(LOJA[0] + Math.cos(a) * r, 40 * mapK, MAP.VW - 40 * mapK), y = clamp(LOJA[1] + Math.sin(a) * r, 24 * mapK, MAP.VH - 24 * mapK);
    const t = feeTxt(z.fee).replace(',00', '');
    const w = t.length * 9.2 + 18;
    return `<g class="etq" data-zone="${z.id}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${mapK.toFixed(2)})">
      <rect x="${-w / 2}" y="-14" width="${w}" height="28"/><text y="6">${t}</text></g>`;
  }).join('');
  layer.innerHTML = circles + labels;
  $('#truckPin').innerHTML = pinLoja(1.05 * mapK);
  if (lastHome) showHome(...lastHome);
}
let mapRaf = 0;
addEventListener('resize', () => { cancelAnimationFrame(mapRaf); mapRaf = requestAnimationFrame(renderMap); });
function showHome(p, zone) {
  const g = $('#homePin'); if (!g) return;
  lastHome = [p, zone];
  g.hidden = false;
  g.innerHTML = `<line x1="${LOJA[0]}" y1="${LOJA[1]}" x2="${p[0].toFixed(1)}" y2="${p[1].toFixed(1)}" class="home-line"/>` + pinHome(p, 1.15 * mapK);
  $$('#deliveryMap [data-zone]').forEach(el => el.classList.toggle('hl', !!zone && el.dataset.zone === zone.id));
  $$('#zonesList li').forEach(li => li.classList.toggle('hl', !!zone && li.dataset.zone === zone.id));
}
function renderZones() {
  const el = $('#zonesList'); if (!el || !MAP) return;
  const nomes = ZONES.map(() => []);
  (MAP.bairros || []).forEach(b => { const z = zoneAt(b.p); if (z) nomes[ZONES.indexOf(z)].push(b.n); });
  el.innerHTML = ZONES.map((z, i) => `
    <li data-zone="${z.id}">
      <span class="al-km">${esc(z.name)}</span>
      <span class="al-b">${nomes[i].length ? esc(nomes[i].join(', ')) : (i === ZONES.length - 1 ? 'o resto da cidade, até o limite' : '')}<small>${z.time}</small></span>
      <span class="al-taxa">${feeTxt(z.fee)}</span>
    </li>`).join('');
}
function hoverZone(id) {
  $$('#deliveryMap [data-zone]').forEach(el => el.classList.toggle('hov', el.dataset.zone === id));
  $$('#zonesList li').forEach(li => li.classList.toggle('hov', li.dataset.zone === id));
}
$('#zonesList')?.addEventListener('pointerover', e => hoverZone(e.target.closest('[data-zone]')?.dataset.zone));
$('#zonesList')?.addEventListener('pointerleave', () => hoverZone(null));

function zoneMsg(zone, p, where) {
  const km = kmOf(p).toFixed(1).replace('.', ',');
  if (!zone) return { cls: 'warn', txt: `${where} fica a ${km} km, fora do raio de entrega. Dá pra retirar no balcão.` };
  return { cls: 'ok', txt: `${where}: entrega por ${feeTxt(zone.fee)}, chega em ${zone.time}. Fica a ${km} km da loja.` };
}
/* tocar no mapa = "e se eu morasse aqui?" */
$('#deliveryMap')?.addEventListener('click', e => {
  const svg = e.currentTarget, pt = svg.createSVGPoint();
  pt.x = e.clientX; pt.y = e.clientY;
  const q = pt.matrixTransform(svg.getScreenCTM().inverse());
  const xy = [q.x, q.y], out = $('#cepResult');
  if (naAgua(xy)) { out.className = 'cep-result warn'; out.textContent = 'Aí é água. O motoboy não nada, toca num ponto em terra.'; return; }
  const zone = zoneAt(xy);
  showHome(xy, zone);
  const m = zoneMsg(zone, xy, 'Nesse ponto');
  out.className = 'cep-result ' + m.cls; out.textContent = m.txt;
});

/* CEP: o ViaCEP dá a rua; o ponto no mapa vem do Nominatim (OpenStreetMap),
   que pede no máximo 1 consulta por segundo. Cabo Frio tem CEP por rua. */
function maskCep(v) {
  const d = v.replace(/\D/g, '').slice(0, 8);
  return d.length > 5 ? d.slice(0, 5) + '-' + d.slice(5) : d;
}
const FETCH = { credentials: 'omit', referrerPolicy: 'no-referrer' };
async function getJSON(url, extra = {}) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 8000);
  try {
    const r = await fetch(url, { ...FETCH, ...extra, signal: ctl.signal });
    if (!r.ok) throw new Error('http');
    return JSON.parse(await r.text());
  } finally { clearTimeout(t); }
}
async function lookupCep(cep) {
  const d = cep.replace(/\D/g, '');
  if (!/^\d{8}$/.test(d)) throw new Error('curto');
  const j = await getJSON(`https://viacep.com.br/ws/${d}/json/`, { cache: 'force-cache' });
  if (!j || j.erro) throw new Error('nao-encontrado');
  return { logradouro: limpo(j.logradouro, 90), bairro: limpo(j.bairro, 50), localidade: limpo(j.localidade, 50), uf: limpo(j.uf, 2) };
}
const slug = s => (s || '').normalize('NFD').replace(/[^a-zA-Z0-9 ]/g, '').toLowerCase().trim();
const daCidade = d => slug(d.localidade) === 'cabo frio';
const geoCache = new Map();
let geoLast = 0;
async function geocode(street, number) {
  const key = slug(street) + '|' + (number || '');
  if (geoCache.has(key)) return geoCache.get(key);
  const wait = 1100 - (Date.now() - geoLast);
  if (wait > 0) await new Promise(r => setTimeout(r, wait));
  geoLast = Date.now();
  const q = new URLSearchParams({ format: 'jsonv2', limit: '1', countrycodes: 'br', street: (number ? number + ' ' : '') + street, city: STORE.city, state: 'RJ' });
  const j = await getJSON('https://nominatim.openstreetmap.org/search?' + q, { headers: { 'Accept-Language': 'pt-BR' } });
  const lat = +j?.[0]?.lat, lon = +j?.[0]?.lon;
  const p = Number.isFinite(lat) && Number.isFinite(lon) ? toXY(lat, lon) : null;
  geoCache.set(key, p);
  return p;
}
async function locate(street, number) {
  return (number && await geocode(street, number)) || await geocode(street);
}
$('#cepInput')?.addEventListener('input', e => { e.target.value = maskCep(e.target.value); });
$('#cepForm')?.addEventListener('submit', async e => {
  e.preventDefault();
  const out = $('#cepResult'), cep = $('#cepInput').value, num = limpo($('#cepNumber').value, 8).replace(/\D/g, '');
  out.className = 'cep-result'; out.textContent = 'procurando…';
  try {
    const d = await lookupCep(cep);
    if (!daCidade(d)) { out.className = 'cep-result warn'; out.textContent = `Esse CEP é de ${d.localidade}. A entrega é só em Cabo Frio.`; return; }
    if (!d.logradouro) { out.className = 'cep-result warn'; out.textContent = 'Esse CEP não traz a rua. Toca no mapa onde você mora.'; return; }
    out.textContent = `${d.logradouro}, ${d.bairro}. Achando no mapa…`;
    const p = await locate(d.logradouro, num);
    if (!p) { out.className = 'cep-result warn'; out.textContent = `Achei a ${d.logradouro}, mas não o ponto. Toca no mapa onde você mora.`; return; }
    const zone = zoneAt(p);
    showHome(p, zone);
    const m = zoneMsg(zone, p, d.logradouro + (num ? ', ' + num : ''));
    out.className = 'cep-result ' + m.cls; out.textContent = m.txt;
  } catch (err) {
    out.className = 'cep-result ' + (err.message === 'curto' ? 'bad' : 'warn');
    out.textContent = err.message === 'curto' ? 'Digita os 8 números do CEP.'
      : err.message === 'nao-encontrado' ? 'Não achei esse CEP. Toca no mapa onde você mora.'
      : 'Não deu pra consultar agora. Toca no mapa onde você mora.';
  }
});

/* ============================================================
   FECHAR PEDIDO
   ============================================================ */
const ck = { step: 1, mode: 'delivery', pay: 'pix', point: null, code: '' };
function openModal(m) {
  if (!$$('.modal.on').length && !$('#cart').classList.contains('on')) lastFocus = document.activeElement;
  m.classList.add('on'); m.setAttribute('aria-hidden', 'false');
  document.body.classList.add('no-scroll');
  setTimeout(() => $('.modal-card', m)?.focus({ preventScroll: true }), 60);
}
function closeModal(m) {
  if (!m?.classList.contains('on')) return;
  m.classList.remove('on'); m.setAttribute('aria-hidden', 'true');
  if (!$('#cart').classList.contains('on') && !$$('.modal.on').length) {
    document.body.classList.remove('no-scroll');
    lastFocus?.focus?.({ preventScroll: true });
  }
}
$('#checkoutClose')?.addEventListener('click', () => closeModal($('#checkout')));
$('#trackClose')?.addEventListener('click', () => closeModal($('#tracking')));
$('#checkout')?.addEventListener('click', e => { if (e.target.id === 'checkout') closeModal($('#checkout')); });
$('#tracking')?.addEventListener('click', e => { if (e.target.id === 'tracking') closeModal($('#tracking')); });

function fillZones() {
  const s = $('#ckZone'); if (!s) return;
  const cur = s.value;
  s.innerHTML = '<option value="">Escolha a distância</option>' + ZONES.map(z => `<option value="${z.id}">${z.name} · ${feeTxt(z.fee)}</option>`).join('');
  s.value = cur;
}
const currentZone = () => ZONES.find(z => z.id === $('#ckZone')?.value) || null;
function fee() {
  if (ck.mode === 'pickup' || subtotal() >= FREE_SHIP) return 0;
  return currentZone()?.fee ?? 0;
}
const total = () => subtotal() + fee();
function feeLine() {
  if (ck.mode === 'pickup') return ['Retirada no balcão', 'sem taxa'];
  const z = currentZone();
  if (subtotal() >= FREE_SHIP) return [`Entrega${z ? ' ' + z.name : ''}`, 'grátis'];
  return [`Entrega${z ? ' ' + z.name : ''}`, z ? feeTxt(z.fee) : 'escolha a distância'];
}
const syncTotal = () => { $('#ckTotal').textContent = BRL(total()); };

function gotoStep(n) {
  ck.step = clamp(n, 1, 3);
  $$('.step').forEach(s => s.classList.toggle('is-on', +s.dataset.step === ck.step));
  $$('.steps-bar i').forEach((i, idx) => i.classList.toggle('on', idx < ck.step));
  $('#checkoutStep').textContent = `Etapa ${ck.step} de 3`;
  $('#checkoutTitle').textContent = ['Como você quer receber?', 'Como prefere pagar?', 'Confere a comanda'][ck.step - 1];
  $('#ckNext').textContent = ck.step === 3 ? 'Enviar pedido (simulado)' : 'Continuar';
  $('#ckBack').style.visibility = ck.step === 1 ? 'hidden' : 'visible';
  $('.ck-demo').hidden = ck.step !== 1;
  $('#ckClosed').hidden = ck.step !== 1 || storeStatus().open;
  syncTotal();
  if (ck.step === 3) renderReview();
  $('.modal-card', $('#checkout')).scrollTop = 0;
}
function openCheckout() {
  if (!cart.length) return;
  if ($('#cart').classList.contains('on')) openCart(false);
  fillZones();
  const st = storeStatus();
  $('#ckClosed').textContent = `A loja está fechada agora e abre ${st.when || 'no próximo dia'}. Como é uma demonstração, dá pra simular o pedido mesmo assim.`;
  ck.code = 'C22-' + Math.floor(1000 + Math.random() * 9000);
  gotoStep(1);
  openModal($('#checkout'));
}
$('#checkoutBtn')?.addEventListener('click', openCheckout);
$$('input[name="mode"]').forEach(r => r.addEventListener('change', () => {
  ck.mode = r.value;
  $('#deliveryFields').classList.toggle('pickup', ck.mode === 'pickup');
  syncTotal();
}));
$$('input[name="pay"]').forEach(r => r.addEventListener('change', () => {
  ck.pay = r.value;
  $('#payPix').hidden = ck.pay !== 'pix';
  $('#payCard').hidden = ck.pay !== 'card';
  $('#payCash').hidden = ck.pay !== 'cash';
}));
$('#ckZone')?.addEventListener('change', () => {
  ck.point = null;
  const z = currentZone();
  $('#ckZoneHint').textContent = z ? `${z.time} · escolhida por você` : 'a gente acha pelo endereço; se não achar, escolhe aqui';
  syncTotal();
});

/* acha a distância pelo endereço digitado (rua + número) */
let locSeq = 0;
async function locateCheckout() {
  const street = limpo($('#ckStreet').value, 90), num = limpo($('#ckNumber').value, 8);
  if (!street) return;
  const hint = $('#ckZoneHint'), seq = ++locSeq;
  hint.textContent = 'procurando seu endereço no mapa…';
  try {
    const p = await locate(street, num);
    if (seq !== locSeq) return;
    if (!p) { hint.textContent = 'não achei no mapa, escolhe a distância acima'; return; }
    const z = zoneAt(p);
    ck.point = p;
    if (z) {
      $('#ckZone').value = z.id;
      hint.textContent = `achei no mapa: ${kmOf(p).toFixed(1).replace('.', ',')} km, taxa ${feeTxt(z.fee)}, ${z.time}`;
      $('.f-zone').classList.remove('err');
    } else {
      $('#ckZone').value = '';
      hint.textContent = 'esse endereço fica fora do raio de entrega; dá pra escolher retirada';
    }
    syncTotal();
  } catch {
    if (seq === locSeq) hint.textContent = 'não deu pra consultar o mapa agora, escolhe a distância acima';
  }
}
$('#ckCep')?.addEventListener('input', async e => {
  e.target.value = maskCep(e.target.value);
  if (e.target.value.replace(/\D/g, '').length !== 8) return;
  const hint = $('#ckCepHint');
  hint.textContent = 'buscando…';
  try {
    const d = await lookupCep(e.target.value);
    if (!daCidade(d)) { hint.textContent = `CEP de ${d.localidade}, a entrega é só em Cabo Frio`; return; }
    if (d.logradouro) $('#ckStreet').value = d.logradouro;
    if (d.bairro) $('#ckHood').value = d.bairro;
    hint.textContent = d.logradouro ? `${d.bairro} · ${d.localidade}-${d.uf}` : 'esse CEP não traz a rua, digita ela';
    (d.logradouro ? $('#ckNumber') : $('#ckStreet')).focus();
    if (d.logradouro && $('#ckNumber').value.trim()) locateCheckout();
  } catch {
    hint.textContent = 'não achei esse CEP, preenche na mão';
  }
});
$('#ckNumber')?.addEventListener('change', locateCheckout);
$('#ckStreet')?.addEventListener('change', locateCheckout);
const maskPhone = v => {
  const d = v.replace(/\D/g, '').slice(0, 11);
  return d.length <= 2 ? d : d.length <= 6 ? `(${d.slice(0, 2)}) ${d.slice(2)}`
    : d.length <= 10 ? `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}` : `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
};
$('#ckPhone')?.addEventListener('input', e => { e.target.value = maskPhone(e.target.value); });
$('#ckTroco')?.addEventListener('input', e => { const d = e.target.value.replace(/\D/g, '').slice(0, 4); e.target.value = d ? 'R$ ' + d : ''; });

function validateStep1() {
  const need = ck.mode === 'pickup' ? ['ckName', 'ckPhone'] : ['ckName', 'ckPhone', 'ckStreet', 'ckNumber', 'ckZone'];
  let ok = true;
  $$('.f').forEach(f => f.classList.remove('err'));
  need.forEach(id => {
    const el = $('#' + id), v = limpo(el.value, 100);
    const bad = !v || (id === 'ckPhone' && v.replace(/\D/g, '').length < 10);
    if (bad) { el.closest('.f').classList.add('err'); ok = false; }
  });
  if (!ok) {
    toast($('.f-zone.err') && !$('.f.err:not(.f-zone)') ? 'Escolhe a distância da entrega' : 'Falta preencher algo aí em cima');
    const first = $('.f.err input, .f.err select');
    first?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    first?.focus({ preventScroll: true });
  }
  return ok;
}
function validateStep2() {
  if (ck.pay !== 'cash') return true;
  const t = +($('#ckTroco').value.replace(/\D/g, '') || 0);
  if (t && t < total()) { toast(`O troco tem que ser pra mais de ${BRL(total())}`); $('#ckTroco').focus(); return false; }
  return true;
}
/* tudo que a pessoa digitou, já limpo, em texto (nunca HTML) */
function dados() {
  const v = id => limpo($('#' + id)?.value, 90);
  return {
    name: v('ckName').slice(0, 50), phone: maskPhone(v('ckPhone')), street: v('ckStreet'), number: v('ckNumber').slice(0, 8),
    comp: v('ckComp').slice(0, 40), hood: v('ckHood').slice(0, 50), cep: maskCep(v('ckCep')), note: v('ckNote').slice(0, 80),
    troco: +(v('ckTroco').replace(/\D/g, '') || 0)
  };
}
function addrLines(d) {
  if (ck.mode === 'pickup') return [`Retirada no balcão · ${STORE.place}`];
  const z = currentZone();
  return [`${d.street}, ${d.number}${d.comp ? ', ' + d.comp : ''}`, [d.hood || (z ? z.name : ''), d.cep ? 'CEP ' + d.cep : ''].filter(Boolean).join(' · ')];
}
const PAY_TXT = { pix: 'Pix, pago na hora do pedido', card: 'Cartão na entrega (maquininha)', cash: 'Dinheiro na entrega' };
function payText(d) { return ck.pay === 'cash' && d.troco ? `${PAY_TXT.cash}, troco pra ${BRL(d.troco)}` : PAY_TXT[ck.pay]; }
/* a mensagem que o site manda pro WhatsApp da loja, no formato da cozinha */
function zapText(d) {
  const [fl, fv] = feeLine();
  const L = [`*CHAPA 22 · PEDIDO ${ck.code}*`, `${d.name} · ${d.phone}`, ''];
  cart.forEach(c => {
    L.push(`${c.qty}x ${c.name} · ${BRL(c.price * c.qty)}`);
    if (c.desc) L.push(`   ${c.desc}`);
  });
  L.push('', `Subtotal: ${BRL(subtotal())}`, `${fl}: ${fv}`, `*Total: ${BRL(total())}*`, '');
  L.push((ck.mode === 'pickup' ? 'Retirada: ' : 'Entregar em: ') + addrLines(d).join(' · '));
  if (d.note) L.push('Referência: ' + d.note);
  L.push('Pagamento: ' + payText(d));
  return L.join('\n');
}
function renderReview() {
  const d = dados(), [fl, fv] = feeLine(), z = currentZone();
  const eta = ck.mode === 'pickup' ? `${PICKUP.min} a ${PICKUP.max} min` : (z ? z.time : '');
  $('#reviewBox').innerHTML = `
    <div class="rv-block">
      <h4>Itens</h4>
      ${cart.map(c => `<div class="rv-line"><span>${c.qty}× ${esc(c.name)}${c.desc ? `<small>${esc(c.desc)}</small>` : ''}</span><span>${BRL(c.price * c.qty)}</span></div>`).join('')}
      <div class="rv-line"><span>${esc(fl)}</span><span>${esc(fv)}</span></div>
      <div class="rv-line rv-total"><span>Total</span><span>${BRL(total())}</span></div>
    </div>
    <div class="rv-block">
      <h4>${ck.mode === 'pickup' ? 'Retirada' : 'Entrega'} · ${eta}</h4>
      <p class="rv-addr">${addrLines(d).map(esc).join('<br>')}<br><span class="muted">${esc(d.name)} · ${esc(d.phone)}</span>${d.note ? `<br><span class="muted">referência: ${esc(d.note)}</span>` : ''}</p>
    </div>
    <div class="rv-block"><h4>Pagamento</h4><p class="rv-addr">${esc(payText(d))}</p></div>
    <div class="rv-block">
      <h4>O que chega no WhatsApp da loja</h4>
      <div class="zap"><p class="zap-cab"><span>mensagem pronta</span><span>${esc(ck.code)}</span></p><pre id="zapPre"></pre></div>
    </div>
    <p class="demo-note"><b>Isto é uma simulação.</b> Ao tocar em "Enviar pedido" nada é cobrado e nenhuma mensagem sai. Você só vê como o cliente acompanharia a entrega.</p>`;
  $('#zapPre').textContent = zapText(d);
}
/* exemplo: rua de verdade de Cabo Frio (Portinho), com o ponto já achado
   no OpenStreetMap, pra não depender de internet */
$('#demoFill')?.addEventListener('click', () => {
  const v = { ckCep: '28915-460', ckStreet: 'Rua Barbacena', ckNumber: '120', ckComp: 'casa', ckHood: 'Portinho',
    ckName: 'Cliente Teste', ckPhone: '(22) 90000-0000', ckNote: 'portão azul' };
  Object.entries(v).forEach(([id, val]) => { const el = $('#' + id); if (el) el.value = val; });
  if (ck.mode === 'pickup') { $('input[name="mode"][value="delivery"]').click(); }
  ck.point = toXY(-22.87673, -42.03955);
  const z = zoneAt(ck.point);
  $('#ckZone').value = z ? z.id : '';
  $('#ckCepHint').textContent = 'dados de exemplo';
  $('#ckZoneHint').textContent = z ? `achei no mapa: ${kmOf(ck.point).toFixed(1).replace('.', ',')} km, taxa ${feeTxt(z.fee)}, ${z.time}` : '';
  $$('.f').forEach(f => f.classList.remove('err'));
  syncTotal();
  toast('Preenchido com dados de exemplo');
});
$('#ckBack')?.addEventListener('click', () => gotoStep(ck.step - 1));
$('#ckNext')?.addEventListener('click', () => {
  if (ck.step === 1 && ck.mode === 'delivery' && subtotal() < MIN_ORDER) { toast(`Pra entrega o pedido mínimo é ${BRL(MIN_ORDER)}`); return; }
  if (ck.step === 1 && !validateStep1()) return;
  if (ck.step === 2 && !validateStep2()) return;
  if (ck.step < 3) return gotoStep(ck.step + 1);
  placeOrder();
});

/* QR de demonstração (desenho, não é Pix de verdade) */
function pixDemo(code) {
  const box = $('#pixQr'); if (!box) return;
  let h = 0; for (const c of code) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const cells = [];
  for (let i = 0; i < 121; i++) {
    const x = i % 11, y = (i / 11) | 0;
    const corner = (x < 3 && y < 3) || (x > 7 && y < 3) || (x < 3 && y > 7);
    const edge = (x === 3 && y < 4) || (y === 3 && x < 4);
    h = (h * 1103515245 + 12345) >>> 0;
    const on = corner ? !((x === 1 && y === 1) || (x === 9 && y === 1) || (x === 1 && y === 9)) : (edge ? false : (h >>> 16) % 100 < 46);
    cells.push(on ? '<i></i>' : '<span></span>');
  }
  box.innerHTML = cells.join('');
  $('#pixCode').textContent = `00020126CHAPA22DEMO${code}5204000053039865802BR5908CHAPA226009CABOFRIO62070503***6304DEMO`;
}
$('#pixCopy')?.addEventListener('click', async () => {
  try { await navigator.clipboard.writeText($('#pixCode').textContent); toast('Código copiado', true); }
  catch { toast('Seleciona o código e copia na mão'); }
});

/* ============================================================
   PEDIDO + RASTREIO
   ============================================================ */
const STAGES_DELIVERY = [
  { t: 0, name: 'Pedido recebido', sub: 'a comanda já tá no trilho' },
  { t: 9, name: 'Na chapa', sub: 'as bolinhas estão sendo prensadas' },
  { t: 26, name: 'Montando e embalando', sub: 'fechando o saquinho' },
  { t: 42, name: 'Saiu pra entrega', sub: 'o motoboy tá a caminho' },
  { t: 105, name: 'Entregue', sub: 'bom apetite' }
];
const STAGES_PICKUP = [
  { t: 0, name: 'Pedido recebido', sub: 'a comanda já tá no trilho' },
  { t: 9, name: 'Na chapa', sub: 'as bolinhas estão sendo prensadas' },
  { t: 26, name: 'Embalando', sub: 'fechando o saquinho' },
  { t: 45, name: 'Pronto no balcão', sub: 'pode vir buscar' }
];
const SIM_TOTAL = 105;
let order = null;
/* o pedido guardado pode ter sido mexido: só aceita números e texto */
function loadOrder() {
  const o = store.get('c22_order', null);
  if (!o || typeof o !== 'object' || typeof o.at !== 'number' || !/^C22-\d{4}$/.test(o.code || '')) return null;
  if (Date.now() - o.at > 3 * 3600e3 || o.at > Date.now() + 6e4) return null;
  const num = v => Number.isFinite(+v) ? +v : 0;
  return {
    code: o.code, at: o.at, mode: o.mode === 'pickup' ? 'pickup' : 'delivery',
    etaMin: clamp(num(o.etaMin), 5, 90), notified: num(o.notified),
    dest: Array.isArray(o.dest) && o.dest.length === 2 ? o.dest.map(num) : null,
    items: (Array.isArray(o.items) ? o.items : []).slice(0, 40).map(i => ({ name: limpo(i?.name, 60), qty: clamp(Math.floor(num(i?.qty)), 1, 20), price: num(i?.price) })),
    addr: (Array.isArray(o.addr) ? o.addr : []).slice(0, 3).map(s => limpo(s, 140)),
    fee: num(o.fee), total: num(o.total)
  };
}
function placeOrder() {
  const z = currentZone(), d = dados();
  const eta = ck.mode === 'pickup' ? PICKUP : { min: z.min, max: z.max };
  const dest = ck.mode === 'pickup' ? null : (ck.point || [LOJA[0] - Math.cos(.6) * z.r * .7, LOJA[1] - Math.sin(.6) * z.r * .7]);
  order = {
    code: ck.code, at: Date.now(), mode: ck.mode, etaMin: Math.round((eta.min + eta.max) / 2),
    dest: dest ? dest.map(v => Math.round(v * 10) / 10) : null,
    items: cart.map(c => ({ name: c.name, qty: c.qty, price: c.price })),
    addr: addrLines(d), fee: fee(), total: total(), notified: -1
  };
  store.set('c22_order', order);
  cart = []; saveCart(); renderCart();
  closeModal($('#checkout'));
  $('#trackBtn').hidden = false;
  setupTrackMap();
  renderTracking(true);
  openModal($('#tracking'));
  toast('Pedido de demonstração ' + order.code + ' criado', true);
}
let routeLen = 0;
function setupTrackMap() {
  const svg = $('#trackSvg'); if (!svg || !order || !MAP) return;
  const [tx, ty] = LOJA;
  const [hx, hy] = order.dest || [tx + 60, ty - 30];
  const mx = (tx + hx) / 2, my = (ty + hy) / 2, len = Math.hypot(hx - tx, hy - ty) || 1;
  const cx = mx - (hy - ty) / len * len * .22, cy = my + (hx - tx) / len * len * .22;
  $('#routeLive').setAttribute('d', `M${tx} ${ty}Q${cx.toFixed(1)} ${cy.toFixed(1)} ${hx} ${hy}`);
  routeLen = $('#routeLive').getTotalLength();
  $('#routeDone').setAttribute('stroke-dasharray', routeLen);
  /* enquadra os dois pontos com folga, na proporção do mapa do rastreio */
  const R = 520 / 300;
  let x0 = Math.min(tx, hx, cx) - 80, x1 = Math.max(tx, hx, cx) + 80;
  let y0 = Math.min(ty, hy, cy) - 110, y1 = Math.max(ty, hy, cy) + 50;
  let w = Math.max(x1 - x0, 480), h = Math.max(y1 - y0, 480 / R);
  if (w / h > R) h = w / R; else w = h * R;
  w = Math.min(w, MAP.VW); h = Math.min(h, MAP.VH);
  const ccx = (x0 + x1) / 2, ccy = (y0 + y1) / 2;
  x0 = clamp(ccx - w / 2, 0, MAP.VW - w); y0 = clamp(ccy - h / 2, 0, MAP.VH - h);
  svg.setAttribute('viewBox', `${x0.toFixed(1)} ${y0.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}`);
  const s = clamp(w / 560, .7, 1.6);
  $('#trackTruck').innerHTML = pinLoja(s);
  $('#trackHome').innerHTML = order.mode === 'pickup' ? '' : pinHome([hx, hy], 1.1 * s);
  $('#riderLive').dataset.s = s.toFixed(2);
  $$('.route-base, .route-done').forEach(el => el.setAttribute('stroke-width', (6 * s).toFixed(1)));
}
const stagesOf = o => o.mode === 'pickup' ? STAGES_PICKUP : STAGES_DELIVERY;
function stageIndex(o) {
  const e = (Date.now() - o.at) / 1000;
  let i = 0;
  stagesOf(o).forEach((s, k) => { if (e >= s.t) i = k; });
  return i;
}
function renderTracking(fresh = false) {
  if (!order) return;
  const st = stagesOf(order), idx = stageIndex(order), e = (Date.now() - order.at) / 1000;
  const done = idx === st.length - 1, pickup = order.mode === 'pickup';
  $('#trackCode').textContent = 'pedido ' + order.code;
  $('#trackTitle').textContent = done ? (pickup ? 'Pronto no balcão' : 'Pedido entregue') : st[idx].name;
  $('#trackSteps').innerHTML = st.map((s, i) => `
    <li class="${i < idx ? 'done' : i === idx ? 'now' : ''}">
      <span class="ts-dot">${i < idx ? '✓' : i + 1}</span>
      <span class="ts-txt"><b>${s.name}</b><span>${i === idx ? s.sub : (i < idx ? 'feito' : 'esperando')}</span></span>
    </li>`).join('');
  const endT = pickup ? st[st.length - 1].t : SIM_TOTAL;
  const remain = Math.max(0, Math.ceil(order.etaMin * (1 - clamp(e / endT, 0, 1))));
  $('#etaLabel').textContent = done ? 'status' : (pickup ? 'pronto em' : 'chega em');
  $('#etaValue').textContent = done ? (pickup ? 'no balcão' : 'entregue') : remain + ' min';
  const path = $('#routeLive'), rider = $('#riderLive'), doneLine = $('#routeDone');
  if (path && rider && doneLine && routeLen) {
    const prog = pickup ? 0 : clamp((e - st[3].t) / (SIM_TOTAL - st[3].t), 0, 1);
    doneLine.setAttribute('stroke-dashoffset', routeLen * (1 - prog));
    const p = path.getPointAtLength(routeLen * prog);
    rider.setAttribute('transform', `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) scale(${rider.dataset.s || 1})`);
    rider.setAttribute('opacity', pickup ? '0' : '1');
  }
  $('#trackRider').hidden = !(!pickup && idx >= 3 && !done);
  $('#trackSummary').innerHTML = `
    ${order.items.map(i => `<div class="rv-line"><span>${i.qty}× ${esc(i.name)}</span><span>${BRL(i.price * i.qty)}</span></div>`).join('')}
    <div class="rv-line"><span>${pickup ? 'Retirada' : 'Entrega'}</span><span>${order.fee ? BRL(order.fee) : 'grátis'}</span></div>
    <div class="rv-line rv-total"><span>Total</span><span>${BRL(order.total)}</span></div>
    <div class="rv-line"><span class="muted">${pickup ? 'Retirar em' : 'Entregar em'}</span><span class="ts-end">${order.addr.map(esc).join('<br>')}</span></div>`;
  if (!fresh && order.notified !== idx) {
    order.notified = idx; store.set('c22_order', order);
    if (!$('#tracking').classList.contains('on')) toast(st[idx].name + ' · ' + order.code);
  }
  if (fresh) { order.notified = idx; store.set('c22_order', order); }
}
$('#trackBtn')?.addEventListener('click', () => { setupTrackMap(); renderTracking(true); openModal($('#tracking')); });
$('#trackCancel')?.addEventListener('click', () => {
  store.del('c22_order'); order = null;
  $('#trackBtn').hidden = true;
  closeModal($('#tracking'));
  toast('Pedido de demonstração cancelado');
});
$('#riderCall')?.addEventListener('click', () => toast('No site de verdade, abre o WhatsApp do entregador'));
$('#zapBtn')?.addEventListener('click', () => toast('No site de verdade, abre o WhatsApp da loja'));
setInterval(() => { if (order) renderTracking(); }, 1000);

/* ============================================================
   HORÁRIO NA TELA
   ============================================================ */
function renderHours() {
  const now = new Date(), st = storeStatus(now);
  const el = $('#hoursList');
  if (el) {
    el.innerHTML = [1, 2, 3, 4, 5, 6, 0].map(d => {
      const h = HOURS[d], today = d === now.getDay();
      const t = h.length ? h.map(([a, b]) => b >= 1440 ? `${hm(a)} à meia-noite` : `${hm(a)} às ${hm(b)}`).join(', ') : 'fechado';
      return `<li class="${today ? 'hoje' : ''}${h.length ? '' : ' fechado'}"><b>${DAY[d][0].toUpperCase() + DAY[d].slice(1)}</b><span>${t}</span></li>`;
    }).join('');
  }
  const box = $('#hoursNow');
  if (box) {
    box.querySelector('i').textContent = st.open ? 'Aberto' : 'Fechado';
    box.querySelector('b').textContent = st.short.charAt(0).toUpperCase() + st.short.slice(1);
    box.classList.toggle('aberto', st.open);
  }
  ['#topStatus', '#heroStatus'].forEach(sel => {
    const el = $(sel); if (!el) return;
    el.querySelector('b').textContent = st.open ? 'Aberto' : 'Fechado';
    el.querySelector('span').textContent = `${st.short} · ${STORE.place}`;
    el.classList.toggle('fechado', !st.open);
  });
}

/* ============================================================
   GERAL
   ============================================================ */
const stageEl = $('#stage');
addEventListener('scroll', () => {
  const fim = stageEl ? stageEl.offsetTop + stageEl.offsetHeight - innerHeight * .9 : innerHeight * .6;
  $('#mobileBar')?.classList.toggle('on', scrollY > fim);
}, { passive: true });
const navT = $('#navToggle');
navT?.addEventListener('click', () => {
  const on = navT.getAttribute('aria-expanded') === 'true';
  navT.setAttribute('aria-expanded', String(!on));
  $('#nav').classList.toggle('on', !on);
});
$$('#nav a').forEach(a => a.addEventListener('click', () => { $('#nav').classList.remove('on'); navT?.setAttribute('aria-expanded', 'false'); }));

/* entra com o scroll ("scroll trigger"); sem script, tudo aparece */
const io = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return;
  e.target.classList.add('in');
  io.unobserve(e.target);
}), { threshold: .1, rootMargin: '0px 0px -6% 0px' });
function observeReveals(root = document) { $$('.reveal:not(.in)', root).forEach(el => io.observe(el)); }

/* comanda vazia: um burger em linha de tinta */
function emptyArt() {
  const s = document.createElementNS(SVGNS, 'svg');
  s.setAttribute('viewBox', '0 0 120 80');
  s.innerHTML = '<g fill="none" stroke="#7d7366" stroke-width="3" stroke-linecap="round"><path d="M14 40c0-18 20-30 46-30s46 12 46 30Z"/><path d="M10 50h100"/><path d="M14 60h92"/><path d="M18 70h84"/></g>';
  return s;
}

function boot() {
  $('#ceArt')?.appendChild(emptyArt());
  renderFilters(); renderMenu(); renderExtras(); renderQuick(); renderBuilder();
  renderMap(); renderZones(); renderHours(); renderCart();
  syncBuilder();
  observeReveals();
  pixDemo('C22' + Math.floor(Math.random() * 9000 + 1000));
  fillZones();
  setInterval(renderHours, 60000);
  order = loadOrder();
  if (order) { $('#trackBtn').hidden = false; setupTrackMap(); renderTracking(true); }
  else store.del('c22_order');
}
/* os scripts são defer: rodam antes do DOMContentLoaded, e o burger.js (que
   vem depois deste) ainda não criou o window.Burger3D. Por isso espera. */
if (document.readyState === 'complete') boot(); else document.addEventListener('DOMContentLoaded', boot);
})();
