import mongoose from 'mongoose';
import { requireEnv } from './env.js';

export async function connectDB(uriOverride) {
  const uri = uriOverride || requireEnv('MONGODB_URI');
  mongoose.set('strictQuery', true);
  await mongoose.connect(uri);
  return mongoose.connection;
}

export async function disconnectDB() {
  await mongoose.disconnect();
}
