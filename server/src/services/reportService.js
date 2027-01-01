import { DailyReport } from '../models/DailyReport.js';
import { MakeupRequest } from '../models/MakeupRequest.js';
import {
  calculateOutstandingBalance,
  emailsToHours,
} from './calculationService.js';
import {
  getDatesInRange,
  isSubmissionWindowClosed,
  isWeeklyOffDay,
} from './dateService.js';

export function serializeReport(doc) {
  const report = typeof doc.toObject === 'function' ? doc.toObject() : doc;
  const agentObj =
    report.agent && typeof report.agent === 'object' && report.agent.name
      ? {
          id: report.agent._id.toString(),
          name: report.agent.name,
          email: report.agent.email,
          weeklyOffDay: report.agent.weeklyOffDay,
          status: report.agent.status,
          joinDate: report.agent.joinDate,
        }
      : null;

  return {
    id: report._id.toString(),
    agentId: agentObj ? agentObj.id : report.agent.toString(),
    agent: agentObj,
    workDate: report.workDate,
    closedNotSent: report.closedNotSent,
    drafted: report.drafted,
    approved: report.approved,
    sent: report.sent,
    approvedNotSent: report.approvedNotSent,
    notApproved: report.notApproved,
    isOffDay: report.isOffDay,
    productiveEmails: report.productiveEmails,
    shortfallEmails: report.shortfallEmails,
    extraEmails: report.extraEmails,
    productiveHours: emailsToHours(report.productiveEmails),
    wasteHours: emailsToHours(report.shortfallEmails),
    extraHours: emailsToHours(report.extraEmails),
    extraStatus: report.extraStatus,
    reviewedBy: report.reviewedBy
      ? typeof report.reviewedBy === 'object' && report.reviewedBy.name
        ? {
            id: report.reviewedBy._id.toString(),
            name: report.reviewedBy.name,
          }
        : report.reviewedBy.toString()
      : null,
    reviewedAt: report.reviewedAt,
    reviewNote: report.reviewNote || '',
    source: report.source,
    history: report.history || [],
    createdAt: report.createdAt,
    updatedAt: report.updatedAt,
  };
}

export function serializeMakeup(doc) {
  const makeup = typeof doc.toObject === 'function' ? doc.toObject() : doc;
  const agentObj =
    makeup.agent && typeof makeup.agent === 'object' && makeup.agent.name
      ? {
          id: makeup.agent._id.toString(),
          name: makeup.agent.name,
          email: makeup.agent.email,
          weeklyOffDay: makeup.agent.weeklyOffDay,
          status: makeup.agent.status,
          joinDate: makeup.agent.joinDate,
        }
      : null;

  return {
    id: makeup._id.toString(),
    agentId: agentObj ? agentObj.id : makeup.agent.toString(),
    agent: agentObj,
    requestedEmails: makeup.requestedEmails,
    requestedHours: emailsToHours(makeup.requestedEmails),
    dueDate: makeup.dueDate,
    note: makeup.note || '',
    status: makeup.status,
    workDate: makeup.workDate,
    closedNotSent: makeup.closedNotSent,
    drafted: makeup.drafted,
    approved: makeup.approved,
    sent: makeup.sent,
    approvedNotSent: makeup.approvedNotSent,
    notApproved: makeup.notApproved,
    submittedAt: makeup.submittedAt,
    creditedEmails: makeup.creditedEmails,
    creditedHours: emailsToHours(makeup.creditedEmails),
    reviewedBy: makeup.reviewedBy
      ? typeof makeup.reviewedBy === 'object' && makeup.reviewedBy.name
        ? {
            id: makeup.reviewedBy._id.toString(),
            name: makeup.reviewedBy.name,
          }
        : makeup.reviewedBy.toString()
      : null,
    reviewedAt: makeup.reviewedAt,
    reviewNote: makeup.reviewNote || '',
    createdAt: makeup.createdAt,
    updatedAt: makeup.updatedAt,
  };
}

export async function getAgentBalance(agentId) {
  const [reports, makeups] = await Promise.all([
    DailyReport.find({ agent: agentId }).select('shortfallEmails').lean(),
    MakeupRequest.find({
      agent: agentId,
      status: { $in: ['requested', 'submitted', 'approved'] },
    })
      .select('status requestedEmails creditedEmails')
      .lean(),
  ]);

  return calculateOutstandingBalance(reports, makeups);
}

export async function getBalancesByAgentIds(agentIds) {
  if (agentIds.length === 0) return new Map();

  const [reports, makeups] = await Promise.all([
    DailyReport.find({ agent: { $in: agentIds } })
      .select('agent shortfallEmails')
      .lean(),
    MakeupRequest.find({
      agent: { $in: agentIds },
      status: { $in: ['requested', 'submitted', 'approved'] },
    })
      .select('agent status requestedEmails creditedEmails')
      .lean(),
  ]);

  const reportsByAgent = new Map();
  for (const r of reports) {
    const id = r.agent.toString();
    if (!reportsByAgent.has(id)) reportsByAgent.set(id, []);
    reportsByAgent.get(id).push(r);
  }

  const makeupsByAgent = new Map();
  for (const m of makeups) {
    const id = m.agent.toString();
    if (!makeupsByAgent.has(id)) makeupsByAgent.set(id, []);
    makeupsByAgent.get(id).push(m);
  }

  const result = new Map();
  for (const rawId of agentIds) {
    const id = rawId.toString();
    result.set(
      id,
      calculateOutstandingBalance(
        reportsByAgent.get(id) || [],
        makeupsByAgent.get(id) || []
      )
    );
  }
  return result;
}

export async function findMissingReports({
  agents,
  from,
  to,
  today,
  timeZone,
}) {
  const clampedTo = to > today ? today : to;
  if (from > clampedTo || agents.length === 0) return [];

  const dates = getDatesInRange(from, clampedTo);
  const agentIds = agents.map((a) => a._id);
  const existing = await DailyReport.find({
    agent: { $in: agentIds },
    workDate: { $gte: from, $lte: clampedTo },
  })
    .select('agent workDate')
    .lean();

  const existingKeys = new Set(
    existing.map((r) => `${r.agent.toString()}:${r.workDate}`)
  );

  const missing = [];
  for (const dateStr of dates) {
    const windowClosed = isSubmissionWindowClosed(dateStr, timeZone);
    for (const agent of agents) {
      if (agent.status !== 'active' || !agent.joinDate) continue;
      if (dateStr < agent.joinDate) continue;
      if (isWeeklyOffDay(dateStr, agent.weeklyOffDay)) continue;

      const key = `${agent._id.toString()}:${dateStr}`;
      if (existingKeys.has(key)) continue;

      missing.push({
        agentId: agent._id.toString(),
        agentName: agent.name,
        agentEmail: agent.email,
        weeklyOffDay: agent.weeklyOffDay,
        workDate: dateStr,
        windowClosed,
        canMarkAbsent: windowClosed,
      });
    }
  }

  return missing.sort((a, b) =>
    b.workDate.localeCompare(a.workDate) || a.agentName.localeCompare(b.agentName)
  );
}

export function makeCountSnapshot(report) {
  return {
    closedNotSent: report.closedNotSent,
    drafted: report.drafted,
    approved: report.approved,
    sent: report.sent,
    approvedNotSent: report.approvedNotSent,
    notApproved: report.notApproved,
    productiveEmails: report.productiveEmails,
    shortfallEmails: report.shortfallEmails,
    extraEmails: report.extraEmails,
    extraStatus: report.extraStatus,
  };
}

export function escapeCsvCell(value) {
  const str = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}
