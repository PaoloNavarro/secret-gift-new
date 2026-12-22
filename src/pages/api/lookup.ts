import type { APIRoute } from 'astro';
import { ensureParticipantsSeeded, formatRecoveryCode, normalizeRecoveryCode } from '@/lib/draw';
import { getDb } from '@/lib/mongodb';
import type { ParticipantDoc } from '@/lib/types';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  let body: { code?: string };
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ error: 'Solicitud inválida' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const normalized = normalizeRecoveryCode(body.code || '');
  if (normalized.length !== 6) {
    return new Response(
      JSON.stringify({ error: 'El código debe tener 6 caracteres (ej. K7M-9P2).' }),
      { status: 400, headers: { 'Content-Type': 'application/json' } }
    );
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
    const match = allDocs.find((d) => normalizeRecoveryCode(d.recoveryCode) === normalized);
    if (!match) {
      return new Response(
        JSON.stringify({
          error: 'No encontramos ningún sorteo con ese código. Revisá que esté bien escrito.',
        }),
        { status: 404, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const receiver = allDocs.find((d) => d.id === match.assignedToId);
    if (!receiver) {
      return new Response(JSON.stringify({ error: 'Asignación no encontrada.' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    let claimedAt = match.claimedAt;
    if (!match.claimed) {
      const now = new Date().toISOString();
      claimedAt = now;
      await db
        .collection<ParticipantDoc>('participants')
        .updateOne({ id: match.id }, { $set: { claimed: true, claimedAt: now, updatedAt: now } });
    }

    return new Response(
      JSON.stringify({
        participantId: match.id,
        participantName: match.name,
        assignedToName: receiver.name,
        recoveryCode: match.recoveryCode,
        formattedCode: formatRecoveryCode(match.recoveryCode),
        claimedAt: claimedAt || new Date().toISOString(),
        budgetUsd: 1,
        alreadyClaimedBefore: true,
      }),
      { status: 200, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    console.error('[POST /api/lookup]', err);
    return new Response(JSON.stringify({ error: 'Error buscando tu código.' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};
