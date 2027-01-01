import { Router } from 'express';
import bcrypt from 'bcrypt';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { getBalancesByAgentIds } from '../services/reportService.js';
import {
  createAgentSchema,
  idParamsSchema,
  updateAgentSchema,
} from '../validators/schemas.js';

const router = Router();
const SALT_ROUNDS = 10;

router.use(requireAuth, requireRole('admin'));

router.get('/', async (_req, res) => {
  const agents = await User.find({ role: 'agent' }).sort({
    status: 1,
    name: 1,
  });

  const balances = await getBalancesByAgentIds(agents.map((a) => a._id));

  res.json({
    agents: agents.map((agent) => ({
      ...agent.toPublicJSON(),
      balance: balances.get(agent._id.toString()),
    })),
  });
});

router.post(
  '/',
  validate({ body: createAgentSchema }),
  async (req, res, next) => {
    const { name, email, password, weeklyOffDay, joinDate, status } =
      req.validated.body;

    const existing = await User.findOne({ email }).lean();
    if (existing) {
      return next(new AppError(409, 'An account with this email already exists'));
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    const agent = await User.create({
      name,
      email,
      passwordHash,
      role: 'agent',
      status,
      weeklyOffDay,
      joinDate,
    });

    return res.status(201).json({
      agent: agent.toPublicJSON(),
    });
  }
);

router.patch(
  '/:id',
  validate({ params: idParamsSchema, body: updateAgentSchema }),
  async (req, res, next) => {
    const { id } = req.validated.params;
    const updates = req.validated.body;

    const agent = await User.findOne({ _id: id, role: 'agent' });
    if (!agent) {
      return next(new AppError(404, 'Agent not found'));
    }

    const nextStatus = updates.status ?? agent.status;
    const nextWeeklyOffDay =
      updates.weeklyOffDay !== undefined
        ? updates.weeklyOffDay
        : agent.weeklyOffDay;
    const nextJoinDate =
      updates.joinDate !== undefined ? updates.joinDate : agent.joinDate;

    if (nextStatus === 'active') {
      if (nextWeeklyOffDay === null || nextWeeklyOffDay === undefined) {
        return next(
          new AppError(400, 'Weekly off day is required to activate an agent')
        );
      }
      if (!nextJoinDate) {
        return next(
          new AppError(400, 'Join date is required to activate an agent')
        );
      }
    }

    if (updates.name !== undefined) agent.name = updates.name;
    agent.status = nextStatus;
    agent.weeklyOffDay = nextWeeklyOffDay;
    agent.joinDate = nextJoinDate;

    await agent.save();

    return res.json({ agent: agent.toPublicJSON() });
  }
);

export default router;
