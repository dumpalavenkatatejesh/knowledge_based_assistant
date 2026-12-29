import mongoose from 'mongoose';
import { createApp } from './app.js';
import { config } from './config.js';
import { connectDb } from './db.js';

await connectDb(config.MONGODB_URI).catch((err) => {
  console.error('Could not connect to MongoDB:', err.message);
  process.exit(1);
});

const server = createApp().listen(config.PORT, () => {
  console.log(`API listening on http://localhost:${config.PORT} (LLM: ${config.LLM_PROVIDER})`);
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    server.close(() => void mongoose.disconnect().then(() => process.exit(0)));
  });
}
