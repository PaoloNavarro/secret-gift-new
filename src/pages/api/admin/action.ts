import type { APIRoute } from 'astro';
import { buildBlindAudit, buildSecretDrawDocs, ensureParticipantsSeeded } from '@/lib/draw';
import { isAuthorizedAdmin, unauthorizedAdminResponse } from '@/lib/auth';
import { getDb } from '@/lib/mongodb';
import type { ParticipantDoc } from '@/lib/types';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  if (!isAuthorizedAdmin(request)) return unauthorizedAdminResponse();

  let body: { action?: string; participantId?: string };
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ error: 'Solicitud inválida' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const db = await getDb();
  if (!db) {
    return new Response(JSON.stringify({ error: 'Base de datos no conectada.' }), {
      status: 503,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const col = db.collection<ParticipantDoc>('participants');

  try {
    if (body.action === 'unlock_claim') {
      const id = (body.participantId || '').trim();
      if (!id) {
        return new Response(JSON.stringify({ error: 'Falta participantId' }), {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      await col.updateOne(
        { id },
        { $set: { claimed: false, claimedAt: null, updatedAt: new Date().toISOString() } }
      );
      const updatedDocs = await col.find({}, { projection: { _id: 0 } }).sort({ order: 1 }).toArray();
      return new Response(JSON.stringify(buildBlindAudit(updatedDocs)), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (body.action === 'reshuffle') {
      const current = await ensureParticipantsSeeded(db);
      const nextVersion = (current[0]?.drawVersion || 1) + 1;
      const freshDocs = buildSecretDrawDocs(nextVersion);
      const auditCheck = buildBlindAudit(freshDocs);
      if (!auditCheck.isValid || !auditCheck.singleCyclePerfect) {
        return new Response(JSON.stringify({ error: 'Falló la validación matemática del nuevo sorteo.' }), {
          status: 500,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      await col.bulkWrite(
        freshDocs.map((doc) => ({
          replaceOne: {
            filter: { id: doc.id },
            replacement: doc,
            upsert: true,
          },
        }))
      );

      return new Response(JSON.stringify(buildBlindAudit(freshDocs)), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({ error: 'Acción no reconocida' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err) {
    console.error('[POST /api/admin/action]', err);
    return new Response(JSON.stringify({ error: 'Error aplicando acción de administrador.' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};
