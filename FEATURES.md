# Loan Manager — Application Features & Architecture

A personal loan portfolio and amortization tracker built with **React**, **TypeScript**, **Vite**, **Chakra UI v3**, **Chart.js**, **Supabase**, and **Capacitor** (Web, Android, and iOS).

---

## Core Features

### 1. Authentication & User Profile
- **Supabase Auth** (`src/components/Login.tsx`, `src/supabase.ts`): User sign-in and session persistence with automatic profile creation (`ensureUserProfile`) and database trigger (`handle_new_user`).
- **Profile Management** (`src/components/ProfilePage.tsx`): View and update full name, email, avatar, and phone number.

### 2. Portfolio Dashboard
- **Summary Metrics** (`src/components/Dashboard.tsx`):
  - Active and pending loan counts.
  - Runtime totals for **Principal Paid** and **Interest Paid**, computed dynamically from each loan's amortization schedule (including any interest rate movements and EMI updates).
- **Recent Loan Activity**: Desktop table and mobile card views showing loan number, type, principal, current effective ROI, interest type, tenure, start date, status badge (`Active`, `Pending`, `Paid`), and quick edit/delete actions.
- **Release Notes Modal** (`src/components/ReleaseNotesModal.tsx`): Highlights new features per release version, tracked per user in `localStorage`.

### 3. Loan Portfolio Management (`My Loans`)
- **Loans Grid & Summary Bar** (`src/components/LoansPanel.tsx`):
  - Filter by status (`All`, `Active`, `Pending`, `Paid`).
  - Search by loan number or loan type.
  - Sort by newest, loan amount (high-to-low / low-to-high), or remaining tenure.
  - Total active outstanding balance across the portfolio.
- **Loan Cards**:
  - Color-coded by loan type (`Home`, `Car`, `Education`, `Business`, `Insurance`, `Personal`, `Other`).
  - Loan health indicator (`On Track`, `Nearing Maturity`, `Overdue`, `Completed`, `Pending`).
  - Displays current EMI, current effective ROI, tenure, and elapsed progress bar.
  - Quick actions: **Edit**, **Delete**, **Interest Rate Movements**, **EMI Update**, and **View Detail**.

### 4. Add / Edit Loan RHS Drawer
- **Slide-out Form** (`src/components/AddLoanPanel.tsx`):
  - Fields: Loan Number (unique per customer), Loan Type, Loan Amount (INR with Indian numbering words preview), Tenure in months (with readable years/months preview), Installment Start Date picker, Interest Type (`Fixed` / `Floating`), Rate of Interest (% p.a.), and Loan Status (`Active` / `Pending` / `Paid`).

### 5. Interest Rate Movements
- **RHS Slide-out Pane** (`src/components/InterestRateMovementsPanel.tsx`):
  - Shows the **Current Interest Rate** (as of today) and initial base rate.
  - Add multiple **New Interest Rate (% p.a.) + Effective Date** ranges (e.g., `5.5%` from `2021`, `7.5%` from `2023`).
  - Chronological rate schedule timeline with ability to remove ranges.
  - Live **Recalculated Impact** preview (current EMI, total projected interest, and difference vs. initial rate).

### 6. EMI Updates
- **RHS Slide-out Pane** (`src/components/EmiMovementsPanel.tsx`):
  - Shows the **Current EMI Amount** and initial calculated EMI.
  - Add multiple **Updated EMI Amount (INR) + Effective Date** ranges.
  - Chronological EMI schedule timeline with ability to remove ranges.
  - Live **Recalculated Impact** preview (payoff duration vs. original tenure, total projected interest, and interest difference).

### 7. Loan Detail & Amortization Analytics
- **Detailed Breakdown** (`src/components/LoanDetailPanel.tsx`):
  - Summary cards, financial insights (outstanding balance, interest paid, principal paid, total paid, remaining interest), and quick links to manage Interest Rate Movements and EMI Updates.
  - **Interactive Chart & Schedule Table** (inline and expandable full-screen modal):
    - Stacked bar + cumulative line chart (`react-chartjs-2` / `chart.js`) showing monthly Principal, Interest, and Cumulative Paid, highlighting the current active month.
    - Month-by-month amortization table with **Month**, **Rate (%)**, **Principal**, **Interest**, **EMI**, and **Balance**.

### 8. Unified Calculation Engine
- **Amortization & Summary Calculations** (`src/utils/loanCalculations.ts`):
  - Standard reducing-balance EMI calculation (`calculateEMI`).
  - Month-by-month schedule (`generateAmortizationSchedule`) that:
    - Applies the effective interest rate for each installment date.
    - Recalculates EMI on remaining balance and remaining tenure whenever the interest rate changes (unless an EMI override is active).
    - Applies any active EMI update from its effective date onward and stops once the loan balance reaches zero.
  - Timezone-safe date parsing (`parseLocalDate`) and month-end-safe stepping (`addMonthsSafe`).

---

## Tech Stack & Data Model

| Layer | Technology / Details |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite 8, Chakra UI v3, Lucide Icons, Chart.js |
| **Backend / Auth** | Supabase (`@supabase/supabase-js`) with Row Level Security (RLS) |
| **Mobile** | Capacitor 9 (`android/` and `ios/` targets) |
| **Database Tables** | `public.profiles`, `public.loans`, `public.loan_interest_movements`, `public.loan_emi_movements` (`supabase/schema.sql`) |
| **Offline / Fallback** | `localStorage` fallback in `src/supabase.ts` for rate and EMI movements if migration tables are not yet created in Supabase |
