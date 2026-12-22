import { MongoClient, ServerApiVersion } from 'mongodb';
import crypto from 'node:crypto';

const INITIAL_PLAYERS = [
  { id: 'paolo', name: 'Paolo' },
  { id: 'virginia', name: 'Virginia' },
  { id: 'katy', name: 'Katy' },
  { id: 'anderson-vladimir', name: 'Anderson Vladimir' },
  { id: 'lupe', name: 'Lupe' },
  { id: 'pumbix', name: 'Pumbix' },
  { id: 'maira', name: 'Maira' },
  { id: 'anderson-giovani', name: 'Anderson Giovani' },
  { id: 'edwin', name: 'Edwin' },
  { id: 'tia-daysi', name: 'Tía Daysi' },
  { id: 'tia-lucy', name: 'Tía Lucy' },
  { id: 'jenny', name: 'Jenny' },
  { id: 'briana', name: 'Briana' },
  { id: 'angi', name: 'Angi' },
  { id: 'elias', name: 'Elias' },
  { id: 'jorge', name: 'Jorge' },
];

const FORBIDDEN_PAIRS = [
  ['jorge', 'paolo'],
  ['jorge', 'virginia'],
  ['jorge', 'pumbix'],
  ['jorge', 'maira'],
  ['jorge', 'anderson-giovani'],
];

const CURRENT_RULE_VERSION = 2;
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

function isForbidden(a, b) {
  if (a === b) return true;
  return FORBIDDEN_PAIRS.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
}

function genCode(used) {
  while (true) {
    let out = '';
    for (let i = 0; i < 6; i++) out += ALPHABET[crypto.randomInt(0, ALPHABET.length)];
    if (!used.has(out)) {
      used.add(out);
      return out;
    }
  }
}

function generateDraw(drawVersion = 1) {
  const n = INITIAL_PLAYERS.length;
  for (let attempt = 0; attempt < 1000; attempt++) {
    const shuffled = [...INITIAL_PLAYERS];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = crypto.randomInt(0, i + 1);
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    let ok = true;
    const map = new Map();
    for (let i = 0; i < n; i++) {
      const giver = shuffled[i].id;
      const receiver = shuffled[(i + 1) % n].id;
      if (isForbidden(giver, receiver)) {
        ok = false;
        break;
      }
      map.set(giver, receiver);
    }

    if (ok) {
      const used = new Set();
      const now = new Date().toISOString();
      return INITIAL_PLAYERS.map((p, idx) => ({
        id: p.id,
        name: p.name,
        order: idx + 1,
        assignedToId: map.get(p.id),
        recoveryCode: genCode(used),
        claimed: false,
        claimedAt: null,
        drawVersion,
        ruleVersion: CURRENT_RULE_VERSION,
        updatedAt: now,
      }));
    }
  }
  throw new Error('No se pudo generar un sorteo válido con las restricciones.');
}

async function run() {
  const uri = (process.env.MONGODB_URI || '').trim();
  const dbName = (process.env.MONGODB_DB || 'secretgift').trim();
  if (!uri || uri.includes('<db_password>')) {
    console.error('Definí MONGODB_URI en .env antes de ejecutar db:init');
    process.exit(1);
  }

  const client = new MongoClient(uri, {
    serverApi: { version: ServerApiVersion.v1, strict: true, deprecationErrors: true },
  });

  try {
    await client.connect();
    const db = client.db(dbName);
    const col = db.collection('participants');

    await col.createIndex({ id: 1 }, { unique: true });
    await col.createIndex({ recoveryCode: 1 }, { unique: true });

    const existing = await col.find({}).toArray();
    const force = process.argv.includes('--force');

    if (existing.length > 0 && !force) {
      const anyClaimed = existing.some((d) => d.claimed);
      const hasViolation = existing.some((d) => isForbidden(d.id, d.assignedToId));
      if (!anyClaimed && ((existing[0]?.ruleVersion || 1) < CURRENT_RULE_VERSION || hasViolation)) {
        const docs = generateDraw((existing[0]?.drawVersion || 1) + 1);
        await col.bulkWrite(
          docs.map((doc) => ({ replaceOne: { filter: { id: doc.id }, replacement: doc, upsert: true } }))
        );
        console.log(`🔄 Sorteo actualizado a reglas v${CURRENT_RULE_VERSION} (0 conflictos).`);
        return;
      }
      console.log(`✅ Sorteo ya inicializado en "${dbName}" (${existing.length} participantes).`);
      return;
    }

    const docs = generateDraw((existing[0]?.drawVersion || 0) + 1);
    await col.bulkWrite(
      docs.map((doc) => ({ replaceOne: { filter: { id: doc.id }, replacement: doc, upsert: true } }))
    );
    console.log(`🎁 Sorteo secreto creado en "${dbName}" con ${docs.length} participantes (ciclo único de 16 y reglas v${CURRENT_RULE_VERSION}).`);
  } finally {
    await client.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
