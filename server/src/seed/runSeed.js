import { connectDB, disconnectDB } from '../config/db.js';
import { seedDatabase } from './seedData.js';

const reset = process.argv.includes('--reset');

(async () => {
  await connectDB();
  await seedDatabase({ reset });
  await disconnectDB();
  process.exit(0);
})().catch((err) => {
  console.error('[SEED ERROR]', err);
  process.exit(1);
});
