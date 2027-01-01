import { describe, it, expect } from 'vitest';
import {
  calculateDailyMetrics,
  calculateMakeupCredit,
  calculateMonthlyPayroll,
  calculateOutstandingBalance,
  emailsToHours,
} from '../src/services/calculationService.js';
import {
  addDays,
  getScheduledDaysInMonth,
  getToday,
  isSubmissionWindowClosed,
  isWithinSubmissionWindow,
} from '../src/services/dateService.js';

describe('daily productivity calculations (section 4)', () => {
  const cases = [
    {
      label: 'Scheduled day with 0 sent',
      isOffDay: false,
      sent: 0,
      productiveHours: 0,
      wasteHours: 4,
      extraHours: 0,
      extraStatus: 'none',
    },
    {
      label: 'Scheduled day with 35 sent (sample report)',
      isOffDay: false,
      sent: 35,
      productiveHours: 2.69,
      wasteHours: 1.31,
      extraHours: 0,
      extraStatus: 'none',
    },
    {
      label: 'Scheduled day with 39 sent',
      isOffDay: false,
      sent: 39,
      productiveHours: 3,
      wasteHours: 1,
      extraHours: 0,
      extraStatus: 'none',
    },
    {
      label: 'Scheduled day with 52 sent (exact target)',
      isOffDay: false,
      sent: 52,
      productiveHours: 4,
      wasteHours: 0,
      extraHours: 0,
      extraStatus: 'none',
    },
    {
      label: 'Scheduled day with 65 sent (1h extra pending)',
      isOffDay: false,
      sent: 65,
      productiveHours: 4,
      wasteHours: 0,
      extraHours: 1,
      extraStatus: 'pending',
    },
    {
      label: 'Weekly off day with 26 sent (2h extra pending)',
      isOffDay: true,
      sent: 26,
      productiveHours: 0,
      wasteHours: 0,
      extraHours: 2,
      extraStatus: 'pending',
    },
  ];

  for (const tc of cases) {
    it(tc.label, () => {
      const result = calculateDailyMetrics(tc.sent, tc.isOffDay);
      expect(result.productiveHours).toBe(tc.productiveHours);
      expect(result.wasteHours).toBe(tc.wasteHours);
      expect(result.extraHours).toBe(tc.extraHours);
      expect(result.extraStatus).toBe(tc.extraStatus);
    });
  }

  it('weekly off day with 0 sent has extraStatus none', () => {
    const result = calculateDailyMetrics(0, true);
    expect(result.productiveEmails).toBe(0);
    expect(result.shortfallEmails).toBe(0);
    expect(result.extraEmails).toBe(0);
    expect(result.extraStatus).toBe('none');
  });
});

describe('monthly payroll calculations (January 2027, Sunday off = 26 days)', () => {
  it('calculates 26 scheduled days in January 2027 with Sunday off', () => {
    expect(getScheduledDaysInMonth('2027-01', 0)).toBe(26);
  });

  it('52 sent on all 26 scheduled days pays exactly $150.00', () => {
    const reports = Array.from({ length: 26 }, (_, i) => ({
      workDate: `2027-01-${String(i + 1).padStart(2, '0')}`,
      productiveEmails: 52,
      shortfallEmails: 0,
      extraEmails: 0,
      extraStatus: 'none',
    }));

    const payroll = calculateMonthlyPayroll({
      month: '2027-01',
      weeklyOffDay: 0,
      reports,
      makeups: [],
    });

    expect(payroll.scheduledDays).toBe(26);
    expect(payroll.monthlyTargetEmails).toBe(1352);
    expect(payroll.payCents).toBe(15000);
    expect(payroll.payDollars).toBe('150.00');
  });

  it('39 sent on all 26 scheduled days pays $112.50', () => {
    const reports = Array.from({ length: 26 }, (_, i) => ({
      workDate: `2027-01-${String(i + 1).padStart(2, '0')}`,
      productiveEmails: 39,
      shortfallEmails: 13,
      extraEmails: 0,
      extraStatus: 'none',
    }));

    const payroll = calculateMonthlyPayroll({
      month: '2027-01',
      weeklyOffDay: 0,
      reports,
      makeups: [],
    });

    expect(payroll.payCents).toBe(11250);
    expect(payroll.payDollars).toBe('112.50');
  });

  it('100h regular + 3h approved extra + 2h approved make-up pays $151.44', () => {
    const reports = [
      {
        workDate: '2027-01-10',
        productiveEmails: 1300, // 100 h
        shortfallEmails: 52,
        extraEmails: 39, // 3 h approved
        extraStatus: 'approved',
      },
      {
        workDate: '2027-01-11',
        productiveEmails: 0,
        shortfallEmails: 0,
        extraEmails: 13, // pending — must NOT be paid
        extraStatus: 'pending',
      },
      {
        workDate: '2027-01-12',
        productiveEmails: 0,
        shortfallEmails: 0,
        extraEmails: 13, // rejected — must NOT be paid
        extraStatus: 'rejected',
      },
    ];
    const makeups = [
      {
        workDate: '2027-01-15',
        status: 'approved',
        creditedEmails: 26, // 2 h
        requestedEmails: 26,
        sent: 26,
      },
      {
        workDate: '2027-01-16',
        status: 'submitted',
        creditedEmails: 0,
        requestedEmails: 13,
        sent: 13,
      },
    ];

    const payroll = calculateMonthlyPayroll({
      month: '2027-01',
      weeklyOffDay: 0,
      reports,
      makeups,
    });

    expect(payroll.payableEmails).toBe(1365);
    expect(payroll.payCents).toBe(15144);
    expect(payroll.payDollars).toBe('151.44');
    expect(payroll.pendingExtraEmails).toBe(13);
    expect(payroll.pendingMakeupEmails).toBe(13);
    expect(payroll.pendingPayCents).toBeGreaterThan(0);
  });

  it('adds raw emails instead of rounded hours (matches 44.38 + 1 + 1 = $66.90)', () => {
    const payroll = calculateMonthlyPayroll({
      month: '2027-01',
      weeklyOffDay: 0,
      reports: [
        {
          workDate: '2027-01-05',
          productiveEmails: 577, // 44.3846... -> displays 44.38
          shortfallEmails: 47,
          extraEmails: 13,
          extraStatus: 'approved',
        },
      ],
      makeups: [
        {
          workDate: '2027-01-06',
          status: 'approved',
          creditedEmails: 13,
        },
      ],
    });
    expect(payroll.regularProductiveHours).toBe(44.38);
    expect(payroll.payableHours).toBe(46.38);
    expect(payroll.payDollars).toBe('66.90');
  });
});

describe('outstanding balance and make-up credit rules', () => {
  it('caps make-up credit at min(sent, requested, current outstanding)', () => {
    expect(
      calculateMakeupCredit({
        sentEmails: 17,
        requestedEmails: 17,
        currentOutstandingEmails: 17,
      })
    ).toBe(17);

    expect(
      calculateMakeupCredit({
        sentEmails: 30,
        requestedEmails: 20,
        currentOutstandingEmails: 17,
      })
    ).toBe(17);

    expect(
      calculateMakeupCredit({
        sentEmails: 12,
        requestedEmails: 20,
        currentOutstandingEmails: 25,
      })
    ).toBe(12);
  });

  it('keeps waste hours unchanged when make-up is approved', () => {
    const balance = calculateOutstandingBalance(
      [{ shortfallEmails: 17 }],
      [{ status: 'approved', creditedEmails: 17 }]
    );
    expect(balance.wasteHours).toBe(1.31);
    expect(balance.outstandingEmails).toBe(0);
    expect(balance.outstandingHours).toBe(0);
  });
});

describe('timezone-aware date helpers', () => {
  it('computes today in Asia/Kolkata rather than UTC', () => {
    // 2027-01-14T19:00:00Z is already 2027-01-15 00:30 in Asia/Kolkata
    const instant = new Date('2027-01-14T19:00:00.000Z');
    expect(getToday('Asia/Kolkata', instant)).toBe('2027-01-15');
    expect(getToday('UTC', instant)).toBe('2027-01-14');
    expect(isWithinSubmissionWindow('2027-01-15', 'Asia/Kolkata', instant)).toBe(true);
    expect(isWithinSubmissionWindow('2027-01-14', 'Asia/Kolkata', instant)).toBe(true);
    expect(isWithinSubmissionWindow('2027-01-13', 'Asia/Kolkata', instant)).toBe(false);
    expect(isSubmissionWindowClosed('2027-01-13', 'Asia/Kolkata', instant)).toBe(true);
    expect(isSubmissionWindowClosed('2027-01-14', 'Asia/Kolkata', instant)).toBe(false);
  });

  it('adds days safely across month boundaries', () => {
    expect(addDays('2027-01-31', 1)).toBe('2027-02-01');
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
    expect(emailsToHours(35)).toBe(2.69);
  });
});
