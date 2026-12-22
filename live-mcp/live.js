// HillPool live mode (localhost only). Pulls REAL addresses, restaurants and
// menus from Swiggy's Food MCP through server.mjs. Read-only: the cart,
// pooling, cutoff, riders and pickup stay simulated and are labelled as such.
// Field names follow https://mcp.swiggy.com/builders/docs/reference/food/
// (get_addresses, search_restaurants, get_restaurant_menu).
(() => {
  const HP = window.HP; if (!HP) return;
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const L = { on: false, addr: null, query: 'biryani' };
  // Once live, hide the simulated entries for the calls that now go to Swiggy for real.
  const LIVE_TOOLS = /^(get_addresses|search_restaurants|get_restaurant_menu|OAuth 2\.1 \+ PKCE)$/;
  window.HPF = (k, tool) => L.on && (k === 'mcp' || k === 'auth') && LIVE_TOOLS.test(tool);
  const markLive = () => { const p = document.querySelector('.side.right .box p'); if (p) p.innerHTML = '<b style="color:#1F7A45">Live mode.</b> Entries marked LIVE are real calls to Swiggy\'s Food MCP with your account. Cart, coupons, order and tracking entries are still simulated: this demo never places an order. Runs, the pool counter and drop points live in our layer.'; };

  const box = document.createElement('div');
  box.className = 'box'; box.style.marginTop = '14px';
  document.querySelector('.side.left').appendChild(box);
  const banner = html => { box.innerHTML = html; };

  async function call(name, args, brief) {
    const r = await fetch(`/api/call/${name}?args=${encodeURIComponent(JSON.stringify(args))}`).then(r => r.json());
    if (r.error) throw new Error(r.error);
    if (r.isError) throw new Error(typeof r.data === 'string' ? r.data : JSON.stringify(r.data).slice(0, 200));
    if (r.data && r.data.success === false) throw new Error(r.data.message || r.data.error || 'Swiggy returned success: false');
    const data = (r.data && r.data.data) || r.data || {};
    HP.log('mcp', `${name} · LIVE`, esc(JSON.stringify(args)), esc(`${brief(data)} · ${r.ms} ms`));
    return data;
  }

  function menuItems(data) {
    const out = [];
    for (const c of data.categories || []) {
      for (const it of c.items || []) out.push(it);
      for (const s of c.subcategories || []) for (const it of s.items || []) out.push(it);
    }
    return out;
  }

  async function search() {
    const data = await call('search_restaurants', { query: L.query, addressId: L.addr.id },
      d => `${(d.restaurants || []).length} restaurants for "${L.query}"`);
    const all = data.restaurants || [];
    const open = all.filter(r => r.id && r.availabilityStatus === 'OPEN');
    const rs = (open.length ? open : all.filter(r => r.id)).slice(0, 8);
    if (!rs.length) { HP.toast(`No restaurants came back for "${esc(L.query)}". Try another dish.`); return; }
    HP.RESTS.splice(0, HP.RESTS.length, ...rs.map((x, i) => {
      const ik = 'live_' + i; if (x.imageUrl) HP.IMG[ik] = x.imageUrl;
      return { id: String(x.id), live: true, name: esc(x.name), cui: esc((x.cuisines || []).slice(0, 2).join(', ') || 'Restaurant'),
        hub: esc(x.areaName || 'Shillong'), rate: esc(x.avgRating ?? '–'),
        cost: (n => n ? Math.round(n / 2) : '–')(parseInt(String(x.costForTwo || '').replace(/[^0-9]/g, ''), 10)),
        status: x.availabilityStatus, img: x.imageUrl ? ik : 'biryani', menu: [] };
    }));
    HP.S.rest = null; HP.S.cart = {};
    L.on = true; markLive(); HP.S.scr = 'x'; HP.go('home');
    if (!open.length) HP.toast('None of these restaurants is open right now. Showing them anyway.');
  }

  async function load() {
    const data = await call('get_addresses', {}, d => `${(d.addresses || []).length} saved addresses`);
    const addrs = data.addresses || [];
    const def = data.resolution && data.resolution.defaultAddressId;
    L.addr = addrs.find(a => /iim|umsawli/i.test(a.addressLine || '')) || addrs.find(a => a.id === def) || addrs[0];
    if (!L.addr) { banner('<h3>Live Swiggy MCP</h3><div>Connected, but this Swiggy account has no saved address. Add your campus address in the Swiggy app, then reload this page.</div>'); return; }
    banner(`<h3 style="color:#1F7A45">Live: connected to Swiggy Food MCP</h3>
      <div>Real restaurants and menus for <b>${esc(L.addr.addressTag || 'your address')}</b>: ${esc((L.addr.addressLine || '').slice(0, 70))}</div>
      <form id="lq" style="display:flex;gap:6px;margin:10px 0"><input id="lqi" value="${esc(L.query)}" aria-label="Search dish or restaurant" style="flex:1;font:inherit;font-size:16px;padding:8px 10px;border-radius:10px;border:1px solid var(--line);min-height:44px"><button class="cbtn" style="min-height:44px">Search</button></form>
      <div style="font-size:12px;color:var(--mut)">Read-only. Nothing is added to your Swiggy cart and no order is placed. Pooling, the cutoff, riders and the hostel pickup are simulated.</div>`);
    document.getElementById('lq').addEventListener('submit', e => { e.preventDefault(); const v = document.getElementById('lqi').value.trim(); if (v) { L.query = v; search().catch(err => HP.toast(esc(err.message))); } });
    await search();
  }

  // Open the real menu when a restaurant is tapped.
  document.addEventListener('click', async e => {
    const t = e.target.closest('[data-rest]'); if (!t || !L.on) return;
    e.stopImmediatePropagation(); e.preventDefault();
    const r = HP.RESTS.find(x => x.id === t.dataset.rest); if (!r) return;
    if (!r.menu.length) {
      try {
        const data = await call('get_restaurant_menu', { restaurantId: r.id, addressId: L.addr.id, page: 1, pageSize: 8 },
          d => `${menuItems(d).length} dishes in ${(d.categories || []).length} categories`);
        // price unit is not stated in Swiggy's docs; shown as returned
        r.menu = menuItems(data).filter(x => x.inStock !== false && typeof x.price === 'number').slice(0, 12).map((x, i) => {
          const ik = `live_${r.id}_${i}`; if (x.imageUrl) HP.IMG[ik] = x.imageUrl;
          return { n: esc(x.name), p: x.price, v: x.isVeg ? 1 : 0, im: x.imageUrl ? ik : r.img, d: esc((x.description || '').slice(0, 80)) };
        });
      } catch (err) { HP.toast('Could not load this menu: ' + esc(err.message)); return; }
      if (!r.menu.length) { HP.toast('No priced, in-stock dishes came back for this restaurant.'); return; }
    }
    HP.S.rest = r.id; HP.S.cart = {}; HP.S.scr = 'x'; HP.go('menu');
  }, true);

  fetch('/api/status').then(r => r.json()).then(st => {
    if (!st.connected) {
      banner('<h3>Live Swiggy MCP</h3><div style="margin-bottom:8px">Sign in with your Swiggy phone number and OTP to load real restaurants and menus for your saved campus address. Read-only.</div><a class="cbtn hot" href="/auth/start" style="text-decoration:none;justify-content:center">Sign in with Swiggy (live)</a>');
      return;
    }
    banner('<h3>Live Swiggy MCP</h3><div>Loading your real restaurants…</div>');
    load().catch(err => banner(`<h3>Live Swiggy MCP</h3><div>Connected, but loading failed: ${esc(err.message)}. The demo still works with sample data.</div>`));
  }).catch(() => {});
})();
