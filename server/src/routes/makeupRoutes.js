import { Router } from 'express';
import { MakeupRequest } from '../models/MakeupRequest.js';
import { User } from '../models/User.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { calculateMakeupCredit } from '../services/calculationService.js';
import { isWithinSubmissionWindow } from '../services/dateService.js';
import { getAgentBalance, serializeMakeup } from '../services/reportService.js';
import {
  createMakeupSchema,
  idParamsSchema,
  listMakeupsQuerySchema,
  reviewMakeupSchema,
  submitMakeupSchema,
} from '../validators/schemas.js';

const router = Router();

router.use(requireAuth);

// Agent sees only their own; Admin sees all (with optional filters)
router.get(
  '/',
  validate({ query: listMakeupsQuerySchema }),
  async (req, res) => {
    const { status, agentId } = req.validated.query;
    const filter = {};

    if (req.user.role === 'agent') {
      filter.agent = req.user._id;
    } else if (agentId) {
      filter.agent = agentId;
    }

    if (status) {
      filter.status = status;
    }

    const makeups = await MakeupRequest.find(filter)
      .populate('agent', 'name email weeklyOffDay status joinDate')
      .populate('reviewedBy', 'name')
      .sort({ createdAt: -1 });

    res.json({ makeups: makeups.map(serializeMakeup) });
  }
);

// Admin: request make-up emails (open requests together cannot exceed outstanding balance)
router.post(
  '/',
  requireRole('admin'),
  validate({ body: createMakeupSchema }),
  async (req, res, next) => {
    const { agentId, requestedEmails, dueDate, note } = req.validated.body;

    const agent = await User.findOne({ _id: agentId, role: 'agent' });
    if (!agent || agent.status !== 'active') {
      return next(new AppError(404, 'Active agent not found'));
    }

    const balance = await getAgentBalance(agent._id);
    if (requestedEmails > balance.availableToRequestEmails) {
      return next(
        new AppError(
          400,
          `Cannot request ${requestedEmails} emails. Only ${balance.availableToRequestEmails} outstanding emails are available after open make-up requests (${balance.outstandingEmails} outstanding, ${balance.openRequestedEmails} already requested).`
        )
      );
    }

    const makeup = await MakeupRequest.create({
      agent: agent._id,
      createdBy: req.user._id,
      requestedEmails,
      dueDate,
      note: note || '',
      status: 'requested',
    });

    await makeup.populate('agent', 'name email weeklyOffDay status joinDate');
    return res.status(201).json({ makeup: serializeMakeup(makeup) });
  }
);

// Agent: submit counts for a make-up session only (not repeated in daily report)
router.patch(
  '/:id/submit',
  requireRole('agent'),
  validate({ params: idParamsSchema, body: submitMakeupSchema }),
  async (req, res, next) => {
    const { id } = req.validated.params;
    const {
      workDate,
      closedNotSent,
      drafted,
      approved,
      sent,
      approvedNotSent,
      notApproved,
    } = req.validated.body;

    const makeup = await MakeupRequest.findById(id).populate(
      'agent',
      'name email weeklyOffDay status joinDate'
    );
    if (!makeup) {
      return next(new AppError(404, 'Make-up request not found'));
    }

    if (makeup.agent._id.toString() !== req.user._id.toString()) {
      return next(new AppError(403, 'You can only submit your own make-up requests'));
    }

    if (makeup.status !== 'requested') {
      return next(
        new AppError(400, 'Only open requested make-up items can be submitted')
      );
    }

    if (!isWithinSubmissionWindow(workDate, env.APP_TIMEZONE)) {
      return next(
        new AppError(400, 'Make-up work date must be today or yesterday')
      );
    }

    if (req.user.joinDate && workDate < req.user.joinDate) {
      return next(
        new AppError(400, 'Work date cannot be before your join date')
      );
    }

    makeup.workDate = workDate;
    makeup.closedNotSent = closedNotSent;
    makeup.drafted = drafted;
    makeup.approved = approved;
    makeup.sent = sent;
    makeup.approvedNotSent = approvedNotSent;
    makeup.notApproved = notApproved;
    makeup.submittedAt = new Date();
    makeup.status = 'submitted';

    await makeup.save();
    return res.json({ makeup: serializeMakeup(makeup) });
  }
);

// Admin: approve or reject a submitted make-up request
router.patch(
  '/:id/review',
  requireRole('admin'),
  validate({ params: idParamsSchema, body: reviewMakeupSchema }),
  async (req, res, next) => {
    const { id } = req.validated.params;
    const { decision, note } = req.validated.body;

    const makeup = await MakeupRequest.findById(id).populate(
      'agent',
      'name email weeklyOffDay status joinDate'
    );
    if (!makeup) {
      return next(new AppError(404, 'Make-up request not found'));
    }

    if (makeup.status !== 'submitted') {
      return next(
        new AppError(400, 'Only submitted make-up requests can be reviewed')
      );
    }

    if (decision === 'approved') {
      const balance = await getAgentBalance(makeup.agent._id);
      const credited = calculateMakeupCredit({
        sentEmails: makeup.sent,
        requestedEmails: makeup.requestedEmails,
        currentOutstandingEmails: balance.outstandingEmails,
      });
      makeup.creditedEmails = credited;
    } else {
      makeup.creditedEmails = 0;
    }

    makeup.status = decision;
    makeup.reviewedBy = req.user._id;
    makeup.reviewedAt = new Date();
    makeup.reviewNote = note || '';

    await makeup.save();
    await makeup.populate('reviewedBy', 'name');

    return res.json({ makeup: serializeMakeup(makeup) });
  }
);

// Admin: cancel a request that is still in `requested` status
router.patch(
  '/:id/cancel',
  requireRole('admin'),
  validate({ params: idParamsSchema }),
  async (req, res, next) => {
    const { id } = req.validated.params;

    const makeup = await MakeupRequest.findById(id).populate(
      'agent',
      'name email weeklyOffDay status joinDate'
    );
    if (!makeup) {
      return next(new AppError(404, 'Make-up request not found'));
    }

    if (makeup.status !== 'requested') {
      return next(
        new AppError(400, 'Only requests in requested status can be cancelled')
      );
    }

    makeup.status = 'cancelled';
    makeup.reviewedBy = req.user._id;
    makeup.reviewedAt = new Date();

    await makeup.save();
    await makeup.populate('reviewedBy', 'name');

    return res.json({ makeup: serializeMakeup(makeup) });
  }
);

export default router;
