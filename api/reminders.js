import { json, readBody, query, requireUser, methodNotAllowed } from './_lib/http.js';
import { getPlan, listReminders, createReminder, deleteReminder, accessFor, canEdit, createMailRequest, listMailRequests, cancelMailRequest, addActivity } from './_lib/db.js';
import { sendMail, reminderHtml, pendingTasks } from './_lib/mail.js';

const list = v => (Array.isArray(v) ? v : String(v || '').split(/[,;\s]+/)).map(s => s.trim()).filter(Boolean);

export default async function handler(req, res) {
  const user = requireUser(req, res); if (!user) return;
  const q = query(req);
  try {
    const b = req.method === 'POST' ? await readBody(req) : {};
    const plan = await getPlan(q.plan || b.plan);
    const access = await accessFor(plan, user);
    if (!plan || !access) return json(res, 404, { error: 'Plan no encontrado' });
    if (req.method === 'GET') return json(res, 200, { reminders: await listReminders(plan.id), requests: canEdit(access) ? await listMailRequests(plan.id).catch(() => []) : [] });
    if (!canEdit(access)) return json(res, 403, { error: 'No tenés permiso para editar este plan.' });
    if (req.method === 'DELETE') {
      if (q.req) { await cancelMailRequest(q.req, plan.id); return json(res, 200, { ok: true }); }
      await deleteReminder(q.id, plan.id);
      return json(res, 200, { ok: true });
    }
    if (req.method === 'POST' && b.request) {
      // Pedido de correo: lo arma y lo manda (o lo deja en borradores) la tarea de Claude de quien lo pide, desde su Gmail,
      // respondiendo en la cadena con el cliente. Acá solo queda en la cola.
      const r = b.request; const to = list(r.to), cc = list(r.cc);
      if (!to.length) return json(res, 400, { error: 'Agregá al menos un destinatario' });
      if (!String(r.thread || '').trim()) return json(res, 400, { error: 'Falta el asunto de la cadena de mails' });
      if (!String(r.body || '').trim()) return json(res, 400, { error: 'El mensaje está vacío' });
      const mode = r.mode === 'send' ? 'send' : 'draft';
      const sendAt = mode === 'send' && r.sendAt ? new Date(r.sendAt).toISOString() : null;
      const row = await createMailRequest({ plan_id: plan.id, kind: r.kind === 'handoff' ? 'handoff' : 'reminder', created_by: user.email, to_emails: to.slice(0, 20), cc_emails: cc.slice(0, 20),
        thread_subject: String(r.thread).trim().slice(0, 250), body: String(r.body).slice(0, 20000), mode, send_at: sendAt });
      await addActivity(plan.id, user.email, [`Pidió ${mode === 'draft' ? 'un borrador de' : sendAt ? 'programar un' : 'enviar un'} mail de ${row.kind === 'handoff' ? 'aviso de vacaciones' : 'recordatorio'} a ${to.join(', ')}`]);
      return json(res, 201, { request: row });
    }
    if (req.method === 'POST') {
      const to = list(b.to), cc = list(b.cc);
      if (!to.length) return json(res, 400, { error: 'Agregá al menos un destinatario' });
      const taskIds = b.taskIds?.length ? b.taskIds : null;
      const subject = b.subject || `Recordatorio · Plan de implementación ${plan.data.client?.name || ''}`;
      if (b.sendNow) {
        const tasks = pendingTasks(plan.data, taskIds);
        await sendMail({ to, cc, subject, replyTo: user.email, html: reminderHtml({ data: plan.data, planId: plan.id, tasks, intro: b.intro }) });
        const r = await createReminder({ plan_id: plan.id, task_id: taskIds?.join(',') || null, kind: b.kind || 'manual', recipients: to, cc, subject, body: b.intro || null, send_at: new Date().toISOString(), status: 'sent', sent_at: new Date().toISOString(), created_by: user.email });
        return json(res, 201, { reminder: r });
      }
      if (!b.sendAt) return json(res, 400, { error: 'Elegí una fecha de envío' });
      const r = await createReminder({ plan_id: plan.id, task_id: taskIds?.join(',') || null, kind: b.kind || 'task', recipients: to, cc, subject, body: b.intro || null, send_at: new Date(b.sendAt).toISOString(), created_by: user.email });
      return json(res, 201, { reminder: r });
    }
    methodNotAllowed(res);
  } catch (e) { json(res, 500, { error: e.message }); }
}
