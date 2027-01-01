import { Router } from 'express';
import { DailyReport } from '../models/DailyReport.js';
import { MakeupRequest } from '../models/MakeupRequest.js';
import { User } from '../models/User.js';
import { DAILY_TARGET, SHORT_DAY_NAMES } from '../config/constants.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  calculateMonthlyPayroll,
  calculateOutstandingBalance,
  emailsToHours,
} from '../services/calculationService.js';
import {
  addDays,
  getCurrentMonth,
  getDatesInRange,
  getDayOfWeek,
  getMonthRange,
  getToday,
  isWeeklyOffDay,
} from '../services/dateService.js';
import {
  findMissingReports,
  getBalancesByAgentIds,
  serializeMakeup,
  serializeReport,
} from '../services/reportService.js';
import { performanceQuerySchema } from '../validators/schemas.js';

const router = Router();

router.use(requireAuth);

// Agent dashboard
router.get('/agent', requireRole('agent'), async (req, res) => {
  const today = getToday(env.APP_TIMEZONE);
  const currentMonth = getCurrentMonth(env.APP_TIMEZONE);
  const { startDate } = getMonthRange(currentMonth);

  const [allReports, allMakeups] = await Promise.all([
    DailyReport.find({ agent: req.user._id }).sort({ workDate: -1 }),
    MakeupRequest.find({ agent: req.user._id }).sort({ createdAt: -1 }),
  ]);

  const todayReportDoc = allReports.find((r) => r.workDate === today) || null;
  const todayIsOffDay = isWeeklyOffDay(today, req.user.weeklyOffDay);

  const payroll = calculateMonthlyPayroll({
    month: currentMonth,
    weeklyOffDay: req.user.weeklyOffDay,
    reports: allReports,
    makeups: allMakeups,
  });

  const balance = calculateOutstandingBalance(allReports, allMakeups);

  const monthReportByDate = new Map(
    allReports
      .filter((r) => r.workDate.startsWith(`${currentMonth}-`))
      .map((r) => [r.workDate, r])
  );

  const chartDates = getDatesInRange(startDate, today);
  const dailySeries = chartDates
    .filter((dateStr) => {
      if (req.user.joinDate && dateStr < req.user.joinDate) return false;
      const report = monthReportByDate.get(dateStr);
      if (report) return true;
      return !isWeeklyOffDay(dateStr, req.user.weeklyOffDay);
    })
    .map((dateStr) => {
      const report = monthReportByDate.get(dateStr);
      const isOff = isWeeklyOffDay(dateStr, req.user.weeklyOffDay);
      const sent = report ? report.sent : 0;
      const productive = report ? report.productiveEmails : 0;
      const shortfall = report ? report.shortfallEmails : 0;
      const extra = report ? report.extraEmails : 0;
      return {
        date: dateStr,
        dayLabel: String(Number(dateStr.slice(-2))),
        isOffDay: isOff,
        submitted: Boolean(report),
        source: report ? report.source : null,
        sent,
        productive,
        shortfall,
        extra,
        extraStatus: report ? report.extraStatus : 'none',
        target: isOff ? 0 : DAILY_TARGET,
      };
    });

  const openMakeups = allMakeups
    .filter((m) => m.status === 'requested' || m.status === 'submitted')
    .map(serializeMakeup);

  const recentExtras = allReports
    .filter((r) => r.extraEmails > 0)
    .slice(0, 5)
    .map(serializeReport);

  res.json({
    today,
    month: currentMonth,
    target: DAILY_TARGET,
    todayIsOffDay,
    todayReport: todayReportDoc ? serializeReport(todayReportDoc) : null,
    monthSummary: payroll,
    balance,
    dailySeries,
    openMakeups,
    recentExtras,
  });
});

// Admin overview dashboard
router.get('/admin', requireRole('admin'), async (_req, res) => {
  const today = getToday(env.APP_TIMEZONE);
  const todayDow = getDayOfWeek(today);

  const [activeAgents, pendingAgentsCount, todayReports, pendingExtras, pendingMakeups] =
    await Promise.all([
      User.find({ role: 'agent', status: 'active' }).sort({ name: 1 }),
      User.countDocuments({ role: 'agent', status: 'pending' }),
      DailyReport.find({ workDate: today }).populate(
        'agent',
        'name email weeklyOffDay status joinDate'
      ),
      DailyReport.find({ extraStatus: 'pending' })
        .populate('agent', 'name email weeklyOffDay status joinDate')
        .sort({ workDate: -1 }),
      MakeupRequest.find({ status: 'submitted' })
        .populate('agent', 'name email weeklyOffDay status joinDate')
        .sort({ submittedAt: -1 }),
    ]);

  const balances = await getBalancesByAgentIds(activeAgents.map((a) => a._id));
  const reportByAgent = new Map(
    todayReports.map((r) => [r.agent._id.toString(), r])
  );

  let expectedToday = 0;
  let receivedToday = 0;
  let missingToday = 0;
  let totalSentToday = 0;
  let totalProductiveToday = 0;
  let totalShortfallToday = 0;
  let totalOutstandingAllAgents = 0;

  const teamRows = activeAgents.map((agent) => {
    const id = agent._id.toString();
    const balance = balances.get(id);
    totalOutstandingAllAgents += balance.outstandingEmails;

    const isOff = isWeeklyOffDay(today, agent.weeklyOffDay);
    const hasJoined = !agent.joinDate || agent.joinDate <= today;
    const report = reportByAgent.get(id) || null;

    if (!isOff && hasJoined) {
      expectedToday += 1;
      if (report) receivedToday += 1;
      else missingToday += 1;
    }

    if (report) {
      totalSentToday += report.sent;
      totalProductiveToday += report.productiveEmails;
      totalShortfallToday += report.shortfallEmails;
    }

    let statusLabel = 'missing';
    if (!hasJoined) {
      statusLabel = 'not_started';
    } else if (isOff && !report) {
      statusLabel = 'weekly_off';
    } else if (report) {
      if (report.source === 'absent') statusLabel = 'absent';
      else if (report.extraStatus === 'pending') statusLabel = 'extra_pending';
      else statusLabel = 'received';
    }

    return {
      agentId: id,
      name: agent.name,
      email: agent.email,
      weeklyOffDay: agent.weeklyOffDay,
      isOffDay: isOff,
      sent: report ? report.sent : null,
      productiveEmails: report ? report.productiveEmails : 0,
      shortfallEmails: report ? report.shortfallEmails : 0,
      extraEmails: report ? report.extraEmails : 0,
      productiveHours: report ? emailsToHours(report.productiveEmails) : 0,
      wasteHours: report ? emailsToHours(report.shortfallEmails) : 0,
      extraHours: report ? emailsToHours(report.extraEmails) : 0,
      outstandingEmails: balance.outstandingEmails,
      outstandingHours: balance.outstandingHours,
      extraStatus: report ? report.extraStatus : 'none',
      reportId: report ? report._id.toString() : null,
      status: statusLabel,
    };
  });

  // Sort Monday through Sunday (matches UI mockup)
  const coverageOrder = [1, 2, 3, 4, 5, 6, 0];
  const coverage = coverageOrder.map((dow) => ({
    dayOfWeek: dow,
    label: SHORT_DAY_NAMES[dow],
    isToday: dow === todayDow,
    scheduledAgents: activeAgents.filter((a) => a.weeklyOffDay !== dow).length,
    offAgents: activeAgents
      .filter((a) => a.weeklyOffDay === dow)
      .map((a) => a.name),
  }));

  const missingLast14 = await findMissingReports({
    agents: activeAgents.map((a) => a.toObject()),
    from: addDays(today, -13),
    to: today,
    today,
    timeZone: env.APP_TIMEZONE,
  });

  const approvals = [
    ...pendingExtras.map((r) => ({
      id: r._id.toString(),
      type: 'extra',
      agentId: r.agent._id.toString(),
      agentName: r.agent.name,
      workDate: r.workDate,
      emails: r.extraEmails,
      hours: emailsToHours(r.extraEmails),
      isOffDay: r.isOffDay,
      note: '',
    })),
    ...pendingMakeups.map((m) => ({
      id: m._id.toString(),
      type: 'makeup',
      agentId: m.agent._id.toString(),
      agentName: m.agent.name,
      workDate: m.workDate,
      emails: m.sent,
      requestedEmails: m.requestedEmails,
      hours: emailsToHours(Math.min(m.sent, m.requestedEmails)),
      note: m.note || '',
    })),
  ];

  res.json({
    today,
    summary: {
      expectedToday,
      receivedToday,
      missingToday,
      missingLast14Count: missingLast14.length,
      pendingAgentsCount,
      emailsSentToday: totalSentToday,
      productiveHoursToday: emailsToHours(totalProductiveToday),
      wasteHoursToday: emailsToHours(totalShortfallToday),
      outstandingHoursAllAgents: emailsToHours(totalOutstandingAllAgents),
      pendingApprovalsCount: approvals.length,
    },
    teamRows,
    approvals,
    coverage,
  });
});

// Admin: performance reports & trend analytics
router.get(
  '/performance',
  requireRole('admin'),
  validate({ query: performanceQuerySchema }),
  async (req, res, next) => {
    const today = getToday(env.APP_TIMEZONE);
    const from = req.validated.query.from || addDays(today, -29);
    const to = req.validated.query.to || today;
    const { agentId } = req.validated.query;

    if (from > to) {
      return next(new AppError(400, 'Start date must be on or before end date'));
    }

    const agents = await User.find({ role: 'agent', status: 'active' }).sort({
      name: 1,
    });

    if (agentId && !agents.some((a) => a._id.toString() === agentId)) {
      return next(new AppError(404, 'Agent not found'));
    }

    const selectedAgents = agentId
      ? agents.filter((a) => a._id.toString() === agentId)
      : agents;

    const reportFilter = {
      workDate: { $gte: from, $lte: to },
      agent: { $in: selectedAgents.map((a) => a._id) },
    };

    const reports = await DailyReport.find(reportFilter)
      .populate('agent', 'name email weeklyOffDay status joinDate')
      .sort({ workDate: 1 });

    const allAgentsBalances = await getBalancesByAgentIds(
      agents.map((a) => a._id)
    );

    const dates = getDatesInRange(from, to > today ? today : to);
    const reportsByDate = new Map();
    for (const r of reports) {
      if (!reportsByDate.has(r.workDate)) reportsByDate.set(r.workDate, []);
      reportsByDate.get(r.workDate).push(r);
    }

    const teamTrend = dates.map((dateStr) => {
      const dayReports = reportsByDate.get(dateStr) || [];
      const expected = selectedAgents.filter(
        (a) =>
          (!a.joinDate || a.joinDate <= dateStr) &&
          !isWeeklyOffDay(dateStr, a.weeklyOffDay)
      ).length;
      const sent = dayReports.reduce((s, r) => s + r.sent, 0);
      const productive = dayReports.reduce((s, r) => s + r.productiveEmails, 0);
      const shortfall = dayReports.reduce((s, r) => s + r.shortfallEmails, 0);
      const extra = dayReports.reduce((s, r) => s + r.extraEmails, 0);
      return {
        date: dateStr,
        label: dateStr.slice(5),
        sent,
        target: expected * DAILY_TARGET,
        productiveHours: emailsToHours(productive),
        wasteHours: emailsToHours(shortfall),
        extraHours: emailsToHours(extra),
        reportsCount: dayReports.length,
        expectedCount: expected,
      };
    });

    const reportsByAgent = new Map();
    for (const r of reports) {
      const id = r.agent._id.toString();
      if (!reportsByAgent.has(id)) reportsByAgent.set(id, []);
      reportsByAgent.get(id).push(r);
    }

    const agentComparison = agents.map((agent) => {
      const id = agent._id.toString();
      const agentReports = reportsByAgent.get(id) || [];
      const totalSent = agentReports.reduce((s, r) => s + r.sent, 0);
      const totalProductive = agentReports.reduce(
        (s, r) => s + r.productiveEmails,
        0
      );
      const totalShortfall = agentReports.reduce(
        (s, r) => s + r.shortfallEmails,
        0
      );
      const totalApprovedExtra = agentReports
        .filter((r) => r.extraStatus === 'approved')
        .reduce((s, r) => s + r.extraEmails, 0);
      const scheduledDays = dates.filter(
        (dateStr) =>
          (!agent.joinDate || agent.joinDate <= dateStr) &&
          !isWeeklyOffDay(dateStr, agent.weeklyOffDay)
      ).length;
      const targetEmails = scheduledDays * DAILY_TARGET;
      const attainmentPct =
        targetEmails > 0
          ? Math.round((totalProductive / targetEmails) * 100)
          : 0;
      const balance = allAgentsBalances.get(id);

      return {
        agentId: id,
        name: agent.name,
        email: agent.email,
        weeklyOffDay: agent.weeklyOffDay,
        scheduledDays,
        reportsSubmitted: agentReports.length,
        absentDays: agentReports.filter((r) => r.source === 'absent').length,
        totalSent,
        targetEmails,
        productiveHours: emailsToHours(totalProductive),
        wasteHours: emailsToHours(totalShortfall),
        approvedExtraHours: emailsToHours(totalApprovedExtra),
        outstandingHours: balance.outstandingHours,
        attainmentPct,
      };
    });

    const singleAgentDetail = agentId
      ? {
          agent: selectedAgents[0].toPublicJSON(),
          balance: allAgentsBalances.get(agentId),
          reports: reports.slice().reverse().map(serializeReport),
        }
      : null;

    res.json({
      from,
      to,
      teamTrend,
      agentComparison,
      singleAgentDetail,
    });
  }
);

export default router;
