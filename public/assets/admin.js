/* Panel del equipo Humand: ingreso, listado de planes y creación de planes nuevos. */
(function () {
  const { MODULES, CATS, COUNTRIES, D, buildPlan } = window.CATALOG;
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { } } };

  async function api(path, opts = {}) {
    const headers = { 'Content-Type': 'application/json' };
    const t = store.get('hu_token'); if (t) headers.Authorization = `Bearer ${t}`;
    const r = await fetch(path, { ...opts, headers, body: opts.body ? JSON.stringify(opts.body) : undefined });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error(j.error || `Error ${r.status}`); e.status = r.status; throw e; }
    return j;
  }
  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 3000); }

  let me = null, cfg = {};

  // ---------- ingreso ----------
  function afterLogin(j) {
    store.set('hu_token', j.token); store.set('hu_name', j.user.name); store.set('hu_email', j.user.email);
    const back = store.get('hu_back'); store.set('hu_back', null);
    if (back && back.startsWith('/p/')) location.href = back; else { history.replaceState(null, '', '/'); boot(); }
  }
  function loginView(err, sentTo) {
    $('#who').innerHTML = '';
    const dom = cfg.domain || 'humand.co';
    const pw = cfg.login === 'password';
    if (sentTo) {
      $('#app').innerHTML = `<div class="login card" style="text-align:center">
        <div style="font-size:40px">📬</div><h2 style="font-size:20px;margin:8px 0">Revisá tu mail</h2>
        <p class="muted">Te mandamos un link para entrar a <b>${esc(sentTo)}</b>. Vence en 20 minutos.<br>Si no lo ves, fijate en spam o promociones.</p>
        <button class="btn ghost" id="again" style="margin-top:16px">Usar otro mail</button></div>`;
      $('#again').onclick = () => loginView();
      return;
    }
    $('#app').innerHTML = `<div class="login card">
      <h2 style="font-size:20px;margin-bottom:4px">Ingresá al generador de planes</h2>
      <p class="muted" style="margin-bottom:16px">Solo para el equipo de Humand: cada persona ve sus propios planes y los que le compartieron. ${pw ? '' : 'Te mandamos un link a tu mail para entrar, sin contraseña.'}</p>
      <form id="lf" style="display:flex;flex-direction:column;gap:12px">
        <label class="field"><span>Tu mail de Humand</span><input class="input" type="email" name="email" required placeholder="nombre@${esc(dom)}" value="${esc(store.get('hu_email') || '')}"></label>
        ${pw ? `<label class="field"><span>Contraseña del equipo</span><input class="input" type="password" name="password" required></label>` : ''}
        ${err ? `<div class="chip err" style="align-self:flex-start">${esc(err)}</div>` : ''}
        <button class="btn" style="justify-content:center">${pw ? 'Ingresar' : 'Enviarme el link'}</button>
      </form></div>`;
    $('#lf').onsubmit = async e => {
      e.preventDefault(); const f = Object.fromEntries(new FormData(e.target));
      const btn = e.target.querySelector('button'); btn.disabled = true;
      try {
        const j = await api('/api/login', { method: 'POST', body: f });
        if (j.token) return afterLogin(j);
        store.set('hu_email', f.email);
        if (j.devLink) console.log('Link de acceso (modo local):', j.devLink);
        loginView(null, f.email);
      } catch (err) { loginView(err.message); }
    };
  }

  // ---------- listado: Mis proyectos / Compartidos conmigo / Todo el equipo ----------
  const who = e => (e || '').split('@')[0].split(/[._-]+/).filter(Boolean).map(w => w[0].toUpperCase() + w.slice(1)).join(' ');
  async function listView() {
    $('#who').innerHTML = `${esc(me.name)}${me.leader ? ' <span class="chip">Líder</span>' : ''} <button class="btn sm ghost" id="logout">Salir</button>`;
    $('#logout').onclick = () => { store.set('hu_token', null); boot(); };
    const tab = location.hash === '#traspasos' ? 'traspasos' : (store.get('hu_folder') || 'mine');
    $('#app').innerHTML = `<h1>Planes de implementación</h1><p class="lead">Creá el plan, compartí el link con el cliente y actualizalo desde la misma página: vos ves los controles de edición, el cliente no.</p>
      <div class="row" style="margin-bottom:16px"><button class="btn" id="new">＋ Nuevo plan</button><a class="btn ghost" href="/hubspot" title="Instalá el botón para crear planes desde un deal de HubSpot">🟠 Desde HubSpot</a><input class="input" id="q" placeholder="Buscar cliente…" style="max-width:260px"><label class="row" style="gap:6px;font-size:13px"><input type="checkbox" id="onlyrl"> 🚩 Solo redlist</label><label class="row" style="gap:6px;font-size:13px"><input type="checkbox" id="onlyal"> ⚠ Solo con alertas</label><select class="input" id="phasef" style="max-width:220px" title="Implementaciones activas o ya transferidas a Success"><option value="">Activos y Success</option><option value="active">Solo implementaciones activas</option><option value="success">Solo transferidos a Success</option></select></div>
      <div id="ho-home"></div>
      <div id="alerts"></div>
      <nav class="folders" id="folders"></nav>
      <div id="list"><div class="muted">Cargando…</div></div>`;
    $('#new').onclick = () => wizard();
    let res;
    try { res = await api('/api/plans'); } catch (e) { if (e.status === 401) return loginView(); $('#list').innerHTML = `<div class="empty">${esc(e.message)}</div>`; return; }
    const folders = [['mine', '📁 Mis proyectos', res.mine], ['shared', '🤝 Compartidos conmigo', res.shared]];
    if (res.leader) folders.push(['team', '👥 Todo el equipo', res.team]);
    folders.push(['traspasos', '🏖 Traspasos', []]);
    let cur = folders.find(f => f[0] === tab) ? tab : 'mine';
    const until = d => d ? ` hasta el ${new Date(d).toLocaleDateString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires' })}` : '';
    // Alertas de cada plan: tareas vencidas, etapas atrasadas, sin actualizar, go-live cerca, falta el objetivo.
    const daysAgo = iso => Math.floor((Date.now() - new Date(iso)) / 864e5);
    const alertsOf = p => {
      const s = p.summary, out = [];
      if (s.phase === 'success') return out; // ya transferido: no genera alertas
      if (s.lateTasks) out.push(['err', `${s.lateTasks} ${s.lateTasks === 1 ? 'tarea vencida' : 'tareas vencidas'}`]);
      if (s.lateRows) out.push(['err', `${s.lateRows} ${s.lateRows === 1 ? 'etapa atrasada' : 'etapas atrasadas'}`]);
      const ago = daysAgo(p.updated_at); if (ago >= 14) out.push(['warn', `Sin actualizar hace ${ago} días`]);
      if (s.golive) { const left = -daysAgo(s.golive + 'T12:00:00'); if (left >= 0 && left <= 14) out.push(['accent', left === 0 ? 'Go-live hoy' : `Go-live en ${left} días`]); }
      if (s.noGoals) out.push(['', 'Falta el objetivo']);
      return out;
    };
    const cardHtml = (p, kind) => `
        <div class="pcard"><div class="stripe" style="background:${esc(p.summary.brandColor || '#496be3')}"></div>
          <h3>${esc(p.client_name)}${p.summary.redlist ? ` <span class="rl-chip" title="${esc(p.summary.redlistReason || 'En redlist')}">🚩 Redlist${p.summary.redlistHs ? '' : ''}</span>` : ''}${p.summary.phase === 'success' ? ' <span class="succ-chip" title="Transferido a Success">🎓 Success</span>' : ''}</h3>
          ${alertsOf(p).length ? `<div class="alerts">${alertsOf(p).map(([c, t]) => `<span class="chip ${c}">${c === 'err' ? '⚠ ' : ''}${esc(t)}</span>`).join('')}</div>` : ''}
          ${p.summary.cxStage ? `<div class="meta">CX Stage: ${esc(p.summary.cxStage)}${p.summary.launch ? ` · lanzó el ${D.long(p.summary.launch)}` : ''}</div>` : ''}
          ${p.summary.stage || Number(p.summary.pilot) > 0 ? `<div class="meta">${p.summary.stage ? `Deal: ${esc(p.summary.stage)}` : ''}${Number(p.summary.pilot) > 0 ? ` · Piloto ${esc(p.summary.pilot)} m` : ''}</div>` : ''}
          ${kind === 'shared' ? `<div class="sharetag">${p.share.reason === 'shared' ? `🤝 Proyecto compartido con ${esc(who(p.owner_email))}` : p.share.handoff ? `🏖 Cubrís a ${esc(who(p.owner_email))}${p.share.expires_at ? until(p.share.expires_at) : ' · sin fecha de vuelta'}` : `Compartido por ${esc(who(p.owner_email))}${p.share.reason_note ? ` · ${esc(p.share.reason_note)}` : ''} · ${p.share.role === 'view' ? 'solo ver' : 'puede editar'}${until(p.share.expires_at)}`}</div>` : ''}
          <div class="meta">${p.summary.golive ? `Go-live: ${D.long(p.summary.golive)}` : 'Sin fecha de go-live'}${kind !== 'mine' && p.summary.owner ? ` · ${esc(p.summary.owner)}` : ''}</div>
          <div class="prog"><span style="width:${p.summary.progress}%"></span></div>
          <div class="meta">${p.summary.progress}% completado · actualizado ${new Date(p.updated_at).toLocaleDateString('es-AR')}</div>
          <div class="acts"><a class="btn sm" href="/p/${encodeURIComponent(p.id)}">Abrir</a><button class="btn sm ghost" data-copy="${esc(p.id)}">🔗 Link cliente</button>${kind === 'mine' ? `<button class="btn sm quiet" data-dup="${esc(p.id)}" data-name="${esc(p.client_name)}">Duplicar</button>` : ''}</div>
        </div>`;
    const draw = () => {
      $('#folders').innerHTML = folders.map(([k, l, arr]) => `<button class="${k === cur ? 'on' : ''}" data-folder="${k}">${l}${k === 'traspasos' ? '' : ` <span class="n">${arr.length}</span>`}</button>`).join('');
      document.querySelectorAll('[data-folder]').forEach(b => b.onclick = () => { cur = b.dataset.folder; store.set('hu_folder', cur); history.replaceState(null, '', cur === 'traspasos' ? '#traspasos' : location.pathname); draw(); });
      if (cur === 'traspasos') return handoffView(res);
      const q = ($('#q').value || '').toLowerCase();
      const arr = folders.find(f => f[0] === cur)[2];
      const onlyRl = $('#onlyrl')?.checked, onlyAl = $('#onlyal')?.checked, ph = $('#phasef')?.value || '';
      try { localStorage.setItem('hu_phasef', ph); } catch {}
      const list = arr.filter(p => (p.client_name.toLowerCase().includes(q) || (p.owner_email || '').includes(q)) && (!onlyRl || p.summary.redlist) && (!onlyAl || alertsOf(p).some(a => a[0] === 'err' || a[0] === 'warn')) && (!ph || p.summary.phase === ph));
      const urgent = (cur === 'mine' ? res.mine : []).filter(p => alertsOf(p).some(a => a[0] === 'err'));
      $('#alerts').innerHTML = urgent.length ? `<div class="alert-strip">⚠ <b>${urgent.length} ${urgent.length === 1 ? 'plan necesita' : 'planes necesitan'} atención:</b> ${urgent.map(p => `<a href="/p/${encodeURIComponent(p.id)}">${esc(p.client_name)}</a>`).join(' · ')}</div>` : '';
      const empty = { mine: 'Todavía no tenés planes. Creá el primero con “Nuevo plan”.', shared: 'Nadie te compartió planes por ahora. Cuando un compañero te comparta uno, aparece acá, separado de los tuyos.', team: 'No hay planes de otras personas.' }[cur];
      let html;
      if (!list.length) html = `<div class="empty">${arr.length ? 'No hay planes que coincidan.' : empty}</div>`;
      else if (cur === 'team') {
        const by = new Map(); list.forEach(p => { const k = p.owner_email || 'sin responsable'; if (!by.has(k)) by.set(k, []); by.get(k).push(p); });
        html = [...by].sort((a, b) => a[0].localeCompare(b[0])).map(([o, ps]) => `<h3 class="owner-h">${esc(who(o) || o)} <span class="muted">· ${ps.length} ${ps.length === 1 ? 'plan' : 'planes'}</span></h3><div class="plans">${ps.map(p => cardHtml(p, 'team')).join('')}</div>`).join('');
      } else {
        // Implementaciones activas arriba; las transferidas a Success abajo, plegadas.
        const act = list.filter(p => p.summary.phase !== 'success'), suc = list.filter(p => p.summary.phase === 'success');
        html = (act.length ? `<div class="plans">${act.map(p => cardHtml(p, cur)).join('')}</div>` : (suc.length && ph !== 'success' ? '<div class="empty">No hay implementaciones activas.</div>' : ''))
          + (suc.length ? (ph === 'success' ? `<div class="plans">${suc.map(p => cardHtml(p, cur)).join('')}</div>` : `<details class="succ-fold" ${store.get('hu_succ_open') ? 'open' : ''}><summary>🎓 Transferidos a Success <span class="n">${suc.length}</span> <span class="muted">· ya no generan alertas</span></summary><div class="plans">${suc.map(p => cardHtml(p, cur)).join('')}</div></details>`) : '');
      }
      $('#list').innerHTML = html;
      $('#list .succ-fold')?.addEventListener('toggle', e => store.set('hu_succ_open', e.target.open ? 1 : null));
      document.querySelectorAll('[data-copy]').forEach(b => b.onclick = () => { const u = `${location.origin}/p/${b.dataset.copy}`; navigator.clipboard?.writeText(u).then(() => toast('Link copiado'), () => prompt('Link del cliente', u)); });
      document.querySelectorAll('[data-dup]').forEach(b => b.onclick = async () => {
        const name = prompt('Nombre del cliente para la copia:', b.dataset.name + ' (copia)'); if (!name) return;
        const j = await api('/api/plans', { method: 'POST', body: { duplicateOf: b.dataset.dup, name } }); location.href = `/p/${j.plan.id}`;
      });
    };
    try { $('#phasef').value = localStorage.getItem('hu_phasef') || ''; } catch {}
    $('#q').oninput = draw; $('#onlyrl').onchange = draw; $('#onlyal').onchange = draw; $('#phasef').onchange = draw; draw();
    homeHandoff();
  }

  // ---------- coberturas en el inicio: "Lo que cubro" (para quien cubre) y "Resumen de tu vuelta" (para quien volvió) ----------
  async function homeHandoff() {
    const box = $('#ho-home'); if (!box) return;
    let cov = [], ret = [];
    try { [cov, ret] = await Promise.all([api('/api/handoff?covering=1').then(r => r.items || []), api('/api/handoff?return=1').then(r => r.items || [])]); } catch { return; }
    const fd = d => d ? `${d.slice(8, 10)}/${d.slice(5, 7)}` : '';
    let html = '';
    if (cov.length) html += `<div class="cover-strip"><b>🏖 Estás cubriendo ${cov.length} ${cov.length === 1 ? 'cliente' : 'clientes'}</b> <span class="muted">· dejá una línea en cada uno cuando pase algo; así el resumen de la vuelta se arma solo</span>
      <div class="cover-list">${cov.sort((a, b) => (b.daysSinceNote ?? 99) - (a.daysSinceNote ?? 99)).map(c => `<a class="cover-item" href="/p/${encodeURIComponent(c.planId)}"><b>${esc(c.client)}</b><small>de ${esc(c.ownerName)} · ${c.until ? `hasta ${fd(c.until)}` : 'sin fecha de vuelta'}</small><span class="chip ${c.daysSinceNote === null || c.daysSinceNote >= 7 ? 'warn' : 'ok'}">${c.daysSinceNote === null ? 'sin notas' : c.daysSinceNote === 0 ? 'nota de hoy ✓' : `última nota hace ${c.daysSinceNote} d`}</span></a>`).join('')}</div></div>`;
    if (ret.length) html += `<div class="return-card"><div class="row" style="align-items:center;gap:8px"><b>👋 ¡Bienvenida de vuelta! Esto pasó con tus clientes mientras no estabas</b><button class="btn sm ghost" id="ret-ok" style="margin-left:auto">Listo, ya lo leí</button></div>
      ${ret.map(r => `<details class="ret-item" open><summary><b>${esc(r.client)}</b> <span class="muted">· te cubrió ${esc(r.byName)} · ${fd(r.from)} al ${fd(r.until)}</span>${r.lateNow ? `<span class="chip err">${r.lateNow} tareas vencidas hoy</span>` : ''}${!r.log.length && !r.changes.length && !r.minutas.length ? '<span class="chip warn">sin movimientos registrados</span>' : ''}<a href="/p/${encodeURIComponent(r.planId)}" style="margin-left:auto;font-size:12px">Abrir plan →</a></summary>
        <div class="ret-grid">
          <div><h5>📝 Notas de ${esc(r.byName)}</h5>${r.log.length ? `<ul>${r.log.map(l => `<li><span class="muted">${fd(new Date(l.at).toLocaleDateString('en-CA'))}</span> ${esc(l.text)}</li>`).join('')}</ul>` : r.legacyNotes ? `<p>${esc(r.legacyNotes)}</p>` : '<p class="muted">No dejó notas.</p>'}</div>
          <div><h5>🗓 Reuniones</h5>${r.minutas.length ? `<ul>${r.minutas.map(m => `<li><b>${fd(m.date)}</b> ${esc(m.title)}${m.url ? ` · <a href="${esc(m.url)}" target="_blank" rel="noopener">grabación</a>` : ''}${m.summary ? `<br><small class="muted">${esc(m.summary.slice(0, 200))}</small>` : ''}</li>`).join('')}</ul>` : '<p class="muted">No se cargaron minutas.</p>'}</div>
          <div><h5>✅ Se completó</h5>${r.closedTasks.length || r.rowsDone.length ? `<ul>${[...r.rowsDone.map(x => `Etapa: ${x}`), ...r.closedTasks].slice(0, 12).map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '<p class="muted">Nada marcado como hecho.</p>'}</div>
          <div><h5>✏ Cambios en el plan</h5>${r.changes.length ? `<ul>${r.changes.slice(-8).map(c => `<li><span class="muted">${esc(c.by)}:</span> ${esc(c.text)}</li>`).join('')}</ul>` : '<p class="muted">Sin cambios.</p>'}</div>
        </div></details>`).join('')}</div>`;
    box.innerHTML = html;
    const ok = $('#ret-ok'); if (ok) ok.onclick = async () => { for (const r of ret) { try { await api('/api/shares', { method: 'PATCH', body: { plan: r.planId, email: r.by, returnSeen: true } }); } catch {} } box.querySelector('.return-card').remove(); };
  }

  // ---------- traspasos por vacaciones: tabla del equipo (reemplaza la planilla) ----------
  const fdate = d => d ? `${d.slice(8, 10)}/${d.slice(5, 7)}` : '';
  const COLS = [['client', 'Cliente'], ['responsibleName', 'Cubre'], ['priority', 'Prioridad'], ['status', 'Estado'], ['format', 'Reunión'], ['info', 'Contexto'], ['returnNotes', 'Bitácora'], ['links', 'Links']];
  const XCOLS = [['client', 'Cliente'], ['priority', 'Prioridad'], ['users', 'Q Users'], ['info', 'Info general'], ['status', 'Estado del proyecto'], ['champion', 'Champion/Owner'], ['format', 'Formato sugerido'], ['responsibleName', 'Responsable a cargo'], ['cards', 'Cards asociadas'], ['integrations', 'Integraciones'], ['returnNotes', 'Bitácora / comentarios'], ['links', 'Links útiles']];
  async function handoffView(res) {
    $('#list').innerHTML = '<div class="muted">Cargando traspasos…</div>';
    let H;
    try { H = await api('/api/handoff'); } catch (e) { $('#list').innerHTML = `<div class="empty">${esc(e.message)}</div>`; return; }
    const stateTxt = { active: 'en curso', upcoming: 'próximo', ended: 'terminado' };
    const cell = (r, k) => {
      if (k === 'client') return `<a href="/p/${encodeURIComponent(r.planId)}"><b>${esc(r.client)}</b></a>${r.redlist ? ' <span class="rl-chip">🚩</span>' : ''}`;
      if (k === 'priority') return r.priority ? `<span class="chip ${r.priority === 'Alta' ? 'err' : r.priority === 'Media' ? 'warn' : ''}">${esc(r.priority)}</span>` : '';
      if (k === 'responsibleName') return `${esc(r.responsibleName)}${r.mine ? ' <span class="chip accent">vos</span>' : ''}`;
      if (k === 'links') return r.links.map(l => `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)}</a>`).join('<br>');
      return `<div class="clip">${esc(r[k] || '')}</div>`;
    };
    const groups = H.groups.map(g => `<section class="ho-group ${g.state}">
        <h3>🏖 Vacaciones · ${esc(g.ownerName)} <span class="muted">· ${g.until ? `${g.from ? `${fdate(g.from)} al ` : 'hasta el '}${fdate(g.until)}` : `${g.from ? `desde el ${fdate(g.from)} · ` : ''}sin fecha de vuelta`} · ${stateTxt[g.state]}</span></h3>
        <div class="ho-access">🔑 Ingreso a las comunidades → Usuario: <b>${esc(g.access.user)}</b> · Contraseña: ${g.access.hasPass ? (g.access.canSee ? `<button class="btn sm ghost" data-pass="${esc(g.owner)}">Ver</button>` : '<span class="muted">guardada (la ve quien cubre)</span>') : '<span class="muted">no cargada</span>'}${g.access.cmb ? ` · <a href="${esc(g.access.cmb)}" target="_blank" rel="noopener">CMB</a>` : ''}</div>
        <div class="ho-scroll"><table class="ho-table"><thead><tr>${COLS.map(c => `<th>${c[1]}</th>`).join('')}</tr></thead>
        <tbody>${g.rows.map(r => `<tr>${COLS.map(c => `<td class="c-${c[0]}">${cell(r, c[0])}</td>`).join('')}</tr>`).join('')}</tbody></table></div></section>`).join('');
    $('#list').innerHTML = `<div class="row" style="margin-bottom:12px"><button class="btn" id="ho-new">🏖 Me voy de vacaciones / cobertura (varios clientes)</button><button class="btn ghost" id="ho-csv" ${H.groups.length ? '' : 'disabled'}>⬇ Exportar</button><span class="muted" style="font-size:12px">La tabla se arma sola cuando alguien comparte un plan como traspaso por vacaciones. La ve todo el equipo.</span></div>
      <div id="ho-form"></div>${groups || '<div class="empty">No hay traspasos en curso. Cuando alguien se vaya de vacaciones y comparta sus planes como traspaso, aparecen acá.</div>'}`;
    $('#ho-new').onclick = () => handoffForm(res, H);
    $('#ho-csv').onclick = () => exportHandoffs(H);
    document.querySelectorAll('[data-pass]').forEach(b => b.onclick = async () => {
      try { const j = await api(`/api/handoff?creds=${encodeURIComponent(b.dataset.pass)}`); b.outerHTML = `<code class="pass">${esc(j.pass)}</code>`; } catch (e) { alert(e.message); }
    });
  }

  function exportHandoffs(H) {
    const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lines = [['Vacaciones de', 'Desde', 'Hasta', ...XCOLS.map(c => c[1])].map(q).join(';')];
    H.groups.forEach(g => g.rows.forEach(r => lines.push([g.ownerName, g.from ? fdate(g.from) : '', fdate(g.until), ...XCOLS.map(([k]) => k === 'links' ? r.links.map(l => `${l.label}: ${l.url}`).join(' | ') : r[k])].map(q).join(';'))));
    const blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `traspasos-${D.today()}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  // Armar el traspaso de todos mis planes de una vez (cada plan se comparte con quien lo cubre).
  async function handoffForm(res, H) {
    let cfg = { settings: {}, people: [] };
    try { cfg = await api('/api/handoff?settings=1'); } catch {}
    const S = cfg.settings; const today = D.today();
    const prev = new Map(); (H.groups.find(g => g.owner === me.email)?.rows || []).forEach(r => prev.set(r.planId, r));
    const myG = H.groups.find(g => g.owner === me.email);
    $('#ho-form').innerHTML = `<div class="ho-form">
      <h3>🏖 Mi traspaso por vacaciones</h3>
      <div class="grid3" style="grid-template-columns:repeat(3,minmax(0,1fr))">
        <label class="field"><span>Me voy el</span><input type="date" class="input" id="hf-from" value="${esc(myG?.from || today)}"></label>
        <label class="field"><span>Vuelvo el (el acceso se corta ese día)</span><input type="date" class="input" id="hf-until" min="${today}" value="${esc(myG?.until || '')}"></label>
        <label class="switch" style="align-self:end;margin-bottom:10px"><input type="checkbox" id="hf-noend"> <span>Sin fecha de vuelta (licencia)</span></label>
      </div>
      <div class="creds"><b>🔑 Credenciales de ingreso a las comunidades</b> <span class="muted" style="font-size:12px">· se guardan cifradas; solo las ve quien te cubre</span>
        <div class="grid3" style="grid-template-columns:repeat(3,minmax(0,1fr))">
          <label class="field"><span>Usuario</span><input class="input" id="hf-cuser" value="${esc(S.user || me.email)}" autocomplete="off"></label>
          <label class="field"><span>Contraseña${S.hasPass ? ' (guardada)' : ''}</span><input type="password" class="input" id="hf-cpass" placeholder="${S.hasPass ? '•••••••• (vacío = usar la guardada)' : 'Cargala la primera vez'}" autocomplete="new-password"></label>
          <label class="field"><span>Link a tu CMB (opcional)</span><input class="input" id="hf-cmb" value="${esc(S.cmb || '')}"></label>
        </div>
        <label class="switch hs-confirm"><input type="checkbox" id="hf-cok"> <span>Confirmo que las credenciales están OK</span></label>
      </div>
      <div class="mail-opt"><label class="switch"><input type="checkbox" id="hf-mail"> <span><b>✉ Avisar a cada cliente por mail</b> en su cadena, con quien te cubre en copia y la última minuta</span></label>
        <div class="row" id="hf-when" style="gap:12px;flex-wrap:wrap;margin:6px 0 0 26px" hidden><label class="row" style="gap:6px"><input type="radio" name="hf-when" value="now" checked> Dejarlos como borradores en mi Gmail para revisarlos</label><label class="row" style="gap:6px"><input type="radio" name="hf-when" value="day"> Programar el envío para el día que me voy, 9 hs (se pueden cancelar desde cada plan)</label>
          <button class="btn sm ghost" id="hf-prevbtn" type="button">👁 Ver y editar los mails</button></div>
        <div id="hf-prev"></div></div>
      <p class="muted" style="font-size:12px;margin:8px 0">Tildá los planes que dejás a cargo de alguien. Q Users, estado, champion, integraciones, formato de reunión y links se completan solos con los datos de cada plan.</p>
      <datalist id="hf-people">${(cfg.people || []).map(e => `<option value="${esc(e)}">`).join('')}</datalist>
      <div class="ho-scroll"><table class="ho-table"><thead><tr><th></th><th>Cliente</th><th>Responsable a cargo</th><th>Prioridad</th><th>Info general</th><th>Cards asociadas</th></tr></thead><tbody>
      ${res.mine.map(p => { const r = prev.get(p.id) || {}; return `<tr data-plan="${esc(p.id)}">
        <td><input type="checkbox" class="hf-on" ${prev.has(p.id) ? 'checked' : ''}></td><td><b>${esc(p.client_name)}</b>${p.summary.redlist ? ' 🚩' : ''}</td>
        <td><input class="input hf-resp" list="hf-people" placeholder="nombre@humand.co" value="${esc(r.responsible || '')}"></td>
        <td><select class="input hf-prio">${['Alta', 'Media', 'Baja'].map(x => `<option ${(r.priority || 'Media') === x ? 'selected' : ''}>${x}</option>`).join('')}</select></td>
        <td><textarea class="input hf-info" rows="2" placeholder="Contexto y pendientes">${esc(r.info || '')}</textarea></td>
        <td><textarea class="input hf-cards" rows="2">${esc(r.cards || '')}</textarea></td></tr>`; }).join('')}
      </tbody></table></div>
      <div class="row" style="justify-content:flex-end;margin-top:10px"><button class="btn ghost" id="hf-cancel">Cancelar</button><button class="btn" id="hf-save">Compartir y armar la tabla</button></div></div>`;
    $('#hf-cancel').onclick = () => { $('#ho-form').innerHTML = ''; };
    $('#hf-mail').onchange = () => { $('#hf-when').hidden = !$('#hf-mail').checked; if (!$('#hf-mail').checked) $('#hf-prev').innerHTML = ''; };
    // Vista previa de cada mail: a quién va (todos los de la cadena + quien cubre en copia) y el texto, editable.
    const planCache = new Map();
    const getPlan = async id => { if (!planCache.has(id)) planCache.set(id, (await api(`/api/plan?id=${encodeURIComponent(id)}`)).plan); return planCache.get(id); };
    const mailFor = (pr, email) => window.CATALOG.handoffMail(pr.data, { from: $('#hf-from').value, until: $('#hf-noend').checked ? null : $('#hf-until').value, colleague: email ? who(email) : '[quien te cubre]', me: me.name, link: `${location.origin}/p/${pr.id}`, withMinuta: true });
    $('#hf-prevbtn').onclick = async () => {
      const rows = [...document.querySelectorAll('#ho-form tr[data-plan]')].filter(tr => tr.querySelector('.hf-on').checked);
      if (!rows.length) return alert('Tildá al menos un plan.');
      $('#hf-prev').innerHTML = '<div class="muted">Armando los mails…</div>';
      const cards = [];
      for (const tr of rows) {
        const pr = await getPlan(tr.dataset.plan); const email = tr.querySelector('.hf-resp').value.trim();
        const mp = pr.data.mailParticipants; const ppl = (mp?.emails || []).filter(e => e.toLowerCase() !== me.email.toLowerCase());
        cards.push(`<div class="hf-mailcard" data-mplan="${esc(pr.id)}"><b>${esc(pr.data.client?.name || pr.client_name)}</b> <span class="muted">· cadena “${esc(pr.data.mailThread || '')}”</span>
          <div class="rcpt"><div><b>Para:</b> ${ppl.length ? ppl.map(e => `<span class="chip">${esc(mp.names?.[e] ? `${mp.names[e]} <${e}>` : e)}</span>`).join(' ') : '<span class="muted">todas las personas que ya están en la cadena</span>'}</div>${email ? `<div><b>CC:</b> <span class="chip accent">${esc(email)}</span></div>` : ''}</div>
          <textarea class="input hf-mbody" rows="8">${esc(mailFor(pr, email))}</textarea></div>`);
      }
      $('#hf-prev').innerHTML = cards.join('');
    };
    $('#hf-noend').onchange = () => { $('#hf-until').disabled = $('#hf-noend').checked; };
    document.querySelectorAll('#ho-form .hf-resp').forEach(i => i.oninput = () => { if (i.value) i.closest('tr').querySelector('.hf-on').checked = true; });
    $('#hf-save').onclick = async () => {
      const noEnd = $('#hf-noend').checked; const until = noEnd ? null : $('#hf-until').value, from = $('#hf-from').value;
      if (!until && !noEnd) return alert('Poné la fecha de vuelta o marcá “sin fecha de vuelta”.');
      if (!S.hasPass && !$('#hf-cpass').value) return alert('Cargá la contraseña la primera vez (después queda guardada).');
      if (!$('#hf-cok').checked) return alert('Confirmá que las credenciales están OK.');
      const rows = [...document.querySelectorAll('#ho-form tr[data-plan]')].filter(tr => tr.querySelector('.hf-on').checked);
      if (!rows.length) return alert('Tildá al menos un plan.');
      const miss = rows.find(tr => !tr.querySelector('.hf-resp').value.trim()); if (miss) { alert('Falta el responsable en algún plan tildado.'); return miss.querySelector('.hf-resp').focus(); }
      const btn = $('#hf-save'); btn.disabled = true; btn.textContent = 'Compartiendo…';
      const creds = { ok: true, user: $('#hf-cuser').value.trim(), pass: $('#hf-cpass').value || undefined, cmb: $('#hf-cmb').value.trim() };
      let ok = 0; const errs = [];
      for (const tr of rows) {
        try {
          await api('/api/shares', { method: 'POST', body: { plan: tr.dataset.plan, email: tr.querySelector('.hf-resp').value.trim(), role: 'edit', handoff: true, reason: 'cover', from, until, noEnd,
            priority: tr.querySelector('.hf-prio').value, info: tr.querySelector('.hf-info').value, cards: tr.querySelector('.hf-cards').value, creds } });
          creds.pass = undefined; ok++;
        } catch (e) { errs.push(`${tr.querySelector('b').textContent}: ${e.message}`); }
      }
      let mails = 0;
      if ($('#hf-mail').checked) for (const tr of rows) {
        try {
          const pr = await getPlan(tr.dataset.plan); const data = pr.data;
          const to = []; // vacío = responder a todos los que ya están en la cadena
          const email = tr.querySelector('.hf-resp').value.trim();
          const edited = document.querySelector(`.hf-mailcard[data-mplan="${CSS.escape(pr.id)}"] .hf-mbody`);
          const body = edited ? edited.value : mailFor(pr, email);
          const sched = document.querySelector('input[name=hf-when]:checked').value === 'day' && from && from > D.today();
          await api('/api/reminders', { method: 'POST', body: { plan: pr.id, request: { kind: 'handoff', thread: data.mailThread || `${data.client.name} + Humand: Implementación`, to, cc: [email], body, mode: sched ? 'send' : 'draft', sendAt: sched ? new Date(`${from}T09:00:00-03:00`).toISOString() : null } } });
          mails++;
        } catch (e) { errs.push(`${tr.querySelector('b').textContent} (mail): ${e.message}`); }
      }
      toast(`Traspaso armado: ${ok} ${ok === 1 ? 'plan compartido' : 'planes compartidos'}${mails ? ` · ${mails} ${mails === 1 ? 'mail' : 'mails'} al cliente ${document.querySelector('input[name=hf-when]:checked')?.value === 'day' ? 'programados para el día que te vas' : 'en camino a tus borradores'}` : ''}`);
      if (errs.length) alert('No se pudieron compartir:\n' + errs.join('\n'));
      handoffView(res);
    };
  }

  // ---------- logo → color de marca ----------
  function processLogo(file) {
    return new Promise((res, rej) => {
      const fr = new FileReader();
      fr.onload = () => {
        if (file.type === 'image/svg+xml') return res({ dataUrl: fr.result, color: null });
        const img = new Image();
        img.onload = () => {
          const sc = Math.min(1, 480 / img.width, 160 / img.height);
          const c = document.createElement('canvas'); c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc);
          const x = c.getContext('2d'); x.drawImage(img, 0, 0, c.width, c.height);
          const d = x.getImageData(0, 0, c.width, c.height).data; const b = new Map();
          for (let i = 0; i < d.length; i += 16) { const [r, g, bl, a] = [d[i], d[i + 1], d[i + 2], d[i + 3]]; if (a < 200) continue; const mx = Math.max(r, g, bl), mn = Math.min(r, g, bl); if (mx < 40 || mn > 225 || mx - mn < 40) continue; const k = `${r >> 4},${g >> 4},${bl >> 4}`; const e = b.get(k) || { n: 0, r: 0, g: 0, b: 0 }; e.n++; e.r += r; e.g += g; e.b += bl; b.set(k, e); }
          let best = null; b.forEach(e => { if (!best || e.n > best.n) best = e; });
          const hex = best ? '#' + [best.r, best.g, best.b].map(v => Math.round(v / best.n).toString(16).padStart(2, '0')).join('') : null;
          res({ dataUrl: c.toDataURL('image/png'), color: hex });
        };
        img.onerror = () => rej(new Error('No se pudo leer la imagen'));
        img.src = fr.result;
      };
      fr.readAsDataURL(file);
    });
  }

  // ---------- nuevo plan ----------
  // ---------- importación desde HubSpot (botón de favoritos) ----------
  const HS_KEYWORDS = window.CATALOG.KEYWORDS;
  const dmyToIso = s => { const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(String(s || '').trim()); return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : ''; };
  const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  const countryCode = name => { const n = norm(name); const hit = COUNTRIES.find(([k, v]) => norm(v) === n || k.toLowerCase() === n); return hit ? hit[0] : ''; };
  function readHubspotHash() {
    const m = /#hs=([\w-]+)/.exec(location.hash); if (!m) return null;
    try { const b = m[1].replace(/-/g, '+').replace(/_/g, '/'); return JSON.parse(decodeURIComponent(escape(atob(b + '==='.slice((b.length + 3) % 4))))); } catch { return null; }
  }

  function wizard(hs) {
    const today = D.today();
    const w = { step: 1, name: '', logo: '', color: '', country: 'AR', start: D.add(D.monday(today), 7), golive: D.add(D.monday(today), 7 + 70), stages: {}, integrations: [], contacts: [] };
    MODULES.forEach(m => w.stages[m.key] = 'off');
    if (hs) {
      w.hs = hs; w.name = hs.name || ''; w.countryDetected = hs.country || '';
      w.country = countryCode(hs.country) || 'AR'; w.countryOk = false;
      if (Array.isArray(hs.contacts) && hs.contacts.length) { w.contacts = hs.contacts.map(c => ({ name: c.name || '', email: c.email || '', role: c.role || '' })); w.contactsFromHs = true; w.contactsOk = false; }
      const st0 = dmyToIso(hs.implDate), gl0 = dmyToIso(hs.launch);
      if (st0) w.start = st0; if (gl0 && gl0 > w.start) w.golive = gl0;
      w.suggested = Object.keys(HS_KEYWORDS).filter(k => MODULES.some(m => m.key === k) && HS_KEYWORDS[k].test(hs.kickoff || ''));
      w.suggested.forEach(k => { w.stages[k] = 'e1'; });
      if (hs.integrations) w.integrations.push({ name: hs.integrations, desc: hs.intModules || '' });
    }
    const hsBox = () => {
      const h = w.hs; if (!h) return '';
      const pilot = Number(h.pilot) > 0 ? `Sí · ${h.pilot} ${Number(h.pilot) === 1 ? 'mes' : 'meses'}` : 'No';
      const items = [['Etapa del deal', h.stage], ['CX Stage', h.cxStage], ['Piloto', pilot], ['Account Executive', h.ae], ['Onboarding Leader', h.leader], ['Usuarios', h.users], ['Add-ons', h.addons], ['Herramientas de RR. HH.', h.hrTools], ['Contactos', (h.contacts || []).length ? `${h.contacts.length} (los confirmás en el paso 3)` : '']].filter(x => x[1]);
      return `<div class="hs-box"><div class="row" style="justify-content:space-between"><b>🟠 Datos importados de HubSpot</b><a href="${esc(h.url)}" target="_blank" rel="noopener" style="font-size:12px">Ver deal →</a></div>
        <div class="hs-grid">${items.map(([k, v]) => `<div><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('')}</div>
        ${h.kickoff ? `<details><summary>Información del kick-off (cargada por el AE)</summary><div class="hs-kick">${esc(h.kickoff)}</div></details>` : '<div class="muted" style="font-size:12px">El deal no tiene información del kick-off cargada.</div>'}</div>`;
    };
    const draw = () => {
      $('#app').innerHTML = `<div style="max-width:760px;margin:32px auto"><div class="card" style="display:flex;flex-direction:column;gap:16px">
        <div class="steps"><span class="on"></span><span class="${w.step >= 2 ? 'on' : ''}"></span><span class="${w.step >= 3 ? 'on' : ''}"></span></div>
        ${w.step === 1 ? step1() : w.step === 2 ? step2() : step3()}
        <div class="row" style="justify-content:space-between"><button class="btn ghost" id="back">${w.step === 1 ? 'Cancelar' : '← Atrás'}</button><button class="btn" id="next">${w.step === 3 ? 'Crear plan' : 'Siguiente →'}</button></div>
      </div></div>`;
      bind();
    };
    const step1 = () => `<h2 style="font-size:20px">Datos del cliente</h2>${hsBox()}
      <label class="field"><span>Nombre de la empresa</span><input class="input" id="w-name" value="${esc(w.name)}" placeholder="Ej.: Estafeta"></label>
      <label class="field"><span>Logo (opcional) · si no lo cargás se muestra el nombre</span><input type="file" class="input" id="w-logo" accept="image/*"></label>
      <div class="logo-prev">${w.logo ? `<img src="${w.logo}" alt="">` : `<b style="font-size:20px;color:${esc(w.color || '#496be3')}">${esc(w.name || 'Nombre de la empresa')}</b>`}
        <span style="flex:1"></span><label class="row" style="gap:6px;font-size:12px">Color de marca <input type="color" id="w-color" value="${esc(w.color || '#496be3')}" style="width:40px;height:30px;border:0;background:none"></label></div>
      <div class="grid3">
        <label class="field"><span>País (feriados)</span><select class="input" id="w-country">${COUNTRIES.map(([k, v]) => `<option value="${k}" ${w.country === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
        <label class="field"><span>Inicio de implementación</span><input type="date" class="input" id="w-start" value="${w.start}"></label>
        <label class="field"><span>Go-live previsto</span><input type="date" class="input" id="w-golive" value="${w.golive}"></label>
      </div>${w.hs ? `<label class="switch hs-confirm ${w.countryOk ? 'ok' : ''}"><input type="checkbox" id="w-country-ok" ${w.countryOk ? 'checked' : ''}> <span>Confirmo el país${w.countryDetected ? ` (HubSpot dice: <b>${esc(w.countryDetected)}</b>${countryCode(w.countryDetected) ? '' : ' — no está en la lista, elegilo arriba'})` : ' (HubSpot no lo informa, elegilo arriba)'}</span></label>` : ''}`;
    const step2 = () => `<h2 style="font-size:20px">Módulos</h2>
      <p class="muted" style="font-size:13px">Etapa 1 entra al cronograma (escalonado automáticamente) · Etapa 2 queda como post-lanzamiento. Después podés reordenar y mover todo desde el Gantt.</p>
      <div class="row"><button class="btn sm ghost" id="all1">Todos a Etapa 1</button><button class="btn sm ghost" id="none">Ninguno</button></div>
      <div class="modgrid">${CATS.map(c => `<div class="cat">${esc(c)}</div>${MODULES.filter(m => m.cat === c).map(m => `<div class="mod"><span>${esc(m.name)}${(w.suggested || []).includes(m.key) ? ' <span class="sug" title="Mencionado en el kick-off de HubSpot">kick-off</span>' : ''}</span><span class="seg">${[['e1', 'Etapa 1'], ['e2', 'Etapa 2'], ['off', '—']].map(([k, l]) => `<button class="${k} ${w.stages[m.key] === k ? 'on' : ''}" data-k="${m.key}" data-v="${k}">${l}</button>`).join('')}</span></div>`).join('')}`).join('')}</div>`;
    const step3 = () => `<h2 style="font-size:20px">Integraciones y contactos</h2>
      <p class="muted" style="font-size:13px">¿El cliente integra algún sistema (SAP, Workday, nómina, SSO…)? Corre en paralelo a los módulos.</p>
      <div id="ints" style="display:flex;flex-direction:column;gap:6px">${w.integrations.map((it, i) => `<div class="row" style="gap:6px"><input class="input" data-i="${i}" data-f="name" value="${esc(it.name)}" placeholder="Sistema (ej.: SAP)" style="flex:1"><input class="input" data-i="${i}" data-f="desc" value="${esc(it.desc)}" placeholder="Qué se integra (ej.: altas, bajas y estructura)" style="flex:2"><button class="icon-btn" data-rmi="${i}">✕</button></div>`).join('')}</div>
      <button class="btn sm ghost" id="addi" style="align-self:flex-start">＋ Agregar integración</button>
      <h3 style="font-size:16px;margin-top:8px">Contactos del cliente <span class="muted" style="font-weight:400;font-size:13px">(para recordatorios por mail · opcional)</span></h3>
      <div id="cts" style="display:flex;flex-direction:column;gap:6px">${w.contacts.map((c, i) => `<div class="row" style="gap:6px"><input class="input" data-c="${i}" data-f="name" value="${esc(c.name)}" placeholder="Nombre" style="flex:1"><input class="input" data-c="${i}" data-f="email" value="${esc(c.email)}" placeholder="mail" style="flex:1.4"><input class="input" data-c="${i}" data-f="role" value="${esc(c.role)}" placeholder="Rol" style="flex:.8"><button class="icon-btn" data-rmc="${i}">✕</button></div>`).join('')}</div>
      <button class="btn sm ghost" id="addc" style="align-self:flex-start">＋ Agregar contacto</button>
      <label class="field" style="margin-top:8px"><span>Asunto de la cadena de mails con el cliente <span class="muted">(de ahí se cargan las minutas y ahí se responden los recordatorios)</span></span><input class="input" id="w-thread" value="${esc(w.thread || `${w.name} + Humand: Implementación`)}"></label>
      ${w.contactsFromHs ? `<label class="switch hs-confirm ${w.contactsOk ? 'ok' : ''}"><input type="checkbox" id="w-contacts-ok" ${w.contactsOk ? 'checked' : ''}> <span>Verifiqué los contactos que vienen de HubSpot (nombre, mail y rol)</span></label>` : ''}`;
    const read = () => {
      if (w.step === 1) { if ($('#w-country-ok')) w.countryOk = $('#w-country-ok').checked; w.name = $('#w-name').value.trim(); w.country = $('#w-country').value; w.start = $('#w-start').value; w.golive = $('#w-golive').value; w.color = $('#w-color').value; }
      if (w.step === 3) {
        document.querySelectorAll('[data-i]').forEach(i => w.integrations[i.dataset.i][i.dataset.f] = i.value.trim());
        document.querySelectorAll('[data-c]').forEach(i => w.contacts[i.dataset.c][i.dataset.f] = i.value.trim());
        if ($('#w-contacts-ok')) w.contactsOk = $('#w-contacts-ok').checked;
        if ($('#w-thread')) w.thread = $('#w-thread').value.trim();
      }
    };
    const bind = () => {
      $('#back').onclick = () => { read(); if (w.step === 1) return listView(); w.step--; draw(); };
      $('#next').onclick = async () => {
        read();
        if (w.step === 1) { if (!w.name) return $('#w-name').focus(); if (w.hs && !w.countryOk) { alert('Confirmá el país del cliente antes de seguir (define los feriados del cronograma).'); return $('#w-country-ok').focus(); } if (!w.start || !w.golive || w.golive <= w.start) return alert('Revisá las fechas: el go-live tiene que ser posterior al inicio.'); }
        if (w.step === 2 && !Object.values(w.stages).includes('e1')) return alert('Elegí al menos un módulo para la Etapa 1.');
        if (w.step < 3) { w.step++; return draw(); }
        if (w.contactsFromHs && !w.contactsOk) { alert('Verificá los contactos que vinieron de HubSpot antes de crear el plan.'); return $('#w-contacts-ok').focus(); }
        const data = buildPlan({
          client: { name: w.name, logo: w.logo, brandColor: w.color, contacts: w.contacts.filter(c => c.name || c.email) },
          humand: { name: me.name, email: me.email }, start: w.start, golive: w.golive, country: w.country,
          moduleKeys: MODULES.filter(m => w.stages[m.key] === 'e1').map(m => m.key),
          stage2Keys: MODULES.filter(m => w.stages[m.key] === 'e2').map(m => m.key),
          integrations: w.integrations.filter(i => i.name),
        });
        data.mailThread = w.thread || `${w.name} + Humand: Implementación`;
        if (w.hs) { const { contacts, ...hsRest } = w.hs; data.hubspot = { ...hsRest, countryConfirmed: w.country, contactsConfirmed: !!w.contactsOk, importedAt: new Date().toISOString(), importedBy: me.email }; }
        $('#next').disabled = true;
        try { const j = await api('/api/plans', { method: 'POST', body: { data } }); location.href = `/p/${j.plan.id}`; }
        catch (e) { $('#next').disabled = false; alert(e.message); }
      };
      if (w.step === 1) {
        $('#w-logo').onchange = async e => { read(); try { const r = await processLogo(e.target.files[0]); w.logo = r.dataUrl; if (r.color) w.color = r.color; draw(); } catch (err) { alert(err.message); } };
        $('#w-name').oninput = () => { if (!w.logo) { w.name = $('#w-name').value; $('.logo-prev b').textContent = w.name || 'Nombre de la empresa'; } };
        $('#w-color').oninput = e => { w.color = e.target.value; const b = $('.logo-prev b'); if (b) b.style.color = w.color; };
      }
      if (w.step === 2) {
        document.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { w.stages[b.dataset.k] = b.dataset.v; draw(); });
        $('#all1').onclick = () => { MODULES.forEach(m => w.stages[m.key] = 'e1'); draw(); };
        $('#none').onclick = () => { MODULES.forEach(m => w.stages[m.key] = 'off'); draw(); };
      }
      if (w.step === 3) {
        $('#addi').onclick = () => { read(); w.integrations.push({ name: '', desc: '' }); draw(); };
        $('#addc').onclick = () => { read(); w.contacts.push({ name: '', email: '', role: '' }); draw(); };
        document.querySelectorAll('[data-rmi]').forEach(b => b.onclick = () => { read(); w.integrations.splice(+b.dataset.rmi, 1); draw(); });
        document.querySelectorAll('[data-rmc]').forEach(b => b.onclick = () => { read(); w.contacts.splice(+b.dataset.rmc, 1); draw(); });
      }
    };
    draw();
  }

  async function boot() {
    const qs = new URLSearchParams(location.search);
    const hs = readHubspotHash();
    if (hs) { store.set('hu_hs', JSON.stringify(hs)); history.replaceState(null, '', location.pathname + location.search); }
    const back = qs.get('volver'); if (back) store.set('hu_back', back);
    try { const j = await api('/api/me'); me = j.user; cfg = j.config || {}; } catch { me = null; }
    const magic = qs.get('acceso');
    if (magic) {
      history.replaceState(null, '', '/');
      try { return afterLogin(await api('/api/login', { method: 'POST', body: { magic } })); } catch (e) { return loginView(e.message); }
    }
    if (!me) return loginView();
    let pending = null; try { pending = JSON.parse(store.get('hu_hs') || 'null'); } catch { } store.set('hu_hs', null);
    if (pending) return fromHubspot(pending);
    listView();
  }

  // Botón de HubSpot: si el deal ya tiene plan, ofrece ACTUALIZAR sus datos (HubSpot es la fuente de la verdad);
  // si no, abre el asistente para crearlo.
  async function fromHubspot(hs) {
    const deal = (/0-3\/(\d+)/.exec(hs.url || '') || [])[1];
    let found = null;
    if (deal) { try { const r = await api('/api/plans'); found = [...r.mine, ...r.shared, ...(r.team || [])].find(p => p.summary.hsDeal === deal); } catch {} }
    if (!found) return wizard(hs);
    if (!confirm(`El deal ya tiene plan: ${found.client_name}.\n\n¿Actualizar sus datos de HubSpot (etapa, piloto, AE, users, add-ons, kick-off y contactos nuevos)?\n\nCancelar = crear un plan nuevo igual.`)) return wizard(hs);
    try {
      const j = await api(`/api/plan?id=${encodeURIComponent(found.id)}`); const data = j.plan.data;
      const { contacts, ...rest } = hs; const old = data.hubspot || {};
      const changed = Object.keys(rest).filter(k => rest[k] && rest[k] !== old[k] && !['v', 'url'].includes(k));
      data.hubspot = { ...old, ...Object.fromEntries(Object.entries(rest).filter(([, v]) => v)), updatedAt: new Date().toISOString(), updatedBy: me.email };
      const have = new Set((data.client.contacts || []).map(c => (c.email || c.name || '').toLowerCase()));
      const add = (contacts || []).filter(c => !have.has((c.email || c.name || '').toLowerCase()));
      if (add.length) data.client.contacts = [...(data.client.contacts || []), ...add.map(c => ({ name: c.name || '', email: c.email || '', role: c.role || '' }))];
      await api(`/api/plan?id=${encodeURIComponent(found.id)}`, { method: 'PUT', body: { data, expectedUpdatedAt: j.plan.updated_at } });
      store.set('hu_toast', `HubSpot actualizado: ${changed.length ? changed.length + ' datos cambiaron' : 'sin cambios en los datos'}${add.length ? ` · ${add.length} contacto(s) nuevo(s) para revisar` : ''}`);
      location.href = `/p/${encodeURIComponent(found.id)}`;
    } catch (e) { alert('No se pudo actualizar: ' + e.message); listView(); }
  }
  boot();
})();
