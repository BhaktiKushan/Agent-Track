import { Router } from 'express';
import { DailyReport } from '../models/DailyReport.js';
import { User } from '../models/User.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { calculateDailyMetrics } from '../services/calculationService.js';
import {
  addDays,
  getMonthRange,
  getToday,
  isSubmissionWindowClosed,
  isWeeklyOffDay,
  isWithinSubmissionWindow,
} from '../services/dateService.js';
import {
  findMissingReports,
  makeCountSnapshot,
  serializeReport,
} from '../services/reportService.js';
import {
  createReportSchema,
  extraReviewSchema,
  idParamsSchema,
  listReportsQuerySchema,
  markAbsentSchema,
  missingReportsQuerySchema,
  updateReportSchema,
} from '../validators/schemas.js';

const router = Router();

router.use(requireAuth);

// Agent: submit daily report (uses req.user._id, never a client-sent agent ID)
router.post(
  '/',
  requireRole('agent'),
  validate({ body: createReportSchema }),
  async (req, res, next) => {
    const {
      workDate,
      closedNotSent,
      drafted,
      approved,
      sent,
      approvedNotSent,
      notApproved,
    } = req.validated.body;

    if (!isWithinSubmissionWindow(workDate, env.APP_TIMEZONE)) {
      return next(
        new AppError(400, 'Reports can only be submitted for today or yesterday')
      );
    }

    if (req.user.joinDate && workDate < req.user.joinDate) {
      return next(
        new AppError(400, 'Reports cannot be submitted before your join date')
      );
    }

    const existing = await DailyReport.findOne({
      agent: req.user._id,
      workDate,
    }).lean();
    if (existing) {
      return next(
        new AppError(409, 'A report for this date has already been submitted')
      );
    }

    const isOffDay = isWeeklyOffDay(workDate, req.user.weeklyOffDay);
    const metrics = calculateDailyMetrics(sent, isOffDay);

    const report = await DailyReport.create({
      agent: req.user._id,
      workDate,
      closedNotSent,
      drafted,
      approved,
      sent,
      approvedNotSent,
      notApproved,
      isOffDay: metrics.isOffDay,
      productiveEmails: metrics.productiveEmails,
      shortfallEmails: metrics.shortfallEmails,
      extraEmails: metrics.extraEmails,
      extraStatus: metrics.extraStatus,
      source: 'agent',
    });

    await report.populate('agent', 'name email weeklyOffDay status joinDate');
    return res.status(201).json({ report: serializeReport(report) });
  }
);

// Agent: own report history
router.get(
  '/mine',
  requireRole('agent'),
  validate({ query: listReportsQuerySchema }),
  async (req, res) => {
    const { date, from, to, month, extraStatus } = req.validated.query;
    const filter = { agent: req.user._id };

    if (date) {
      filter.workDate = date;
    } else if (month) {
      const range = getMonthRange(month);
      filter.workDate = { $gte: range.startDate, $lte: range.endDate };
    } else if (from || to) {
      filter.workDate = {};
      if (from) filter.workDate.$gte = from;
      if (to) filter.workDate.$lte = to;
    }

    if (extraStatus) {
      filter.extraStatus = extraStatus;
    }

    const reports = await DailyReport.find(filter)
      .populate('reviewedBy', 'name')
      .sort({ workDate: -1 });

    res.json({ reports: reports.map(serializeReport) });
  }
);

// Admin: scheduled days with no report
router.get(
  '/missing',
  requireRole('admin'),
  validate({ query: missingReportsQuerySchema }),
  async (req, res) => {
    const today = getToday(env.APP_TIMEZONE);
    const { date, from, to, agentId } = req.validated.query;

    const rangeFrom = date || from || addDays(today, -13);
    const rangeTo = date || to || today;

    const agentFilter = { role: 'agent', status: 'active' };
    if (agentId) agentFilter._id = agentId;

    const agents = await User.find(agentFilter).sort({ name: 1 }).lean();
    const missing = await findMissingReports({
      agents,
      from: rangeFrom,
      to: rangeTo,
      today,
      timeZone: env.APP_TIMEZONE,
    });

    res.json({
      from: rangeFrom,
      to: rangeTo,
      today,
      missing,
    });
  }
);

// Admin: mark a missing scheduled day as absent once submission window has closed
router.post(
  '/absent',
  requireRole('admin'),
  validate({ body: markAbsentSchema }),
  async (req, res, next) => {
    const { agentId, workDate, reason } = req.validated.body;

    const agent = await User.findOne({ _id: agentId, role: 'agent' });
    if (!agent || agent.status !== 'active') {
      return next(new AppError(404, 'Active agent not found'));
    }

    if (agent.joinDate && workDate < agent.joinDate) {
      return next(
        new AppError(400, 'Cannot mark absent before the agent join date')
      );
    }

    if (isWeeklyOffDay(workDate, agent.weeklyOffDay)) {
      return next(
        new AppError(400, 'Cannot mark absent on the agent weekly off day')
      );
    }

    if (!isSubmissionWindowClosed(workDate, env.APP_TIMEZONE)) {
      return next(
        new AppError(
          400,
          'Cannot mark absent while the agent submission window (today or yesterday) is still open'
        )
      );
    }

    const existing = await DailyReport.findOne({
      agent: agent._id,
      workDate,
    }).lean();
    if (existing) {
      return next(
        new AppError(409, 'A report already exists for this agent and date')
      );
    }

    const metrics = calculateDailyMetrics(0, false);
    const report = await DailyReport.create({
      agent: agent._id,
      workDate,
      closedNotSent: 0,
      drafted: 0,
      approved: 0,
      sent: 0,
      approvedNotSent: 0,
      notApproved: 0,
      isOffDay: false,
      productiveEmails: metrics.productiveEmails,
      shortfallEmails: metrics.shortfallEmails,
      extraEmails: metrics.extraEmails,
      extraStatus: metrics.extraStatus,
      source: 'absent',
      reviewNote: reason || 'Marked absent by admin',
      reviewedBy: req.user._id,
      reviewedAt: new Date(),
    });

    await report.populate('agent', 'name email weeklyOffDay status joinDate');
    return res.status(201).json({ report: serializeReport(report) });
  }
);

// Admin: list reports filtered by date / range / agent / extra status
router.get(
  '/',
  requireRole('admin'),
  validate({ query: listReportsQuerySchema }),
  async (req, res) => {
    const { date, from, to, month, agentId, extraStatus } = req.validated.query;
    const filter = {};

    if (agentId) filter.agent = agentId;
    if (extraStatus) filter.extraStatus = extraStatus;

    if (date) {
      filter.workDate = date;
    } else if (month) {
      const range = getMonthRange(month);
      filter.workDate = { $gte: range.startDate, $lte: range.endDate };
    } else if (from || to) {
      filter.workDate = {};
      if (from) filter.workDate.$gte = from;
      if (to) filter.workDate.$lte = to;
    }

    const reports = await DailyReport.find(filter)
      .populate('agent', 'name email weeklyOffDay status joinDate')
      .populate('reviewedBy', 'name')
      .sort({ workDate: -1, createdAt: -1 });

    res.json({ reports: reports.map(serializeReport) });
  }
);

// Agent edit (within window, extra not reviewed) or Admin correction (required reason, history kept)
router.patch(
  '/:id',
  validate({ params: idParamsSchema, body: updateReportSchema }),
  async (req, res, next) => {
    const { id } = req.validated.params;
    const {
      closedNotSent,
      drafted,
      approved,
      sent,
      approvedNotSent,
      notApproved,
      reason,
    } = req.validated.body;

    const report = await DailyReport.findById(id).populate(
      'agent',
      'name email weeklyOffDay status joinDate'
    );
    if (!report) {
      return next(new AppError(404, 'Report not found'));
    }

    const isAdmin = req.user.role === 'admin';

    if (!isAdmin) {
      if (report.agent._id.toString() !== req.user._id.toString()) {
        return next(new AppError(403, 'You can only edit your own reports'));
      }
      if (report.source === 'absent') {
        return next(
          new AppError(403, 'Absent records can only be changed by an admin')
        );
      }
      if (!isWithinSubmissionWindow(report.workDate, env.APP_TIMEZONE)) {
        return next(
          new AppError(
            400,
            'Reports can only be edited during today or yesterday'
          )
        );
      }
      if (
        report.extraStatus === 'approved' ||
        report.extraStatus === 'rejected'
      ) {
        return next(
          new AppError(
            400,
            'This report cannot be edited after extra productivity has been reviewed'
          )
        );
      }
    } else if (!reason || reason.trim().length < 3) {
      return next(
        new AppError(400, 'Admin corrections require a reason (at least 3 characters)')
      );
    }

    const before = makeCountSnapshot(report);
    const prevExtraEmails = report.extraEmails;
    const metrics = calculateDailyMetrics(sent, report.isOffDay);

    report.closedNotSent = closedNotSent;
    report.drafted = drafted;
    report.approved = approved;
    report.sent = sent;
    report.approvedNotSent = approvedNotSent;
    report.notApproved = notApproved;
    report.productiveEmails = metrics.productiveEmails;
    report.shortfallEmails = metrics.shortfallEmails;
    report.extraEmails = metrics.extraEmails;

    if (metrics.extraEmails === 0) {
      report.extraStatus = 'none';
      report.reviewedBy = null;
      report.reviewedAt = null;
      report.reviewNote = '';
    } else if (metrics.extraEmails !== prevExtraEmails) {
      // If extra amount changed, status returns to pending review
      report.extraStatus = 'pending';
      report.reviewedBy = null;
      report.reviewedAt = null;
      report.reviewNote = '';
    }

    const after = makeCountSnapshot(report);
    report.history.push({
      editedBy: req.user._id,
      editedByName: req.user.name,
      editedByRole: req.user.role,
      reason: isAdmin ? reason.trim() : reason?.trim() || 'Updated by agent',
      editedAt: new Date(),
      before,
      after,
    });

    await report.save();
    await report.populate('reviewedBy', 'name');

    return res.json({ report: serializeReport(report) });
  }
);

// Admin: approve or reject extra productivity
router.patch(
  '/:id/extra-review',
  requireRole('admin'),
  validate({ params: idParamsSchema, body: extraReviewSchema }),
  async (req, res, next) => {
    const { id } = req.validated.params;
    const { decision, note } = req.validated.body;

    const report = await DailyReport.findById(id).populate(
      'agent',
      'name email weeklyOffDay status joinDate'
    );
    if (!report) {
      return next(new AppError(404, 'Report not found'));
    }

    if (report.extraEmails <= 0) {
      return next(
        new AppError(400, 'This report has no extra productivity to review')
      );
    }

    report.extraStatus = decision;
    report.reviewedBy = req.user._id;
    report.reviewedAt = new Date();
    report.reviewNote = note || '';

    await report.save();
    await report.populate('reviewedBy', 'name');

    return res.json({ report: serializeReport(report) });
  }
);

export default router;
