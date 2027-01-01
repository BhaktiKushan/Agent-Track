import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootEnvPath = path.resolve(__dirname, '../../../.env');

dotenv.config({ path: rootEnvPath, quiet: true });

export const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  IS_PROD: process.env.NODE_ENV === 'production',
  IS_TEST: process.env.NODE_ENV === 'test',
  PORT: Number(process.env.PORT) || 5000,
  APP_TIMEZONE: process.env.APP_TIMEZONE || 'Asia/Kolkata',
  MONGODB_URI: process.env.MONGODB_URI || '',
  JWT_SECRET: process.env.JWT_SECRET || '',
  ADMIN_NAME: process.env.ADMIN_NAME || 'Admin',
  ADMIN_EMAIL: process.env.ADMIN_EMAIL || '',
  ADMIN_PASSWORD: process.env.ADMIN_PASSWORD || '',
  TEST_AGENT_NAME: process.env.TEST_AGENT_NAME || 'Test Agent',
  TEST_AGENT_EMAIL: process.env.TEST_AGENT_EMAIL || '',
  TEST_AGENT_PASSWORD: process.env.TEST_AGENT_PASSWORD || '',
  DEMO_PASSWORD: process.env.DEMO_PASSWORD || '',
};

export function requireEnv(key) {
  const value = process.env[key] || env[key];
  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
}
