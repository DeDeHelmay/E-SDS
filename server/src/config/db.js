import mongoose from 'mongoose';
import { env } from './env.js';

let memoryServer = null;

export async function connectDB() {
  mongoose.set('strictQuery', true);

  if (env.useMemoryDb) {
    return startMemoryMongo();
  }

  try {
    await mongoose.connect(env.mongoUri, {
      serverSelectionTimeoutMS: 5000,
    });
    console.log(`[DB] Connected to MongoDB at ${mongoose.connection.host}/${mongoose.connection.name}`);
    return { usingMemory: false };
  } catch (err) {
    if (env.nodeEnv !== 'production') {
      console.warn(`[DB] Could not connect to ${env.mongoUri} (${err.message}).`);
      console.warn('[DB] Attempting fallback to embedded mongodb-memory-server for local dev...');
      return startMemoryMongo();
    }
    throw err;
  }
}

async function startMemoryMongo() {
  const { MongoMemoryServer } = await import('mongodb-memory-server');
  memoryServer = await MongoMemoryServer.create({
    instance: { dbName: 'esds' },
  });
  const uri = memoryServer.getUri();
  await mongoose.connect(uri);
  console.log('[DB] Connected to in-memory MongoDB instance (data resets on server restart)');
  return { usingMemory: true };
}

export async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
