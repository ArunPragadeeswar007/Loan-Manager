import { useState, useEffect } from 'react';
import { supabase, type Profile, type Loan, type InterestRateMovement, type EmiMovement, fetchLoans, deleteLoan, fetchAllInterestMovements, fetchAllEmiMovements } from '../supabase';
import { 
  LogOut, 
  DollarSign, 
  IndianRupee,
  TrendingUp, 
  Activity, 
  Plus, 
  Pencil,
  Trash2,
  Menu,
  X,
  CalendarCheck,
  CalendarClock,
  Sun,
  Moon
} from 'lucide-react';
import { 
  Box, 
  Flex, 
  Heading, 
  Text, 
  Button, 
  Table, 
  Image, 
  VStack, 
  HStack,
  Grid,
  Icon
} from '@chakra-ui/react';
import { ProfilePage } from './ProfilePage';
import { AddLoanPanel } from './AddLoanPanel';
import { ReleaseNotesModal, CURRENT_RELEASE_VERSION } from './ReleaseNotesModal';
import { LoansPanel } from './LoansPanel';
import { LoanDetailPanel } from './LoanDetailPanel';
import { InterestRateMovementsPanel } from './InterestRateMovementsPanel';
import { EmiMovementsPanel } from './EmiMovementsPanel';
import { ToastContainer, type ToastMessage } from './Toast';
import { getCurrentInterestRate, getLoanSummaryMetrics, getPortfolioInsights } from '../utils/loanCalculations';


interface DashboardProps {
  user: any;
  profile: Profile | null;
  onLogout: () => void;
  onProfileUpdated: (updatedProfile: Profile) => void;
}

export function Dashboard({ user, profile, onLogout, onProfileUpdated }: DashboardProps) {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'profile' | 'loans' | 'loan-detail'>('dashboard');
  const [detailLoan, setDetailLoan] = useState<Loan | null>(null);
  const [loans, setLoans] = useState<Loan[]>([]);
  const [movementsByLoanId, setMovementsByLoanId] = useState<Record<string, InterestRateMovement[]>>({});
  const [emiMovementsByLoanId, setEmiMovementsByLoanId] = useState<Record<string, EmiMovement[]>>({});
  const [isAddLoanOpen, setIsAddLoanOpen] = useState(false);
  const [selectedLoan, setSelectedLoan] = useState<Loan | null>(null);
  const [isMovementsOpen, setIsMovementsOpen] = useState(false);
  const [movementsLoan, setMovementsLoan] = useState<Loan | null>(null);
  const [isEmiMovementsOpen, setIsEmiMovementsOpen] = useState(false);
  const [emiMovementsLoan, setEmiMovementsLoan] = useState<Loan | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const addToast = (title: string, description?: string, type: 'success' | 'error' = 'success') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, title, description, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  };
  const [loansLoading, setLoansLoading] = useState(true);
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const [isReleaseModalOpen, setIsReleaseModalOpen] = useState(false);
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem('loan-manager-theme') === 'dark';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('loan-manager-theme', isDark ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
    document.documentElement.dataset.theme = isDark ? 'dark' : 'light';
  }, [isDark]);

  useEffect(() => {
    const localStorageKey = `loan-manager-seen-release-${user?.id || 'anonymous'}`;
    const lastSeenVersion = localStorage.getItem(localStorageKey);
    if (lastSeenVersion !== CURRENT_RELEASE_VERSION) {
      setIsReleaseModalOpen(true);
    }
  }, [user?.id]);

  const handleCloseReleaseModal = () => {
    const localStorageKey = `loan-manager-seen-release-${user?.id || 'anonymous'}`;
    localStorage.setItem(localStorageKey, CURRENT_RELEASE_VERSION);
    setIsReleaseModalOpen(false);
  };

  useEffect(() => {
    async function loadLoans() {
      if (!user?.id) return;
      try {
        setLoansLoading(true);
        const data = await fetchLoans(user.id);
        setLoans(data);
        const loanIds = data.map((l) => l.id);
        const [movementsMap, emiMap] = await Promise.all([
          fetchAllInterestMovements(user.id, loanIds),
          fetchAllEmiMovements(user.id, loanIds),
        ]);
        setMovementsByLoanId(movementsMap);
        setEmiMovementsByLoanId(emiMap);
      } catch (err) {
        console.error('Error fetching loans:', err);
      } finally {
        setLoansLoading(false);
      }
    }
    loadLoans();
  }, [user?.id]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    onLogout();
  };

  const handleLoanSaved = (savedLoan: Loan) => {
    const exists = loans.some(l => l.id === savedLoan.id);
    setLoans(prev => {
      if (exists) {
        return prev.map(l => l.id === savedLoan.id ? savedLoan : l);
      } else {
        return [savedLoan, ...prev];
      }
    });
    addToast(
      exists ? 'Loan Updated' : 'Loan Added',
      `${savedLoan.loan_type} Loan (${savedLoan.loan_number}) saved successfully.`
    );
  };

  const handleDeleteLoan = async (loanId: string) => {
    if (window.confirm("Are you sure you want to delete this loan agreement?")) {
      try {
        await deleteLoan(loanId);
        setLoans(prev => prev.filter(l => l.id !== loanId));
        addToast('Loan Deleted', 'The loan agreement has been removed.');
      } catch (err) {
        console.error("Failed to delete loan:", err);
        addToast('Delete Failed', 'Failed to delete the loan. Please try again.', 'error');
      }
    }
  };

  // Extract display name: use profile full name, or user metadata, or email
  const displayName = profile?.full_name || user?.user_metadata?.full_name || user?.user_metadata?.name || user?.email?.split('@')[0] || 'User';
  const avatarUrl = profile?.avatar_url || user?.user_metadata?.avatar_url || null;

  // Calculate stats at runtime
  const totalLoanAmount = loans.reduce((sum, loan) => sum + Number(loan.loan_amount || 0), 0);

  const handleMovementsSaved = (loanId: string, saved: InterestRateMovement[]) => {
    setMovementsByLoanId((prev) => ({
      ...prev,
      [loanId]: saved
    }));
    addToast('Interest Rate Movements Saved', 'All loan calculations and schedules have been updated.');
  };

  const handleEmiMovementsSaved = (loanId: string, saved: EmiMovement[]) => {
    setEmiMovementsByLoanId((prev) => ({
      ...prev,
      [loanId]: saved
    }));
    addToast('EMI Updates Saved', 'Payoff timeline and schedules have been recalculated.');
  };

  const calculateRuntimePaid = (loan: Loan) => {
    const loanMovements = movementsByLoanId[loan.id] || [];
    const loanEmiMovements = emiMovementsByLoanId[loan.id] || [];
    const { principalPaid, interestPaid } = getLoanSummaryMetrics(loan, loanMovements, loanEmiMovements);
    return { principalPaid, interestPaid };
  };

  const aggregates = loans.reduce(
    (acc, loan) => {
      const { principalPaid, interestPaid } = calculateRuntimePaid(loan);
      return {
        totalPrincipalPaid: acc.totalPrincipalPaid + principalPaid,
        totalInterestPaid: acc.totalInterestPaid + interestPaid
      };
    },
    { totalPrincipalPaid: 0, totalInterestPaid: 0 }
  );

  // Indian Rupee Currency Formatter
  const rupeeFormatter = new Intl.NumberFormat('en-IN', { 
    style: 'currency', 
    currency: 'INR', 
    maximumFractionDigits: 0 
  });

  const portfolioInsights = getPortfolioInsights(loans, movementsByLoanId, emiMovementsByLoanId);

  const formatCountdown = (months: number): string => {
    if (months <= 0) return 'This month';
    const yrs = Math.floor(months / 12);
    const mos = months % 12;
    const parts: string[] = [];
    if (yrs > 0) parts.push(`${yrs} yr${yrs === 1 ? '' : 's'}`);
    if (mos > 0) parts.push(`${mos} mo${mos === 1 ? '' : 's'}`);
    return `in ${parts.join(' ')}`;
  };

  const formatShortDate = (dateStr: string): string => {
    const parts = dateStr.split('-').map(Number);
    if (parts.length !== 3 || parts.some(isNaN)) return dateStr;
    return new Date(parts[0], parts[1] - 1, parts[2]).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  };

  const formatMonthYear = (dateStr: string): string => {
    const parts = dateStr.split('-').map(Number);
    if (parts.length !== 3 || parts.some(isNaN)) return dateStr;
    return new Date(parts[0], parts[1] - 1, parts[2]).toLocaleDateString('en-IN', {
      month: 'short',
      year: 'numeric'
    });
  };



  return (
    <Flex
      minH="100vh"
      direction="column"
      style={{
        background: isDark
          ? 'linear-gradient(135deg, #090d16 0%, #0f1526 50%, #141029 100%)'
          : 'linear-gradient(135deg, #f8fafc 0%, #eef2ff 50%, #f5f3ff 100%)'
      }}
      color={isDark ? "gray.100" : "gray.700"}
      fontFamily="body"
    >
      {/* Mobile Navigation Drawer Overlay & Content */}
      {isMobileNavOpen && (
        <>
          <Box
            position="fixed"
            top={0}
            left={0}
            right={0}
            bottom={0}
            bg="blackAlpha.600"
            backdropFilter="blur(4px)"
            zIndex={100}
            onClick={() => setIsMobileNavOpen(false)}
          />
          <Box
            position="fixed"
            top={0}
            left={0}
            bottom={0}
            w="280px"
            bg="#0d0620"
            color="white"
            boxShadow="2xl"
            zIndex={101}
            display={{ base: "flex", lg: "none" }}
            flexDirection="column"
            p={6}
            animation="slideInLeft 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards"
          >
            <style dangerouslySetInnerHTML={{__html: `
              @keyframes slideInLeft {
                from { transform: translateX(-100%); }
                to { transform: translateX(0); }
              }
            `}} />
            <Flex justify="space-between" align="center" mb={8}>
              <Flex align="center" gap={2.5}>
                <Image src="/logo.jpg" alt="Loan Manager 360" boxSize="34px" borderRadius="lg" objectFit="cover" bg="white" />
                <Heading size="xs" fontWeight="bold" color="white" fontSize="lg" letterSpacing="-0.02em">
                  LOAN MANAGER <Text as="span" color="#22d3ee">360</Text>
                </Heading>
              </Flex>
              <Button
                onClick={() => setIsMobileNavOpen(false)}
                variant="ghost"
                borderRadius="full"
                p={0}
                minW="32px"
                h="32px"
                color="whiteAlpha.700"
                _hover={{ bg: "whiteAlpha.100", color: "white" }}
              >
                <X size={18} />
              </Button>
            </Flex>

            <VStack align="stretch" gap={2} flex={1}>
              <Button 
                onClick={() => { setActiveTab('dashboard'); setIsMobileNavOpen(false); }} 
                justifyContent="flex-start" 
                gap={3} 
                bg={activeTab === 'dashboard' ? 'rgba(255, 255, 255, 0.12)' : 'transparent'} 
                color={activeTab === 'dashboard' ? 'white' : 'whiteAlpha.600'} 
                border="1px solid"
                borderColor={activeTab === 'dashboard' ? 'rgba(255, 255, 255, 0.18)' : 'transparent'}
                borderRadius="lg" 
                px={4} 
                py={6}
                _hover={{ bg: 'rgba(255, 255, 255, 0.08)', color: 'white' }}
                variant="ghost"
              >
                <Activity size={18} /> 
                <Text fontWeight={activeTab === 'dashboard' ? "semibold" : "medium"} fontSize="sm">Dashboard</Text>
              </Button>

              <Button 
                onClick={() => { setActiveTab('loans'); setIsMobileNavOpen(false); }} 
                justifyContent="flex-start" 
                gap={3} 
                bg={activeTab === 'loans' || activeTab === 'loan-detail' ? 'rgba(255, 255, 255, 0.12)' : 'transparent'} 
                color={activeTab === 'loans' || activeTab === 'loan-detail' ? 'white' : 'whiteAlpha.600'} 
                border="1px solid"
                borderColor={activeTab === 'loans' || activeTab === 'loan-detail' ? 'rgba(255, 255, 255, 0.18)' : 'transparent'}
                borderRadius="lg" 
                px={4} 
                py={6}
                _hover={{ bg: 'rgba(255, 255, 255, 0.08)', color: 'white' }}
                variant="ghost"
              >
                <DollarSign size={18} /> 
                <Text fontWeight={activeTab === 'loans' || activeTab === 'loan-detail' ? "semibold" : "medium"} fontSize="sm">Loans</Text>
              </Button>
            </VStack>

            <VStack align="stretch" gap={2} pt={4} borderTop="1px solid" borderColor="whiteAlpha.200">
              <Button 
                onClick={() => setIsDark((prev) => !prev)} 
                variant="outline" 
                borderColor="whiteAlpha.300" 
                color="whiteAlpha.800" 
                _hover={{ bg: "whiteAlpha.100", color: "white" }} 
                w="100%"
                gap={2}
              >
                {isDark ? <Sun size={16} /> : <Moon size={16} />}
                {isDark ? 'Light Mode' : 'Dark Mode'}
              </Button>
              <Button 
                onClick={handleLogout} 
                variant="outline" 
                borderColor="whiteAlpha.300" 
                color="whiteAlpha.800" 
                _hover={{ bg: "whiteAlpha.100", color: "white" }} 
                w="100%"
                gap={2}
              >
                <LogOut size={16} /> Logout
              </Button>
            </VStack>
          </Box>
        </>
      )}

      {/* Top Dark Navigation Bar */}
      <Box
        bg="#0d0620"
        borderBottom="1px solid"
        borderColor="rgba(255, 255, 255, 0.1)"
        position="sticky"
        top={0}
        zIndex={30}
      >
        <Flex
          maxW="1400px"
          mx="auto"
          px={{ base: 4, sm: 6, lg: 10 }}
          h="68px"
          align="center"
          justify="space-between"
          gap={4}
        >
          {/* Left: Brand & Mobile Hamburger */}
          <Flex align="center" gap={3}>
            <Button
              display={{ base: "flex", lg: "none" }}
              onClick={() => setIsMobileNavOpen(true)}
              variant="ghost"
              p={2}
              h="36px"
              w="36px"
              borderRadius="md"
              color="whiteAlpha.800"
              _hover={{ bg: "whiteAlpha.100", color: "white" }}
            >
              <Menu size={20} />
            </Button>
            <Flex
              align="center"
              gap={2.5}
              cursor="pointer"
              onClick={() => setActiveTab('dashboard')}
            >
              <Image src="/logo.jpg" alt="Loan Manager 360" boxSize="36px" borderRadius="lg" objectFit="cover" bg="white" />
              <Heading
                size="xs"
                fontWeight="bold"
                color="white"
                fontSize={{ base: "md", sm: "lg" }}
                letterSpacing="-0.02em"
              >
                LOAN MANAGER <Text as="span" color="#22d3ee">360</Text>
              </Heading>
            </Flex>
          </Flex>

          {/* Center: Top Navigation Tabs (Desktop) */}
          <HStack display={{ base: "none", lg: "flex" }} gap={2} align="center">
            <Button
              onClick={() => setActiveTab('dashboard')}
              variant="ghost"
              h="38px"
              px={4}
              borderRadius="lg"
              bg={activeTab === 'dashboard' ? 'rgba(255, 255, 255, 0.14)' : 'transparent'}
              border="1px solid"
              borderColor={activeTab === 'dashboard' ? 'rgba(255, 255, 255, 0.2)' : 'transparent'}
              color={activeTab === 'dashboard' ? 'white' : 'whiteAlpha.600'}
              _hover={{ bg: 'rgba(255, 255, 255, 0.08)', color: 'white' }}
              gap={2}
              fontSize="sm"
              fontWeight={activeTab === 'dashboard' ? 'semibold' : 'medium'}
            >
              <Activity size={16} /> Dashboard
            </Button>
            <Button
              onClick={() => setActiveTab('loans')}
              variant="ghost"
              h="38px"
              px={4}
              borderRadius="lg"
              bg={activeTab === 'loans' || activeTab === 'loan-detail' ? 'rgba(255, 255, 255, 0.14)' : 'transparent'}
              border="1px solid"
              borderColor={activeTab === 'loans' || activeTab === 'loan-detail' ? 'rgba(255, 255, 255, 0.2)' : 'transparent'}
              color={activeTab === 'loans' || activeTab === 'loan-detail' ? 'white' : 'whiteAlpha.600'}
              _hover={{ bg: 'rgba(255, 255, 255, 0.08)', color: 'white' }}
              gap={2}
              fontSize="sm"
              fontWeight={activeTab === 'loans' || activeTab === 'loan-detail' ? 'semibold' : 'medium'}
            >
              <DollarSign size={16} /> Loans
            </Button>
          </HStack>

          {/* Right: Theme Switch + User Profile + Logout */}
          <HStack gap={2}>
            <Button
              onClick={() => setIsDark((prev) => !prev)}
              variant="ghost"
              size="sm"
              h="36px"
              w="36px"
              p={0}
              borderRadius="full"
              color="whiteAlpha.800"
              _hover={{ bg: "whiteAlpha.100", color: "white" }}
              title={isDark ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
              aria-label={isDark ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
            >
              {isDark ? <Sun size={17} /> : <Moon size={17} />}
            </Button>
            <HStack
              onClick={() => setActiveTab('profile')}
              gap={2.5}
              px={2.5}
              py={1.5}
              borderRadius="full"
              cursor="pointer"
              _hover={{ bg: "whiteAlpha.100" }}
              transition="background 0.2s"
            >
              {avatarUrl ? (
                <Image
                  src={avatarUrl}
                  alt={displayName}
                  borderRadius="full"
                  boxSize="32px"
                  border="2px solid"
                  borderColor="#a78bfa"
                />
              ) : (
                <Flex
                  borderRadius="full"
                  boxSize="32px"
                  bgGradient="to-tr"
                  gradientFrom="#6366f1"
                  gradientTo="#a855f7"
                  align="center"
                  justify="center"
                  fontWeight="bold"
                  color="white"
                  fontSize="xs"
                >
                  {displayName[0].toUpperCase()}
                </Flex>
              )}
              <Text
                display={{ base: "none", sm: "block" }}
                fontSize="xs"
                fontWeight="semibold"
                color="white"
              >
                {displayName}
              </Text>
            </HStack>

            <Button
              display={{ base: "none", lg: "inline-flex" }}
              onClick={handleLogout}
              variant="ghost"
              size="sm"
              color="whiteAlpha.700"
              _hover={{ bg: "whiteAlpha.100", color: "white" }}
              gap={1.5}
              px={3}
            >
              <LogOut size={15} /> Logout
            </Button>
          </HStack>
        </Flex>
      </Box>

      {/* Main Content Area */}
      <Box flex={1} bg="transparent">
        {activeTab === 'profile' ? (
          <Box maxW="1400px" mx="auto" px={{ base: 4, sm: 6, lg: 10 }} py={{ base: 6, lg: 8 }}>
            <ProfilePage 
              user={user} 
              profile={profile} 
              isDark={isDark}
              onProfileUpdated={onProfileUpdated} 
              onBack={() => setActiveTab('dashboard')} 
            />
          </Box>
        ) : activeTab === 'loans' ? (
          <Box maxW="1400px" mx="auto" px={{ base: 4, sm: 6, lg: 10 }} py={{ base: 6, lg: 8 }}>
            <LoansPanel
              loans={loans}
              loansLoading={loansLoading}
              isDark={isDark}
              movementsByLoanId={movementsByLoanId}
              emiMovementsByLoanId={emiMovementsByLoanId}
              onViewDetail={(loan) => { setDetailLoan(loan); setActiveTab('loan-detail'); }}
              onEditLoan={(loan) => { setSelectedLoan(loan); setIsAddLoanOpen(true); }}
              onDeleteLoan={handleDeleteLoan}
              onAddLoan={() => { setSelectedLoan(null); setIsAddLoanOpen(true); }}
              onOpenRateMovements={(loan) => { setMovementsLoan(loan); setIsMovementsOpen(true); }}
              onOpenEmiMovements={(loan) => { setEmiMovementsLoan(loan); setIsEmiMovementsOpen(true); }}
            />
          </Box>
        ) : activeTab === 'loan-detail' && detailLoan ? (
          <Box maxW="1400px" mx="auto" px={{ base: 4, sm: 6, lg: 10 }} py={{ base: 6, lg: 8 }}>
            <LoanDetailPanel
              loan={detailLoan}
              isDark={isDark}
              movements={movementsByLoanId[detailLoan.id] || []}
              emiMovements={emiMovementsByLoanId[detailLoan.id] || []}
              onOpenRateMovements={(loan) => { setMovementsLoan(loan); setIsMovementsOpen(true); }}
              onOpenEmiMovements={(loan) => { setEmiMovementsLoan(loan); setIsEmiMovementsOpen(true); }}
              onBack={() => setActiveTab('loans')}
            />
          </Box>
        ) : (
          <>
            {/* Dark Welcome Back Hero Banner */}
            <Box
              className="welcome-hero-banner"
              bg="#0d0620"
              color="white"
              pt={{ base: 6, lg: 8 }}
              pb={{ base: 20, lg: 24 }}
            >
              <Flex
                maxW="1400px"
                mx="auto"
                px={{ base: 4, sm: 6, lg: 10 }}
                justify="space-between"
                align={{ base: "flex-start", sm: "center" }}
                direction={{ base: "column", sm: "row" }}
                gap={4}
              >
                <Box>
                  <Heading
                    size="lg"
                    fontWeight="extrabold"
                    color="white"
                    fontSize={{ base: "2xl", sm: "3xl" }}
                    letterSpacing="-0.03em"
                    mb={1}
                  >
                    Welcome Back, {displayName}!
                  </Heading>
                  <Text fontSize="sm" color="whiteAlpha.700">
                    Here is what's happening with your loan portfolios today.
                  </Text>
                </Box>

                <Box textAlign={{ base: "left", sm: "right" }}>
                  <Text fontSize="xs" color="whiteAlpha.700" fontWeight="medium" mb={0.5}>
                    Total Loan Amount
                  </Text>
                  <Heading
                    size="lg"
                    fontWeight="extrabold"
                    color="white"
                    fontSize={{ base: "2xl", sm: "3xl" }}
                    letterSpacing="-0.02em"
                  >
                    {rupeeFormatter.format(totalLoanAmount)}
                  </Heading>
                </Box>
              </Flex>
            </Box>

            {/* Main Dashboard Content with Overlapped 4 Widgets */}
            <Box
              maxW="1400px"
              mx="auto"
              px={{ base: 4, sm: 6, lg: 10 }}
              pb={{ base: 8, lg: 12 }}
            >
              {/* 4 Overlapping Widgets: 1. Debt Free Date, 2. Total Interest Paid, 3. Total Principal Paid, 4. Upcoming Dues */}
              <Grid
                templateColumns={{ base: "1fr", sm: "repeat(2, 1fr)", xl: "repeat(4, 1fr)" }}
                gap={5}
                mt={{ base: "-48px", lg: "-64px" }}
                mb={8}
                position="relative"
                zIndex={10}
              >
                {/* 1st Widget: Debt Free Date */}
                <Box
                  className="animate-widget"
                  style={{ animationDelay: '40ms' }}
                  bgGradient="to-b"
                  gradientFrom={isDark ? "#0f2922" : "#ecfdf5"}
                  gradientTo={isDark ? "#131826" : "#ffffff"}
                  border="1px solid"
                  borderColor={isDark ? "rgba(16, 185, 129, 0.3)" : "rgba(16, 185, 129, 0.22)"}
                  p={5}
                  borderRadius="xl"
                  boxShadow="0 10px 25px -5px rgba(15, 23, 42, 0.14)"
                >
                  <Flex justify="space-between" align="center" mb={4}>
                    <Text fontSize="sm" fontWeight="bold" color={isDark ? "gray.100" : "gray.800"}>Debt Free Date</Text>
                    <Flex w="32px" h="32px" borderRadius="lg" bg={isDark ? "whiteAlpha.100" : "white"} align="center" justify="center" boxShadow="xs">
                      <Icon as={CalendarCheck} color={isDark ? "#34d399" : "#059669"} w="16px" h="16px" />
                    </Flex>
                  </Flex>
                  {portfolioInsights.debtFreeDateStr ? (
                    <>
                      <Text fontSize="xs" color={isDark ? "gray.400" : "gray.500"} mb={1}>
                        {formatCountdown(portfolioInsights.monthsUntilDebtFree)} • {portfolioInsights.activeCount} active
                      </Text>
                      <Heading size="lg" fontWeight="extrabold" color={isDark ? "white" : "gray.900"} fontSize="2xl" mb={1}>
                        {formatMonthYear(portfolioInsights.debtFreeDateStr)}
                      </Heading>
                      <Text fontSize="11px" color={isDark ? "#34d399" : "#059669"} fontWeight="semibold">
                        Payoff: {formatShortDate(portfolioInsights.debtFreeDateStr)}
                      </Text>
                    </>
                  ) : loans.some((l) => l.status === 'Paid') ? (
                    <>
                      <Text fontSize="xs" color={isDark ? "gray.400" : "gray.500"} mb={1}>Status</Text>
                      <Heading size="lg" fontWeight="extrabold" color={isDark ? "#34d399" : "#059669"} fontSize="2xl">
                        Debt Free!
                      </Heading>
                    </>
                  ) : (
                    <>
                      <Text fontSize="xs" color={isDark ? "gray.400" : "gray.500"} mb={1}>Projected Payoff</Text>
                      <Heading size="lg" fontWeight="extrabold" color={isDark ? "white" : "gray.900"} fontSize="2xl">
                        —
                      </Heading>
                    </>
                  )}
                </Box>

                {/* 2nd Widget: Total Interest Paid */}
                <Box
                  className="animate-widget"
                  style={{ animationDelay: '100ms' }}
                  bgGradient="to-b"
                  gradientFrom={isDark ? "#2d1626" : "#fdf2f8"}
                  gradientTo={isDark ? "#131826" : "#ffffff"}
                  border="1px solid"
                  borderColor={isDark ? "rgba(236, 72, 153, 0.3)" : "rgba(236, 72, 153, 0.2)"}
                  p={5}
                  borderRadius="xl"
                  boxShadow="0 10px 25px -5px rgba(15, 23, 42, 0.14)"
                >
                  <Flex justify="space-between" align="center" mb={4}>
                    <Text fontSize="sm" fontWeight="bold" color={isDark ? "gray.100" : "gray.800"}>Total Interest Paid</Text>
                    <Flex w="32px" h="32px" borderRadius="lg" bg={isDark ? "whiteAlpha.100" : "white"} align="center" justify="center" boxShadow="xs">
                      <Icon as={TrendingUp} color={isDark ? "#f472b6" : "#db2777"} w="16px" h="16px" />
                    </Flex>
                  </Flex>
                  <Text fontSize="xs" color={isDark ? "gray.400" : "gray.500"} mb={1}>
                    Calculated dynamically at runtime
                  </Text>
                  <Heading size="lg" fontWeight="extrabold" color={isDark ? "white" : "gray.900"} fontSize="2xl">
                    {rupeeFormatter.format(aggregates.totalInterestPaid)}
                  </Heading>
                </Box>

                {/* 3rd Widget: Total Principal Paid */}
                <Box
                  className="animate-widget"
                  style={{ animationDelay: '160ms' }}
                  bgGradient="to-b"
                  gradientFrom={isDark ? "#1e1b3a" : "#eef2ff"}
                  gradientTo={isDark ? "#131826" : "#ffffff"}
                  border="1px solid"
                  borderColor={isDark ? "rgba(99, 102, 241, 0.3)" : "rgba(99, 102, 241, 0.2)"}
                  p={5}
                  borderRadius="xl"
                  boxShadow="0 10px 25px -5px rgba(15, 23, 42, 0.14)"
                >
                  <Flex justify="space-between" align="center" mb={4}>
                    <Text fontSize="sm" fontWeight="bold" color={isDark ? "gray.100" : "gray.800"}>Total Principal Paid</Text>
                    <Flex w="32px" h="32px" borderRadius="lg" bg={isDark ? "whiteAlpha.100" : "white"} align="center" justify="center" boxShadow="xs">
                      <Icon as={IndianRupee} color={isDark ? "#818cf8" : "#4f46e5"} w="16px" h="16px" />
                    </Flex>
                  </Flex>
                  <Text fontSize="xs" color={isDark ? "gray.400" : "gray.500"} mb={1}>
                    Computed from elapsed tenure
                  </Text>
                  <Heading size="lg" fontWeight="extrabold" color={isDark ? "white" : "gray.900"} fontSize="2xl">
                    {rupeeFormatter.format(aggregates.totalPrincipalPaid)}
                  </Heading>
                </Box>

                {/* 4th Widget: Upcoming Dues */}
                <Box
                  className="animate-widget"
                  style={{ animationDelay: '220ms' }}
                  bgGradient="to-b"
                  gradientFrom={isDark ? "#16243d" : "#eff6ff"}
                  gradientTo={isDark ? "#131826" : "#ffffff"}
                  border="1px solid"
                  borderColor={isDark ? "rgba(59, 130, 246, 0.3)" : "rgba(59, 130, 246, 0.2)"}
                  p={5}
                  borderRadius="xl"
                  boxShadow="0 10px 25px -5px rgba(15, 23, 42, 0.14)"
                >
                  <Flex justify="space-between" align="center" mb={4}>
                    <Text fontSize="sm" fontWeight="bold" color={isDark ? "gray.100" : "gray.800"}>Upcoming Dues</Text>
                    <Flex w="32px" h="32px" borderRadius="lg" bg={isDark ? "whiteAlpha.100" : "white"} align="center" justify="center" boxShadow="xs">
                      <Icon as={CalendarClock} color={isDark ? "#60a5fa" : "#2563eb"} w="16px" h="16px" />
                    </Flex>
                  </Flex>
                  {portfolioInsights.upcomingDues.length === 0 ? (
                    <>
                      <Text fontSize="xs" color={isDark ? "gray.400" : "gray.500"} mb={1}>Next 30 days</Text>
                      <Heading size="lg" fontWeight="extrabold" color={isDark ? "white" : "gray.900"} fontSize="2xl">
                        {rupeeFormatter.format(0)}
                      </Heading>
                    </>
                  ) : (
                    <>
                      <Text fontSize="xs" color={isDark ? "gray.400" : "gray.500"} mb={1}>
                        Next due {formatShortDate(portfolioInsights.upcomingDues[0].dueDateStr)}
                      </Text>
                      <Heading size="lg" fontWeight="extrabold" color={isDark ? "white" : "gray.900"} fontSize="2xl" mb={1}>
                        {rupeeFormatter.format(
                          portfolioInsights.next30DaysTotal > 0
                            ? portfolioInsights.next30DaysTotal
                            : portfolioInsights.upcomingDues[0].amount
                        )}
                      </Heading>
                      <Text
                        fontSize="11px"
                        color={isDark ? "#60a5fa" : "#2563eb"}
                        fontWeight="semibold"
                        cursor="pointer"
                        onClick={() => {
                          setDetailLoan(portfolioInsights.upcomingDues[0].loan);
                          setActiveTab('loan-detail');
                        }}
                      >
                        {portfolioInsights.upcomingDues[0].loan.loan_type} ({portfolioInsights.upcomingDues[0].loan.loan_number})
                        {portfolioInsights.upcomingDues.length > 1 ? ` +${portfolioInsights.upcomingDues.length - 1} more` : ''}
                      </Text>
                    </>
                  )}
                </Box>
              </Grid>

            <Box className="animate-widget" style={{ animationDelay: '260ms' }} bg={isDark ? "#131826" : "white"} border="1px solid" borderColor={isDark ? "rgba(255, 255, 255, 0.1)" : "gray.200"} p={{ base: 4, sm: 6, lg: 8 }} borderRadius="xl" boxShadow="sm">
              <Flex justify="space-between" align="center" mb={6} direction={{ base: "column", sm: "row" }} gap={4}>
                <Box>
                  <Heading size="md" fontWeight="bold" color={isDark ? "white" : "gray.900"} fontSize="xl" mb={1}>Recent Loan Activity</Heading>
                  <Text fontSize="xs" color={isDark ? "gray.400" : "gray.500"}>List of active, pending, and paid loan application profiles.</Text>
                </Box>
                <Button 
                  onClick={() => { setSelectedLoan(null); setIsAddLoanOpen(true); }}
                  bg="blue.600"
                  color="white" 
                  px={5} 
                  py={2} 
                  borderRadius="lg" 
                  _hover={{ bg: "blue.700" }}
                  gap={2}
                  w={{ base: "100%", sm: "auto" }}
                >
                  <Plus size={16} /> New Loan
                </Button>
              </Flex>

              {/* Desktop Table View */}
              <Box display={{ base: "none", lg: "block" }} overflowX="auto">
                <Table.Root variant="line" size="md" bg="transparent">
                  <Table.Header bg="transparent">
                    <Table.Row bg="transparent" borderColor={isDark ? "rgba(255, 255, 255, 0.1)" : "gray.200"}>
                      <Table.ColumnHeader color={isDark ? "gray.400" : "gray.500"} borderColor={isDark ? "rgba(255, 255, 255, 0.1)" : "gray.200"} py={5} px={6}>Loan Number</Table.ColumnHeader>
                      <Table.ColumnHeader color={isDark ? "gray.400" : "gray.500"} borderColor={isDark ? "rgba(255, 255, 255, 0.1)" : "gray.200"} py={5} px={6}>Loan Type</Table.ColumnHeader>
                      <Table.ColumnHeader color={isDark ? "gray.400" : "gray.500"} borderColor={isDark ? "rgba(255, 255, 255, 0.1)" : "gray.200"} py={5} px={6}>Principal</Table.ColumnHeader>
                      <Table.ColumnHeader color={isDark ? "gray.400" : "gray.500"} borderColor={isDark ? "rgba(255, 255, 255, 0.1)" : "gray.200"} py={5} px={6}>Interest</Table.ColumnHeader>
                      <Table.ColumnHeader color={isDark ? "gray.400" : "gray.500"} borderColor={isDark ? "rgba(255, 255, 255, 0.1)" : "gray.200"} py={5} px={6}>Term</Table.ColumnHeader>
                      <Table.ColumnHeader color={isDark ? "gray.400" : "gray.500"} borderColor={isDark ? "rgba(255, 255, 255, 0.1)" : "gray.200"} py={5} px={6}>Start Date</Table.ColumnHeader>
                      <Table.ColumnHeader color={isDark ? "gray.400" : "gray.500"} borderColor={isDark ? "rgba(255, 255, 255, 0.1)" : "gray.200"} py={5} px={6}>Status</Table.ColumnHeader>
                      <Table.ColumnHeader color={isDark ? "gray.400" : "gray.500"} borderColor={isDark ? "rgba(255, 255, 255, 0.1)" : "gray.200"} py={5} px={6}>Actions</Table.ColumnHeader>
                    </Table.Row>
                  </Table.Header>
                  <Table.Body bg="transparent">
                    {loansLoading ? (
                      <Table.Row borderColor={isDark ? "whiteAlpha.100" : "gray.100"}>
                        <Table.Cell colSpan={8} textAlign="center" py={12} color="gray.400" borderColor="transparent">
                          <Flex align="center" justify="center" gap={2}>
                            <Box 
                              w="18px" 
                              h="18px" 
                              border="2.5px solid rgba(99, 102, 241, 0.1)" 
                              borderTopColor="#6366f1" 
                              borderRadius="full" 
                              animation="spin 1s linear infinite" 
                            />
                            Loading loans...
                          </Flex>
                        </Table.Cell>
                      </Table.Row>
                    ) : loans.length === 0 ? (
                      <Table.Row borderColor={isDark ? "whiteAlpha.100" : "gray.100"}>
                        <Table.Cell colSpan={8} textAlign="center" py={12} color="gray.400" borderColor="transparent">
                          No active loans found. Click "New Loan" to create your first tracking profile.
                        </Table.Cell>
                      </Table.Row>
                    ) : (
                      loans.map((loan: Loan) => {
                        const statusColors = loan.status === 'Paid' 
                          ? { bg: 'rgba(16, 185, 129, 0.15)', color: isDark ? '#34d399' : '#059669' }
                          : loan.status === 'Active'
                          ? { bg: 'rgba(99, 102, 241, 0.15)', color: isDark ? '#818cf8' : '#4f46e5' }
                          : { bg: 'rgba(245, 158, 11, 0.15)', color: isDark ? '#fbbf24' : '#d97706' };
                        
                        return (
                          <Table.Row key={loan.id} bg="transparent" borderColor={isDark ? "whiteAlpha.100" : "gray.100"} _hover={{ bg: isDark ? "whiteAlpha.50" : "gray.50" }}>
                            <Table.Cell py={5} px={6} color={isDark ? "#818cf8" : "#4f46e5"} fontWeight="bold" borderColor={isDark ? "whiteAlpha.100" : "gray.100"}>{loan.loan_number}</Table.Cell>
                            <Table.Cell py={5} px={6} color={isDark ? "gray.100" : "gray.800"} fontWeight="semibold" borderColor={isDark ? "whiteAlpha.100" : "gray.100"}>{loan.loan_type}</Table.Cell>
                            <Table.Cell py={5} px={6} color={isDark ? "gray.200" : "gray.800"} fontWeight="medium" borderColor={isDark ? "whiteAlpha.100" : "gray.100"}>
                              {rupeeFormatter.format(loan.loan_amount)}
                            </Table.Cell>
                            <Table.Cell py={5} px={6} color={isDark ? "gray.300" : "gray.700"} borderColor={isDark ? "whiteAlpha.100" : "gray.100"}>{getCurrentInterestRate(loan, movementsByLoanId[loan.id] || [])}% ({loan.interest_type})</Table.Cell>
                            <Table.Cell py={5} px={6} color={isDark ? "gray.300" : "gray.700"} borderColor={isDark ? "whiteAlpha.100" : "gray.100"}>{loan.tenure} months</Table.Cell>
                            <Table.Cell py={5} px={6} color={isDark ? "gray.300" : "gray.700"} borderColor={isDark ? "whiteAlpha.100" : "gray.100"}>
                              {new Date(loan.installment_start_date).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}
                            </Table.Cell>
                            <Table.Cell py={5} px={6} borderColor={isDark ? "whiteAlpha.100" : "gray.100"}>
                              <Flex 
                                as="span" 
                                bg={statusColors.bg} 
                                color={statusColors.color} 
                                px={3} 
                                py={1} 
                                borderRadius="full" 
                                fontSize="xs" 
                                fontWeight="bold"
                                align="center"
                                justify="center"
                                w="fit-content"
                              >
                                {loan.status}
                              </Flex>
                            </Table.Cell>
                            <Table.Cell py={5} px={6} borderColor={isDark ? "whiteAlpha.100" : "gray.100"}>
                              <HStack gap={2}>
                                <Button 
                                  size="xs" 
                                  variant="ghost" 
                                  color={isDark ? "gray.400" : "gray.600"} 
                                  _hover={{ bg: isDark ? "whiteAlpha.100" : "gray.100", color: isDark ? "#818cf8" : "#4f46e5" }} 
                                  onClick={() => { setSelectedLoan(loan); setIsAddLoanOpen(true); }}
                                  p={1.5}
                                  h="28px"
                                  w="28px"
                                  borderRadius="md"
                                >
                                  <Pencil size={14} />
                                </Button>
                                <Button 
                                  size="xs" 
                                  variant="ghost" 
                                  color="gray.400" 
                                  _hover={{ bg: isDark ? "rgba(239, 68, 68, 0.15)" : "red.50", color: isDark ? "#f87171" : "red.600" }} 
                                  onClick={() => handleDeleteLoan(loan.id)}
                                  p={1.5}
                                  h="28px"
                                  w="28px"
                                  borderRadius="md"
                                >
                                  <Trash2 size={14} />
                                </Button>
                              </HStack>
                            </Table.Cell>
                          </Table.Row>
                        );
                      })
                    )}
                  </Table.Body>
                </Table.Root>
              </Box>

              {/* Mobile/Tablet Card View */}
              <Box display={{ base: "block", lg: "none" }}>
                {loansLoading ? (
                  <Flex align="center" justify="center" py={8} color="gray.400" gap={2}>
                    <Box 
                      w="18px" 
                      h="18px" 
                      border="2.5px solid rgba(99, 102, 241, 0.1)" 
                      borderTopColor="#6366f1" 
                      borderRadius="full" 
                      animation="spin 1s linear infinite" 
                    />
                    Loading loans...
                  </Flex>
                ) : loans.length === 0 ? (
                  <Text textAlign="center" py={8} color="gray.400" fontSize="sm">
                    No active loans found. Click "New Loan" to create your first tracking profile.
                  </Text>
                ) : (
                  <VStack align="stretch" gap={4}>
                    {loans.map((loan: Loan) => {
                      const statusColors = loan.status === 'Paid' 
                        ? { bg: 'rgba(16, 185, 129, 0.15)', color: isDark ? '#34d399' : '#059669' }
                        : loan.status === 'Active'
                        ? { bg: 'rgba(99, 102, 241, 0.15)', color: isDark ? '#818cf8' : '#4f46e5' }
                        : { bg: 'rgba(245, 158, 11, 0.15)', color: isDark ? '#fbbf24' : '#d97706' };
                      
                      return (
                        <Box 
                          key={loan.id}
                          bg={isDark ? "#1a2033" : "gray.50"} 
                          border="1px solid" 
                          borderColor={isDark ? "rgba(255, 255, 255, 0.1)" : "gray.200"} 
                          borderRadius="lg" 
                          p={4}
                          _hover={{ borderColor: "#6366f1", bg: isDark ? "#1e253b" : "white" }}
                          transition="all 0.2s"
                        >
                          <Flex justify="space-between" align="center" mb={3}>
                            <Text color={isDark ? "#818cf8" : "#4f46e5"} fontWeight="bold" fontSize="sm">
                              {loan.loan_number}
                            </Text>
                            <Flex 
                              as="span" 
                              bg={statusColors.bg} 
                              color={statusColors.color} 
                              px={2.5} 
                              py={0.5} 
                              borderRadius="full" 
                              fontSize="10px" 
                              fontWeight="bold"
                            >
                              {loan.status}
                            </Flex>
                          </Flex>

                          <Grid templateColumns="repeat(2, 1fr)" gap={3} fontSize="xs" mb={4}>
                            <Box>
                              <Text color={isDark ? "gray.500" : "gray.400"} fontWeight="semibold" mb={0.5}>LOAN TYPE</Text>
                              <Text color={isDark ? "gray.100" : "gray.800"} fontWeight="semibold">{loan.loan_type}</Text>
                            </Box>
                            <Box>
                              <Text color={isDark ? "gray.500" : "gray.400"} fontWeight="semibold" mb={0.5}>PRINCIPAL</Text>
                              <Text color={isDark ? "white" : "gray.800"} fontWeight="bold">
                                {rupeeFormatter.format(loan.loan_amount)}
                              </Text>
                            </Box>
                            <Box>
                              <Text color={isDark ? "gray.500" : "gray.400"} fontWeight="semibold" mb={0.5}>TERM</Text>
                              <Text color={isDark ? "gray.300" : "gray.700"}>{loan.tenure} months</Text>
                            </Box>
                            <Box>
                              <Text color={isDark ? "gray.500" : "gray.400"} fontWeight="semibold" mb={0.5}>INTEREST</Text>
                              <Text color={isDark ? "gray.300" : "gray.700"}>{getCurrentInterestRate(loan, movementsByLoanId[loan.id] || [])}% ({loan.interest_type})</Text>
                            </Box>
                            <Box gridColumn="span 2">
                              <Text color={isDark ? "gray.500" : "gray.400"} fontWeight="semibold" mb={0.5}>START DATE</Text>
                              <Text color={isDark ? "gray.300" : "gray.700"}>
                                {new Date(loan.installment_start_date).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}
                              </Text>
                            </Box>
                          </Grid>

                          <Flex justify="flex-end" borderTop="1px solid" borderColor={isDark ? "rgba(255, 255, 255, 0.1)" : "gray.200"} pt={3} gap={2}>
                            <Button 
                              size="xs" 
                              variant="outline" 
                              borderColor={isDark ? "whiteAlpha.200" : "gray.200"}
                              color={isDark ? "gray.300" : "gray.600"} 
                              _hover={{ bg: isDark ? "whiteAlpha.100" : "gray.100", color: isDark ? "#818cf8" : "#4f46e5" }} 
                              onClick={() => { setSelectedLoan(loan); setIsAddLoanOpen(true); }}
                              gap={1}
                              px={3}
                              h="28px"
                              borderRadius="md"
                            >
                              <Pencil size={12} /> Edit
                            </Button>
                            <Button 
                              size="xs" 
                              variant="outline" 
                              borderColor={isDark ? "whiteAlpha.200" : "gray.200"}
                              color="gray.500" 
                              _hover={{ bg: isDark ? "rgba(239, 68, 68, 0.15)" : "red.50", color: isDark ? "#f87171" : "red.600", borderColor: "red.200" }} 
                              onClick={() => handleDeleteLoan(loan.id)}
                              gap={1}
                              px={3}
                              h="28px"
                              borderRadius="md"
                            >
                              <Trash2 size={12} /> Delete
                            </Button>
                          </Flex>
                        </Box>
                      );
                    })}
                  </VStack>
                )}
              </Box>
            </Box>
            </Box>
          </>
        )}
      </Box>
      <AddLoanPanel 
        isOpen={isAddLoanOpen} 
        onClose={() => {
          setIsAddLoanOpen(false);
          setSelectedLoan(null);
        }} 
        customerId={user.id} 
        isDark={isDark}
        loan={selectedLoan}
        onLoanAdded={handleLoanSaved} 
      />
      <InterestRateMovementsPanel
        isOpen={isMovementsOpen}
        onClose={() => {
          setIsMovementsOpen(false);
          setMovementsLoan(null);
        }}
        loan={movementsLoan}
        customerId={user.id}
        isDark={isDark}
        movements={movementsLoan ? (movementsByLoanId[movementsLoan.id] || []) : []}
        onMovementsSaved={handleMovementsSaved}
      />
      <EmiMovementsPanel
        isOpen={isEmiMovementsOpen}
        onClose={() => {
          setIsEmiMovementsOpen(false);
          setEmiMovementsLoan(null);
        }}
        loan={emiMovementsLoan}
        customerId={user.id}
        isDark={isDark}
        rateMovements={emiMovementsLoan ? (movementsByLoanId[emiMovementsLoan.id] || []) : []}
        emiMovements={emiMovementsLoan ? (emiMovementsByLoanId[emiMovementsLoan.id] || []) : []}
        onEmiMovementsSaved={handleEmiMovementsSaved}
      />
      <ToastContainer
        toasts={toasts}
        isDark={isDark}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
      <ReleaseNotesModal 
        isOpen={isReleaseModalOpen}
        onClose={handleCloseReleaseModal}
      />
    </Flex>
  );
}

