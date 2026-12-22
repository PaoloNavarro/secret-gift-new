import crypto from 'node:crypto';
import type { Db } from 'mongodb';
import {
  CURRENT_RULE_VERSION,
  FORBIDDEN_PAIRS,
  INITIAL_PLAYERS,
  type AdminParticipantAudit,
  type BlindAuditSummary,
  type ParticipantDoc,
  type PublicParticipant,
} from './types';

// Caracteres sin ambigüedad visual en móvil (sin 0/O, 1/I/L)
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

const FORBIDDEN_MAP: Map<string, Set<string>> = (() => {
  const map = new Map<string, Set<string>>();
  for (const [a, b] of FORBIDDEN_PAIRS) {
    if (!map.has(a)) map.set(a, new Set());
    if (!map.has(b)) map.set(b, new Set());
    map.get(a)!.add(b);
    map.get(b)!.add(a);
  }
  return map;
})();

export function isForbiddenAssignment(giverId: string, receiverId: string): boolean {
  if (giverId === receiverId) return true;
  return Boolean(FORBIDDEN_MAP.get(giverId)?.has(receiverId));
}

export function formatRecoveryCode(raw: string): string {
  const clean = normalizeRecoveryCode(raw);
  if (clean.length !== 6) return clean;
  return `${clean.slice(0, 3)}-${clean.slice(3)}`;
}

export function normalizeRecoveryCode(input: string): string {
  return input
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .trim();
}

function generateUniqueCode(used: Set<string>): string {
  while (true) {
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += CODE_ALPHABET[crypto.randomInt(0, CODE_ALPHABET.length)];
    }
    if (!used.has(code)) {
      used.add(code);
      return code;
    }
  }
}

/**
 * Genera una permutación aleatoria uniforme (Fisher-Yates con crypto.randomInt)
 * formando un único ciclo hamiltoniano perm[i] -> perm[(i + 1) % n]
 * que cumple TODAS las restricciones de FORBIDDEN_PAIRS (bidireccionales).
 */
export function buildSecretDrawDocs(drawVersion = 1): ParticipantDoc[] {
  const players = [...INITIAL_PLAYERS];
  const n = players.length;

  let chosenMap: Map<string, string> | null = null;
  for (let attempt = 0; attempt < 1000; attempt++) {
    const shuffled = [...players];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = crypto.randomInt(0, i + 1);
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    let ok = true;
    const candidate = new Map<string, string>();
    for (let i = 0; i < n; i++) {
      const giver = shuffled[i];
      const receiver = shuffled[(i + 1) % n];
      if (isForbiddenAssignment(giver.id, receiver.id)) {
        ok = false;
        break;
      }
      candidate.set(giver.id, receiver.id);
    }

    if (ok) {
      chosenMap = candidate;
      break;
    }
  }

  if (!chosenMap) {
    throw new Error('No se pudo encontrar un sorteo válido que cumpla las restricciones.');
  }

  const usedCodes = new Set<string>();
  const now = new Date().toISOString();

  return players.map((p, index) => {
    const assignedToId = chosenMap!.get(p.id)!;
    if (!assignedToId || isForbiddenAssignment(p.id, assignedToId)) {
      throw new Error(`Error de integridad generando sorteo para ${p.name}`);
    }
    return {
      id: p.id,
      name: p.name,
      order: index + 1,
      assignedToId,
      recoveryCode: generateUniqueCode(usedCodes),
      claimed: false,
      claimedAt: null,
      drawVersion,
      ruleVersion: CURRENT_RULE_VERSION,
      updatedAt: now,
    };
  });
}

/**
 * Audita matemáticamente el sorteo (y las reglas de exclusión) SIN exponer quién le tocó a quién.
 */
export function buildBlindAudit(docs: ParticipantDoc[]): BlindAuditSummary {
  const sorted = [...docs].sort((a, b) => a.order - b.order);
  const validIds = new Set(sorted.map((d) => d.id));

  const incomingCount = new Map<string, number>();
  const outgoingTarget = new Map<string, string>();
  for (const d of sorted) {
    incomingCount.set(d.id, 0);
  }

  let selfAssignedCount = 0;
  let validReceiversCount = 0;
  let forbiddenViolationsCount = 0;

  for (const d of sorted) {
    if (d.assignedToId && validIds.has(d.assignedToId)) {
      if (d.assignedToId === d.id) {
        selfAssignedCount++;
      } else {
        validReceiversCount++;
        if (isForbiddenAssignment(d.id, d.assignedToId)) {
          forbiddenViolationsCount++;
        }
      }
      incomingCount.set(d.assignedToId, (incomingCount.get(d.assignedToId) || 0) + 1);
      outgoingTarget.set(d.id, d.assignedToId);
    }
  }

  let validGiversCount = 0;
  let duplicateReceiversCount = 0;
  for (const id of validIds) {
    const count = incomingCount.get(id) || 0;
    if (count === 1) validGiversCount++;
    if (count > 1) duplicateReceiversCount++;
  }

  const visited = new Set<string>();
  const cycleLengths: number[] = [];
  for (const d of sorted) {
    if (visited.has(d.id)) continue;
    let cur: string | undefined = d.id;
    let steps = 0;
    const pathSet = new Set<string>();
    while (cur && !visited.has(cur) && !pathSet.has(cur) && steps <= sorted.length + 1) {
      pathSet.add(cur);
      visited.add(cur);
      cur = outgoingTarget.get(cur);
      steps++;
    }
    if (steps > 0) cycleLengths.push(steps);
  }

  const participants: AdminParticipantAudit[] = sorted.map((d) => ({
    id: d.id,
    name: d.name,
    order: d.order,
    claimed: Boolean(d.claimed),
    claimedAt: d.claimedAt || null,
    hasValidReceiver: Boolean(d.assignedToId && validIds.has(d.assignedToId)),
    hasValidGiver: (incomingCount.get(d.id) || 0) === 1,
    notSelf: d.assignedToId !== d.id,
  }));

  const totalParticipants = sorted.length;
  const claimedCount = participants.filter((p) => p.claimed).length;
  const constraintsSatisfied = forbiddenViolationsCount === 0;
  const isValid =
    totalParticipants === INITIAL_PLAYERS.length &&
    validReceiversCount === totalParticipants &&
    validGiversCount === totalParticipants &&
    selfAssignedCount === 0 &&
    duplicateReceiversCount === 0 &&
    constraintsSatisfied;

  return {
    isValid,
    constraintsSatisfied,
    forbiddenViolationsCount,
    totalParticipants,
    validReceiversCount,
    validGiversCount,
    selfAssignedCount,
    duplicateReceiversCount,
    cycleLengths: cycleLengths.sort((a, b) => b - a),
    singleCyclePerfect:
      isValid && cycleLengths.length === 1 && cycleLengths[0] === totalParticipants,
    claimedCount,
    pendingCount: totalParticipants - claimedCount,
    drawVersion: sorted[0]?.drawVersion || 1,
    ruleVersion: sorted[0]?.ruleVersion || 1,
    participants,
  };
}

export function toPublicParticipants(docs: ParticipantDoc[]): PublicParticipant[] {
  return [...docs]
    .sort((a, b) => a.order - b.order)
    .map((d) => ({
      id: d.id,
      name: d.name,
      order: d.order,
      claimed: Boolean(d.claimed),
      claimedAt: d.claimedAt || null,
    }));
}

let seedingPromise: Promise<ParticipantDoc[]> | null = null;

/**
 * Obtiene participantes desde MongoDB Atlas.
 * - Si la colección está vacía, realiza el seed inicial con las reglas vigentes.
 * - Si nadie ha reclamado su nombre todavía y el sorteo existente no cumple las
 *   reglas actuales (ruleVersion < CURRENT_RULE_VERSION o hay conflictos), lo regenera automáticamente.
 */
export async function ensureParticipantsSeeded(db: Db): Promise<ParticipantDoc[]> {
  const col = db.collection<ParticipantDoc>('participants');
  const existing = await col.find({}, { projection: { _id: 0 } }).sort({ order: 1 }).toArray();

  if (existing.length > 0) {
    const anyClaimed = existing.some((d) => d.claimed);
    const currentAudit = buildBlindAudit(existing);
    const needsUpgrade =
      !anyClaimed &&
      ((existing[0]?.ruleVersion || 1) < CURRENT_RULE_VERSION || !currentAudit.constraintsSatisfied);

    if (!needsUpgrade) return existing;

    const upgraded = buildSecretDrawDocs((existing[0]?.drawVersion || 1) + 1);
    await col.bulkWrite(
      upgraded.map((doc) => ({
        replaceOne: { filter: { id: doc.id }, replacement: doc, upsert: true },
      }))
    );
    return upgraded;
  }

  if (!seedingPromise) {
    seedingPromise = (async () => {
      try {
        const again = await col.find({}, { projection: { _id: 0 } }).sort({ order: 1 }).toArray();
        if (again.length > 0) return again;

        const fresh = buildSecretDrawDocs(1);
        const audit = buildBlindAudit(fresh);
        if (!audit.isValid || !audit.singleCyclePerfect || !audit.constraintsSatisfied) {
          throw new Error('Sorteo generado falló la validación de integridad');
        }
        await col.insertMany(fresh, { ordered: true });
        return fresh;
      } finally {
        seedingPromise = null;
      }
    })();
  }

  return seedingPromise;
}
