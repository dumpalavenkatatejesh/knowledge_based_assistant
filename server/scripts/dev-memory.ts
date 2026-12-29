// Runs the API against a local MongoDB binary downloaded on first use,
// for machines without MongoDB or Docker. Data persists in the home folder.
import { mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import { MongoMemoryServer } from 'mongodb-memory-server';

const dbPath = path.join(homedir(), '.kb-assistant-db');
mkdirSync(dbPath, { recursive: true });

const mongo = await MongoMemoryServer.create({ instance: { dbPath, storageEngine: 'wiredTiger' } });
process.env.MONGODB_URI = mongo.getUri('kb-assistant');
await import('../src/index.js');
