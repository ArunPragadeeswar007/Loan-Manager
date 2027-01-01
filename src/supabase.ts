import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

// Initialize the Supabase client using Vite environment variables
export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
  },
});

// Profile helper functions
export interface Profile {
  id: string;
  full_name: string;
  email: string;
  avatar_url: string | null;
  phone?: string | null;
  updated_at?: string;
  created_at?: string;
}

/**
 * Fetches the user profile from the database.
 */
export async function getProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .single();

  if (error) {
    console.warn('Error fetching profile:', error.message);
    return null;
  }
  return data as Profile;
}

/**
 * Client-side fallback to ensure a profile exists in the database.
 * If the database trigger didn't run, this inserts the profile manually.
 */
export async function ensureUserProfile(userId: string, metadata: any, email?: string): Promise<Profile | null> {
  try {
    const existing = await getProfile(userId);
    if (existing) return existing;

    const fullName = metadata?.full_name || metadata?.name || 'User';
    const avatarUrl = metadata?.avatar_url || null;
    const phone = metadata?.phone || null;

    const newProfile: Omit<Profile, 'updated_at' | 'created_at'> = {
      id: userId,
      full_name: fullName,
      email: email || '',
      avatar_url: avatarUrl,
      phone: phone,
    };

    const { data, error } = await supabase
      .from('profiles')
      .upsert(newProfile)
      .select()
      .single();

    if (error) {
      console.error('Failed to create user profile:', error.message);
      return null;
    }
    return data as Profile;
  } catch (err) {
    console.error('Error in ensureUserProfile:', err);
    return null;
  }
}

/**
 * Updates the user's profile details.
 */
export async function updateProfile(
  userId: string, 
  updates: Partial<Omit<Profile, 'id' | 'created_at'>>
): Promise<Profile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .update({
      ...updates,
      updated_at: new Date().toISOString(),
    })
    .eq('id', userId)
    .select()
    .single();

  if (error) {
    console.error('Failed to update profile:', error.message);
    throw error;
  }
  return data as Profile;
}

export interface InterestRateMovement {
  id: string;
  loan_id: string;
  customer_id?: string;
  interest_rate: number;
  effective_date: string; // YYYY-MM-DD
  created_at?: string;
}

export interface EmiMovement {
  id: string;
  loan_id: string;
  customer_id?: string;
  emi_amount: number;
  effective_date: string; // YYYY-MM-DD
  created_at?: string;
}

export interface Loan {
  id: string;
  customer_id: string;
  loan_number: string;
  loan_type: string;
  loan_amount: number;
  tenure: number;
  installment_start_date: string;
  interest_type: 'Fixed' | 'Floating';
  roi: number;
  status: 'Active' | 'Pending' | 'Paid';
  created_at?: string;
  updated_at?: string;
}

/**
 * Fetches all loans belonging to a customer.
 */
export async function fetchLoans(customerId: string): Promise<Loan[]> {
  const { data, error } = await supabase
    .from('loans')
    .select('*')
    .eq('customer_id', customerId)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching loans:', error.message);
    throw error;
  }
  return (data || []) as Loan[];
}

/**
 * Creates a new loan record in the database.
 */
export async function createLoan(
  loan: Omit<Loan, 'id' | 'created_at' | 'updated_at'>
): Promise<Loan> {
  // Proactively ensure the user profile exists in the database to satisfy the foreign key constraint
  try {
    const session = await supabase.auth.getSession();
    const user = session.data.session?.user;
    if (user && user.id === loan.customer_id) {
      await ensureUserProfile(user.id, user.user_metadata, user.email);
    }
  } catch (err) {
    console.warn('Non-fatal: Failed to pre-verify profile existence:', err);
  }

  const { data, error } = await supabase
    .from('loans')
    .insert([loan])
    .select()
    .single();

  if (error) {
    console.error('Error creating loan:', error.message);
    throw error;
  }
  return data as Loan;
}

/**
 * Updates an existing loan record in the database.
 */
export async function updateLoan(
  loanId: string, 
  updates: Partial<Omit<Loan, 'id' | 'customer_id' | 'created_at' | 'updated_at'>>
): Promise<Loan> {
  const { data, error } = await supabase
    .from('loans')
    .update({
      ...updates,
      updated_at: new Date().toISOString()
    })
    .eq('id', loanId)
    .select()
    .single();

  if (error) {
    console.error('Error updating loan:', error.message);
    throw error;
  }
  return data as Loan;
}

/**
 * Deletes a loan record from the database.
 */
export async function deleteLoan(loanId: string): Promise<void> {
  const { error } = await supabase
    .from('loans')
    .delete()
    .eq('id', loanId);

  if (error) {
    console.error('Error deleting loan:', error.message);
    throw error;
  }
}

const MOVEMENTS_STORAGE_KEY_PREFIX = 'loan_interest_movements_';

function isMissingTableError(error: any): boolean {
  const msg = String(error?.message || '').toLowerCase();
  const code = String(error?.code || '');
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    msg.includes('does not exist') ||
    msg.includes('could not find the table')
  );
}

function readLocalMovements(loanId: string): InterestRateMovement[] {
  try {
    const raw = localStorage.getItem(`${MOVEMENTS_STORAGE_KEY_PREFIX}${loanId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalMovements(loanId: string, movements: InterestRateMovement[]): void {
  try {
    localStorage.setItem(`${MOVEMENTS_STORAGE_KEY_PREFIX}${loanId}`, JSON.stringify(movements));
  } catch {
    // ignore storage errors
  }
}

/**
 * Fetches all interest rate movements for a customer's loans, grouped by loan_id.
 */
export async function fetchAllInterestMovements(
  customerId: string,
  loanIds: string[] = []
): Promise<Record<string, InterestRateMovement[]>> {
  const grouped: Record<string, InterestRateMovement[]> = {};

  const { data, error } = await supabase
    .from('loan_interest_movements')
    .select('*')
    .eq('customer_id', customerId)
    .order('effective_date', { ascending: true });

  if (error) {
    if (isMissingTableError(error)) {
      for (const id of loanIds) {
        const local = readLocalMovements(id);
        if (local.length > 0) {
          grouped[id] = [...local].sort((a, b) => a.effective_date.localeCompare(b.effective_date));
        }
      }
      return grouped;
    }
    console.error('Error fetching interest movements:', error.message);
    return grouped;
  }

  for (const row of (data || []) as InterestRateMovement[]) {
    if (!grouped[row.loan_id]) grouped[row.loan_id] = [];
    grouped[row.loan_id].push(row);
  }
  return grouped;
}

/**
 * Replaces the interest rate movements for a given loan.
 */
export async function saveLoanInterestMovements(
  loanId: string,
  customerId: string,
  movements: Array<{ effective_date: string; interest_rate: number }>
): Promise<InterestRateMovement[]> {
  const sorted = [...movements]
    .map((m) => ({
      effective_date: m.effective_date,
      interest_rate: Number(m.interest_rate),
    }))
    .sort((a, b) => a.effective_date.localeCompare(b.effective_date));

  // Try Supabase first
  const { error: deleteError } = await supabase
    .from('loan_interest_movements')
    .delete()
    .eq('loan_id', loanId)
    .eq('customer_id', customerId);

  if (deleteError) {
    if (isMissingTableError(deleteError)) {
      const localRows: InterestRateMovement[] = sorted.map((m, idx) => ({
        id: `local-${loanId}-${idx}-${m.effective_date}`,
        loan_id: loanId,
        customer_id: customerId,
        effective_date: m.effective_date,
        interest_rate: m.interest_rate,
      }));
      writeLocalMovements(loanId, localRows);
      return localRows;
    }
    console.error('Error clearing interest movements:', deleteError.message);
    throw deleteError;
  }

  if (sorted.length === 0) {
    writeLocalMovements(loanId, []);
    return [];
  }

  const rowsToInsert = sorted.map((m) => ({
    loan_id: loanId,
    customer_id: customerId,
    effective_date: m.effective_date,
    interest_rate: m.interest_rate,
  }));

  const { data, error: insertError } = await supabase
    .from('loan_interest_movements')
    .insert(rowsToInsert)
    .select()
    .order('effective_date', { ascending: true });

  if (insertError) {
    console.error('Error saving interest movements:', insertError.message);
    throw insertError;
  }

  const saved = (data || []) as InterestRateMovement[];
  writeLocalMovements(loanId, saved);
  return saved;
}

const EMI_MOVEMENTS_STORAGE_KEY_PREFIX = 'loan_emi_movements_';

function readLocalEmiMovements(loanId: string): EmiMovement[] {
  try {
    const raw = localStorage.getItem(`${EMI_MOVEMENTS_STORAGE_KEY_PREFIX}${loanId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalEmiMovements(loanId: string, movements: EmiMovement[]): void {
  try {
    localStorage.setItem(`${EMI_MOVEMENTS_STORAGE_KEY_PREFIX}${loanId}`, JSON.stringify(movements));
  } catch {
    // ignore storage errors
  }
}

/**
 * Fetches all EMI movements for a customer's loans, grouped by loan_id.
 */
export async function fetchAllEmiMovements(
  customerId: string,
  loanIds: string[] = []
): Promise<Record<string, EmiMovement[]>> {
  const grouped: Record<string, EmiMovement[]> = {};

  const { data, error } = await supabase
    .from('loan_emi_movements')
    .select('*')
    .eq('customer_id', customerId)
    .order('effective_date', { ascending: true });

  if (error) {
    if (isMissingTableError(error)) {
      for (const id of loanIds) {
        const local = readLocalEmiMovements(id);
        if (local.length > 0) {
          grouped[id] = [...local].sort((a, b) => a.effective_date.localeCompare(b.effective_date));
        }
      }
      return grouped;
    }
    console.error('Error fetching EMI movements:', error.message);
    return grouped;
  }

  for (const row of (data || []) as EmiMovement[]) {
    if (!grouped[row.loan_id]) grouped[row.loan_id] = [];
    grouped[row.loan_id].push(row);
  }
  return grouped;
}

/**
 * Replaces the EMI movements for a given loan.
 */
export async function saveLoanEmiMovements(
  loanId: string,
  customerId: string,
  movements: Array<{ effective_date: string; emi_amount: number }>
): Promise<EmiMovement[]> {
  const sorted = [...movements]
    .map((m) => ({
      effective_date: m.effective_date,
      emi_amount: Number(m.emi_amount),
    }))
    .sort((a, b) => a.effective_date.localeCompare(b.effective_date));

  const { error: deleteError } = await supabase
    .from('loan_emi_movements')
    .delete()
    .eq('loan_id', loanId)
    .eq('customer_id', customerId);

  if (deleteError) {
    if (isMissingTableError(deleteError)) {
      const localRows: EmiMovement[] = sorted.map((m, idx) => ({
        id: `local-emi-${loanId}-${idx}-${m.effective_date}`,
        loan_id: loanId,
        customer_id: customerId,
        effective_date: m.effective_date,
        emi_amount: m.emi_amount,
      }));
      writeLocalEmiMovements(loanId, localRows);
      return localRows;
    }
    console.error('Error clearing EMI movements:', deleteError.message);
    throw deleteError;
  }

  if (sorted.length === 0) {
    writeLocalEmiMovements(loanId, []);
    return [];
  }

  const rowsToInsert = sorted.map((m) => ({
    loan_id: loanId,
    customer_id: customerId,
    effective_date: m.effective_date,
    emi_amount: m.emi_amount,
  }));

  const { data, error: insertError } = await supabase
    .from('loan_emi_movements')
    .insert(rowsToInsert)
    .select()
    .order('effective_date', { ascending: true });

  if (insertError) {
    console.error('Error saving EMI movements:', insertError.message);
    throw insertError;
  }

  const saved = (data || []) as EmiMovement[];
  writeLocalEmiMovements(loanId, saved);
  return saved;
}


