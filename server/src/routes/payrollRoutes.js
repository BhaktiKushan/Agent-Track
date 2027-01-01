import { Router } from 'express';
import { DailyReport } from '../models/DailyReport.js';
import { MakeupRequest } from '../models/MakeupRequest.js';
import { User } from '../models/User.js';
import { DAY_NAMES } from '../config/constants.js';
import { env } from '../config/env.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  calculateMonthlyPayroll,
  centsToDollars,
  emailsToHours,
} from '../services/calculationService.js';
import { getCurrentMonth, getMonthRange } from '../services/dateService.js';
import { escapeCsvCell } from '../services/reportService.js';
import { payrollQuerySchema } from '../validators/schemas.js';

const router = Router();

router.use(requireAuth);

// Agent: own payroll for a calendar month
router.get(
  '/mine',
  requireRole('agent'),
  validate({ query: payrollQuerySchema }),
  async (req, res) => {
    const month = req.validated.query.month || getCurrentMonth(env.APP_TIMEZONE);
    const { startDate, endDate } = getMonthRange(month);

    const [reports, makeups] = await Promise.all([
      DailyReport.find({
        agent: req.user._id,
        workDate: { $gte: startDate, $lte: endDate },
      }).lean(),
      MakeupRequest.find({
        agent: req.user._id,
        workDate: { $gte: startDate, $lte: endDate },
      }).lean(),
    ]);

    const payroll = calculateMonthlyPayroll({
      month,
      weeklyOffDay: req.user.weeklyOffDay,
      reports,
      makeups,
    });

    res.json({
      month,
      agent: req.user.toPublicJSON(),
      payroll,
    });
  }
);

// Admin: payroll for all agents for a calendar month (JSON or CSV export)
router.get(
  '/',
  requireRole('admin'),
  validate({ query: payrollQuerySchema }),
  async (req, res) => {
    const month = req.validated.query.month || getCurrentMonth(env.APP_TIMEZONE);
    const format = req.validated.query.format || 'json';
    const { startDate, endDate } = getMonthRange(month);

    const [agents, reports, makeups] = await Promise.all([
      User.find({
        role: 'agent',
        weeklyOffDay: { $ne: null },
        status: { $in: ['active', 'inactive'] },
      }).sort({ name: 1 }),
      DailyReport.find({
        workDate: { $gte: startDate, $lte: endDate },
      }).lean(),
      MakeupRequest.find({
        workDate: { $gte: startDate, $lte: endDate },
      }).lean(),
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

    const rows = agents.map((agent) => {
      const id = agent._id.toString();
      const payroll = calculateMonthlyPayroll({
        month,
        weeklyOffDay: agent.weeklyOffDay,
        reports: reportsByAgent.get(id) || [],
        makeups: makeupsByAgent.get(id) || [],
      });

      return {
        agentId: id,
        name: agent.name,
        email: agent.email,
        status: agent.status,
        weeklyOffDay: agent.weeklyOffDay,
        weeklyOffLabel: DAY_NAMES[agent.weeklyOffDay],
        ...payroll,
      };
    });

    // Sum raw counts/cents across rows — never sum rounded hours
    const totals = rows.reduce(
      (acc, r) => {
        acc.scheduledHours += r.scheduledHours;
        acc.regularProductiveEmails += r.regularProductiveEmails;
        acc.approvedExtraEmails += r.approvedExtraEmails;
        acc.approvedMakeupEmails += r.approvedMakeupEmails;
        acc.payableEmails += r.payableEmails;
        acc.pendingEmails += r.pendingEmails;
        acc.wasteEmails += r.wasteEmails;
        acc.payCents += r.payCents;
        acc.pendingPayCents += r.pendingPayCents;
        return acc;
      },
      {
        scheduledHours: 0,
        regularProductiveEmails: 0,
        approvedExtraEmails: 0,
        approvedMakeupEmails: 0,
        payableEmails: 0,
        pendingEmails: 0,
        wasteEmails: 0,
        payCents: 0,
        pendingPayCents: 0,
      }
    );

    const summary = {
      agentCount: rows.length,
      scheduledHours: totals.scheduledHours,
      regularProductiveHours: emailsToHours(totals.regularProductiveEmails),
      approvedExtraHours: emailsToHours(totals.approvedExtraEmails),
      approvedMakeupHours: emailsToHours(totals.approvedMakeupEmails),
      payableHours: emailsToHours(totals.payableEmails),
      pendingHours: emailsToHours(totals.pendingEmails),
      wasteHours: emailsToHours(totals.wasteEmails),
      payCents: totals.payCents,
      payDollars: centsToDollars(totals.payCents),
      pendingPayCents: totals.pendingPayCents,
      pendingPayDollars: centsToDollars(totals.pendingPayCents),
    };

    if (format === 'csv') {
      const headers = [
        'Agent',
        'Email',
        'Weekly Off',
        'Scheduled h',
        'Rate per h ($)',
        'Regular h',
        'Approved Extra h',
        'Approved Make-up h',
        'Payable h',
        'Waste h',
        'Pay ($)',
        'Pending h',
        'Pending Pay ($)',
      ];
      const csvLines = [
        headers.map(escapeCsvCell).join(','),
        ...rows.map((r) =>
          [
            r.name,
            r.email,
            r.weeklyOffLabel,
            r.scheduledHours,
            r.hourlyRateDollars.toFixed(4),
            r.regularProductiveHours.toFixed(2),
            r.approvedExtraHours.toFixed(2),
            r.approvedMakeupHours.toFixed(2),
            r.payableHours.toFixed(2),
            r.wasteHours.toFixed(2),
            r.payDollars,
            r.pendingHours.toFixed(2),
            r.pendingPayDollars,
          ]
            .map(escapeCsvCell)
            .join(',')
        ),
        [
          'Total',
          '',
          '',
          summary.scheduledHours,
          '',
          summary.regularProductiveHours.toFixed(2),
          summary.approvedExtraHours.toFixed(2),
          summary.approvedMakeupHours.toFixed(2),
          summary.payableHours.toFixed(2),
          summary.wasteHours.toFixed(2),
          summary.payDollars,
          summary.pendingHours.toFixed(2),
          summary.pendingPayDollars,
        ]
          .map(escapeCsvCell)
          .join(','),
      ];

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="agenttrack-payroll-${month}.csv"`
      );
      return res.send(csvLines.join('\n'));
    }

    return res.json({ month, rows, summary });
  }
);

export default router;
