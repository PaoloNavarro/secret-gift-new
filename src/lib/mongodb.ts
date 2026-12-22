import { MongoClient, ServerApiVersion, type Db } from 'mongodb';

const globalForMongo = globalThis as typeof globalThis & {
  __sgMongoClientPromise?: Promise<MongoClient>;
  __sgIndexesReady?: boolean;
  __sgLastError?: string | null;
};

function getMongoUri(): string {
  return (import.meta.env.MONGODB_URI || process.env.MONGODB_URI || '').trim();
}

function getMongoDbName(): string {
  return (import.meta.env.MONGODB_DB || process.env.MONGODB_DB || 'secretgift').trim();
}

export function isMongoConfigured(): boolean {
  const uri = getMongoUri();
  return uri.length > 0 && !uri.includes('<db_password>');
}

export function getLastMongoError(): string | null {
  return globalForMongo.__sgLastError ?? null;
}

export async function getDb(): Promise<Db | null> {
  const uri = getMongoUri();
  if (!uri || uri.includes('<db_password>')) return null;

  try {
    if (!globalForMongo.__sgMongoClientPromise) {
      const client = new MongoClient(uri, {
        maxPoolSize: 5,
        serverSelectionTimeoutMS: 9000,
        serverApi: {
          version: ServerApiVersion.v1,
          strict: true,
          deprecationErrors: true,
        },
      });
      globalForMongo.__sgMongoClientPromise = client.connect();
    }

    const client = await globalForMongo.__sgMongoClientPromise;
    const db = client.db(getMongoDbName());
    globalForMongo.__sgLastError = null;

    if (!globalForMongo.__sgIndexesReady) {
      globalForMongo.__sgIndexesReady = true;
      await Promise.all([
        db.collection('participants').createIndex({ id: 1 }, { unique: true }),
        db.collection('participants').createIndex({ recoveryCode: 1 }, { unique: true }),
      ]).catch(() => {
        globalForMongo.__sgIndexesReady = false;
      });
    }

    return db;
  } catch (err) {
    globalForMongo.__sgMongoClientPromise = undefined;
    const msg = err instanceof Error ? err.message : 'Error conectando a MongoDB Atlas';
    globalForMongo.__sgLastError = msg.slice(0, 140);
    console.error('[SecretGift MongoDB] Error:', err);
    return null;
  }
}
