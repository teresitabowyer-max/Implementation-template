/* Plan de implementación — secciones: integraciones, etapa 2, reuniones, minutas, producto. */
(function () {
  const P = window.P; const st = P.st; const esc = P.esc;
  const { D, MODULES } = window.CATALOG;
  const V = P.views = {};

  // ---------- integraciones ----------
  V.integrations = () => {
    if (!P.show('showIntegrations')) return '';
    const ints = st.data.rows.filter(r => r.type === 'integration');
    if (!ints.length && !P.editing()) return '';
    const ed = P.editing();
    return `<div class="section-title"><h2>Integraciones</h2><span class="muted">· sistemas que se conectan con Humand durante la implementación</span>${P.hiddenForClient('showIntegrations')}
      ${ed ? `<div class="actions no-print"><button class="btn sm ghost" data-act="add-integration">＋ Agregar integración</button></div>` : ''}</div>
      ${ints.length ? `<div class="integ">${ints.map(r => {
        const it = r.integration || {}; const s = P.rowStatus(r);
        const nm = it.name || r.name.replace(/^Integraci[oó]n con /i, '');
        const chipCls = { ok: 'ok', late: 'err', moved: 'warn', run: 'info', pend: '' }[s.k];
        return `<div class="card">
          <h3><span class="sys">${esc(nm.slice(0, 3).toUpperCase())}</span>${esc(nm)}</h3>
          <p class="muted" style="font-size:13px">${esc(it.desc || 'Integración en paralelo a la configuración de módulos.')}</p>
          <div class="row" style="gap:6px;margin-top:4px">
            <span class="chip ${chipCls}">${esc(s.label)}</span>
            ${r.start ? `<span class="chip">${D.short(r.start)} → ${D.short(r.end || r.start)}</span>` : ''}
            ${it.type ? `<span class="chip accent">${esc(it.type)}</span>` : ''}
            ${ed ? `<button class="icon-btn" data-editrow="${r.id}" style="margin-left:auto">✎ Editar</button>` : ''}
          </div></div>`;
      }).join('')}</div>` : `<div class="empty">¿El cliente tiene alguna integración (SAP, Workday, nómina, SSO…)? Agregala para que corra en paralelo en el cronograma.</div>`}`;
  };

  // ---------- etapa 2 ----------
  V.stage2 = () => {
    const ed = P.editing();
    const keys = st.data.stage2 || [];
    const mods = keys.map(k => MODULES.find(m => m.key === k)).filter(Boolean);
    const rows = st.data.postRows || [];
    if (!mods.length && !rows.length) return ed ? `<div class="section-title"><h2>Post-lanzamiento</h2><span class="muted">· todavía vacío: usá ⤵ en una fila del cronograma o "Pasar módulos a post-lanzamiento" para mandar acá lo que se deja para después del go-live</span></div>` : '';
    const chip = (name, hc, back, hu) => `<span class="post-chip">${hc ? `<a href="${esc(hc)}" target="_blank" rel="noopener">${esc(name)}</a>` : esc(name)}${hu ? ` <a class="hu-link" href="${esc(hu)}" target="_blank" rel="noopener" title="Curso en Humand University">🎓</a>` : ''}${ed ? `<button class="icon-btn" data-frompost="${esc(back)}" title="Volver al cronograma">↩</button>` : ''}</span>`;
    return `<div class="section-title"><h2>Post-lanzamiento</h2><span class="muted">· módulos a implementar en una segunda etapa${ed ? ' · ↩ los vuelve a poner en el cronograma' : ''}</span></div>
      <div class="row" style="gap:8px;flex-wrap:wrap">${rows.map(r => chip(r.name, r.hc, r.id, P.huOf(r))).join('')}${mods.map(m => chip(m.name, m.hc, 'key:' + m.key, m.hu)).join('')}</div>`;
  };

  // ---------- reuniones: dedicación + agenda ----------
  V.reuniones = () => {
    const d = st.data; const ed = P.editing();
    let html = '';
    if (P.show('showDedication')) {
      const dd = d.dedication;
      const ce = k => ed ? `contenteditable="true" data-ded="${k}"` : '';
      const roles = dd.roles || {};
      const role = (k, f, def) => `<${f === 'name' ? 'b' : 'div class="muted" style="font-size:12px"'} ${ed ? `contenteditable="true" data-role="${k}.${f}"` : ''}>${esc(roles[k]?.[f] || def)}</${f === 'name' ? 'b' : 'div'}>`;
      html += `<div class="section-title"><h2>Estructura de trabajo y reuniones</h2>${ed ? P.help('Todo lo de esta tarjeta se edita haciendo clic en el texto: porcentaje, descripción, nombres de las etapas, roles y horas. Se guarda solo.') : ''}${ed ? '<span class="muted">· ✎ hacé clic en cualquier texto para editarlo</span>' : ''}${P.hiddenForClient('showDedication')}</div>
      <div class="card"><div class="dedic">
        <div><div class="big"><span ${ce('percent')}>${esc(dd.percent ?? 30)}</span>%</div><div class="muted">dedicación promedio</div></div>
        <div><h3 style="font-size:16px;margin-bottom:6px">Dedicación esperada del equipo ${esc(d.client.name)} durante la implementación</h3>
          <p style="color:var(--text-2);font-size:13px" ${ce('text')}>${esc(dd.text || '')}</p></div>
      </div>
      <div style="overflow-x:auto"><table class="dedic-t"><thead><tr><th>Rol</th>${(dd.phases || []).map((p, i) => `<th ${ed ? `contenteditable="true" data-ph="${i}.name"` : ''}>${esc(p.name)}</th>`).join('')}</tr></thead>
        <tbody>
          <tr><td>${role('client', 'name', `Equipo ${d.client.name}`)}${role('client', 'desc', 'Configura la plataforma con guía de Humand')}</td>${(dd.phases || []).map((p, i) => `<td ${ed ? `contenteditable="true" data-ph="${i}.client"` : ''}>${esc(p.client)}</td>`).join('')}</tr>
          <tr><td>${role('humand', 'name', 'Equipo Humand')}${role('humand', 'desc', 'Capacitación, guía y soporte técnico')}</td>${(dd.phases || []).map((p, i) => `<td ${ed ? `contenteditable="true" data-ph="${i}.humand"` : ''}>${esc(p.humand)}</td>`).join('')}</tr>
          ${(dd.extraRoles || []).map(x => `<tr><td><b ${ed ? `contenteditable="true" data-xrole="${x.id}.name"` : ''}>${esc(x.name || 'Nuevo rol')}</b><div class="muted" style="font-size:12px" ${ed ? `contenteditable="true" data-xrole="${x.id}.desc"` : ''}>${esc(x.desc || (ed ? 'Qué hace en la implementación' : ''))}</div></td>${(dd.phases || []).map((p, i) => `<td ${ed ? `contenteditable="true" data-xph="${x.id}.${i}"` : ''}>${esc((x.vals || {})[i] || '')}</td>`).join('')}${ed ? `<td class="no-print" style="width:28px"><button class="icon-btn" data-delxrole="${x.id}" title="Quitar este rol">✕</button></td>` : ''}</tr>`).join('')}
        </tbody></table></div>
      ${ed ? '<div class="row no-print" style="gap:6px;margin-top:8px"><button class="btn sm ghost" data-act="ded-role">＋ Agregar rol</button><button class="btn sm ghost" data-act="ded-add">＋ Agregar etapa</button><button class="btn sm ghost" data-act="ded-del">− Quitar la última etapa</button></div>' : ''}</div>`;
    }
    if (P.show('showOwners')) html += V.owners();
    if (P.show('showAgenda')) {
      html += `<div class="section-title"><h2>Agenda semanal</h2><span class="muted">· cada reunión abre con 10 minutos de preguntas y dudas · hacé clic para desplegar</span>${P.hiddenForClient('showAgenda')}</div>
        <div class="agenda">${V.agendaWeeks()}</div>`;
    }
    return html;
  };

  // ---------- responsables por módulo: se arma solo con el cronograma; solo se completa quién ----------
  const OWN_COLORS = ['#e8590c', '#c2255c', '#7048e8', '#2b8a3e', '#1971c2', '#0c8599', '#a61e4d', '#5f3dc4'];
  const ownColor = n => { let h = 0; for (const c of String(n).toLowerCase()) h = (h * 31 + c.charCodeAt(0)) >>> 0; return OWN_COLORS[h % OWN_COLORS.length]; };
  const ownPill = n => n ? `<span class="own-pill" style="--c:${ownColor(n)}">${esc(n)}</span>` : '';
  const XSTATUS = { pend: ['Pendiente', 'pend'], run: ['En proceso', 'run'], ok: ['Listo', 'ok'] };
  V.owners = () => {
    const d = st.data; const ed = P.editing();
    const rows = d.rows.filter(r => ['module', 'integration', 'custom'].includes(r.type)).sort((a, b) => (a.start || '').localeCompare(b.start || ''));
    const extra = d.ownersExtra || [];
    if (!rows.length && !extra.length && !ed) return '';
    const stLbl = r => { const s = P.rowStatus(r); return { ok: ['Listo', 'ok'], late: ['Atrasado', 'late'], moved: ['En proceso', 'run'], run: ['En proceso', 'run'], pend: ['Pendiente', 'pend'] }[s.k]; };
    const ownerCell = (attr, v) => ed ? `<span class="own-edit ${v ? '' : 'empty'}" contenteditable="true" ${attr} data-placeholder="${v ? '' : '+ responsable'}" style="${v ? `--c:${ownColor(v)}` : ''}">${esc(v || '')}</span>` : (ownPill(v) || '<span class="muted">—</span>');
    const tr = (name, owner, [lbl, cls], due, extraCells = '') => `<tr><td><b>${name}</b><div>${owner}</div></td><td><span class="own-st ${cls}">${lbl}</span></td><td>${due}</td>${extraCells}</tr>`;
    const body = rows.map(r => tr(esc(r.name), ownerCell(`data-rowowner="${r.id}"`, r.owner), stLbl(r), (r.end || r.start) ? D.short(r.end || r.start) : '—', ed ? '<td class="no-print"></td>' : '')).join('')
      + extra.map(x => tr(ed ? `<span contenteditable="true" data-ox="${x.id}.name">${esc(x.name || '')}</span>` : esc(x.name || ''), ownerCell(`data-ox="${x.id}.owner"`, x.owner),
        ed ? [`<select class="own-sel" data-oxs="${x.id}">${Object.entries(XSTATUS).map(([k, [l]]) => `<option value="${k}" ${x.status === k ? 'selected' : ''}>${l}</option>`).join('')}</select>`, ''] : (x.status === 'pend' || !x.status) && x.due && x.due < P.today ? ['Atrasado', 'late'] : XSTATUS[x.status || 'pend'],
        ed ? `<input type="date" class="input own-date" data-oxd="${x.id}" value="${esc(x.due || '')}">` : (x.due ? D.short(x.due) : '—'),
        ed ? `<td class="no-print"><button class="icon-btn" data-delox="${x.id}" title="Quitar fila">✕</button></td>` : '')).join('');
    return `<div class="section-title"><h2>Responsables</h2>${ed ? P.help('Las filas de los módulos salen solas del cronograma: el estado y la fecha se actualizan con el Gantt. Solo completá quién es responsable del lado del cliente. Para algo que no está en el cronograma (ej.: carga de usuarios, aprobación de RR. HH.), usá ＋ Agregar fila.') : ''}<span class="muted">· quién lleva cada módulo del lado de ${esc(d.client.name)}</span>${P.hiddenForClient('showOwners')}</div>
      <div class="card"><table class="own-t"><thead><tr><th>Módulo o tarea</th><th>Estado</th><th>Fecha</th>${ed ? '<th class="no-print"></th>' : ''}</tr></thead><tbody>${body || `<tr><td colspan="4" class="muted">Todavía no hay módulos en el cronograma.</td></tr>`}</tbody></table>
      ${ed ? '<div class="row no-print" style="margin-top:8px"><button class="btn sm ghost" data-act="own-add">＋ Agregar fila</button></div>' : ''}</div>`;
  };

  V.weekInfo = w => {
    const rows = st.data.rows.filter(r => r.start);
    const inW = s => s >= w.mon && s <= w.sun;
    const starting = rows.filter(r => inW(r.start));
    const ending = rows.filter(r => !inW(r.start) && inW(r.end || r.start));
    const running = rows.filter(r => r.start < w.mon && (r.end || r.start) > w.sun);
    const short = r => r.type === 'module' ? r.name.split(' (')[0] : r.type === 'integration' ? (r.integration?.name || r.name) : (r.label || r.name);
    const parts = [];
    starting.forEach(r => parts.push(r.type === 'integration' ? 'Arranque ' + (r.integration?.name || short(r)) : r.type === 'module' ? short(r) : r.name));
    ending.filter(r => r.type !== 'module').forEach(r => parts.push(r.name));
    if (!parts.length) ending.filter(r => r.type === 'module').forEach(r => parts.push('Cierre ' + short(r)));
    const title = parts.length ? [...new Set(parts)].slice(0, 4).join(' · ') : running.length ? 'Continuación de ' + running.filter(r => r.type === 'module').map(short).slice(0, 3).join(', ') : 'Seguimiento';
    // Temas de la llamada: lo que arranca o sigue en curso esa semana. Lo que ya cierra (se vio en la llamada anterior)
    // queda en la línea "Cierran", salvo que esa semana no haya nada más.
    const chips = [...new Set([...starting, ...running].map(short))];
    if (!chips.length) ending.forEach(r => chips.push(short(r)));
    return { starting, ending, running, title, chips };
  };

  V.agendaWeeks = () => {
    const d = st.data; const ed = P.editing();
    const hol = P.holidays();
    const gl = d.dates.golive ? D.monday(d.dates.golive) : null;
    return P.weeks().filter(w => !gl || w.mon <= gl).map(w => {
      const info = V.weekInfo(w); const ov = d.agenda[w.mon] || {};
      const cur = P.today >= w.mon && P.today <= w.sun;
      const hs = hol.filter(h => h.date >= w.mon && h.date <= w.sun);
      const li = (label, arr) => arr.length ? `<div><b>${label}:</b> ${arr.map(r => esc(r.name)).join(' · ')}</div>` : '';
      return `<details class="wk ${cur ? 'current' : ''}" ${cur || st.printing ? 'open' : ''}>
        <summary><div class="wn"><b>S${w.i}</b><small>${D.range(w.mon, w.sun)}</small></div>
          <div><div class="wt">${esc(ov.title || info.title)}</div><div class="chips">${info.chips.map(c => `<span class="chip accent">${esc(c)}</span>`).join('')}${hs.map(h => `<span class="chip err">Feriado ${D.short(h.date)}</span>`).join('')}${cur ? '<span class="chip ok">Semana actual</span>' : ''}</div></div>
          <span class="arrow">▸</span></summary>
        <div class="body">
          ${li('Arrancan', info.starting)}${li('Continúan', info.running)}${li('Cierran', info.ending)}
          ${hs.map(h => `<div style="color:var(--err-700)">📅 ${D.short(h.date)} · ${esc(h.name)} (feriado)</div>`).join('')}
          ${ed ? `<div class="grid2 no-print" style="margin-top:6px">
              <label class="field"><span>Título de la semana (opcional)</span><input class="input" data-ag="${w.mon}.title" value="${esc(ov.title || '')}" placeholder="${esc(info.title)}"></label>
              <label class="field"><span>Temario / notas para el cliente</span><textarea class="input" data-ag="${w.mon}.notes" rows="2">${esc(ov.notes || '')}</textarea></label></div>`
          : ov.notes ? `<div style="white-space:pre-wrap;color:var(--text)">${esc(ov.notes)}</div>` : ''}
        </div></details>`;
    }).join('');
  };

  // ---------- minutas y tareas ----------
  V.minutas = () => {
    const d = st.data; const ed = P.editing();
    const list = [...d.minutas].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    const allTasks = list.flatMap(m => m.tasks || []);
    const done = allTasks.filter(t => t.done).length;
    let html = `<div class="section-title"><h2>Minutas y tareas</h2><span class="muted">· acuerdos de cada reunión y próximos pasos${allTasks.length ? ` · ${done}/${allTasks.length} tareas completadas` : ''}</span>${P.hiddenForClient('showMinutas')}
      ${ed ? `<div class="actions no-print"><button class="btn sm ghost" data-act="copy-wa-min" title="Mensaje con el link y las tareas pendientes para el grupo de WhatsApp">💬 Mensaje WhatsApp</button><button class="btn sm ghost" data-act="send-reminder" title="Arma el mail de recordatorio en tu cadena con el cliente">✉ Enviar recordatorio</button><button class="btn sm" data-act="new-minuta">＋ Nueva minuta</button></div>` : ''}</div>
      ${ed ? `<p class="muted no-print" style="font-size:12px;margin:-6px 0 10px">Las minutas que mandás por mail en la cadena “${esc(d.mailThread)}” se cargan solas cada día (tarea programada). También podés pegar una con “＋ Nueva minuta”.</p>` : ''}`;
    if (list.length && allTasks.length && P.clientCanCheck()) html += `<p class="client-hint no-print">☑ Marcá tus tareas a medida que las completes. El equipo de Humand lo ve al instante.</p>`;
    if (!list.length) return html + `<div class="empty">${ed ? 'Pegá la minuta de la reunión y detectamos las tareas automáticamente. Después podés programar recordatorios por mail.' : 'Todavía no hay minutas cargadas.'}</div>`;
    html += `<div style="display:flex;flex-direction:column;gap:16px">${list.map(m => `
      <article class="minuta">
        <header><div style="flex:1"><div class="row" style="gap:8px;margin-bottom:4px"><span class="chip accent">${m.date ? D.long(m.date) : 'Sin fecha'}</span></div><h3>${esc(m.title || 'Reunión')}</h3>${m.url ? `<a class="src-link" href="${esc(m.url)}" target="_blank" rel="noopener">🎥 Ver la grabación de la reunión</a>` : ''}</div>
          ${ed ? `<button class="icon-btn" data-minuta="${m.id}" title="Editar minuta">✎ Editar</button><button class="icon-btn" data-delminuta="${m.id}" title="Eliminar">🗑</button>` : ''}</header>
        ${m.summary ? `<div class="sum">${esc(m.summary)}</div>` : ''}
        ${(m.tasks || []).length ? `<div style="display:flex;flex-direction:column;gap:6px">${m.tasks.map(t => V.task(m, t)).join('')}</div>` : ''}
        ${V.hcLinks(m)}
      </article>`).join('')}</div>`;
    return html;
  };

  // Links del Help Center de lo que se vio en la reunión: módulos nombrados en la minuta (o elegidos a mano).
  const normTxt = x => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  V.minutaModules = m => {
    if (Array.isArray(m.hcKeys)) return m.hcKeys.map(k => MODULES.find(x => x.key === k)).filter(Boolean);
    const txt = [m.title, m.summary, ...(m.tasks || []).map(t => t.text)].join(' ');
    const n = normTxt(txt); const KW = window.CATALOG.KEYWORDS || {};
    return MODULES.filter(x => x.hc && (n.includes(normTxt(x.name.split(' (')[0])) || (KW[x.key] && KW[x.key].test(txt))));
  };
  V.hcLinks = m => {
    const mods = V.minutaModules(m); if (!mods.length) return '';
    return `<div class="hc-links"><b>📘 Para profundizar en el Help Center</b>${mods.map(x => `<a class="chip accent" href="${esc(x.hc)}" target="_blank" rel="noopener">${esc(x.name)}</a>`).join('')}</div><div class="hc-links"><b>🎓 Cursos en Humand University</b>${mods.filter(x => x.hu).map(x => `<a class="chip" href="${esc(x.hu)}" target="_blank" rel="noopener">${esc(x.name)}</a>`).join('')}</div>`;
  };

  V.task = (m, t) => {
    const ed = P.editing();
    const late = !t.done && t.due && t.due < P.today;
    const rem = (st.reminders || []).filter(r => r.status === 'scheduled' && (r.task_id || '').split(',').includes(t.id));
    return `<div class="task ${t.done ? 'done' : ''}">
      <input type="checkbox" class="check" data-task="${m.id}:${t.id}" ${t.done ? 'checked' : ''} ${ed || P.clientCanCheck() ? '' : 'disabled'} title="${t.done ? 'Hecha' : ed || P.clientCanCheck() ? 'Marcar como hecha' : 'Pendiente'}">
      <div><div class="tt">${esc(t.text)}</div>
        <div class="tm">${t.owner ? `<span class="chip">👤 ${esc(t.owner)}</span>` : ''}${t.due ? `<span class="chip ${late ? 'err' : t.done ? 'ok' : ''}">📅 ${D.short(t.due)}${late ? ' · vencida' : ''}</span>` : ''}${t.done && t.doneAt ? `<span class="chip ok">✓ ${D.short(t.doneAt)}${t.doneBy === 'cliente' ? ' · marcada por el cliente' : ''}</span>` : ''}${ed && rem.length ? `<span class="chip warn">🔔 ${rem.map(r => D.short(r.send_at.slice(0, 10))).join(', ')}</span>` : ''}</div></div>
      ${ed ? `<div class="ta"><button class="icon-btn bell ${rem.length ? 'on' : ''}" data-remind="${m.id}:${t.id}" title="Recordatorio por mail">🔔</button></div>` : '<span></span>'}
    </div>`;
  };

  // ---------- producto (Notion) ----------
  const notionToPlan = () => {
    const map = new Map();
    const keys = [...st.data.rows.filter(r => r.type === 'module').map(r => r.key), ...(st.data.stage2 || [])];
    keys.forEach(k => { const m = MODULES.find(x => x.key === k); if (m) m.notion.forEach(n => { if (!map.has(n)) map.set(n, m.name); }); });
    if (st.data.rows.some(r => r.type === 'integration')) map.set('Integrations', 'Integraciones');
    return map;
  };

  P.loadUpdates = async () => {
    const map = notionToPlan();
    if (!map.size) { st.updates = []; st.updatesState = 'done'; return; }
    st.updatesState = 'loading';
    try {
      const j = await P.api(`/api/notion-updates?days=${st.data.updates.days || 120}&modules=${encodeURIComponent([...map.keys()].join('|'))}`);
      st.updates = j.items || []; st.updatesState = j.configured === false ? 'unconfigured' : 'done'; st.updatesSource = j.source; st.updatesSyncedAt = j.syncedAt;
    } catch (e) { st.updatesState = 'error'; st.updatesError = e.message; }
    if (st.tab === 'producto') P.render();
  };

  const statusCls = s => /no (en|disp)|no se/i.test(s) ? 'err' : /disponible/i.test(s) ? 'ok' : /desarrollo|beta/i.test(s) ? 'info' : /roadmap/i.test(s) ? 'warn' : 'accent';

  // Nota (solo equipo Humand): las novedades vienen de una copia semanal; con NOTION_TOKEN serían en tiempo real.
  const syncNote = () => {
    if (!P.editing() || st.updatesSource !== 'sync') return '';
    const when = st.updatesSyncedAt ? new Date(st.updatesSyncedAt).toLocaleDateString('es-AR', { day: 'numeric', month: 'long' }) : 'pendiente';
    return `<p class="sync-note no-print"><b>*</b> Novedades sincronizadas desde Notion una vez por semana (última actualización: ${esc(when)}). Para verlas en tiempo real hay que configurar el token de Notion (<code>NOTION_TOKEN</code>) en Vercel. Este aviso no lo ve el cliente.</p>`;
  };

  V.producto = () => {
    const d = st.data; const ed = P.editing(); const map = notionToPlan();
    const hidden = new Set(d.updates.hidden);
    const manual = d.updates.manual || [];
    const notion = (st.updates || []).filter(u => ed || !hidden.has(u.id)).sort((x, y) => { const fx = (x.date || '') > P.today, fy = (y.date || '') > P.today; return fx !== fy ? (fx ? -1 : 1) : fx ? x.date.localeCompare(y.date) : (y.date || '').localeCompare(x.date || ''); });
    let html = `<div class="section-title"><h2>Actualizaciones del producto${ed && st.updatesSource === 'sync' ? '<sup class="sync-star" title="Sincronización semanal (ver nota al pie)">*</sup>' : ''}</h2><span class="muted">· novedades y respuestas sobre los módulos de ${esc(d.client.name)}</span>${P.hiddenForClient('showUpdates')}
      ${ed ? `<div class="actions no-print">
        <select class="input" style="width:auto;padding:5px 8px;font-size:12px" data-upd-days>${[60, 120, 180, 365].map(n => `<option value="${n}" ${Number(d.updates.days) === n ? 'selected' : ''}>Últimos ${n} días</option>`).join('')}</select>
        <button class="btn sm ghost" data-act="add-update">＋ Agregar novedad o respuesta</button></div>` : ''}</div>`;
    if (ed && st.updatesState === 'unconfigured') html += `<div class="empty" style="margin-bottom:12px">La conexión con Notion todavía no está configurada (falta <code>NOTION_TOKEN</code>). Mientras tanto podés cargar novedades a mano.</div>`;
    if (st.updatesState === 'error' && ed) html += `<div class="empty" style="margin-bottom:12px">No pudimos leer Notion: ${esc(st.updatesError)}</div>`;
    // filtro por módulo (lo usan el equipo y el cliente; no se guarda en el plan)
    const modOf = u => u.notion ? (map.get(u.module) || u.module || 'General') : (u.module || 'General');
    const all = [...manual.map(u => ({ ...u, notion: false })), ...notion.map(u => ({ ...u, notion: true }))];
    const mods = [...new Set(all.map(modOf))].sort((a, b) => a.localeCompare(b, 'es'));
    if (st.updMod && st.updMod !== '__soon' && !mods.includes(st.updMod)) st.updMod = '';
    const sel = st.updMod || '';
    const nFut = all.filter(u => u.notion && u.date > P.today).length;
    if (mods.length > 1 || nFut) html += `<div class="upd-filter no-print"><button class="chip-btn ${!sel ? 'on' : ''}" data-updmod="">Todos <small>${all.length}</small></button>${mods.map(m => `<button class="chip-btn ${sel === m ? 'on' : ''}" data-updmod="${esc(m)}">${esc(m)} <small>${all.filter(u => modOf(u) === m).length}</small></button>`).join('')}${nFut ? `<button class="chip-btn ${sel === '__soon' ? 'on' : ''}" data-updmod="__soon">🔜 Próximamente <small>${nFut}</small></button>` : ''}</div>`;
    const pass = u => !sel || (sel === '__soon' ? (u.notion && u.date > P.today) : modOf(u) === sel);
    const cards = [];
    manual.filter(u => pass({ ...u, notion: false })).forEach(u => cards.push(`<div class="upd">
      <div class="mod">${esc(u.module || 'General')}</div><h4>${esc(u.title)}</h4><p>${esc(u.desc || '')}</p>
      <div class="ft"><span class="chip ${statusCls(u.status || '')}">${esc(u.status || 'Disponible')}</span>${ed ? `<button class="icon-btn" data-editupd="${u.id}" style="margin-left:auto">✎</button>` : ''}</div></div>`));
    notion.filter(u => pass({ ...u, notion: true })).forEach(u => {
      const future = u.date && u.date > P.today;
      const link = u.url && !/notion\.(so|site)/.test(u.url) ? `<a href="${esc(u.url)}" target="_blank" rel="noopener">Ver más →</a>` : '';
      cards.push(`<div class="upd ${hidden.has(u.id) ? 'hidden-item' : ''}">
        ${ed ? `<button class="icon-btn hide" data-hideupd="${u.id}" title="${hidden.has(u.id) ? 'Mostrar al cliente' : 'Ocultar al cliente'}">${hidden.has(u.id) ? '🙈' : '👁'}</button>` : ''}
        <div class="mod">${esc(map.get(u.module) || u.module)}</div><h4>${esc(u.title)}</h4><p>${esc(u.desc || '')}</p>
        <div class="ft"><span class="chip ${future ? 'info' : 'ok'}">${future ? 'Próximamente · ' + D.short(u.date) : 'Disponible · ' + D.short(u.date)}</span>${u.type === 'Gran lanzamiento' ? '<span class="chip accent">★ Gran lanzamiento</span>' : ''}${link}</div></div>`);
    });
    if (st.updatesState === 'loading' && !cards.length) return html + '<div class="empty">Buscando novedades en Notion…</div>';
    if (!cards.length) return html + `<div class="empty">${sel ? 'No hay novedades con este filtro.' : 'No hay novedades recientes para los módulos de este plan.'}</div>` + syncNote();
    return html + `<div class="upd-grid">${cards.join('')}</div>${ed ? '<p class="muted no-print" style="font-size:12px;margin-top:10px">Fuente: Notion · Humand Features. Usá 👁 para ocultar al cliente lo que no aplica.</p>' : ''}${syncNote()}`;
  };
})();

// ---------- filtro de novedades por módulo ----------
document.addEventListener('click', e => {
  const b = e.target.closest('[data-updmod]'); if (!b || !window.P) return;
  window.P.st.updMod = b.dataset.updmod; window.P.render();
});

// ---------- el cliente tilda sus tareas (minutas y etapas del Gantt; no cambia fechas ni textos) ----------
document.addEventListener('change', async e => {
  const P = window.P, t = e.target;
  if (!P || !t.dataset || !(t.dataset.task || t.dataset.done) || P.editing() || !P.clientCanCheck()) return;
  const st = P.st; let k, body;
  if (t.dataset.task) {
    const [mid, tid] = t.dataset.task.split(':');
    const m = st.data.minutas.find(x => x.id === mid); k = m && m.tasks.find(x => x.id === tid);
    body = { minuta: mid, task: tid };
  } else {
    k = st.data.rows.find(x => x.id === t.dataset.done); body = { row: t.dataset.done };
  }
  if (!k) return;
  const prev = { done: k.done, doneAt: k.doneAt, doneBy: k.doneBy };
  Object.assign(k, { done: t.checked, doneAt: t.checked ? P.today : null, doneBy: t.checked ? 'cliente' : null });
  P.render();
  try {
    const r = await P.api(`/api/plan?id=${encodeURIComponent(st.id)}`, { method: 'PATCH', body: { ...body, done: k.done } });
    if (r.task) Object.assign(k, r.task);
    P.toast(k.done ? '¡Listo! Marcado como hecho' : 'Marcado como pendiente');
  } catch (err) { Object.assign(k, prev); P.toast(`No se pudo guardar: ${err.message}`); }
  P.render();
});
