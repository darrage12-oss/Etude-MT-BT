/* ════════════════════════════════════════════════════════════════════════
   ÉTUDES LIGNES MT-BT · MODULE PV (Procès-Verbaux)
   - PV DE PIQUETAGE  ·  PV DE RECOLEMENT
   - Ajouter / Modifier / Aperçu / Imprimer (avec Logo SRM) / Supprimer
   Chaque PV est rattaché à l'affaire courante (P.pv) et sauvegardé dans le
   LocalStorage avec le reste du dossier (Offline-First, synchro Cloud incluse).
   ════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  const LOGO = 'assets/img/logo-srm.jpg';

  /* ─────────────────────────── utilitaires ─────────────────────────── */
  function h(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
  function todayISO() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function frDate(iso) {
    if (!iso) return '';
    const p = String(iso).slice(0, 10).split('-');
    return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : String(iso);
  }
  function pvErr(msg) {
    try { if (typeof toast === 'function') { toast(msg); return; } } catch (e) {}
    try { console.log('[PV]', msg); } catch (e) {}
  }

  /* ─────────────────────────── données ─────────────────────────── */
  function pvStore() {
    if (!window.P) return null;
    if (!P.pv || typeof P.pv !== 'object') P.pv = {};
    if (!Array.isArray(P.pv.piquetage)) P.pv.piquetage = [];
    if (!Array.isArray(P.pv.recolement)) P.pv.recolement = [];
    return P.pv;
  }
  function savePv() {
    try { if (typeof touch === 'function') touch(); else if (typeof saveStorage === 'function') saveStorage(); } catch (e) {}
  }

  const DEF_PIQ = () => ({
    rep1: "Commune Territoriale d'Ouezzane, Sté BERRAHO Abdelmalki (Client) et Société BEKKI NOUR-EDDINE.",
    monsieur: 'DARRAGE Ayoub',
    qualite: 'SRM-TTA Direction provincial de Ouazzane.',
    date_op: todayISO(),
    objet: "Contradictoirement et d'un commun accord à l'examen du tracé et à Déviation du réseau électrique Basse Tension (BT) situé sur l'artère principale de la ville d'Ouezzane (à proximité de la Commune), relevant de la Commune Territoriale Ouezzane, Province de Ouezzane.",
    obs: "Au cours de cette opération, aucune remarque défavorable n'a été soulevée par la commission et par conséquent SRM-TTA est autorisé à implanter les supports et faire passer les câbles pour alimenter en énergie électrique le Projet sus-cité.",
    sig1: 'SRM-TTA',
    sig2: 'Commune',
    sig3: 'Sté BERRAHO Abdelmalki Client',
    sig4: 'SOCIETE BEKKI NOUR-EDDINE.',
    fait_ville: 'Ouezzane',
    fait_date: todayISO(),
    plan: ''
  });
  const DEF_REC = () => ({
    ville: 'Ouezzane',
    date_pv: todayISO(),
    demande: (window.P && P.info && (P.info.num || P.info.refAffaire)) || '',
    objet: (window.P && P.info && P.info.objet) || '',
    m1: '', m2: '', m3: 'DARRAGE Ayoub', m4: '',
    q1: 'Représentant de la Commune',
    q2: 'Représentant du conseil provincial Ouazzane',
    q3: 'Représentant SRM-TTA/Dp Ouazzane',
    q4: 'Représentant Entreprise HS INFRA',
    entreprise: 'HS INFRA',
    date_decl: '',
    date_sortie: todayISO(),
    constat: 'les travaux sont réalisés conformément aux plans de piquetage approuvés par SRM-TTA'
  });

  /* ─────────────────────────── feuilles A4 (rendu) ─────────────────────────── */
  function sheetLogo() {
    return `<img class="pv-logo" src="${LOGO}" alt="Logo SRM-TTA">`;
  }
  function sheetPiq(f) {
    return `
    <div class="pv-sheet">
      ${sheetLogo()}
      <h1 class="pv-title">PV de piquetage</h1>
      <p class="pv-p"><u><b>Représentants</b></u> : <b>${h(f.rep1)}</b></p>
      <p class="pv-p pv-right"><u><b>d'une part,</b></u></p>
      <p class="pv-p"><u><b>Monsieur :</b></u> <b>${h(f.monsieur)}</b>,</p>
      <p class="pv-p"><u><b>Représentant :</b></u> ${h(f.qualite)}</p>
      <p class="pv-p pv-right"><u><b>d'autre part,</b></u></p>
      <p class="pv-p">Déclarent avoir procédé le <b>${h(frDate(f.date_op))}</b>. ${h(f.objet)}</p>
      <p class="pv-p">${h(f.obs)}</p>
      <p class="pv-p">-: Plan</p>
      ${f.plan ? `<div class="pv-plan"><img src="${h(f.plan)}" alt="Plan"></div>` : '<div class="pv-plan-empty"></div>'}
      <p class="pv-p pv-right"><u><b>Fait à ${h(f.fait_ville)}, le : ${h(frDate(f.fait_date))}</b></u></p>
      <table class="pv-sig">
        <tr>
          <th>${h(f.sig1)}</th><th>${h(f.sig2)}</th><th>${h(f.sig3)}</th><th>${h(f.sig4)}</th>
        </tr>
        <tr><td></td><td></td><td></td><td></td></tr>
      </table>
    </div>`;
  }
  function sheetRec(f) {
    const mem = (i, m, q) => `<p class="pv-mem"><b>${i}-</b> M. <span class="pv-dots">${h(m)}</span> : ${h(q)}</p>`;
    return `
    <div class="pv-sheet">
      ${sheetLogo()}
      <p class="pv-p pv-right"><b>${h(f.ville)} le : ${h(frDate(f.date_pv))}</b></p>
      <h1 class="pv-title"><u>Procès-Verbal de Récolement des travaux</u></h1>
      <p class="pv-p"><u><b>Demande N° :</b></u> <b>${h(f.demande)}</b></p>
      <p class="pv-p"><u><b>OBJET</b></u> : <b>${h(f.objet)}</b></p>
      <p class="pv-p"><u><b>MEMBRES PRESENTS:</b></u></p>
      <div class="pv-mems">
        ${mem(1, f.m1, f.q1)}${mem(2, f.m2, f.q2)}${mem(3, f.m3, f.q3)}${mem(4, f.m4, f.q4)}
      </div>
      <p class="pv-p pv-indent">Suite à la déclaration de fin travaux émanant par l'entreprise ${h(f.entreprise)} de la date ${h(frDate(f.date_decl))}, une sortie sur les lieux pour le récolement des travaux d'électrification en basse tension des foyers de la liste ce jour le ${h(frDate(f.date_sortie))}.</p>
      <p class="pv-p pv-indent">Apres examen et vérification nous avons constaté ce qui suit :</p>
      <p class="pv-p pv-bullet">• &nbsp;${h(f.constat)}</p>
      <table class="pv-sig">
        <tr><th>1</th><th>2</th><th>3</th><th>4</th></tr>
        <tr><td></td><td></td><td></td><td></td></tr>
      </table>
    </div>`;
  }
  function sheetHtml(type, f) {
    return type === 'piq' ? sheetPiq(f) : sheetRec(f);
  }

  /* ─────────────────────────── modale aperçu + impression ─────────────────────────── */
  function ensurePrintRoot() {
    let root = document.getElementById('pvPrintRoot');
    if (!root) {
      root = document.createElement('div');
      root.id = 'pvPrintRoot';
      document.body.appendChild(root);
    }
    return root;
  }
  function closeModal() {
    const m = document.getElementById('pvModal');
    if (m && m.parentNode) m.parentNode.removeChild(m);
  }
  function openPreview(type, f) {
    closeModal();
    const div = document.createElement('div');
    div.id = 'pvModal';
    div.className = 'pv-modal';
    div.innerHTML = `
      <div class="pv-modal-card">
        <div class="pv-modal-bar">
          <b>🖨️ Aperçu du PV — ${type === 'piq' ? 'PV de piquetage' : 'PV de récolement'}</b>
          <span>
            <button class="btn pri sm" id="pvPrintBtn">🖨️ Imprimer / Enregistrer en PDF</button>
            <button class="btn sm" id="pvCloseBtn">✖ Fermer</button>
          </span>
        </div>
        <div class="pv-modal-body" id="pvModalBody">${sheetHtml(type, f)}</div>
      </div>`;
    document.body.appendChild(div);
    div.querySelector('#pvCloseBtn').onclick = closeModal;
    div.querySelector('#pvPrintBtn').onclick = () => {
      const root = ensurePrintRoot();
      root.innerHTML = sheetHtml(type, f);
      setTimeout(() => { try { window.print(); } catch (e) { pvErr('⚠️ Impression impossible : ' + e.message); } }, 60);
    };
  }

  /* ─────────────────────────── formulaire éditeur ─────────────────────────── */
  const FLDS = {
    piq: [
      ['rep1', 'Représentants (partie 1)', 'text'],
      ['monsieur', 'Monsieur (SRM)', 'text'],
      ['qualite', 'Qualité / Représentant', 'text'],
      ['date_op', "Date de l'opération", 'date'],
      ['objet', "Texte de l'objet (après la date)", 'area'],
      ['obs', 'Observations', 'area'],
      ['sig1', 'Signature 1 (titre)', 'text'],
      ['sig2', 'Signature 2 (titre)', 'text'],
      ['sig3', 'Signature 3 (titre)', 'text'],
      ['sig4', 'Signature 4 (titre)', 'text'],
      ['fait_ville', 'Fait à (ville)', 'text'],
      ['fait_date', 'Fait le', 'date'],
      ['plan', 'Plan (image facultative)', 'img']
    ],
    rec: [
      ['ville', 'Ville', 'text'],
      ['date_pv', 'Date du PV', 'date'],
      ['demande', 'Demande N°', 'text'],
      ['objet', 'OBJET', 'area'],
      ['m1', 'Membre 1 — Nom', 'text'],
      ['q1', 'Membre 1 — Qualité', 'text'],
      ['m2', 'Membre 2 — Nom', 'text'],
      ['q2', 'Membre 2 — Qualité', 'text'],
      ['m3', 'Membre 3 — Nom', 'text'],
      ['q3', 'Membre 3 — Qualité', 'text'],
      ['m4', 'Membre 4 — Nom', 'text'],
      ['q4', 'Membre 4 — Qualité', 'text'],
      ['entreprise', 'Entreprise', 'text'],
      ['date_decl', 'Date déclaration fin travaux', 'date'],
      ['date_sortie', 'Date sortie sur les lieux', 'date'],
      ['constat', 'Constat', 'area']
    ]
  };

  function fieldHtml(key, label, kind, val) {
    if (kind === 'area') {
      return `<label class="pv-fld pv-fld-w"><span>${h(label)}</span><textarea id="pv_f_${key}" class="pv-inp pv-area">${h(val || '')}</textarea></label>`;
    }
    if (kind === 'img') {
      return `<label class="pv-fld pv-fld-w"><span>${h(label)}</span>
        <input id="pv_f_${key}" class="pv-inp" type="file" accept="image/*">
        <span class="pv-img-ctl">
          ${val ? `<img class="pv-img-thumb" src="${h(val)}" alt="plan"> <button type="button" class="btn sm" id="pvImgClear">✖ Retirer le plan</button>` : '<i style="font-size:11px;opacity:.7">Aucun plan inséré (facultatif)</i>'}
        </span></label>`;
    }
    return `<label class="pv-fld"><span>${h(label)}</span><input id="pv_f_${key}" class="pv-inp" type="${kind === 'date' ? 'date' : 'text'}" value="${h(val || '')}"></label>`;
  }

  /* ─────────────────────────── panePV (vue principale) ─────────────────────────── */
  let pvView = 'home';   // 'home' | 'list' | 'edit'
  let pvType = 'piq';    // 'piq' | 'rec'
  let pvEditId = null;

  window.panePV = function (el) {
    if (!el) return;
    const store = pvStore();
    if (!store) {
      el.innerHTML = '<div class="card pane"><p class="note">Sélectionnez d\'abord une affaire pour gérer ses PV.</p></div>';
      return;
    }

    /* ── vue : accueil (2 boutons) ── */
    const homeHtml = () => `
      <div class="cat-home-wrap">
        <h2 class="cat-home-title">📋 Procès-Verbaux (PV)</h2>
        <p class="note" style="text-align:center;margin:2px 0 12px">Sélectionnez le type de PV à créer ou à modifier — les PV sont rattachés à l'affaire courante.</p>
        <button class="cat-home-btn" id="pvGoPiq"><span class="cat-home-ic">📝</span><span class="cat-home-t">PV DE PIQUETAGE</span></button>
        <button class="cat-home-btn" id="pvGoRec"><span class="cat-home-ic">✅</span><span class="cat-home-t">PV DE RECOLEMENT</span></button>
      </div>`;

    /* ── vue : liste des PV d'un type ── */
    const listHtml = (type) => {
      const items = store[type === 'piq' ? 'piquetage' : 'recolement'];
      return `
      <div class="card pane">
        <div class="pv-head">
          <h3>${type === 'piq' ? '📝 PV DE PIQUETAGE' : '✅ PV DE RECOLEMENT'} <span class="pv-count">(${items.length})</span></h3>
          <div class="pv-head-btns">
            <button class="btn pri sm" id="pvAdd">➕ Ajouter un PV</button>
            <button class="btn sm" id="pvBack">← Retour</button>
          </div>
        </div>
        <div class="tw"><table class="db-table">
          <thead><tr><th style="width:40px">N°</th><th style="width:100px">Date</th><th>Référence / Demande</th><th>Objet</th><th style="width:110px">MAJ</th><th style="width:280px">Actions</th></tr></thead>
          <tbody>
            ${items.length === 0 ? '<tr><td colspan="6" style="text-align:center;opacity:.7">Aucun PV pour l\'instant — cliquez sur « Ajouter un PV ».</td></tr>' : ''}
            ${items.map((it, i) => {
              const f = it.f || {};
              const ref = type === 'piq' ? ('PV Piquetage · ' + frDate(f.date_op)) : (f.demande || '—');
              const obj = type === 'piq' ? (f.objet || '') : (f.objet || '');
              return `<tr>
                <td><b>${i + 1}</b></td>
                <td>${h(frDate(type === 'piq' ? f.date_op : f.date_pv))}</td>
                <td><b>${h(String(ref).slice(0, 40))}</b></td>
                <td>${h(String(obj).slice(0, 60))}</td>
                <td>${it.upd ? new Date(it.upd).toLocaleDateString('fr-FR') : '—'}</td>
                <td>
                  <button class="btn sm" data-pv-act="edit" data-pv-id="${h(it.id)}">✏️ Modifier</button>
                  <button class="btn pri sm" data-pv-act="preview" data-pv-id="${h(it.id)}">👁️ Aperçu</button>
                  <button class="btn sm" data-pv-act="print" data-pv-id="${h(it.id)}">🖨️ Imprimer</button>
                  <button class="btn sm danger" data-pv-act="del" data-pv-id="${h(it.id)}">🗑️</button>
                </td>
              </tr>`;
            }).join('')}
          </tbody>
        </table></div>
      </div>`;
    };

    /* ── vue : éditeur (ajouter / modifier) ── */
    const editHtml = (type, item) => {
      const f = item ? (item.f || {}) : (type === 'piq' ? DEF_PIQ() : DEF_REC());
      const fields = FLDS[type === 'piq' ? 'piq' : 'rec'];
      return `
      <div class="card pane">
        <div class="pv-head">
          <h3>${item ? '✏️ Modifier le PV' : '➕ Nouveau PV'} — ${type === 'piq' ? 'PV DE PIQUETAGE' : 'PV DE RECOLEMENT'}</h3>
          <div class="pv-head-btns">
            <button class="btn ok sm" id="pvSave">💾 Enregistrer</button>
            <button class="btn pri sm" id="pvPreview">👁️ Aperçu / Imprimer</button>
            <button class="btn sm" id="pvCancel">✖ Annuler</button>
          </div>
        </div>
        <div class="pv-form">
          ${fields.map(([k, l, kind]) => fieldHtml(k, l, kind, f[k])).join('')}
        </div>
      </div>`;
    };

    /* ── rendu + câblage ── */
    function renderView() {
      if (pvView === 'home') {
        el.innerHTML = homeHtml();
        el.querySelector('#pvGoPiq').onclick = () => { pvType = 'piq'; pvView = 'list'; renderView(); };
        el.querySelector('#pvGoRec').onclick = () => { pvType = 'rec'; pvView = 'list'; renderView(); };
        return;
      }
      if (pvView === 'list') {
        el.innerHTML = listHtml(pvType);
        el.querySelector('#pvBack').onclick = () => { pvView = 'home'; renderView(); };
        el.querySelector('#pvAdd').onclick = () => { pvEditId = null; pvView = 'edit'; renderView(); };
        el.querySelectorAll('[data-pv-act]').forEach(b => {
          b.onclick = () => {
            const items = store[pvType === 'piq' ? 'piquetage' : 'recolement'];
            const it = items.find(x => x.id === b.dataset.pvId);
            if (!it) return;
            const act = b.dataset.pvAct;
            if (act === 'edit') { pvEditId = it.id; pvView = 'edit'; renderView(); }
            else if (act === 'preview') openPreview(pvType, it.f || {});
            else if (act === 'print') {
              const root = ensurePrintRoot();
              root.innerHTML = sheetHtml(pvType, it.f || {});
              setTimeout(() => { try { window.print(); } catch (e) { pvErr('⚠️ Impression impossible : ' + e.message); } }, 60);
            } else if (act === 'del') {
              if (b.dataset.arm) {
                const idx = items.findIndex(x => x.id === it.id);
                if (idx >= 0) items.splice(idx, 1);
                savePv();
                pvErr('🗑️ PV supprimé.');
                renderView();
                return;
              }
              b.dataset.arm = '1';
              b.textContent = 'Confirmer ?';
              setTimeout(() => { try { b.dataset.arm = ''; b.textContent = '🗑️'; } catch (e) {} }, 3000);
            }
          };
        });
        return;
      }
      // éditeur
      const items = store[pvType === 'piq' ? 'piquetage' : 'recolement'];
      const item = pvEditId ? items.find(x => x.id === pvEditId) : null;
      el.innerHTML = editHtml(pvType, item);
      const collect = () => {
        const f = {};
        FLDS[pvType === 'piq' ? 'piq' : 'rec'].forEach(([k]) => {
          const input = el.querySelector('#pv_f_' + k);
          if (input && input.type !== 'file') f[k] = input.value || '';
        });
        // plan conservé (saisie fichier gérée à part)
        f.plan = item ? (item.f && item.f.plan) || '' : (function () {
          const holder = el.querySelector('#pv_f_plan');
          return holder && holder.dataset.keep ? holder.dataset.keep : '';
        })();
        return f;
      };
      // image du plan
      const planInput = el.querySelector('#pv_f_plan');
      const clearBtn = el.querySelector('#pvImgClear');
      if (clearBtn) {
        clearBtn.onclick = () => {
          if (item && item.f) item.f.plan = '';
          const holder = el.querySelector('#pv_f_plan');
          if (holder) holder.dataset.keep = '';
          const wrap = clearBtn.closest('.pv-img-ctl');
          if (wrap) wrap.innerHTML = '<i style="font-size:11px;opacity:.7">Aucun plan inséré (facultatif)</i>';
        };
      }
      if (planInput) {
        planInput.onchange = () => {
          const file = planInput.files && planInput.files[0];
          if (!file) return;
          const rd = new FileReader();
          rd.onload = () => {
            const holder = el.querySelector('#pv_f_plan');
            if (holder) holder.dataset.keep = rd.result;
            const wrap = el.querySelector('.pv-img-ctl');
            if (wrap) wrap.innerHTML = `<img class="pv-img-thumb" src="${rd.result}" alt="plan"> <button type="button" class="btn sm" id="pvImgClear2">✖ Retirer le plan</button>`;
            const c2 = el.querySelector('#pvImgClear2');
            if (c2) c2.onclick = () => {
              if (item && item.f) item.f.plan = '';
              const holder2 = el.querySelector('#pv_f_plan');
              if (holder2) holder2.dataset.keep = '';
              wrap.innerHTML = '<i style="font-size:11px;opacity:.7">Aucun plan inséré (facultatif)</i>';
            };
          };
          rd.readAsDataURL(file);
        };
      }
      el.querySelector('#pvCancel').onclick = () => { pvView = 'list'; renderView(); };
      el.querySelector('#pvPreview').onclick = () => {
        const f = collect();
        if (item && item.f && item.f.plan && !f.plan) f.plan = item.f.plan;
        const holder = el.querySelector('#pv_f_plan');
        if (holder && holder.dataset.keep) f.plan = holder.dataset.keep;
        openPreview(pvType, f);
      };
      el.querySelector('#pvSave').onclick = () => {
        const f = collect();
        const holder = el.querySelector('#pv_f_plan');
        if (holder && holder.dataset.keep) f.plan = holder.dataset.keep;
        else if (item && item.f) f.plan = item.f.plan || '';
        const arr = store[pvType === 'piq' ? 'piquetage' : 'recolement'];
        if (item) {
          item.f = f;
          item.upd = Date.now();
          pvErr('✅ PV modifié et enregistré.');
        } else {
          arr.push({ id: 'pv_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), upd: Date.now(), f });
          pvErr('✅ PV ajouté et enregistré.');
        }
        savePv();
        pvView = 'list';
        renderView();
      };
    }

    renderView();
  };
})();
