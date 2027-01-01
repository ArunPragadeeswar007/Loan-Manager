import type { EmiMovement, InterestRateMovement, Loan } from '../supabase';

export interface AmortizationRow {
  month: number;
  label: string;
  dateStr: string;
  rate: number;
  interest: number;
  principal: number;
  emi: number;
  balance: number;
  cumulativePaid: number;
}

/**
 * Standard reducing-balance EMI formula.
 */
export function calculateEMI(principal: number, annualRate: number, tenureMonths: number): number {
  if (tenureMonths <= 0) return 0;
  if (annualRate === 0) return principal / tenureMonths;
  const r = annualRate / 100 / 12;
  return (principal * r * Math.pow(1 + r, tenureMonths)) / (Math.pow(1 + r, tenureMonths) - 1);
}

function parseLocalDate(dateStr: string): Date {
  const parts = dateStr.split('-').map(Number);
  if (parts.length === 3 && !parts.some(isNaN)) {
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }
  return new Date(dateStr);
}

function addMonthsSafe(baseDate: Date, monthsToAdd: number): Date {
  const targetMonth = baseDate.getMonth() + monthsToAdd;
  const year = baseDate.getFullYear() + Math.floor(targetMonth / 12);
  const month = ((targetMonth % 12) + 12) % 12;
  const lastDayOfTargetMonth = new Date(year, month + 1, 0).getDate();
  const day = Math.min(baseDate.getDate(), lastDayOfTargetMonth);
  return new Date(year, month, day);
}

function toISODateString(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Returns the effective annual interest rate on a given YYYY-MM-DD date.
 */
export function getEffectiveRateForDate(
  baseRate: number,
  movements: InterestRateMovement[] = [],
  dateStr: string
): number {
  if (!movements || movements.length === 0) return baseRate;
  const sorted = [...movements].sort((a, b) => a.effective_date.localeCompare(b.effective_date));
  let rate = baseRate;
  for (const m of sorted) {
    if (m.effective_date <= dateStr) {
      rate = Number(m.interest_rate);
    } else {
      break;
    }
  }
  return rate;
}

/**
 * Returns the overridden EMI amount on a given YYYY-MM-DD date, or null if none applies.
 */
export function getEffectiveEmiForDate(
  emiMovements: EmiMovement[] = [],
  dateStr: string
): number | null {
  if (!emiMovements || emiMovements.length === 0) return null;
  const sorted = [...emiMovements].sort((a, b) => a.effective_date.localeCompare(b.effective_date));
  let emi: number | null = null;
  for (const m of sorted) {
    if (m.effective_date <= dateStr) {
      emi = Number(m.emi_amount);
    } else {
      break;
    }
  }
  return emi;
}

/**
 * Returns the current active interest rate as of today (or base rate if no movement is effective yet).
 */
export function getCurrentInterestRate(
  loan: Loan,
  movements: InterestRateMovement[] = []
): number {
  const todayStr = toISODateString(new Date());
  return getEffectiveRateForDate(Number(loan.roi), movements, todayStr);
}

/**
 * Elapsed installment months for a loan as of today.
 */
export function getElapsedMonths(loan: Loan): number {
  if (loan.status === 'Pending') return 0;
  if (loan.status === 'Paid') return loan.tenure;

  const startDate = new Date(loan.installment_start_date);
  const today = new Date();
  if (today < startDate) return 0;

  const diffYears = today.getFullYear() - startDate.getFullYear();
  const diffMonths = today.getMonth() - startDate.getMonth();
  let elapsed = diffYears * 12 + diffMonths;
  if (today.getDate() >= startDate.getDate()) elapsed += 1;

  return Math.min(elapsed, loan.tenure);
}

/**
 * Generates a full amortization schedule accounting for interest rate movements and EMI updates.
 * Whenever the effective rate changes (and no manual EMI override is active for that date),
 * the EMI is recalculated on the remaining balance over the remaining tenure.
 * When an EMI update is active, that updated EMI is paid until superseded or the loan is paid off.
 */
export function generateAmortizationSchedule(
  loanAmount: number,
  baseAnnualRate: number,
  tenureMonths: number,
  startDate: Date,
  movements: InterestRateMovement[] = [],
  emiMovements: EmiMovement[] = []
): AmortizationRow[] {
  if (tenureMonths <= 0 || loanAmount <= 0) return [];

  const sortedMovements = [...movements].sort((a, b) =>
    a.effective_date.localeCompare(b.effective_date)
  );
  const sortedEmiMovements = [...emiMovements].sort((a, b) =>
    a.effective_date.localeCompare(b.effective_date)
  );

  let balance = loanAmount;
  let cumulativePaid = 0;
  const schedule: AmortizationRow[] = [];

  let prevRate: number | null = null;
  let currentEmi = 0;
  const maxMonths = sortedEmiMovements.length > 0 ? Math.max(tenureMonths, 600) : tenureMonths;

  for (let month = 1; month <= maxMonths && balance > 0.01; month++) {
    const d = addMonthsSafe(startDate, month - 1);
    const dateStr = toISODateString(d);
    const label = d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });

    const effectiveRate = getEffectiveRateForDate(baseAnnualRate, sortedMovements, dateStr);
    const overrideEmi = getEffectiveEmiForDate(sortedEmiMovements, dateStr);

    if (overrideEmi !== null) {
      currentEmi = overrideEmi;
      prevRate = effectiveRate;
    } else if (prevRate === null || effectiveRate !== prevRate) {
      const remainingMonths = Math.max(1, tenureMonths - (month - 1));
      currentEmi = calculateEMI(balance, effectiveRate, remainingMonths);
      prevRate = effectiveRate;
    }

    const r = effectiveRate / 100 / 12;
    const interest = effectiveRate === 0 ? 0 : balance * r;
    const totalDue = balance + interest;
    const actualPayment = Math.min(totalDue, currentEmi);
    const principal = actualPayment - interest;
    balance = Math.max(0, totalDue - actualPayment);
    cumulativePaid += actualPayment;

    schedule.push({
      month,
      label,
      dateStr,
      rate: effectiveRate,
      interest,
      principal,
      emi: actualPayment,
      balance,
      cumulativePaid,
    });
  }

  return schedule;
}

/**
 * Computes current EMI, principal paid, interest paid, and outstanding balance for a loan.
 */
export function getLoanSummaryMetrics(
  loan: Loan,
  movements: InterestRateMovement[] = [],
  emiMovements: EmiMovement[] = []
) {
  const startDate = parseLocalDate(loan.installment_start_date);
  const schedule = generateAmortizationSchedule(
    Number(loan.loan_amount),
    Number(loan.roi),
    Number(loan.tenure),
    startDate,
    movements,
    emiMovements
  );
  const rawElapsed = getElapsedMonths(loan);
  const elapsed = schedule.length > 0 ? Math.min(rawElapsed, schedule.length) : 0;
  const currentRate = getCurrentInterestRate(loan, movements);
  const todayStr = toISODateString(new Date());
  const todayOverrideEmi = getEffectiveEmiForDate(emiMovements, todayStr);
  const currentEmi =
    todayOverrideEmi !== null
      ? todayOverrideEmi
      : schedule.length === 0
        ? 0
        : elapsed > 0
          ? schedule[Math.min(elapsed - 1, schedule.length - 1)].emi
          : schedule[0].emi;

  const totalInterestFull = schedule.reduce((sum, r) => sum + r.interest, 0);
  const interestPaid = schedule.slice(0, elapsed).reduce((sum, r) => sum + r.interest, 0);
  const principalPaid = schedule.slice(0, elapsed).reduce((sum, r) => sum + r.principal, 0);
  const outstandingBalance = Math.max(0, Number(loan.loan_amount) - principalPaid);

  return {
    schedule,
    elapsed,
    currentRate,
    currentEmi,
    totalInterestFull,
    interestPaid,
    principalPaid,
    outstandingBalance,
  };
}

export interface UpcomingDueItem {
  loan: Loan;
  dueDateStr: string;
  amount: number;
}

export interface PortfolioInsights {
  debtFreeDateStr: string | null;
  monthsUntilDebtFree: number;
  activeCount: number;
  upcomingDues: UpcomingDueItem[];
  next30DaysTotal: number;
}

/**
 * Computes portfolio-level Debt Free Date and Upcoming Dues across all active loans,
 * accounting for interest rate movements and EMI updates.
 */
export function getPortfolioInsights(
  loans: Loan[],
  movementsByLoanId: Record<string, InterestRateMovement[]> = {},
  emiMovementsByLoanId: Record<string, EmiMovement[]> = {}
): PortfolioInsights {
  const today = new Date();
  const todayStr = toISODateString(today);
  const in30Days = new Date(today);
  in30Days.setDate(in30Days.getDate() + 30);
  const in30DaysStr = toISODateString(in30Days);

  const activeLoans = loans.filter((l) => l.status === 'Active');
  let debtFreeDateStr: string | null = null;
  const upcomingDues: UpcomingDueItem[] = [];

  for (const loan of activeLoans) {
    const rateMovements = movementsByLoanId[loan.id] || [];
    const emiMovements = emiMovementsByLoanId[loan.id] || [];
    const { schedule } = getLoanSummaryMetrics(loan, rateMovements, emiMovements);

    if (schedule.length > 0) {
      const lastDateStr = schedule[schedule.length - 1].dateStr;
      if (!debtFreeDateStr || lastDateStr > debtFreeDateStr) {
        debtFreeDateStr = lastDateStr;
      }

      const nextRow = schedule.find((r) => r.dateStr >= todayStr);
      if (nextRow) {
        upcomingDues.push({
          loan,
          dueDateStr: nextRow.dateStr,
          amount: nextRow.emi,
        });
      }
    }
  }

  upcomingDues.sort((a, b) => a.dueDateStr.localeCompare(b.dueDateStr));

  const next30DaysTotal = upcomingDues
    .filter((d) => d.dueDateStr <= in30DaysStr)
    .reduce((sum, d) => sum + d.amount, 0);

  let monthsUntilDebtFree = 0;
  if (debtFreeDateStr) {
    const end = parseLocalDate(debtFreeDateStr);
    monthsUntilDebtFree = Math.max(
      0,
      (end.getFullYear() - today.getFullYear()) * 12 + (end.getMonth() - today.getMonth())
    );
  }

  return {
    debtFreeDateStr,
    monthsUntilDebtFree,
    activeCount: activeLoans.length,
    upcomingDues,
    next30DaysTotal,
  };
}
