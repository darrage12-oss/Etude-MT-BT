/* ════════════════════════════════════════════════════════════════════════
   ÉTUDES LIGNES MT-BT · MODULE MULTI-UTILISATEURS / OFFLINE-FIRST
   - Écran de connexion & rôles (Utilisateur / Administrateur)
   - Cloisonnement des affaires par utilisateur
   - Synchronisation Cloud Supabase (REST) + fonctionnement hors-ligne
   - Espace Administration : comptes + configuration Cloud + consolidation
   Les données restent toujours maîtresses dans le LocalStorage (Offline-First) :
   le Cloud n'est qu'un miroir de sauvegarde / partage.
   ════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  const K_USERS = 'srm_users_v1';
  const K_SESSION = 'srm_session_v1';
  const K_CLOUD = 'srm_cloud_cfg_v1';
  const K_CACHE = 'srm_cloud_cache_v1';
  const K_META = 'srm_sync_meta_v1';

  /* ─────────────────────────── utilitaires ─────────────────────────── */
  function h(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function loadJ(key, dflt) {
    try { const raw = localStorage.getItem(key); if (raw) return JSON.parse(raw); } catch (e) {}
    return dflt;
  }
  function saveJ(key, v) {
    try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) {}
  }
  function hashPw(username, pw) {
    const s = String(username || '').toLowerCase() + '::' + String(pw || '') + '::srm-tta-ouezzane';
    let h1 = 5381, h2 = 52711;
    for (let i = 0; i < s.length; i++) {
      const c = s.charCodeAt(i);
      h1 = ((h1 << 5) + h1) ^ c;
      h2 = ((h2 << 5) + h2) ^ (c + i);
    }
    return 'h' + (h1 >>> 0).toString(16) + (h2 >>> 0).toString(16);
  }
  function toastMsg(msg) {
    try { if (typeof toast === 'function') { toast(msg); return; } } catch (e) {}
    try { console.log('[MU]', msg); } catch (e) {}
  }
  function initials(name) {
    const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return 'U';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  /* ─────────────────────────── comptes ─────────────────────────── */
  function ensureUsers() {
    let users = loadJ(K_USERS, null);
    if (!Array.isArray(users) || !users.length) {
      users = [{
        id: 'u_admin',
        username: 'admin',
        pass: hashPw('admin', 'admin123'),
        role: 'admin',
        full: 'Administrateur',
        email: '',
        created: Date.now(),
        updated: Date.now()
      }];
      saveJ(K_USERS, users);
    }
    return users;
  }
  function findUser(username) {
    const un = String(username || '').trim().toLowerCase();
    return ensureUsers().find(u => String(u.username || '').toLowerCase() === un) || null;
  }
  function currentUser() {
    const s = loadJ(K_SESSION, null);
    if (!s || !s.userId) return null;
    return ensureUsers().find(u => u.id === s.userId) || null;
  }
  function currentUserId() { const u = currentUser(); return u ? u.id : null; }
  function currentUserName() {
    const u = currentUser();
    return u ? (u.full || u.username) : 'A. DARRAGE';
  }
  function isAdmin() { const u = currentUser(); return !!u && u.role === 'admin'; }

  /* ─────────────────── cloisonnement des affaires ─────────────────── */
  function filterPlist(list) {
    const arr = Array.isArray(list) ? list : [];
    const u = currentUser();
    if (!u || u.role === 'admin') return arr.slice();
    return arr.filter(x => (x.owner || 'admin') === u.id);
  }

  /* ─────────────────── chrome : nom, badge, boutons ─────────────────── */
  function topUserHtml() {
    const u = currentUser();
    const name = currentUserName();
    const pi = pillInfo();
    return `
      <div class="mu-sync-pill ${pi.cls}" id="syncPill" title="${h(pi.title)}">${pi.html}</div>
      <button class="btn ok sm" id="btnSyncNow" title="Synchroniser immédiatement les données vers le Cloud">🔄 Synchroniser maintenant</button>
      ${u && u.role === 'admin' ? '<button class="btn sm mu-admin-btn" id="btnAdminPanel" title="Administration des comptes & consolidation des affaires">🛠️ Administration &amp; Consolidation</button>' : ''}
      <div class="top-user" title="Utilisateur connecté"><span class="top-avatar">${h(initials(name))}</span><span id="topUserName">${h(name)}</span></div>
      <button class="btn sm" id="btnLogout" title="Se déconnecter de la session">⎋ Déconnexion</button>
    `;
  }
  function applyChrome() {
    const name = currentUserName();
    const el = document.getElementById('sidePrepName');
    if (el) el.textContent = name;
    const tn = document.getElementById('topUserName');
    if (tn) tn.textContent = name;
    const av = document.querySelector('.top-user .top-avatar');
    if (av) av.textContent = initials(name);
    refreshPill();
  }

  /* ─────────────────────────── session ─────────────────────────── */
  function login(username, password) {
    const u = findUser(username);
    if (!u || u.pass !== hashPw(username, password)) return false;
    saveJ(K_SESSION, { userId: u.id, ts: Date.now() });
    hideLogin();
    applyChrome();
    try { mode = 'affaires'; } catch (e) {}
    try { if (typeof render === 'function') render(); } catch (e) {}
    syncNow(false);
    return true;
  }
  function logout() {
    saveJ(K_SESSION, null);
    showLogin();
    toastMsg('👋 Vous êtes déconnecté(e).');
  }

  /* ─────────────────────────── écran de connexion ─────────────────────────── */
  function hideLogin() {
    const el = document.getElementById('muLogin');
    if (el && el.parentNode) el.parentNode.removeChild(el);
  }
  function showLogin() {
    hideLogin();
    const div = document.createElement('div');
    div.id = 'muLogin';
    div.className = 'mu-login';
    div.innerHTML = `
      <div class="mu-login-card">
        <div class="mu-login-brand"><span class="mu-login-ic">⚡</span> ÉTUDES LIGNES MT-BT</div>
        <div class="mu-login-sub">SRM Tanger-Tétouan-Al Hoceima · Direction Provinciale d'Ouezzane</div>
        <div id="muLoginForm">
          <h2 class="mu-login-title">Connexion</h2>
          <label class="mu-lbl">Nom d'utilisateur</label>
          <input id="muUser" class="mu-inp" type="text" autocomplete="username" placeholder="Nom d'utilisateur">
          <label class="mu-lbl">Mot de passe</label>
          <input id="muPass" class="mu-inp" type="password" autocomplete="current-password" placeholder="Mot de passe">
          <div id="muLoginErr" class="mu-login-err"></div>
          <button id="muLoginBtn" class="mu-login-btn">Se connecter</button>
          <button type="button" id="muForgotLink" class="mu-link">🔑 Mot de passe oublié ? Récupérer via le Gmail</button>
          <div class="mu-login-hint">Compte <b>Administrateur</b> par défaut : <b>admin / admin123</b> — à modifier depuis « Administration & Consolidation ».</div>
          <div class="mu-login-hint" style="opacity:.75">Fonctionne hors-ligne : vos données sont d'abord enregistrées sur ce PC (LocalStorage), puis synchronisées vers Supabase dès qu'Internet est disponible.</div>
        </div>
        <div id="muRecover" style="display:none">
          <h2 class="mu-login-title">🔑 Récupération du mot de passe</h2>
          <div class="mu-login-hint" style="margin:0 0 6px">Saisissez votre nom d'utilisateur et le <b>Gmail</b> enregistré par l'Administrateur.</div>
          <label class="mu-lbl">Nom d'utilisateur</label>
          <input id="muRecUser" class="mu-inp" type="text" placeholder="Nom d'utilisateur">
          <label class="mu-lbl">Gmail enregistré (e-mail)</label>
          <input id="muRecMail" class="mu-inp" type="email" placeholder="ex. nom@gmail.com">
          <div id="muRecErr" class="mu-login-err"></div>
          <button id="muRecVerify" class="mu-login-btn">Vérifier le Gmail</button>
          <div id="muRecNew" style="display:none">
            <label class="mu-lbl">Nouveau mot de passe</label>
            <input id="muRecPass1" class="mu-inp" type="password" placeholder="nouveau mot de passe (4 car. min.)">
            <label class="mu-lbl">Confirmer le nouveau mot de passe</label>
            <input id="muRecPass2" class="mu-inp" type="password" placeholder="confirmer le mot de passe">
            <button id="muRecSave" class="mu-login-btn">🔑 Réinitialiser le mot de passe</button>
          </div>
          <button type="button" id="muRecBack" class="mu-link">← Retour à la connexion</button>
        </div>
      </div>`;
    document.body.appendChild(div);
    const setErr = (el, txt, ok) => {
      el.textContent = txt;
      el.style.color = ok ? '#0d7a5b' : '#b91c1c';
    };
    const submit = () => {
      const un = div.querySelector('#muUser').value;
      const pw = div.querySelector('#muPass').value;
      const err = div.querySelector('#muLoginErr');
      if (!un.trim() || !pw) { setErr(err, '⚠️ Veuillez saisir le nom d\'utilisateur et le mot de passe.'); return; }
      if (!login(un, pw)) { setErr(err, '⛔ Identifiants incorrects.'); return; }
    };
    div.querySelector('#muLoginBtn').onclick = submit;
    let recUser = null;
    const recErr = div.querySelector('#muRecErr');
    div.querySelector('#muForgotLink').onclick = () => {
      div.querySelector('#muLoginForm').style.display = 'none';
      div.querySelector('#muRecover').style.display = '';
      recUser = null;
      setErr(recErr, '', true);
      div.querySelector('#muRecNew').style.display = 'none';
      setTimeout(() => { const u = div.querySelector('#muRecUser'); if (u) u.focus(); }, 40);
    };
    div.querySelector('#muRecBack').onclick = () => {
      div.querySelector('#muRecover').style.display = 'none';
      div.querySelector('#muLoginForm').style.display = '';
    };
    const verifyRec = () => {
      const un = (div.querySelector('#muRecUser').value || '').trim();
      const mail = (div.querySelector('#muRecMail').value || '').trim().toLowerCase();
      const u = findUser(un);
      if (!u) { setErr(recErr, '⛔ Aucun compte avec ce nom d\'utilisateur.'); return; }
      if (!u.email) { setErr(recErr, '⛔ Aucun Gmail enregistré pour ce compte — contactez l\'Administrateur.'); return; }
      if (String(u.email).trim().toLowerCase() !== mail) { setErr(recErr, '⛔ Le Gmail ne correspond pas à ce compte.'); return; }
      recUser = u;
      setErr(recErr, '✅ Gmail vérifié — définissez votre nouveau mot de passe.', true);
      div.querySelector('#muRecNew').style.display = '';
      setTimeout(() => { const p = div.querySelector('#muRecPass1'); if (p) p.focus(); }, 40);
    };
    div.querySelector('#muRecVerify').onclick = verifyRec;
    const saveRec = () => {
      const p1 = div.querySelector('#muRecPass1').value || '';
      const p2 = div.querySelector('#muRecPass2').value || '';
      if (!recUser) { setErr(recErr, '⛔ Veuillez d\'abord vérifier votre Gmail.'); return; }
      if (p1.length < 4) { setErr(recErr, '⚠️ Nouveau mot de passe : 4 caractères minimum.'); return; }
      if (p1 !== p2) { setErr(recErr, '⛔ Les deux mots de passe ne correspondent pas.'); return; }
      const users = ensureUsers();
      const u = users.find(x => x.id === recUser.id);
      if (u) {
        u.pass = hashPw(u.username, p1);
        u.updated = Date.now();
        saveJ(K_USERS, users);
        markDirty();
      }
      hideLogin();
      showLogin();
      const e2 = document.querySelector('#muLoginErr');
      if (e2) setErr(e2, '✅ Mot de passe réinitialisé — connectez-vous avec le nouveau mot de passe.', true);
    };
    div.querySelector('#muRecSave').onclick = saveRec;
    div.querySelector('#muUser').addEventListener('keydown', e => { if (e.key === 'Enter') submit(); });
    div.querySelector('#muPass').addEventListener('keydown', e => { if (e.key === 'Enter') submit(); });
    div.querySelector('#muRecUser').addEventListener('keydown', e => { if (e.key === 'Enter') verifyRec(); });
    div.querySelector('#muRecMail').addEventListener('keydown', e => { if (e.key === 'Enter') verifyRec(); });
    div.querySelector('#muRecPass1').addEventListener('keydown', e => { if (e.key === 'Enter') saveRec(); });
    div.querySelector('#muRecPass2').addEventListener('keydown', e => { if (e.key === 'Enter') saveRec(); });
    setTimeout(() => { const u = div.querySelector('#muUser'); if (u) u.focus(); }, 60);
  }

  /* ─────────────────── synchronisation Cloud (Supabase REST) ─────────────────── */
  let syncState = 'local';   // 'local' | 'syncing' | 'synced'
  let lastSyncTs = 0;
  let dirty = false;
  let syncTimer = null;

  function cloudCfg() { return loadJ(K_CLOUD, { url: '', key: '' }); }
  function setCloudCfg(cfg) { saveJ(K_CLOUD, cfg || { url: '', key: '' }); refreshPill(); }

  function pillInfo() {
    const cfg = cloudCfg();
    if (syncState === 'syncing') return { cls: 'mu-syncing', html: '🔄 Synchronisation en cours...', title: 'Synchronisation Cloud en cours' };
    if (!navigator.onLine) return { cls: 'mu-off', html: '🔴 Hors-ligne (sauvegarde locale)', title: 'Aucune connexion Internet : données enregistrées localement' };
    if (!cfg.url || !cfg.key) return { cls: 'mu-local', html: '💾 Local (Cloud non configuré)', title: 'Configurez Supabase dans Administration & Consolidation' };
    if (syncState === 'synced' && lastSyncTs) return { cls: 'mu-on', html: '🟢 En ligne - Synchronisé', title: 'Dernière synchronisation : ' + new Date(lastSyncTs).toLocaleString('fr-FR') };
    return { cls: 'mu-warn', html: '🟠 En ligne — non synchronisé', title: 'Connectivité OK, synchronisation en attente' };
  }
  function refreshPill() {
    const el = document.getElementById('syncPill');
    if (!el) return;
    const pi = pillInfo();
    el.className = 'mu-sync-pill ' + pi.cls;
    el.innerHTML = pi.html;
    el.title = pi.title;
  }

  async function rest(cfg, method, table, body, qs) {
    const url = String(cfg.url || '').replace(/\/+$/, '') + '/rest/v1/' + table + (qs || '');
    const headers = {
      'apikey': cfg.key,
      'Authorization': 'Bearer ' + cfg.key,
      'Content-Type': 'application/json'
    };
    if (method !== 'GET') headers['Prefer'] = 'resolution=merge-duplicates,return=minimal';
    const res = await fetch(url, { method, headers, body: body ? JSON.stringify(body) : undefined });
    if (!res.ok) {
      let txt = '';
      try { txt = (await res.text()).slice(0, 140); } catch (e) {}
      throw new Error('HTTP ' + res.status + ' — ' + txt);
    }
    if (res.status === 204) return null;
    try { return await res.json(); } catch (e) { return null; }
  }

  function ownerName(ownerId) {
    const u = ensureUsers().find(x => x.id === ownerId);
    return u ? (u.full || u.username) : String(ownerId || '');
  }

  async function pushAll(cfg) {
    const users = ensureUsers().map(u => ({
      id: u.id,
      username: u.username,
      pass_hash: u.pass || '',
      role: u.role === 'admin' ? 'admin' : 'user',
      full_name: u.full || '',
      email: u.email || '',
      updated_at: new Date(u.updated || u.created || Date.now()).toISOString(),
      deleted: false
    }));
    await rest(cfg, 'POST', 'app_users', users);
    const rows = (Array.isArray(plist) ? plist : []).map(x => {
      const d = x.data || {};
      return {
        id: x.id,
        owner_id: x.owner || 'admin',
        owner_name: ownerName(x.owner),
        name: x.name || '',
        statut: (d.info && d.info.statut) || 'En étude',
        payload: d,
        updated_at: new Date(x.upd || Date.now()).toISOString(),
        deleted: false
      };
    });
    if (rows.length) await rest(cfg, 'POST', 'app_affaires', rows);
  }

  async function pullAll(cfg) {
    const meta = loadJ(K_META, {});
    const since = meta.lastPull || '1970-01-01T00:00:00Z';
    const qSince = '?select=*&updated_at=gt.' + encodeURIComponent(since);
    // comptes distants → fusion locale (connexion possible depuis un autre PC)
    const remoteUsers = await rest(cfg, 'GET', 'app_users', null, qSince);
    if (Array.isArray(remoteUsers) && remoteUsers.length) {
      let users = ensureUsers();
      remoteUsers.forEach(ru => {
        if (!ru || !ru.id) return;
        const ts = Date.parse(ru.updated_at) || 0;
        const ex = users.find(u => u.id === ru.id);
        if (ru.deleted) { users = users.filter(u => u.id !== ru.id); return; }
        if (!ex) {
          users.push({ id: ru.id, username: ru.username || ru.id, pass: ru.pass_hash || '', role: ru.role === 'admin' ? 'admin' : 'user', full: ru.full_name || '', email: ru.email || '', created: ts || Date.now(), updated: ts || Date.now() });
        } else if (ts >= (ex.updated || ex.created || 0)) {
          if (ru.username) ex.username = ru.username;
          if (ru.pass_hash) ex.pass = ru.pass_hash;
          ex.role = ru.role === 'admin' ? 'admin' : 'user';
          ex.full = ru.full_name || ex.full;
          if (ru.email !== undefined) ex.email = ru.email || ex.email;
          ex.updated = ts || Date.now();
        }
      });
      saveJ(K_USERS, users);
    }
    // affaires distantes → cache (consolidation admin) + fusion des siennes
    const remote = await rest(cfg, 'GET', 'app_affaires', null, qSince);
    const cache = loadJ(K_CACHE, { rows: {} }) || { rows: {} };
    if (!cache.rows) cache.rows = {};
    (Array.isArray(remote) ? remote : []).forEach(r => { if (r && r.id) cache.rows[r.id] = r; });
    saveJ(K_CACHE, cache);
    const me = currentUserId();
    let changed = false;
    (Array.isArray(remote) ? remote : []).forEach(r => {
      if (!r || !r.id) return;
      const idx = plist.findIndex(x => x.id === r.id);
      const own = me && r.owner_id === me;
      if (r.deleted) {
        if (idx >= 0 && (own || isAdmin())) { plist.splice(idx, 1); changed = true; }
        return;
      }
      if (!own && !isAdmin()) return;
      const localTs = idx >= 0 ? (plist[idx].upd || 0) : -1;
      const remoteTs = Date.parse(r.updated_at) || 0;
      if (remoteTs > localTs && r.payload) {
        const item = { id: r.id, name: r.name || r.payload.name || '', upd: remoteTs, owner: r.owner_id || 'admin', data: r.payload };
        if (idx >= 0) plist[idx] = item; else plist.push(item);
        changed = true;
      }
    });
    if (changed) {
      try { if (typeof sortPlistByOrder === 'function') sortPlistByOrder(); } catch (e) {}
      try { if (typeof saveStorage === 'function') saveStorage(); } catch (e) {}
      try { if (typeof render === 'function') render(); } catch (e) {}
    }
  }

  async function syncNow(manual) {
    const cfg = cloudCfg();
    if (!cfg.url || !cfg.key) {
      refreshPill();
      if (manual) toastMsg('⚙️ Configurez d\'abord l\'URL et la clé (Anon Key) Supabase dans « Administration & Consolidation ».');
      return false;
    }
    if (!navigator.onLine) {
      refreshPill();
      if (manual) toastMsg('🔴 Hors-ligne : vos données restent sauvegardées localement.');
      return false;
    }
    syncState = 'syncing';
    refreshPill();
    try {
      await pushAll(cfg);
      await pullAll(cfg);
      lastSyncTs = Date.now();
      dirty = false;
      saveJ(K_META, { lastPull: new Date(lastSyncTs - 120000).toISOString(), lastSync: lastSyncTs });
      syncState = 'synced';
      refreshPill();
      if (manual) toastMsg('✅ Synchronisation Cloud terminée.');
      return true;
    } catch (e) {
      syncState = 'local';
      refreshPill();
      if (manual) toastMsg('⚠️ Échec de la synchronisation : ' + ((e && e.message) || e));
      return false;
    }
  }

  function markDirty() {
    dirty = true;
    if (syncTimer) clearTimeout(syncTimer);
    syncTimer = setTimeout(() => {
      if (dirty && navigator.onLine && cloudCfg().url) syncNow(false);
    }, 8000);
    refreshPill();
  }

  /* ─────────────────── statistiques d'affaire (consolidation) ─────────────────── */
  function affaireStats(d) {
    const out = { ht: 0, ttc: 0, supports: 0, poteaux: 0, pylones: 0, massif: 0, poidsT: 0, menuKg: 0 };
    try {
      const ev0 = (typeof computeEvalForAffaire === 'function') ? computeEvalForAffaire(d) : null;
      if (ev0) {
        out.ttc = num2(ev0.globalTtc != null ? ev0.globalTtc : ev0.worksTtc);
        out.ht = ev0.ht != null ? num2(ev0.ht) : num2(out.ttc / (1 + num2((d && d.tva != null ? d.tva : 20)) / 100));
      }
    } catch (e) {}
    try { if (typeof countTotalPiqSupports === 'function') out.supports = countTotalPiqSupports(d) || 0; } catch (e) {}
    try {
      const ev = (typeof ensureEvalState === 'function') ? ensureEvalState(d) : (d && d.evalTrx);
      if (ev && typeof evalBetonCompute === 'function') {
        const b = evalBetonCompute(ev, (typeof getSheetDb === 'function' ? getSheetDb('piq') : null));
        out.massif = b.massif; out.poidsT = b.pylone; out.menuKg = b.menuiserie;
      }
      if (ev && Array.isArray(ev.carnets)) {
        ev.carnets.forEach(c => {
          Object.values(c.tabs || {}).forEach(tb => {
            ((tb && tb.rows) || []).forEach(r => {
              const fam = String(r.family || '');
              const sup = String((r.slots && r.slots.sup1 && r.slots.sup1.key) || '');
              if (fam === 'PYL' || sup.indexOf('PYL:') === 0) out.pylones++;
              else if (fam === 'BA' || fam === 'BOIS' || /^0[24]-02-/.test(sup.replace('CODE:', ''))) out.poteaux++;
            });
          });
        });
      }
    } catch (e) {}
    return out;
  }
  function num2(x) { const n = Number(x); return isFinite(n) ? n : 0; }
  function r2n(x) { return Math.round(num2(x) * 100) / 100; }

  function consolidationRows() {
    const cache = (loadJ(K_CACHE, { rows: {} }) || {}).rows || {};
    const byId = {};
    (Array.isArray(plist) ? plist : []).forEach(x => {
      if (!x || !x.id) return;
      byId[x.id] = { id: x.id, owner: x.owner || 'admin', name: x.name, upd: x.upd || 0, data: x.data || {}, src: 'local' };
    });
    Object.values(cache).forEach(r => {
      if (!r || !r.id || r.deleted) return;
      const ts = Date.parse(r.updated_at) || 0;
      const cur = byId[r.id];
      if (!cur || ts > cur.upd) byId[r.id] = { id: r.id, owner: r.owner_id || 'admin', name: r.name, upd: ts, data: r.payload || {}, src: 'cloud' };
    });
    return Object.values(byId).map(x => {
      const info = x.data.info || {};
      return {
        id: x.id,
        owner: x.owner,
        ownerName: ownerName(x.owner),
        num: info.num || info.refAffaire || '',
        objet: info.objet || x.name || '',
        statut: info.statut || 'En étude',
        upd: x.upd,
        src: x.src,
        st: affaireStats(x.data)
      };
    });
  }

  function exportConsolidation(rows) {
    const head = ['N° Demande', 'Ouvrage', 'Utilisateur', 'Statut', 'Date MAJ', 'Source', 'HT (DH)', 'TTC (DH)', 'Supports', 'Poteaux', 'Pylônes', 'Massif (m³)', 'Poids métallique (T)', 'M.M.G. (Kg)'];
    const aoa = [head];
    rows.forEach(r => {
      aoa.push([
        r.num, r.objet, r.ownerName, r.statut,
        r.upd ? new Date(r.upd).toLocaleDateString('fr-FR') : '',
        r.src === 'cloud' ? 'Cloud' : 'Local',
        r2n(r.st.ht), r2n(r.st.ttc), r.st.supports, r.st.poteaux, r.st.pylones,
        r2n(r.st.massif), r2n(r.st.poidsT), r2n(r.st.menuKg)
      ]);
    });
    const tot = rows.reduce((a, r) => {
      a.ht += r.st.ht; a.ttc += r.st.ttc; a.sup += r.st.supports; a.pot += r.st.poteaux;
      a.pyl += r.st.pylones; a.mas += r.st.massif; a.poi += r.st.poidsT; a.men += r.st.menuKg;
      return a;
    }, { ht: 0, ttc: 0, sup: 0, pot: 0, pyl: 0, mas: 0, poi: 0, men: 0 });
    aoa.push(['TOTAL', rows.length + ' affaire(s)', '', '', '', '', r2n(tot.ht), r2n(tot.ttc), tot.sup, tot.pot, tot.pyl, r2n(tot.mas), r2n(tot.poi), r2n(tot.men)]);
    const stamp = new Date().toISOString().slice(0, 10);
    try {
      if (typeof XLSX !== 'undefined') {
        const ws = XLSX.utils.aoa_to_sheet(aoa);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Consolidation');
        XLSX.writeFile(wb, 'Consolidation_' + stamp + '.xlsx');
        toastMsg('📥 Consolidation exportée (Excel).');
        return;
      }
    } catch (e) {}
    try {
      const csv = '\uFEFF' + aoa.map(l => l.map(c => '"' + String(c == null ? '' : c).replace(/"/g, '""') + '"').join(';')).join('\r\n');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
      a.download = 'Consolidation_' + stamp + '.csv';
      a.click();
      toastMsg('📥 Consolidation exportée (CSV).');
    } catch (e) {
      toastMsg('⚠️ Export impossible : ' + e.message);
    }
  }

  /* ═══════════════════ PANNEAU ADMINISTRATION & CONSOLIDATION ═══════════════════ */
  const SQL_SCRIPT = [
    '-- ═══════════════════════════════════════════════════════════════',
    '-- ÉTUDES LIGNES MT-BT · Script SQL Supabase (à exécuter UNE FOIS',
    '-- dans l\'éditeur SQL de votre projet Supabase)',
    '-- ═══════════════════════════════════════════════════════════════',
    '',
    'create table if not exists public.app_users (',
    '  id text primary key,',
    '  username text unique not null,',
    '  pass_hash text not null default \'\',',
    '  role text not null default \'user\',',
    '  full_name text not null default \'\',',
    '  email text not null default \'\',',
    '  updated_at timestamptz not null default now(),',
    '  deleted boolean not null default false',
    ');',
    '',
    'create table if not exists public.app_affaires (',
    '  id text primary key,',
    '  owner_id text not null default \'\',',
    '  owner_name text not null default \'\',',
    '  name text not null default \'\',',
    '  statut text not null default \'En étude\',',
    '  payload jsonb,',
    '  updated_at timestamptz not null default now(),',
    '  deleted boolean not null default false',
    ');',
    '',
    '-- colonne email (récupération du mot de passe) — idempotent',
    'alter table public.app_users add column if not exists email text not null default \'\';',

    'create index if not exists app_affaires_owner_idx on public.app_affaires (owner_id);',
    'create index if not exists app_affaires_updated_idx on public.app_affaires (updated_at);',
    '',
    'alter table public.app_users enable row level security;',
    'alter table public.app_affaires enable row level security;',
    '',
    'drop policy if exists "app_users_anon" on public.app_users;',
    'create policy "app_users_anon" on public.app_users',
    '  for all to anon using (true) with check (true);',
    '',
    'drop policy if exists "app_affaires_anon" on public.app_affaires;',
    'create policy "app_affaires_anon" on public.app_affaires',
    '  for all to anon using (true) with check (true);'
  ].join('\n');

  let admEdit = null; // { uid, mode: 'name'|'pass'|'role' }
  let admFilter = { user: '', statut: '', from: '', to: '' };

  window.paneAdmin = function (el) {
    if (!el) return;
    if (!isAdmin()) {
      el.innerHTML = '<div class="adm-wrap"><div class="adm-card"><h3>⛔ Accès réservé</h3><p class="note">L\'espace « Administration & Consolidation » est réservé au compte Administrateur.</p></div></div>';
      return;
    }
    const users = ensureUsers();
    const me = currentUser();
    const cfg = cloudCfg();
    const meta = loadJ(K_META, {});

    // ── lignes de consolidation (filtrées) ──
    let rows = consolidationRows();
    const statutSet = Array.from(new Set(rows.map(r => r.statut))).sort();
    const ownerSet = Array.from(new Set(rows.map(r => r.ownerName))).sort();
    if (admFilter.user) rows = rows.filter(r => r.ownerName === admFilter.user);
    if (admFilter.statut) rows = rows.filter(r => r.statut === admFilter.statut);
    if (admFilter.from) rows = rows.filter(r => r.upd && new Date(r.upd).toISOString().slice(0, 10) >= admFilter.from);
    if (admFilter.to) rows = rows.filter(r => r.upd && new Date(r.upd).toISOString().slice(0, 10) <= admFilter.to);
    rows.sort((a, b) => (b.upd || 0) - (a.upd || 0));
    const tot = rows.reduce((a, r) => {
      a.ht += r.st.ht; a.ttc += r.st.ttc; a.sup += r.st.supports; a.pot += r.st.poteaux;
      a.pyl += r.st.pylones; a.mas += r.st.massif; a.poi += r.st.poidsT; a.men += r.st.menuKg;
      return a;
    }, { ht: 0, ttc: 0, sup: 0, pot: 0, pyl: 0, mas: 0, poi: 0, men: 0 });

    const editRowHtml = (u) => {
      if (!admEdit || admEdit.uid !== u.id) return '';
      if (admEdit.mode === 'name') {
        return `<tr class="adm-edit-row"><td colspan="6">
          <div class="adm-edit-strip">Nouveau nom complet :
            <input id="admEditVal" class="mu-inp" style="width:220px" value="${h(u.full || '')}">
            <button class="btn ok sm" id="admEditSave">💾 Enregistrer</button>
            <button class="btn sm" id="admEditCancel">Annuler</button>
          </div></td></tr>`;
      }
      if (admEdit.mode === 'mail') {
        return `<tr class="adm-edit-row"><td colspan="6">
          <div class="adm-edit-strip">Gmail (récupération du mot de passe) pour <b>${h(u.username)}</b> :
            <input id="admEditVal" class="mu-inp" style="width:230px" type="email" value="${h(u.email || '')}" placeholder="ex. nom@gmail.com">
            <button class="btn ok sm" id="admEditSave">💾 Enregistrer</button>
            <button class="btn sm" id="admEditCancel">Annuler</button>
          </div></td></tr>`;
      }
      if (admEdit.mode === 'pass') {
        return `<tr class="adm-edit-row"><td colspan="6">
          <div class="adm-edit-strip">Nouveau mot de passe pour <b>${h(u.username)}</b> :
            <input id="admEditVal" class="mu-inp" style="width:180px" type="text" placeholder="nouveau mot de passe">
            <button class="btn ok sm" id="admEditSave">🔑 Réinitialiser</button>
            <button class="btn sm" id="admEditCancel">Annuler</button>
          </div></td></tr>`;
      }
      return '';
    };

    el.innerHTML = `
    <div class="adm-wrap">
      <div class="adm-card">
        <h3 class="adm-h">🛠️ Administration &amp; Consolidation</h3>
        <p class="note" style="margin:2px 0 0">Connecté en tant que : <b>${h(me.full || me.username)}</b> (Administrateur) · Session locale permanente jusqu'à déconnexion.</p>
      </div>

      <div class="adm-card">
        <h4 class="adm-h2">👥 Gestion des utilisateurs</h4>
        <div class="adm-newuser">
          <input id="admNewUser" class="mu-inp" placeholder="Nom d'utilisateur" style="width:170px">
          <input id="admNewFull" class="mu-inp" placeholder="Nom complet" style="width:180px">
          <input id="admNewMail" class="mu-inp" placeholder="Gmail (récupération mdp)" style="width:200px">
          <select id="admNewRole" class="mu-inp" style="width:150px">
            <option value="user">Utilisateur (Préparateur)</option>
            <option value="admin">Administrateur</option>
          </select>
          <input id="admNewPass" class="mu-inp" placeholder="Mot de passe" style="width:150px">
          <button class="btn pri sm" id="admCreateUser">➕ Créer le compte</button>
          <span id="admUserMsg" class="adm-msg"></span>
        </div>
        <div class="tw" style="margin-top:8px"><table class="db-table">
          <thead><tr><th>Nom d'utilisateur</th><th>Nom complet</th><th>Gmail (récupération)</th><th style="width:170px">Rôle</th><th style="width:120px">Créé le</th><th style="width:420px">Actions</th></tr></thead>
          <tbody>
            ${users.map(u => `
              <tr>
                <td><b>${h(u.username)}</b>${u.id === me.id ? ' <span class="adm-badge">vous</span>' : ''}</td>
                <td>${h(u.full || '—')}</td>
                <td>${h(u.email || '—')}</td>
                <td>${u.role === 'admin' ? '🛡️ Administrateur' : '👷 Utilisateur'}</td>
                <td>${u.created ? new Date(u.created).toLocaleDateString('fr-FR') : '—'}</td>
                <td>
                  <button class="btn sm" data-act="name" data-uid="${h(u.id)}">✏️ Nom</button>
                  <button class="btn sm" data-act="mail" data-uid="${h(u.id)}">📧 Gmail</button>
                  <button class="btn sm" data-act="role" data-uid="${h(u.id)}" title="Basculer le rôle">🔁 Rôle</button>
                  <button class="btn sm" data-act="pass" data-uid="${h(u.id)}">🔑 Mot de passe</button>
                  ${u.id === me.id ? '' : `<button class="btn sm danger" data-act="del" data-uid="${h(u.id)}">🗑️ Supprimer</button>`}
                </td>
              </tr>
              ${editRowHtml(u)}
            `).join('')}
          </tbody>
        </table></div>
        <div class="adm-newuser" style="margin-top:10px">
          <b style="font-size:12.5px">🔑 Mon mot de passe :</b>
          <input id="admMyOld" class="mu-inp" type="password" placeholder="mot de passe actuel" style="width:170px">
          <input id="admMyNew" class="mu-inp" type="password" placeholder="nouveau mot de passe" style="width:170px">
          <button class="btn sm" id="admChangeMyPass">Changer mon mot de passe</button>
          <span id="admMyMsg" class="adm-msg"></span>
        </div>
      </div>

      <div class="adm-card">
        <h4 class="adm-h2">☁️ Configuration de la synchronisation Cloud (Supabase)</h4>
        <div class="adm-newuser">
          <input id="admCloudUrl" class="mu-inp" style="width:330px" placeholder="URL Supabase (ex. https://xxxx.supabase.co)" value="${h(cfg.url || '')}">
          <input id="admCloudKey" class="mu-inp" style="width:330px" placeholder="Clé API (anon / public)" value="${h(cfg.key || '')}">
          <button class="btn pri sm" id="admCloudSave">💾 Enregistrer la configuration</button>
          <button class="btn sm" id="admCloudTest">🔌 Tester la connexion</button>
          <button class="btn ok sm" id="admCloudSync">🔄 Synchroniser maintenant</button>
          <span id="admCloudMsg" class="adm-msg"></span>
        </div>
        <p class="note" style="margin:6px 2px">Dernière synchronisation : <b>${meta.lastSync ? new Date(meta.lastSync).toLocaleString('fr-FR') : 'jamais'}</b> · Hors-ligne, l'application continue de fonctionner et sauvegarde tout dans le LocalStorage.</p>
        <div style="margin-top:8px">
          <b style="font-size:12.5px">📜 Script SQL à exécuter dans Supabase (SQL Editor) :</b>
          <button class="btn sm" id="admSqlCopy" style="margin-left:8px">📋 Copier le script SQL</button>
          <textarea id="admSql" class="adm-sql" readonly>${h(SQL_SCRIPT)}</textarea>
        </div>
      </div>

      <div class="adm-card">
        <h4 class="adm-h2">📊 Consolidation globale — toutes les affaires (${rows.length})</h4>
        <div class="adm-newuser">
          <select id="admFUser" class="mu-inp" style="width:180px">
            <option value="">Tous les utilisateurs</option>
            ${ownerSet.map(o => `<option value="${h(o)}" ${admFilter.user === o ? 'selected' : ''}>${h(o)}</option>`).join('')}
          </select>
          <select id="admFStatut" class="mu-inp" style="width:150px">
            <option value="">Tous les statuts</option>
            ${statutSet.map(s => `<option value="${h(s)}" ${admFilter.statut === s ? 'selected' : ''}>${h(s)}</option>`).join('')}
          </select>
          <label style="font-size:11.5px;font-weight:700">Du <input id="admFFrom" type="date" class="mu-inp" style="width:145px" value="${h(admFilter.from)}"></label>
          <label style="font-size:11.5px;font-weight:700">au <input id="admFTo" type="date" class="mu-inp" style="width:145px" value="${h(admFilter.to)}"></label>
          <button class="btn sm" id="admFReset">✖️ Réinitialiser les filtres</button>
          <button class="btn pri sm" id="admExport">📥 Exporter la consolidation</button>
        </div>
        <div class="tw" style="margin-top:8px;max-height:52vh"><table class="db-table">
          <thead><tr>
            <th>N° Demande</th><th>Ouvrage</th><th>Utilisateur</th><th style="width:95px">Statut</th>
            <th style="width:85px">MAJ</th><th style="width:100px">HT (DH)</th><th style="width:110px">TTC (DH)</th>
            <th style="width:75px">Supports</th><th style="width:65px">Poteaux</th><th style="width:65px">Pylônes</th>
            <th style="width:85px">Massif m³</th><th style="width:90px">Poids mét. T</th><th style="width:85px">M.M.G. Kg</th>
          </tr></thead>
          <tbody>
            ${rows.map(r => `<tr>
              <td><b>${h(r.num || '—')}</b></td>
              <td>${h(String(r.objet || '').slice(0, 60))}</td>
              <td>${h(r.ownerName)}</td>
              <td>${h(r.statut)}</td>
              <td>${r.upd ? new Date(r.upd).toLocaleDateString('fr-FR') : '—'}</td>
              <td>${r2n(r.st.ht).toLocaleString('fr-FR')}</td>
              <td>${r2n(r.st.ttc).toLocaleString('fr-FR')}</td>
              <td>${r.st.supports}</td>
              <td>${r.st.poteaux}</td>
              <td>${r.st.pylones}</td>
              <td>${r2n(r.st.massif)}</td>
              <td>${r2n(r.st.poidsT)}</td>
              <td>${r2n(r.st.menuKg)}</td>
            </tr>`).join('')}
            <tr class="adm-total-row">
              <td colspan="5"><b>TOTAL (${rows.length} affaire(s))</b></td>
              <td><b>${r2n(tot.ht).toLocaleString('fr-FR')}</b></td>
              <td><b>${r2n(tot.ttc).toLocaleString('fr-FR')}</b></td>
              <td><b>${tot.sup}</b></td><td><b>${tot.pot}</b></td><td><b>${tot.pyl}</b></td>
              <td><b>${r2n(tot.mas)}</b></td><td><b>${r2n(tot.poi)}</b></td><td><b>${r2n(tot.men)}</b></td>
            </tr>
          </tbody>
        </table></div>
        <p class="note" style="margin:6px 2px">La consolidation regroupe les affaires locales de ce PC et les affaires synchronisées dans le Cloud (colonne MAJ = dernière modification). Export Excel/CSV disponible.</p>
      </div>
    </div>`;

    /* ── câblage ── */
    const q = (s) => el.querySelector(s);
    const msg = (id, t, ok) => {
      const e = q(id);
      if (e) { e.textContent = t; e.style.color = ok ? '#0d7a5b' : '#b45309'; }
    };

    // création de compte
    const createUser = () => {
      const un = (q('#admNewUser').value || '').trim();
      const full = (q('#admNewFull').value || '').trim();
      const mail = (q('#admNewMail').value || '').trim();
      const role = q('#admNewRole').value === 'admin' ? 'admin' : 'user';
      const pw = q('#admNewPass').value || '';
      if (!un) { msg('#admUserMsg', '⚠️ Nom d\'utilisateur requis.', false); return; }
      if (String(pw).length < 4) { msg('#admUserMsg', '⚠️ Mot de passe (4 caractères min.).', false); return; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) { msg('#admUserMsg', '⚠️ Gmail requis (ex. nom@gmail.com) — sert à récupérer le mot de passe.', false); return; }
      if (findUser(un)) { msg('#admUserMsg', '⛔ Ce nom d\'utilisateur existe déjà.', false); return; }
      const list = ensureUsers();
      list.push({ id: 'u_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), username: un, pass: hashPw(un, pw), role, full, email: mail, created: Date.now(), updated: Date.now() });
      saveJ(K_USERS, list);
      markDirty();
      toastMsg('✅ Compte « ' + un + ' » créé.');
      window.paneAdmin(el);
    };
    if (q('#admCreateUser')) q('#admCreateUser').onclick = createUser;

    // actions par utilisateur
    el.querySelectorAll('[data-act]').forEach(b => {
      b.onclick = () => {
        const uid = b.dataset.uid;
        const act = b.dataset.act;
        const list = ensureUsers();
        const u = list.find(x => x.id === uid);
        if (!u) return;
        if (act === 'name') { admEdit = { uid, mode: 'name' }; window.paneAdmin(el); return; }
        if (act === 'mail') { admEdit = { uid, mode: 'mail' }; window.paneAdmin(el); return; }
        if (act === 'pass') { admEdit = { uid, mode: 'pass' }; window.paneAdmin(el); return; }
        if (act === 'role') {
          if (u.id === me.id && u.role === 'admin') {
            const nbAdmin = list.filter(x => x.role === 'admin').length;
            if (nbAdmin <= 1) { toastMsg('⛔ Impossible : au moins un administrateur est requis.'); return; }
          }
          u.role = u.role === 'admin' ? 'user' : 'admin';
          u.updated = Date.now();
          saveJ(K_USERS, list);
          markDirty();
          toastMsg('🔁 Rôle de « ' + u.username + ' » : ' + (u.role === 'admin' ? 'Administrateur' : 'Utilisateur'));
          window.paneAdmin(el);
          if (typeof render === 'function') render();
          return;
        }
        if (act === 'del') {
          if (b.dataset.arm) {
            const idx = list.findIndex(x => x.id === uid);
            if (idx >= 0) list.splice(idx, 1);
            saveJ(K_USERS, list);
            markDirty();
            toastMsg('🗑️ Compte supprimé.');
            window.paneAdmin(el);
            return;
          }
          b.dataset.arm = '1';
          b.textContent = 'Confirmer ?';
          setTimeout(() => { b.dataset.arm = ''; b.textContent = '🗑️ Supprimer'; }, 3000);
        }
      };
    });
    if (q('#admEditSave')) {
      q('#admEditSave').onclick = () => {
        const list = ensureUsers();
        const u = list.find(x => x.id === admEdit.uid);
        const val = (q('#admEditVal').value || '').trim();
        if (u && val) {
          if (admEdit.mode === 'name') { u.full = val; u.updated = Date.now(); toastMsg('✅ Nom modifié.'); }
          else if (admEdit.mode === 'mail') {
            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) { toastMsg('⚠️ Gmail invalide (ex. nom@gmail.com).'); return; }
            u.email = val; u.updated = Date.now(); toastMsg('✅ Gmail enregistré pour la récupération du mot de passe.');
          }
          else if (admEdit.mode === 'pass') { u.pass = hashPw(u.username, val); u.updated = Date.now(); toastMsg('🔑 Mot de passe réinitialisé.'); }
          saveJ(K_USERS, list);
          markDirty();
        }
        admEdit = null;
        window.paneAdmin(el);
      };
    }
    if (q('#admEditCancel')) q('#admEditCancel').onclick = () => { admEdit = null; window.paneAdmin(el); };

    // mon mot de passe
    if (q('#admChangeMyPass')) {
      q('#admChangeMyPass').onclick = () => {
        const oldP = q('#admMyOld').value || '';
        const newP = q('#admMyNew').value || '';
        if (me.pass !== hashPw(me.username, oldP)) { msg('#admMyMsg', '⛔ Mot de passe actuel incorrect.', false); return; }
        if (String(newP).length < 4) { msg('#admMyMsg', '⚠️ Nouveau mot de passe (4 caractères min.).', false); return; }
        const list = ensureUsers();
        const u = list.find(x => x.id === me.id);
        u.pass = hashPw(u.username, newP);
        u.updated = Date.now();
        saveJ(K_USERS, list);
        markDirty();
        msg('#admMyMsg', '✅ Mot de passe changé.', true);
        q('#admMyOld').value = ''; q('#admMyNew').value = '';
      };
    }

    // cloud
    if (q('#admCloudSave')) {
      q('#admCloudSave').onclick = () => {
        setCloudCfg({ url: (q('#admCloudUrl').value || '').trim(), key: (q('#admCloudKey').value || '').trim() });
        msg('#admCloudMsg', '✅ Configuration Cloud enregistrée.', true);
        toastMsg('☁️ Configuration Supabase enregistrée.');
      };
    }
    if (q('#admCloudTest')) {
      q('#admCloudTest').onclick = async () => {
        const cfg2 = { url: (q('#admCloudUrl').value || '').trim(), key: (q('#admCloudKey').value || '').trim() };
        if (!cfg2.url || !cfg2.key) { msg('#admCloudMsg', '⚠️ Saisissez l\'URL et la clé.', false); return; }
        msg('#admCloudMsg', '🔄 Test en cours...', true);
        try {
          await rest(cfg2, 'GET', 'app_affaires', null, '?select=id&limit=1');
          msg('#admCloudMsg', '✅ Connexion Supabase réussie.', true);
        } catch (e) {
          msg('#admCloudMsg', '⛔ Échec : ' + ((e && e.message) || e) + ' — vérifiez l\'URL, la clé et le script SQL.', false);
        }
      };
    }
    if (q('#admCloudSync')) {
      q('#admCloudSync').onclick = async () => {
        setCloudCfg({ url: (q('#admCloudUrl').value || '').trim(), key: (q('#admCloudKey').value || '').trim() });
        await syncNow(true);
        window.paneAdmin(el);
      };
    }
    if (q('#admSqlCopy')) {
      q('#admSqlCopy').onclick = async () => {
        const ta = q('#admSql');
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) await navigator.clipboard.writeText(SQL_SCRIPT);
          else { ta.select(); document.execCommand('copy'); }
          toastMsg('📋 Script SQL copié.');
        } catch (e) {
          ta.select();
          toastMsg('📋 Script sélectionné — copiez-le avec Ctrl+C.');
        }
      };
    }

    // filtres consolidation
    const updFilter = () => {
      admFilter.user = q('#admFUser').value;
      admFilter.statut = q('#admFStatut').value;
      admFilter.from = q('#admFFrom').value;
      admFilter.to = q('#admFTo').value;
      window.paneAdmin(el);
    };
    if (q('#admFUser')) q('#admFUser').onchange = updFilter;
    if (q('#admFStatut')) q('#admFStatut').onchange = updFilter;
    if (q('#admFFrom')) q('#admFFrom').onchange = updFilter;
    if (q('#admFTo')) q('#admFTo').onchange = updFilter;
    if (q('#admFReset')) {
      q('#admFReset').onclick = () => {
        admFilter = { user: '', statut: '', from: '', to: '' };
        window.paneAdmin(el);
      };
    }
    if (q('#admExport')) {
      q('#admExport').onclick = () => exportConsolidation(rows);
    }
  };

  /* ─────────────────────────── initialisation ─────────────────────────── */
  function wireGlobalEvents() {
    document.addEventListener('click', (e) => {
      let t = null;
      try { t = e.target.closest ? e.target.closest('#btnLogout') : null; } catch (err) {}
      if (t) { logout(); return; }
      try { t = e.target.closest ? e.target.closest('#btnSyncNow') : null; } catch (err) {}
      if (t) { syncNow(true); return; }
      try { t = e.target.closest ? e.target.closest('#btnAdminPanel') : null; } catch (err) {}
      if (t) {
        if (isAdmin()) {
          try { tab = 'admin'; } catch (err) {}
          try { if (typeof render === 'function') render(); } catch (err) {}
        }
        return;
      }
    });
    window.addEventListener('online', () => {
      refreshPill();
      if (cloudCfg().url) syncNow(false);
    });
    window.addEventListener('offline', () => { refreshPill(); });
    // contrôle périodique : synchronisation dès qu'une modification est en attente
    setInterval(() => {
      if (dirty && navigator.onLine && cloudCfg().url && syncState !== 'syncing') syncNow(false);
      refreshPill();
    }, 45000);
  }

  function initAfterLoad() {
    ensureUsers();
    // Migration : les affaires créées sans propriétaire reviennent à l'Administrateur
    let changed = false;
    if (Array.isArray(plist)) {
      plist.forEach(x => {
        if (!x.owner) { x.owner = 'admin'; changed = true; }
      });
    }
    if (changed) { try { if (typeof saveStorage === 'function') saveStorage(); } catch (e) {} }
    wireGlobalEvents();
    const u = currentUser();
    if (u) {
      hideLogin();
      applyChrome();
    } else {
      showLogin();
    }
    refreshPill();
  }

  /* ─────────────────────────── exports internes ─────────────────────────── */
  window.MU = {
    initAfterLoad,
    currentUser,
    currentUserId,
    currentUserName,
    isAdmin,
    filterPlist,
    topUserHtml,
    applyChrome,
    showLogin,
    hideLogin,
    login,
    logout,
    markDirty,
    syncNow,
    refreshPill,
    consolidationRows,
    affaireStats
  };
  window.muTopUserHtml = topUserHtml;
})();
