import bcrypt from 'bcrypt';
import { connectDB, disconnectDB } from '../config/db.js';
import { env, requireEnv } from '../config/env.js';
import { DailyReport } from '../models/DailyReport.js';
import { MakeupRequest } from '../models/MakeupRequest.js';
import { User } from '../models/User.js';
import {
  calculateDailyMetrics,
  calculateMakeupCredit,
  calculateOutstandingBalance,
} from '../services/calculationService.js';
import {
  addDays,
  getDatesInRange,
  getToday,
  isSubmissionWindowClosed,
  isWeeklyOffDay,
} from '../services/dateService.js';

const SALT_ROUNDS = 10;

// 5 agents on different weekly off days so 7-day coverage stays balanced
const DEMO_AGENTS = [
  { name: 'Jennifer', email: 'jennifer@agenttrack.local', weeklyOffDay: 0 }, // Sunday
  { name: 'Arjun', email: 'arjun@agenttrack.local', weeklyOffDay: 1 }, // Monday
  { name: 'Meera', email: 'meera@agenttrack.local', weeklyOffDay: 4 }, // Thursday
  { name: 'Daniel', email: 'daniel@agenttrack.local', weeklyOffDay: 5 }, // Friday
  { name: 'Sofia', email: 'sofia@agenttrack.local', weeklyOffDay: 6 }, // Saturday
];

// Deterministic sent counts so demo data looks realistic and repeatable
const SENT_PATTERNS = [
  [52, 52, 39, 65, 52, 48, 52, 39, 52, 58, 52, 35],
  [52, 65, 52, 52, 58, 52, 46, 52, 65, 52, 52, 65],
  [52, 52, 52, 39, 52, 52, 44, 52, 52, 52, 52, 52],
  [52, 39, 52, 46, 52, 0, 52, 35, 52, 48, 52, 52],
  [52, 52, 52, 52, 52, 42, 52, 52, 56, 52, 39, 52],
];

async function upsertDemoAgent({ name, email, weeklyOffDay, joinDate, passwordHash }) {
  const existing = await User.findOne({ email });
  if (existing) {
    existing.name = name;
    existing.passwordHash = passwordHash;
    existing.role = 'agent';
    existing.status = 'active';
    existing.weeklyOffDay = weeklyOffDay;
    existing.joinDate = joinDate;
    await existing.save();
    return existing;
  }
  return User.create({
    name,
    email,
    passwordHash,
    role: 'agent',
    status: 'active',
    weeklyOffDay,
    joinDate,
  });
}

async function seedDemo() {
  const adminEmail = requireEnv('ADMIN_EMAIL');
  const adminPassword = requireEnv('ADMIN_PASSWORD');
  const demoPassword = requireEnv('DEMO_PASSWORD');

  await connectDB();

  const today = getToday(env.APP_TIMEZONE);
  const startDate = addDays(today, -44); // ~45 days back including today

  const adminHash = await bcrypt.hash(adminPassword, SALT_ROUNDS);
  let admin = await User.findOne({ email: adminEmail.toLowerCase() });
  if (!admin) {
    admin = await User.create({
      name: env.ADMIN_NAME || 'Admin',
      email: adminEmail.toLowerCase(),
      passwordHash: adminHash,
      role: 'admin',
      status: 'active',
      weeklyOffDay: null,
      joinDate: null,
    });
  }

  const demoHash = await bcrypt.hash(demoPassword, SALT_ROUNDS);
  const agents = [];
  for (const spec of DEMO_AGENTS) {
    const agent = await upsertDemoAgent({
      ...spec,
      joinDate: startDate,
      passwordHash: demoHash,
    });
    agents.push(agent);
  }

  // Clear previous demo reports/makeups only for these 5 demo agents
  const agentIds = agents.map((a) => a._id);
  await Promise.all([
    DailyReport.deleteMany({ agent: { $in: agentIds } }),
    MakeupRequest.deleteMany({ agent: { $in: agentIds } }),
  ]);

  const dates = getDatesInRange(startDate, today);
  const reportsToInsert = [];

  for (let agentIdx = 0; agentIdx < agents.length; agentIdx += 1) {
    const agent = agents[agentIdx];
    const pattern = SENT_PATTERNS[agentIdx];

    for (let dayIdx = 0; dayIdx < dates.length; dayIdx += 1) {
      const workDate = dates[dayIdx];
      const isOff = isWeeklyOffDay(workDate, agent.weeklyOffDay);

      // Leave one recent missing report for Daniel on a scheduled day so Overview highlights Missing
      if (agentIdx === 3 && workDate === today && !isOff) {
        continue;
      }

      // Skip weekly off days except one demo extra off-day shift for Arjun
      if (isOff) {
        if (agentIdx === 1 && dayIdx === 20) {
          const metrics = calculateDailyMetrics(26, true);
          reportsToInsert.push({
            agent: agent._id,
            workDate,
            closedNotSent: 2,
            drafted: 28,
            approved: 26,
            sent: 26,
            approvedNotSent: 2,
            notApproved: 0,
            ...metrics,
            extraStatus: 'approved',
            reviewedBy: admin._id,
            reviewedAt: new Date(),
            reviewNote: 'Approved weekend support coverage',
            source: 'agent',
          });
        }
        continue;
      }

      let sent = pattern[dayIdx % pattern.length];
      let source = 'agent';

      // Ensure an absent entry on a closed window day for Daniel
      if (agentIdx === 3 && sent === 0 && !isSubmissionWindowClosed(workDate, env.APP_TIMEZONE)) {
        sent = 39;
      }
      if (sent === 0) {
        source = 'absent';
      }

      const metrics = calculateDailyMetrics(sent, false);
      let extraStatus = metrics.extraStatus;
      let reviewedBy = null;
      let reviewedAt = null;
      let reviewNote = '';

      if (metrics.extraEmails > 0) {
        const isRecent = workDate >= addDays(today, -3);
        if (isRecent) {
          extraStatus = 'pending';
        } else if (dayIdx % 7 === 0) {
          extraStatus = 'rejected';
          reviewedBy = admin._id;
          reviewedAt = new Date();
          reviewNote = 'Unscheduled extra volume not pre-authorized';
        } else {
          extraStatus = 'approved';
          reviewedBy = admin._id;
          reviewedAt = new Date();
          reviewNote = 'Approved extra queue clearance';
        }
      }

      reportsToInsert.push({
        agent: agent._id,
        workDate,
        closedNotSent: source === 'absent' ? 0 : 4 + (dayIdx % 7),
        drafted: source === 'absent' ? 0 : sent + 4,
        approved: source === 'absent' ? 0 : sent,
        sent,
        approvedNotSent: source === 'absent' ? 0 : 2 + (dayIdx % 4),
        notApproved: source === 'absent' ? 0 : dayIdx % 3,
        isOffDay: metrics.isOffDay,
        productiveEmails: metrics.productiveEmails,
        shortfallEmails: metrics.shortfallEmails,
        extraEmails: metrics.extraEmails,
        extraStatus,
        reviewedBy: source === 'absent' ? admin._id : reviewedBy,
        reviewedAt: source === 'absent' ? new Date() : reviewedAt,
        reviewNote:
          source === 'absent' ? 'Marked absent by admin' : reviewNote,
        source,
      });
    }
  }

  await DailyReport.insertMany(reportsToInsert);

  // Create make-up requests spanning every status: requested, submitted, approved, rejected, cancelled
  const makeupsToCreate = [];
  for (let i = 0; i < agents.length; i += 1) {
    const agent = agents[i];
    const agentReports = reportsToInsert.filter(
      (r) => r.agent.toString() === agent._id.toString()
    );
    const balance = calculateOutstandingBalance(agentReports, []);

    if (i === 0 && balance.outstandingEmails >= 26) {
      // Jennifer: 1 approved + 1 requested
      const credited = calculateMakeupCredit({
        sentEmails: 13,
        requestedEmails: 13,
        currentOutstandingEmails: balance.outstandingEmails,
      });
      makeupsToCreate.push({
        agent: agent._id,
        createdBy: admin._id,
        requestedEmails: 13,
        dueDate: addDays(today, -5),
        note: 'Recover earlier shortfall',
        status: 'approved',
        workDate: addDays(today, -6),
        closedNotSent: 2,
        drafted: 15,
        approved: 13,
        sent: 13,
        approvedNotSent: 2,
        notApproved: 0,
        submittedAt: new Date(),
        creditedEmails: credited,
        reviewedBy: admin._id,
        reviewedAt: new Date(),
        reviewNote: 'Verified and approved',
      });
      makeupsToCreate.push({
        agent: agent._id,
        createdBy: admin._id,
        requestedEmails: 13,
        dueDate: addDays(today, 6),
        note: 'Complete remaining 1 hour during peak queue',
        status: 'requested',
      });
    } else if (i === 1 && balance.outstandingEmails >= 6) {
      // Arjun: 1 rejected
      makeupsToCreate.push({
        agent: agent._id,
        createdBy: admin._id,
        requestedEmails: 6,
        dueDate: addDays(today, -2),
        note: 'Cover minor shortfall',
        status: 'rejected',
        workDate: addDays(today, -3),
        closedNotSent: 0,
        drafted: 6,
        approved: 6,
        sent: 6,
        approvedNotSent: 0,
        notApproved: 0,
        submittedAt: new Date(),
        creditedEmails: 0,
        reviewedBy: admin._id,
        reviewedAt: new Date(),
        reviewNote: 'Session overlapped with scheduled shift',
      });
    } else if (i === 3 && balance.outstandingEmails >= 13) {
      // Daniel: 1 cancelled
      makeupsToCreate.push({
        agent: agent._id,
        createdBy: admin._id,
        requestedEmails: 13,
        dueDate: addDays(today, 4),
        note: 'Rescheduled for next week',
        status: 'cancelled',
        reviewedBy: admin._id,
        reviewedAt: new Date(),
      });
    } else if (i === 4 && balance.outstandingEmails >= 13) {
      // Sofia: 1 submitted awaiting admin review
      makeupsToCreate.push({
        agent: agent._id,
        createdBy: admin._id,
        requestedEmails: 13,
        dueDate: addDays(today, 3),
        note: 'Make up 1 hour of missed emails',
        status: 'submitted',
        workDate: addDays(today, -1),
        closedNotSent: 1,
        drafted: 14,
        approved: 13,
        sent: 13,
        approvedNotSent: 1,
        notApproved: 0,
        submittedAt: new Date(),
      });
    }
  }

  if (makeupsToCreate.length > 0) {
    await MakeupRequest.insertMany(makeupsToCreate);
  }

  console.log(
    `Demo seed complete: ${agents.length} agents, ${reportsToInsert.length} daily reports (${startDate} to ${today}), ${makeupsToCreate.length} make-up requests.`
  );
  await disconnectDB();
}

seedDemo().catch(async (err) => {
  console.error('Demo seed failed:', err.message);
  await disconnectDB().catch(() => {});
  process.exit(1);
});
