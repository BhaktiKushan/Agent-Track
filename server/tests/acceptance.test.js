import { beforeAll, afterAll, describe, it, expect } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcrypt';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import { User } from '../src/models/User.js';
import { DailyReport } from '../src/models/DailyReport.js';
import { addDays, getDayOfWeek, getToday } from '../src/services/dateService.js';

let mongod;
let app;
let adminAgent;
let mainAgentCookie;
let mainAgentId;
let otherAgentCookie;
let otherAgentId;
let today;
let yesterday;
let nonOffDay;
let currentMonth;

function pickWeeklyOffNotTodayOrYesterday(todayStr, yesterdayStr) {
  const tDow = getDayOfWeek(todayStr);
  const yDow = getDayOfWeek(yesterdayStr);
  for (let d = 0; d < 7; d += 1) {
    if (d !== tDow && d !== yDow) return d;
  }
  return 3;
}

describe('Section 11 end-to-end acceptance & security API suite', () => {
  beforeAll(async () => {
    process.env.JWT_SECRET = 'test-jwt-secret-key-for-vitest-acceptance';
    process.env.NODE_ENV = 'test';
    env.JWT_SECRET = process.env.JWT_SECRET;
    env.IS_TEST = true;
    env.IS_PROD = false;

    mongod = await MongoMemoryServer.create();
    await connectDB(mongod.getUri());
    await User.init();
    await DailyReport.init();

    app = createApp();
    today = getToday(env.APP_TIMEZONE);
    yesterday = addDays(today, -1);
    currentMonth = today.slice(0, 7);
    nonOffDay = pickWeeklyOffNotTodayOrYesterday(today, yesterday);

    const passwordHash = await bcrypt.hash('AdminPass123!', 10);
    await User.create({
      name: 'Admin',
      email: 'admin@test.local',
      passwordHash,
      role: 'admin',
      status: 'active',
    });

    adminAgent = request.agent(app);
    const loginRes = await adminAgent
      .post('/api/auth/login')
      .send({ email: 'admin@test.local', password: 'AdminPass123!' });
    expect(loginRes.status).toBe(200);
  }, 60000);

  afterAll(async () => {
    await disconnectDB();
    if (mongod) await mongod.stop();
  });

  it('Step 1: newly registered agent is pending and cannot enter the app', async () => {
    const regRes = await request(app).post('/api/auth/register').send({
      name: 'Jennifer',
      email: 'jennifer@test.local',
      password: 'AgentPassword123!',
    });
    expect(regRes.status).toBe(201);
    expect(regRes.body.user.status).toBe('pending');
    expect(regRes.body.user.passwordHash).toBeUndefined();
    mainAgentId = regRes.body.user.id;

    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'jennifer@test.local',
      password: 'AgentPassword123!',
    });
    expect(loginRes.status).toBe(403);
    expect(loginRes.body.message).toMatch(/pending/i);
  });

  it('Step 2: admin activates the agent with join date a week ago and weekly off not today/yesterday', async () => {
    const joinDate = addDays(today, -7);
    const res = await adminAgent.patch(`/api/agents/${mainAgentId}`).send({
      status: 'active',
      weeklyOffDay: nonOffDay,
      joinDate,
    });
    expect(res.status).toBe(200);
    expect(res.body.agent.status).toBe('active');
    expect(res.body.agent.weeklyOffDay).toBe(nonOffDay);

    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'jennifer@test.local',
      password: 'AgentPassword123!',
    });
    expect(loginRes.status).toBe(200);
    mainAgentCookie = loginRes.headers['set-cookie'];
    expect(mainAgentCookie).toBeTruthy();
  });

  it('Step 3: agent submits sample report (Sent 35): 2.69 productive, 1.31 waste, 1.31 outstanding', async () => {
    const res = await request(app)
      .post('/api/reports')
      .set('Cookie', mainAgentCookie)
      .send({
        workDate: today,
        closedNotSent: 10,
        drafted: 40,
        approved: 35,
        sent: 35,
        approvedNotSent: 5,
        notApproved: 0,
      });

    expect(res.status).toBe(201);
    expect(res.body.report.productiveHours).toBe(2.69);
    expect(res.body.report.wasteHours).toBe(1.31);
    expect(res.body.report.extraHours).toBe(0);

    const dash = await request(app)
      .get('/api/dashboard/agent')
      .set('Cookie', mainAgentCookie);
    expect(dash.status).toBe(200);
    expect(dash.body.balance.outstandingEmails).toBe(17);
    expect(dash.body.balance.outstandingHours).toBe(1.31);
  });

  it('Step 4: duplicate report for the same date is rejected with 409', async () => {
    const res = await request(app)
      .post('/api/reports')
      .set('Cookie', mainAgentCookie)
      .send({
        workDate: today,
        closedNotSent: 0,
        drafted: 52,
        approved: 52,
        sent: 52,
        approvedNotSent: 0,
        notApproved: 0,
      });
    expect(res.status).toBe(409);
    expect(res.body).toHaveProperty('message');
    expect(res.body).toHaveProperty('errors');
  });

  let yesterdayReportId;
  let payBeforeExtraApproval;
  let payAfterExtraApproval;

  it('Step 5: agent submits Sent 65 for yesterday: 1 extra hour pending, not yet paid', async () => {
    const res = await request(app)
      .post('/api/reports')
      .set('Cookie', mainAgentCookie)
      .send({
        workDate: yesterday,
        closedNotSent: 0,
        drafted: 65,
        approved: 65,
        sent: 65,
        approvedNotSent: 0,
        notApproved: 0,
      });
    expect(res.status).toBe(201);
    expect(res.body.report.extraEmails).toBe(13);
    expect(res.body.report.extraHours).toBe(1);
    expect(res.body.report.extraStatus).toBe('pending');
    yesterdayReportId = res.body.report.id;

    const payrollRes = await request(app)
      .get(`/api/payroll/mine?month=${currentMonth}`)
      .set('Cookie', mainAgentCookie);
    expect(payrollRes.status).toBe(200);
    expect(payrollRes.body.payroll.approvedExtraEmails).toBe(0);
    // On Jan 1, yesterday is Dec 31 (previous month), so check yesterday's month payroll!
    const yMonth = yesterday.slice(0, 7);
    const yPayroll = await request(app)
      .get(`/api/payroll/mine?month=${yMonth}`)
      .set('Cookie', mainAgentCookie);
    payBeforeExtraApproval = yPayroll.body.payroll.payCents;
    expect(yPayroll.body.payroll.approvedExtraEmails).toBe(0);
    expect(yPayroll.body.payroll.pendingExtraEmails).toBe(13);
  });

  it('Step 6: admin approves extra productivity, and pay goes up', async () => {
    const res = await adminAgent
      .patch(`/api/reports/${yesterdayReportId}/extra-review`)
      .send({ decision: 'approved', note: 'Approved queue backlog' });
    expect(res.status).toBe(200);
    expect(res.body.report.extraStatus).toBe('approved');

    const yMonth = yesterday.slice(0, 7);
    const yPayroll = await request(app)
      .get(`/api/payroll/mine?month=${yMonth}`)
      .set('Cookie', mainAgentCookie);
    payAfterExtraApproval = yPayroll.body.payroll.payCents;
    expect(yPayroll.body.payroll.approvedExtraEmails).toBe(13);
    expect(payAfterExtraApproval).toBeGreaterThan(payBeforeExtraApproval);

    // Agent can no longer edit yesterday's report once extra is reviewed
    const editRes = await request(app)
      .patch(`/api/reports/${yesterdayReportId}`)
      .set('Cookie', mainAgentCookie)
      .send({
        closedNotSent: 0,
        drafted: 60,
        approved: 60,
        sent: 60,
        approvedNotSent: 0,
        notApproved: 0,
      });
    expect(editRes.status).toBe(400);
  });

  it('Step 7: make-up 17 requested -> submitted 17 -> approved: outstanding 0, pay up, waste unchanged', async () => {
    const payBeforeMakeupRes = await request(app)
      .get(`/api/payroll/mine?month=${currentMonth}`)
      .set('Cookie', mainAgentCookie);
    const payBeforeMakeup = payBeforeMakeupRes.body.payroll.payCents;

    // Cannot request more than outstanding balance (17)
    const tooHigh = await adminAgent.post('/api/makeups').send({
      agentId: mainAgentId,
      requestedEmails: 18,
      dueDate: addDays(today, 5),
      note: 'Too high',
    });
    expect(tooHigh.status).toBe(400);

    const reqRes = await adminAgent.post('/api/makeups').send({
      agentId: mainAgentId,
      requestedEmails: 17,
      dueDate: addDays(today, 5),
      note: 'Clear shortfall',
    });
    expect(reqRes.status).toBe(201);
    const makeupId = reqRes.body.makeup.id;

    // Second open request must fail because all 17 are already requested
    const doubleReq = await adminAgent.post('/api/makeups').send({
      agentId: mainAgentId,
      requestedEmails: 1,
      dueDate: addDays(today, 5),
    });
    expect(doubleReq.status).toBe(400);

    const subRes = await request(app)
      .patch(`/api/makeups/${makeupId}/submit`)
      .set('Cookie', mainAgentCookie)
      .send({
        workDate: today,
        closedNotSent: 0,
        drafted: 17,
        approved: 17,
        sent: 17,
        approvedNotSent: 0,
        notApproved: 0,
      });
    expect(subRes.status).toBe(200);
    expect(subRes.body.makeup.status).toBe('submitted');

    const appRes = await adminAgent
      .patch(`/api/makeups/${makeupId}/review`)
      .send({ decision: 'approved', note: 'Verified' });
    expect(appRes.status).toBe(200);
    expect(appRes.body.makeup.creditedEmails).toBe(17);

    const dash = await request(app)
      .get('/api/dashboard/agent')
      .set('Cookie', mainAgentCookie);
    expect(dash.body.balance.outstandingEmails).toBe(0);
    expect(dash.body.balance.outstandingHours).toBe(0);
    // Waste hours STAY unchanged!
    expect(dash.body.balance.wasteHours).toBe(1.31);

    const payAfterMakeupRes = await request(app)
      .get(`/api/payroll/mine?month=${currentMonth}`)
      .set('Cookie', mainAgentCookie);
    expect(payAfterMakeupRes.body.payroll.payCents).toBeGreaterThan(
      payBeforeMakeup
    );
  });

  it('Step 8: agent cannot access admin APIs or another agent data', async () => {
    const otherRes = await adminAgent.post('/api/agents').send({
      name: 'Arjun',
      email: 'arjun@test.local',
      password: 'OtherPassword123!',
      weeklyOffDay: nonOffDay,
      joinDate: addDays(today, -7),
    });
    expect(otherRes.status).toBe(201);
    otherAgentId = otherRes.body.agent.id;

    const otherLogin = await request(app).post('/api/auth/login').send({
      email: 'arjun@test.local',
      password: 'OtherPassword123!',
    });
    otherAgentCookie = otherLogin.headers['set-cookie'];

    const otherReport = await request(app)
      .post('/api/reports')
      .set('Cookie', otherAgentCookie)
      .send({
        workDate: today,
        closedNotSent: 0,
        drafted: 52,
        approved: 52,
        sent: 52,
        approvedNotSent: 0,
        notApproved: 0,
      });
    expect(otherReport.status).toBe(201);
    const otherReportId = otherReport.body.report.id;

    // Agent hits admin-only endpoints -> 403
    expect(
      (await request(app).get('/api/agents').set('Cookie', mainAgentCookie))
        .status
    ).toBe(403);
    expect(
      (await request(app).get('/api/reports').set('Cookie', mainAgentCookie))
        .status
    ).toBe(403);
    expect(
      (
        await request(app)
          .get('/api/dashboard/admin')
          .set('Cookie', mainAgentCookie)
      ).status
    ).toBe(403);
    expect(
      (
        await request(app)
          .get(`/api/payroll?month=${currentMonth}`)
          .set('Cookie', mainAgentCookie)
      ).status
    ).toBe(403);

    // Agent tries to edit another agent's report -> 403
    const crossEdit = await request(app)
      .patch(`/api/reports/${otherReportId}`)
      .set('Cookie', mainAgentCookie)
      .send({
        closedNotSent: 0,
        drafted: 10,
        approved: 10,
        sent: 10,
        approvedNotSent: 0,
        notApproved: 0,
      });
    expect(crossEdit.status).toBe(403);

    // Agent tries to spoof agentId when reading makeups -> only sees own makeups
    const spoofedMakeups = await request(app)
      .get(`/api/makeups?agentId=${otherAgentId}`)
      .set('Cookie', mainAgentCookie);
    expect(spoofedMakeups.status).toBe(200);
    expect(
      spoofedMakeups.body.makeups.every((m) => m.agentId === mainAgentId)
    ).toBe(true);
  });

  it('enforces admin corrections audit trail and resets extraStatus when extra changes', async () => {
    const noReason = await adminAgent
      .patch(`/api/reports/${yesterdayReportId}`)
      .send({
        closedNotSent: 0,
        drafted: 70,
        approved: 70,
        sent: 70,
        approvedNotSent: 0,
        notApproved: 0,
      });
    expect(noReason.status).toBe(400);

    // Change non-sent count only -> extra stays approved
    const sameExtra = await adminAgent
      .patch(`/api/reports/${yesterdayReportId}`)
      .send({
        closedNotSent: 3,
        drafted: 65,
        approved: 65,
        sent: 65,
        approvedNotSent: 0,
        notApproved: 0,
        reason: 'Fixed closed count',
      });
    expect(sameExtra.status).toBe(200);
    expect(sameExtra.body.report.extraStatus).toBe('approved');
    expect(sameExtra.body.report.history).toHaveLength(1);

    // Change sent so extra changes (13 -> 18) -> extraStatus returns to pending
    const changedExtra = await adminAgent
      .patch(`/api/reports/${yesterdayReportId}`)
      .send({
        closedNotSent: 3,
        drafted: 70,
        approved: 70,
        sent: 70,
        approvedNotSent: 0,
        notApproved: 0,
        reason: 'Verified 5 additional emails in helpdesk',
      });
    expect(changedExtra.status).toBe(200);
    expect(changedExtra.body.report.extraEmails).toBe(18);
    expect(changedExtra.body.report.extraStatus).toBe('pending');
    expect(changedExtra.body.report.history).toHaveLength(2);
  });

  it('enforces missing & mark-absent window rules, validation errors, CSV export, and deactivation', async () => {
    // Cannot mark absent for today (window still open)
    const openAbsent = await adminAgent.post('/api/reports/absent').send({
      agentId: otherAgentId,
      workDate: today,
    });
    expect(openAbsent.status).toBe(400);

    // Pick a closed day >= joinDate (today - 3) that is not weekly off
    let closedDate = addDays(today, -3);
    if (getDayOfWeek(closedDate) === nonOffDay) {
      closedDate = addDays(today, -4);
    }
    const closedAbsent = await adminAgent.post('/api/reports/absent').send({
      agentId: otherAgentId,
      workDate: closedDate,
      reason: 'Unexcused absence',
    });
    expect(closedAbsent.status).toBe(201);
    expect(closedAbsent.body.report.source).toBe('absent');
    expect(closedAbsent.body.report.wasteHours).toBe(4);

    // Validation error shape check
    const invalidRes = await request(app)
      .post('/api/reports')
      .set('Cookie', mainAgentCookie)
      .send({ workDate: 'not-a-date', sent: -5 });
    expect(invalidRes.status).toBe(400);
    expect(invalidRes.body).toHaveProperty('message');
    expect(Array.isArray(invalidRes.body.errors)).toBe(true);
    expect(invalidRes.body.errors.length).toBeGreaterThan(0);

    // CSV export check
    const csvRes = await adminAgent.get(
      `/api/payroll?month=${currentMonth}&format=csv`
    );
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers['content-type']).toMatch(/text\/csv/);
    expect(csvRes.text).toContain('Agent,Email,Weekly Off');
    expect(csvRes.text).toContain('Total');

    // Deactivated agent's cookie is rejected on the very next request
    await adminAgent
      .patch(`/api/agents/${otherAgentId}`)
      .send({ status: 'inactive' });
    const blocked = await request(app)
      .get('/api/auth/me')
      .set('Cookie', otherAgentCookie);
    expect(blocked.status).toBe(403);
  });
});
