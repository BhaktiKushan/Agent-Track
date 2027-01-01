import bcrypt from 'bcrypt';
import { connectDB, disconnectDB } from '../config/db.js';
import { env, requireEnv } from '../config/env.js';
import { User } from '../models/User.js';
import { addDays, getToday } from '../services/dateService.js';

const SALT_ROUNDS = 10;

async function upsertUser({
  name,
  email,
  password,
  role,
  status,
  weeklyOffDay,
  joinDate,
}) {
  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const existing = await User.findOne({ email: email.toLowerCase() });

  if (existing) {
    existing.name = name;
    existing.passwordHash = passwordHash;
    existing.role = role;
    existing.status = status;
    existing.weeklyOffDay = weeklyOffDay;
    existing.joinDate = joinDate;
    await existing.save();
    return { user: existing, created: false };
  }

  const user = await User.create({
    name,
    email: email.toLowerCase(),
    passwordHash,
    role,
    status,
    weeklyOffDay,
    joinDate,
  });
  return { user, created: true };
}

async function seed() {
  const adminEmail = requireEnv('ADMIN_EMAIL');
  const adminPassword = requireEnv('ADMIN_PASSWORD');
  const testAgentEmail = requireEnv('TEST_AGENT_EMAIL');
  const testAgentPassword = requireEnv('TEST_AGENT_PASSWORD');

  await connectDB();

  const today = getToday(env.APP_TIMEZONE);
  const joinDate = addDays(today, -30);

  const adminResult = await upsertUser({
    name: env.ADMIN_NAME || 'Admin',
    email: adminEmail,
    password: adminPassword,
    role: 'admin',
    status: 'active',
    weeklyOffDay: null,
    joinDate: null,
  });

  const agentResult = await upsertUser({
    name: env.TEST_AGENT_NAME || 'Jennifer',
    email: testAgentEmail,
    password: testAgentPassword,
    role: 'agent',
    status: 'active',
    weeklyOffDay: 0, // Sunday off
    joinDate,
  });

  console.log(
    `Admin ${adminResult.created ? 'created' : 'updated'}: ${adminResult.user.email}`
  );
  console.log(
    `Test agent ${agentResult.created ? 'created' : 'updated'}: ${agentResult.user.email} (joinDate=${joinDate}, weeklyOffDay=Sunday)`
  );

  await disconnectDB();
}

seed().catch(async (err) => {
  console.error('Seed failed:', err.message);
  await disconnectDB().catch(() => {});
  process.exit(1);
});
