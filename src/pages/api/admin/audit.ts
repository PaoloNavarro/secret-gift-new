import type { APIRoute } from 'astro';
import { buildBlindAudit, ensureParticipantsSeeded } from '@/lib/draw';
import { isAuthorizedAdmin, unauthorizedAdminResponse } from '@/lib/auth';
import { getDb } from '@/lib/mongodb';

export const prerender = false;

export const GET: APIRoute = async ({ request }) => {
  if (!isAuthorizedAdmin(request)) return unauthorizedAdminResponse();

  const db = await getDb();
  if (!db) {
    return new Response(JSON.stringify({ error: 'Base de datos no conectada.' }), {
      status: 503,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const docs = await ensureParticipantsSeeded(db);
    const audit = buildBlindAudit(docs);
    // buildBlindAudit jamás incluye assignedToId ni recoveryCode
    return new Response(JSON.stringify(audit), {
      status: 200,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });
  } catch (err) {
    console.error('[GET /api/admin/audit]', err);
    return new Response(JSON.stringify({ error: 'No se pudo auditar el sorteo.' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};
