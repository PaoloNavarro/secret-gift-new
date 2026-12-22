import type { APIRoute } from 'astro';
import { getCooldownRemainingMs } from '@/lib/auth';
import { ensureParticipantsSeeded, formatRecoveryCode } from '@/lib/draw';
import { getDb } from '@/lib/mongodb';
import type { ParticipantDoc } from '@/lib/types';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  const remaining = getCooldownRemainingMs(request);
  if (remaining > 350) {
    const secs = Math.ceil(remaining / 1000);
    return new Response(
      JSON.stringify({
        error: `Esperá ${secs} segundo${secs === 1 ? '' : 's'} antes de volver a intentar.`,
        code: 'COOLDOWN_ACTIVE',
        remainingMs: remaining,
      }),
      { status: 429, headers: { 'Content-Type': 'application/json' } }
    );
  }

  let body: { participantId?: string };
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ error: 'Solicitud inválida' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const participantId = (body.participantId || '').trim();
  if (!participantId) {
    return new Response(JSON.stringify({ error: 'Elegí un participante primero.' }), {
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

  try {
    const allDocs = await ensureParticipantsSeeded(db);
    const targetExists = allDocs.find((d) => d.id === participantId);
    if (!targetExists) {
      return new Response(JSON.stringify({ error: 'Participante no encontrado.' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const col = db.collection<ParticipantDoc>('participants');
    const now = new Date().toISOString();

    const claimedDoc = await col.findOneAndUpdate(
      { id: participantId, claimed: false },
      { $set: { claimed: true, claimedAt: now, updatedAt: now } },
      { returnDocument: 'after', projection: { _id: 0 } }
    );

    if (!claimedDoc) {
      return new Response(
        JSON.stringify({
          error:
            'Este nombre ya sacó su amigo secreto. Si eres tú, usá tu código de recuperación para volver a verlo.',
          code: 'ALREADY_CLAIMED',
        }),
        { status: 409, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const receiver = allDocs.find((d) => d.id === claimedDoc.assignedToId);
    if (!receiver) {
      return new Response(JSON.stringify({ error: 'Asignación incompleta en el sorteo.' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    return new Response(
      JSON.stringify({
        participantId: claimedDoc.id,
        participantName: claimedDoc.name,
        assignedToName: receiver.name,
        recoveryCode: claimedDoc.recoveryCode,
        formattedCode: formatRecoveryCode(claimedDoc.recoveryCode),
        claimedAt: claimedDoc.claimedAt || now,
        budgetUsd: 1,
      }),
      { status: 200, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    console.error('[POST /api/reveal]', err);
    return new Response(JSON.stringify({ error: 'Error revelando tu amigo secreto.' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};
