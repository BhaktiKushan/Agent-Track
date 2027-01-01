import { createApp } from './app.js';
import { connectDB } from './config/db.js';
import { env } from './config/env.js';

async function start() {
  if (env.MONGODB_URI) {
    await connectDB();
    console.log('Connected to MongoDB');
  } else {
    console.warn(
      'MONGODB_URI is not set. API is running without a database connection.'
    );
  }

  const app = createApp();
  app.listen(env.PORT, () => {
    console.log(
      `AgentTrack API listening on http://localhost:${env.PORT} (${env.NODE_ENV}, ${env.APP_TIMEZONE})`
    );
  });
}

start().catch((err) => {
  console.error('Failed to start AgentTrack server:', err.message);
  process.exit(1);
});
