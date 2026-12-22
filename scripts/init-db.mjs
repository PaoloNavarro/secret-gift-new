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

const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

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

    const count = await col.countDocuments();
    if (count > 0) {
      console.log(`✅ Sorteo ya inicializado en "${dbName}" (${count} participantes).`);
      return;
    }

    const shuffled = [...INITIAL_PLAYERS];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = crypto.randomInt(0, i + 1);
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    const map = new Map();
    for (let i = 0; i < shuffled.length; i++) {
      map.set(shuffled[i].id, shuffled[(i + 1) % shuffled.length].id);
    }

    const used = new Set();
    const now = new Date().toISOString();
    const docs = INITIAL_PLAYERS.map((p, idx) => ({
      id: p.id,
      name: p.name,
      order: idx + 1,
      assignedToId: map.get(p.id),
      recoveryCode: genCode(used),
      claimed: false,
      claimedAt: null,
      drawVersion: 1,
      updatedAt: now,
    }));

    await col.insertMany(docs, { ordered: true });
    console.log(`🎁 Sorteo secreto creado en "${dbName}" con ${docs.length} participantes (ciclo único de 16).`);
  } finally {
    await client.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
