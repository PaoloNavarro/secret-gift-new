import type { APIRoute } from 'astro';
import { getCooldownRemainingMs, hasValidAdminCookie, isAdminPinConfigured } from '@/lib/auth';
import { ensureParticipantsSeeded, toPublicParticipants } from '@/lib/draw';
import { getDb, getLastMongoError, isMongoConfigured } from '@/lib/mongodb';

export const prerender = false;

export const GET: APIRoute = async ({ request }) => {
  const db = await getDb();
  const cooldownRemainingMs = getCooldownRemainingMs(request);
  const adminAuthenticated = !isAdminPinConfigured() || hasValidAdminCookie(request);

  if (!db) {
    return new Response(
      JSON.stringify({
        dbConnected: false,
        mongoConfigured: isMongoConfigured(),
        error: getLastMongoError() || 'Base de datos no conectada. Configurá MONGODB_URI en Vercel o .env.',
        participants: [],
        budgetUsd: 1,
        cooldownRemainingMs,
        adminPinConfigured: isAdminPinConfigured(),
        adminAuthenticated,
      }),
      { status: 503, headers: { 'Content-Type': 'application/json' } }
    );
  }

  try {
    const docs = await ensureParticipantsSeeded(db);
    const participants = toPublicParticipants(docs);
    const claimedCount = participants.filter((p) => p.claimed).length;

    return new Response(
      JSON.stringify({
        dbConnected: true,
        participants,
        totalCount: participants.length,
        claimedCount,
        drawVersion: docs[0]?.drawVersion || 1,
        budgetUsd: 1,
        cooldownRemainingMs,
        adminPinConfigured: isAdminPinConfigured(),
        adminAuthenticated,
      }),
      { status: 200, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    console.error('[GET /api/state]', err);
    return new Response(
      JSON.stringify({
        dbConnected: false,
        error: 'No se pudo cargar la lista del sorteo.',
        participants: [],
      }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
};
