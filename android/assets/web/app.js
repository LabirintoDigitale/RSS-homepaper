/*
 * RSS Paper app page.
 *
 * Served by the Android app under Home Assistant's own address
 * (http://HA/<dashboard>/__rsspaper/app.html), so every call below is same-origin,
 * exactly like the Home Assistant frontend:
 *   1. log in with the saved user and password (auth login flow, then tokens);
 *   2. open the websocket API;
 *   3. find the rss-news-card in the dashboards and load the card's JavaScript
 *      from Home Assistant (the copy HACS installed), or the copy in the app;
 *   4. give the card its config and a small "hass" object, and keep both live:
 *      a change to the card in Home Assistant reaches the app at once.
 */
(() => {
  'use strict';

  const app = window.RSSPaperApp || null;
  const ORIGIN = location.origin;
  const CLIENT_ID = ORIGIN + '/';
  const REDIRECT_URI = ORIGIN + '/?auth_callback=1';
  const CARD_TYPE = 'custom:rss-news-card';
  const DEFAULT_ENTITY = 'sensor.news_aggregator';
  const MARK = '/__rsspaper/';
  const here = location.pathname.split('/').filter(Boolean)[0] || 'lovelace';

  // ── Small helpers ─────────────────────────────────────────────────────────

  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem('rsspaper.' + k)); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem('rsspaper.' + k, JSON.stringify(v)); } catch (e) {} },
    del(k) { try { localStorage.removeItem('rsspaper.' + k); } catch (e) {} },
  };
  const $ = (id) => document.getElementById(id);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  function stable(v) {
    if (Array.isArray(v)) return '[' + v.map(stable).join(',') + ']';
    if (v && typeof v === 'object') return '{' + Object.keys(v).sort().map((k) => JSON.stringify(k) + ':' + stable(v[k])).join(',') + '}';
    return JSON.stringify(v);
  }

  class AuthError extends Error {}       // wrong user/password: back to the setup page
  class NetError extends Error {}        // Home Assistant not reachable: retry

  // ── Status screen ─────────────────────────────────────────────────────────

  let retryTimer = null;
  function showStatus(text, opts = {}) {
    const box = $('status');
    box.hidden = false;
    box.classList.toggle('error', !!opts.error);
    $('status-text').textContent = text;
    $('status-actions').hidden = !opts.actions;
    $('status-code').hidden = true;
  }
  function hideStatus() { $('status').hidden = true; }

  function askCode() {
    return new Promise((resolve) => {
      showStatus('Home Assistant chiede il codice della verifica in due passaggi.');
      $('status-code').hidden = false;
      const input = $('mfa-code');
      input.value = '';
      input.focus();
      const done = () => {
        const v = input.value.trim();
        if (!v) return;
        $('mfa-ok').onclick = null; input.onkeydown = null;
        showStatus('Verifica del codice…');
        resolve(v);
      };
      $('mfa-ok').onclick = done;
      input.onkeydown = (e) => { if (e.key === 'Enter') done(); };
    });
  }

  // ── Authentication (same steps as the Home Assistant login page) ──────────

  let tokens = store.get('tokens');   // { access_token, refresh_token, expires }

  async function request(path, opts) {
    let r;
    try { r = await fetch(path, opts); } catch (e) { throw new NetError('rete'); }
    return r;
  }
  async function postJson(path, data) {
    const r = await request(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data), credentials: 'same-origin' });
    if (r.status >= 500) throw new NetError('http ' + r.status);
    const body = await r.json().catch(() => ({}));
    if (!r.ok) throw new AuthError(body.message || ('Home Assistant ha risposto ' + r.status));
    return body;
  }
  async function postForm(path, data) {
    const r = await request(path, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(data).toString(), credentials: 'same-origin' });
    if (r.status >= 500) throw new NetError('http ' + r.status);
    const body = await r.json().catch(() => ({}));
    return { ok: r.ok, status: r.status, body };
  }

  function saveTokens(t) {
    tokens = {
      access_token: t.access_token,
      refresh_token: t.refresh_token || (tokens && tokens.refresh_token),
      expires: Date.now() + (Number(t.expires_in) || 1800) * 1000,
    };
    store.set('tokens', tokens);
  }

  async function loginWithPassword() {
    let cred = {};
    try { cred = JSON.parse(app ? app.getCredentials() : '{}'); } catch (e) {}
    if (!cred.user || !cred.pwd) throw new AuthError('Inserisci utente e password.');

    const pr = await request('/auth/providers', { credentials: 'same-origin' });
    if (!pr.ok) throw new NetError('providers ' + pr.status);
    const pj = await pr.json();
    const providers = Array.isArray(pj) ? pj : (pj.providers || []);
    const provider = providers.find((p) => p.type === 'homeassistant') || providers[0];
    if (!provider) throw new AuthError('Home Assistant non offre l\'accesso con utente e password.');

    let step = await postJson('/auth/login_flow', {
      client_id: CLIENT_ID, handler: [provider.type, provider.id], redirect_uri: REDIRECT_URI,
    });
    if (step.type === 'form' && step.step_id === 'init') {
      step = await postJson('/auth/login_flow/' + step.flow_id, { username: cred.user, password: cred.pwd, client_id: CLIENT_ID });
    }
    while (step.type === 'form' && step.step_id !== 'init' && step.data_schema && step.data_schema.some((f) => f.name === 'code')) {
      if (step.errors && step.errors.base) showStatus('Codice non valido, riprova.');
      const code = await askCode();
      step = await postJson('/auth/login_flow/' + step.flow_id, { code, client_id: CLIENT_ID });
    }
    if (step.type === 'form' && step.errors && step.errors.base) {
      throw new AuthError(step.errors.base === 'invalid_auth'
        ? 'Utente o password sbagliati.'
        : 'Accesso rifiutato da Home Assistant (' + step.errors.base + ').');
    }
    if (step.type === 'abort') throw new AuthError('Accesso interrotto da Home Assistant (' + (step.reason || '?') + ').');
    if (step.type !== 'create_entry') throw new AuthError('Risposta inattesa da Home Assistant durante l\'accesso.');

    const t = await postForm('/auth/token', { grant_type: 'authorization_code', code: step.result, client_id: CLIENT_ID });
    if (!t.ok) throw new AuthError('Home Assistant non ha concesso l\'accesso (' + (t.body.error || t.status) + ').');
    saveTokens(t.body);
  }

  async function refreshTokens() {
    if (!tokens || !tokens.refresh_token) return false;
    const t = await postForm('/auth/token', { grant_type: 'refresh_token', refresh_token: tokens.refresh_token, client_id: CLIENT_ID });
    if (t.ok && t.body.access_token) { saveTokens(t.body); return true; }
    tokens = null; store.del('tokens');
    return false;
  }

  let tokenPromise = null;
  async function accessToken(force = false) {
    if (!force && tokens && tokens.access_token && tokens.expires - Date.now() > 60000) return tokens.access_token;
    if (!tokenPromise) {
      tokenPromise = (async () => {
        if (!(await refreshTokens())) await loginWithPassword();
        return tokens.access_token;
      })().finally(() => { tokenPromise = null; });
    }
    return tokenPromise;
  }

  // ── Websocket API ─────────────────────────────────────────────────────────

  class Connection {
    constructor() {
      this.id = 1;
      this.pending = new Map();
      this.subs = new Map();          // id -> { msg, cb }
      this.ws = null;
      this.ready = null;
      this.closedByUs = false;
      this.onReconnect = null;
    }

    open() {
      this.ready = new Promise((resolve, reject) => {
        const url = (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/api/websocket';
        let ws;
        try { ws = new WebSocket(url); } catch (e) { reject(new NetError('ws')); return; }
        this.ws = ws;
        let authed = false;
        ws.onmessage = async (ev) => {
          let m;
          try { m = JSON.parse(ev.data); } catch (e) { return; }
          const list = Array.isArray(m) ? m : [m];
          for (const msg of list) {
            if (msg.type === 'auth_required') {
              try { ws.send(JSON.stringify({ type: 'auth', access_token: await accessToken() })); }
              catch (e) { reject(e); ws.close(); }
            } else if (msg.type === 'auth_ok') {
              authed = true;
              resolve();
            } else if (msg.type === 'auth_invalid') {
              if (tokens) { tokens.expires = 0; store.set('tokens', tokens); }
              reject(new NetError('auth_invalid'));
              ws.close();
            } else if (msg.type === 'result') {
              const p = this.pending.get(msg.id);
              if (p) {
                this.pending.delete(msg.id);
                if (msg.success) p.resolve(msg.result);
                else p.reject(Object.assign(new Error((msg.error && msg.error.message) || 'errore'), { code: msg.error && msg.error.code }));
              }
            } else if (msg.type === 'event') {
              const s = this.subs.get(msg.id);
              if (s) s.cb(msg.event);
            }
          }
        };
        ws.onclose = () => {
          for (const p of this.pending.values()) p.reject(new NetError('closed'));
          this.pending.clear();
          if (!authed) { reject(new NetError('closed')); return; }
          if (!this.closedByUs) this.reconnect();
        };
        ws.onerror = () => {};
      });
      return this.ready;
    }

    async reconnect() {
      for (let wait = 2000; ; wait = Math.min(wait * 2, 30000)) {
        await sleep(wait);
        try {
          this.id = 1;
          await this.open();
          const old = [...this.subs.values()];
          this.subs.clear();
          for (const s of old) await this.subscribe(s.msg, s.cb);
          if (this.onReconnect) this.onReconnect();
          return;
        } catch (e) {
          if (e instanceof AuthError) { authFailed(e); return; }
        }
      }
    }

    send(msg) {
      return new Promise((resolve, reject) => {
        if (!this.ws || this.ws.readyState !== 1) { reject(new NetError('not connected')); return; }
        const id = this.id++;
        this.pending.set(id, { resolve, reject });
        this.ws.send(JSON.stringify({ ...msg, id }));
      });
    }

    async subscribe(msg, cb) {
      if (!this.ws || this.ws.readyState !== 1) throw new NetError('not connected');
      const id = this.id++;
      this.subs.set(id, { msg, cb });
      await new Promise((resolve, reject) => {
        this.pending.set(id, { resolve, reject });
        this.ws.send(JSON.stringify({ ...msg, id }));
      }).catch((e) => { this.subs.delete(id); throw e; });
      return id;
    }
  }

  // ── The hass object the card sees ─────────────────────────────────────────

  const conn = new Connection();
  const states = {};
  let user = null;
  let language = (navigator.language || 'it').slice(0, 2);
  let card = null;
  let cardChoice = null;        // { dashboard, path, config }
  // Style chosen on this device. Only for users who are not administrators: the card's
  // settings are shared by everyone and only an administrator changes them (gear).
  let localStyle = store.get('style') || '';
  const isAdmin = () => !!(user && user.is_admin);
  function effectiveConfig(config) {
    return (!isAdmin() && localStyle) ? { ...config, style: localStyle } : config;
  }

  function makeHass() {
    return {
      states: { ...states },
      user,
      language,
      locale: { language },
      connection: conn,
      callWS: (msg) => conn.send(msg),
      callApi: async (method, path, data) => {
        const r = await fetch('/api/' + path, {
          method,
          headers: { Authorization: 'Bearer ' + (await accessToken()), 'Content-Type': 'application/json' },
          body: data ? JSON.stringify(data) : undefined,
        });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      },
      hassUrl: (p = '') => ORIGIN + p,
    };
  }
  let hassTimer = null;
  function pushHass() {
    if (!card) return;
    clearTimeout(hassTimer);
    hassTimer = setTimeout(() => { if (card) card.hass = makeHass(); }, 50);
  }

  // subscribe_entities sends compressed states: { a: added, c: changed, r: removed }.
  function applyEntityEvent(ev) {
    const toIso = (s) => (typeof s === 'number' ? new Date(s * 1000).toISOString() : s);
    if (ev.a) {
      for (const [id, s] of Object.entries(ev.a)) {
        states[id] = {
          entity_id: id, state: s.s, attributes: s.a || {},
          last_changed: toIso(s.lc), last_updated: toIso(s.lu || s.lc),
          context: typeof s.c === 'string' ? { id: s.c } : (s.c || {}),
        };
      }
    }
    if (ev.c) {
      for (const [id, d] of Object.entries(ev.c)) {
        const cur = states[id];
        if (!cur) continue;
        const n = { ...cur, attributes: { ...cur.attributes } };
        const add = d['+'];
        if (add) {
          if ('s' in add) n.state = add.s;
          if (add.a) Object.assign(n.attributes, add.a);
          if (add.lc !== undefined) { n.last_changed = toIso(add.lc); n.last_updated = toIso(add.lc); }
          if (add.lu !== undefined) n.last_updated = toIso(add.lu);
          if (add.c) n.context = typeof add.c === 'string' ? { ...n.context, id: add.c } : add.c;
        }
        const rem = d['-'];
        if (rem && rem.a) for (const k of rem.a) delete n.attributes[k];
        states[id] = n;
      }
    }
    if (ev.r) for (const id of ev.r) delete states[id];
    pushHass();
  }

  // ── Find the card in the dashboards ───────────────────────────────────────

  async function findCards() {
    let panels = {};
    try { panels = await conn.send({ type: 'get_panels' }); } catch (e) {}
    const dashboards = Object.values(panels)
      .filter((p) => p && p.component_name === 'lovelace')
      .map((p) => ({ seg: p.url_path, title: p.title || (p.url_path === 'lovelace' ? 'Panoramica' : p.url_path) }));
    if (!dashboards.some((d) => d.seg === 'lovelace')) dashboards.unshift({ seg: 'lovelace', title: 'Panoramica' });

    const found = [];
    for (const d of dashboards) {
      let cfg;
      try { cfg = await conn.send({ type: 'lovelace/config', url_path: d.seg === 'lovelace' ? null : d.seg, force: false }); }
      catch (e) { continue; }
      const walk = (node, path, viewTitle) => {
        if (!node || typeof node !== 'object') return;
        if (!Array.isArray(node) && node.type === CARD_TYPE) {
          found.push({ dashboard: d.seg, dashboardTitle: d.title, view: viewTitle, path: path.join('.'), config: node });
          return;
        }
        for (const k of Object.keys(node)) {
          const v = node[k];
          if (v && typeof v === 'object') {
            const vt = (path.length === 1 && path[0] === 'views' && v.title) ? v.title : viewTitle;
            walk(v, path.concat(k), (path.length === 1 && path[0] === 'views') ? (v.title || v.path || ('Vista ' + (Number(k) + 1))) : vt);
          }
        }
      };
      walk(cfg, [], '');
    }
    return found;
  }

  function chooseCard(found) {
    const saved = store.get('card');
    return (saved && found.find((f) => f.dashboard === saved.dashboard && f.path === saved.path))
      || found.find((f) => f.dashboard === here)
      || found[0];
  }

  function cardLabel(f) {
    const name = (f.config && (f.config.oldpaper_masthead || f.config.title)) || 'RSS Paper';
    return { name, where: f.dashboardTitle + (f.view ? ' › ' + f.view : '') };
  }

  // ── Load the card's JavaScript ────────────────────────────────────────────

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = resolve;
      s.onerror = () => { s.remove(); reject(new Error('load ' + src)); };
      document.head.appendChild(s);
    });
  }

  let cardSource = '';
  async function loadCardCode() {
    if (customElements.get('rss-news-card')) return;
    const tries = [];
    try {
      const res = await conn.send({ type: 'lovelace/resources' });
      for (const r of res || []) if (/rss-news-paper/i.test(r.url || '')) tries.push(r.url);
    } catch (e) {}
    tries.push('/hacsfiles/RSS-homepaper/rss-news-paper.js', '/hacsfiles/rss-homepaper/rss-news-paper.js');
    for (const src of tries) {
      try { await loadScript(src); cardSource = 'Home Assistant'; break; } catch (e) {}
    }
    if (!customElements.get('rss-news-card')) {
      await loadScript('rss-news-paper.js');      // copy inside the app
      cardSource = 'app';
    }
    await customElements.whenDefined('rss-news-card');
  }

  // ── Mount and keep in sync ────────────────────────────────────────────────

  let lastConfigKey = '';
  function mount(choice) {
    const root = $('root');
    const config = effectiveConfig(choice.config);
    if (!card) {
      card = document.createElement('rss-news-card');
      card.setConfig(config);
      root.appendChild(card);
    } else if (stable(config) !== lastConfigKey) {
      card.setConfig(config);
    }
    lastConfigKey = stable(config);
    card.hass = makeHass();
  }

  async function refreshConfig() {
    const found = await findCards();
    if (!found.length) {
      showStatus('Nessuna card RSS Paper trovata nelle plance di Home Assistant. Aggiungi la card a una plancia e riprova.', { error: true, actions: true });
      return false;
    }
    $('menu-pick').hidden = found.length < 2;
    const choice = chooseCard(found);
    cardChoice = choice;
    if (choice.dashboard !== here) {
      // The card's settings gear saves into the dashboard of the page address.
      if (app) app.setDashboard(choice.dashboard);
      location.replace('/' + choice.dashboard + MARK + 'app.html');
      return false;
    }
    if (app) app.setDashboard(choice.dashboard);
    return choice;
  }

  let entitySub = null;
  async function subscribeEntity(entity) {
    if (entitySub && entitySub.entity === entity) return;
    if (entitySub) {
      conn.subs.delete(entitySub.id);
      conn.send({ type: 'unsubscribe_events', subscription: entitySub.id }).catch(() => {});
    }
    const id = await conn.subscribe({ type: 'subscribe_entities', entity_ids: [entity] }, applyEntityEvent);
    entitySub = { id, entity };
  }

  async function start() {
    showStatus('Collegamento a Home Assistant…');
    try {
      await accessToken();
      await conn.open();
      try { user = await conn.send({ type: 'auth/current_user' }); } catch (e) {}
      try {
        const ud = await conn.send({ type: 'frontend/get_user_data', key: 'language' });
        if (ud && ud.value && ud.value.language) language = ud.value.language.slice(0, 2);
        else {
          const cfg = await conn.send({ type: 'get_config' });
          if (cfg && cfg.language) language = cfg.language.slice(0, 2);
        }
      } catch (e) {}

      const choice = await refreshConfig();
      if (!choice) return;
      await loadCardCode();
      await subscribeEntity(choice.config.entity || DEFAULT_ENTITY);
      mount(choice);
      hideStatus();
      updateMenuInfo();

      // A change to the dashboard in Home Assistant (gear, editor, YAML) reaches the app at once.
      await conn.subscribe({ type: 'subscribe_events', event_type: 'lovelace_updated' }, async (ev) => {
        const seg = (ev.data && ev.data.url_path) || 'lovelace';
        if (seg !== here) return;
        try {
          const c = await refreshConfig();
          if (c) { await subscribeEntity(c.config.entity || DEFAULT_ENTITY); mount(c); }
        } catch (e) {}
      }).catch(() => {});
      conn.onReconnect = async () => {
        try {
          const c = await refreshConfig();
          if (c) { await subscribeEntity(c.config.entity || DEFAULT_ENTITY); mount(c); }
        } catch (e) {}
      };
    } catch (e) {
      console.error('RSS Paper start failed:', e && (e.stack || e.message || e));
      if (e instanceof AuthError) { authFailed(e); return; }
      showStatus('Home Assistant non risponde a ' + ORIGIN + '. Controlla di essere sulla stessa rete. Riprovo tra poco…', { error: true, actions: true });
      clearTimeout(retryTimer);
      retryTimer = setTimeout(() => location.reload(), 20000);
    }
  }

  function authFailed(e) {
    tokens = null; store.del('tokens');
    if (app) app.loginFailed(e.message);
    else showStatus(e.message, { error: true, actions: true });
  }

  // ── Menu ─────────────────────────────────────────────────────────────────

  function updateMenuInfo() {
    const who = user && user.name ? user.name : '';
    const ver = app ? app.appVersion() : '';
    const c = cardChoice ? cardLabel(cardChoice) : null;
    $('menu-info').textContent = [
      'Home Assistant: ' + location.host + (who ? ' · ' + who : ''),
      c ? 'Card: ' + c.name + ' (' + c.where + ')' : '',
      cardSource ? 'Codice della card da: ' + cardSource : '',
      ver ? 'App ' + ver : '',
    ].filter(Boolean).join('\n');
    $('menu-info').style.whiteSpace = 'pre-line';
  }

  function toggleMenu(open) {
    const m = $('menu');
    const show = open === undefined ? m.hidden : open;
    m.hidden = !show;
    $('menu-btn').setAttribute('aria-expanded', String(show));
    if (show) {
      $('keep-on').checked = app ? app.getKeepScreenOn() : false;
      $('menu-style').hidden = isAdmin() || !card;
      document.querySelectorAll('#menu-style input[name="style"]').forEach((r) => { r.checked = r.value === localStyle; });
      updateMenuInfo();
    }
  }

  async function openPicker() {
    toggleMenu(false);
    const found = await findCards();
    const list = $('picker-list');
    list.innerHTML = '';
    for (const f of found) {
      const b = document.createElement('button');
      b.type = 'button';
      const l = cardLabel(f);
      b.innerHTML = '<span></span><small></small>';
      b.firstChild.textContent = l.name;
      b.lastChild.textContent = l.where;
      if (cardChoice && f.dashboard === cardChoice.dashboard && f.path === cardChoice.path) b.setAttribute('aria-current', 'true');
      b.onclick = () => {
        store.set('card', { dashboard: f.dashboard, path: f.path });
        location.replace('/' + f.dashboard + MARK + 'app.html');
      };
      list.appendChild(b);
    }
    $('picker').hidden = false;
  }

  $('menu-btn').addEventListener('click', (e) => { e.stopPropagation(); toggleMenu(); });
  document.addEventListener('click', (e) => {
    if (!$('menu').hidden && !$('menu').contains(e.target) && e.target !== $('menu-btn')) toggleMenu(false);
  });
  $('menu').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    const act = b.dataset.act;
    if (act === 'reload') location.reload();
    if (act === 'pick') openPicker();
    if (act === 'exit') { toggleMenu(false); if (app && app.exitApp) app.exitApp(); }
    if (act === 'logout') {
      tokens = null; store.del('tokens'); store.del('card');
      if (app) app.logout();
    }
  });
  $('keep-on').addEventListener('change', (e) => { if (app) app.setKeepScreenOn(e.target.checked); });
  $('menu-style').addEventListener('change', (e) => {
    if (e.target.name !== 'style') return;
    localStyle = e.target.value;
    if (localStyle) store.set('style', localStyle); else store.del('style');
    if (cardChoice) mount(cardChoice);
  });
  $('picker-close').addEventListener('click', () => { $('picker').hidden = true; });
  $('picker').addEventListener('click', (e) => { if (e.target === $('picker')) $('picker').hidden = true; });
  $('btn-retry').addEventListener('click', () => location.reload());
  $('btn-setup').addEventListener('click', () => { if (app) app.loginFailed(''); });

  // Android back button: close what is open first, then leave the app.
  window.rssPaperBack = () => {
    if (!$('picker').hidden) { $('picker').hidden = true; return true; }
    if (!$('menu').hidden) { toggleMenu(false); return true; }
    const overlays = document.querySelectorAll('.rss-sum-overlay, .rss-block-overlay');
    if (overlays.length) {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      const still = document.querySelectorAll('.rss-sum-overlay, .rss-block-overlay');
      still.forEach((o) => {
        const close = o.querySelector('.rss-sum-close, .rss-block-cancel');
        if (close) close.click(); else o.remove();
      });
      return true;
    }
    return false;
  };

  start();
})();
