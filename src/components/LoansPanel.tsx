import { useState, useMemo } from 'react';
import { type EmiMovement, type InterestRateMovement, type Loan } from '../supabase';
import { getElapsedMonths, getLoanSummaryMetrics } from '../utils/loanCalculations';
import {
  Search,
  Plus,
  ArrowUpDown,
  ArrowRight,
  Pencil,
  Trash2,
  Home,
  Car,
  GraduationCap,
  Briefcase,
  ShieldCheck,
  User,
  Wallet,
  Banknote,
  Percent
} from 'lucide-react';
import {
  Box,
  Flex,
  Heading,
  Text,
  Button,
  Input,
  HStack,
  Grid,
  Icon
} from '@chakra-ui/react';

interface LoansPanelProps {
  loans: Loan[];
  loansLoading: boolean;
  isDark?: boolean;
  movementsByLoanId?: Record<string, InterestRateMovement[]>;
  emiMovementsByLoanId?: Record<string, EmiMovement[]>;
  onViewDetail: (loan: Loan) => void;
  onEditLoan: (loan: Loan) => void;
  onDeleteLoan: (loanId: string) => void;
  onAddLoan: () => void;
  onOpenRateMovements: (loan: Loan) => void;
  onOpenEmiMovements: (loan: Loan) => void;
}

// Loan type icon mapping
function getLoanTypeIcon(type: string) {
  switch (type) {
    case 'Home': return Home;
    case 'Car': return Car;
    case 'Education': return GraduationCap;
    case 'Business': return Briefcase;
    case 'Insurance': return ShieldCheck;
    case 'Personal': return User;
    default: return Wallet;
  }
}

type SortOption = 'newest' | 'amount-desc' | 'amount-asc' | 'tenure-remaining';

const rupeeFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0
});

export function LoansPanel({
  loans,
  loansLoading,
  isDark = false,
  movementsByLoanId = {},
  emiMovementsByLoanId = {},
  onViewDetail,
  onEditLoan,
  onDeleteLoan,
  onAddLoan,
  onOpenRateMovements,
  onOpenEmiMovements
}: LoansPanelProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [filterStatus, setFilterStatus] = useState<string>('all');

  // Counts
  const activeCount = loans.filter(l => l.status === 'Active').length;
  const pendingCount = loans.filter(l => l.status === 'Pending').length;
  const paidCount = loans.filter(l => l.status === 'Paid').length;

  // Total outstanding
  const totalOutstanding = useMemo(() => {
    return loans
      .filter(l => l.status === 'Active')
      .reduce((sum, l) => {
        const { outstandingBalance } = getLoanSummaryMetrics(
          l,
          movementsByLoanId[l.id] || [],
          emiMovementsByLoanId[l.id] || []
        );
        return sum + outstandingBalance;
      }, 0);
  }, [loans, movementsByLoanId, emiMovementsByLoanId]);

  // Filtered and sorted
  const filteredLoans = useMemo(() => {
    let result = [...loans];

    // Filter by status
    if (filterStatus !== 'all') {
      result = result.filter(l => l.status === filterStatus);
    }

    // Search
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(l =>
        l.loan_number.toLowerCase().includes(q) ||
        l.loan_type.toLowerCase().includes(q)
      );
    }

    // Sort
    switch (sortBy) {
      case 'amount-desc':
        result.sort((a, b) => b.loan_amount - a.loan_amount);
        break;
      case 'amount-asc':
        result.sort((a, b) => a.loan_amount - b.loan_amount);
        break;
      case 'tenure-remaining':
        result.sort((a, b) => {
          const remA = a.tenure - getElapsedMonths(a);
          const remB = b.tenure - getElapsedMonths(b);
          return remA - remB;
        });
        break;
      case 'newest':
      default:
        result.sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime());
        break;
    }

    return result;
  }, [loans, searchQuery, sortBy, filterStatus]);

  return (
    <Box>
      {/* Page Header */}
      <Flex justify="space-between" align="flex-start" direction={{ base: "column", md: "row" }} gap={4} mb={8}>
        <Box>
          <Heading size="lg" fontWeight="extrabold" color={isDark ? "white" : "gray.950"} fontSize={{ base: "2xl", sm: "3xl" }} letterSpacing="-0.03em" mb={1}>
            My Loans
          </Heading>
          <Text fontSize="sm" color={isDark ? "gray.400" : "gray.500"}>
            Manage and track all your loan portfolios in one place.
          </Text>
        </Box>
        <Button
          onClick={onAddLoan}
          bg="blue.600"
          color="white"
          px={5}
          py={2}
          borderRadius="lg"
          _hover={{ bg: 'blue.700', transform: 'translateY(-1px)' }}
          transition="all 0.2s"
          gap={2}
          boxShadow="0 4px 14px rgba(37, 99, 235, 0.3)"
        >
          <Plus size={16} /> New Loan
        </Button>
      </Flex>

      {/* Portfolio Summary Bar */}
      <Box
        bg={isDark ? "#131826" : "white"}
        border="1px solid"
        borderColor={isDark ? "rgba(255, 255, 255, 0.1)" : "gray.200"}
        borderRadius="xl"
        p={5}
        mb={6}
        boxShadow="sm"
      >
        <Flex
          justify="space-between"
          align="center"
          direction={{ base: "column", md: "row" }}
          gap={4}
        >
          <HStack gap={6} flexWrap="wrap">
            <HStack gap={2}>
              <Flex w="36px" h="36px" borderRadius="lg" bg={isDark ? "rgba(99, 102, 241, 0.15)" : "rgba(99, 102, 241, 0.1)"} align="center" justify="center">
                <Icon as={Wallet} color={isDark ? "#818cf8" : "#4f46e5"} w="18px" h="18px" />
              </Flex>
              <Box>
                <Text fontSize="10px" color="gray.400" fontWeight="bold" textTransform="uppercase">Outstanding</Text>
                <Text fontSize="lg" fontWeight="extrabold" color={isDark ? "white" : "gray.900"}>{rupeeFormatter.format(totalOutstanding)}</Text>
              </Box>
            </HStack>
            <Box h="36px" w="1px" bg={isDark ? "rgba(255, 255, 255, 0.1)" : "gray.200"} display={{ base: "none", md: "block" }} />
            <HStack gap={3} flexWrap="wrap">
              <HStack
                bg={filterStatus === 'all' ? (isDark ? 'rgba(99, 102, 241, 0.2)' : 'rgba(99, 102, 241, 0.1)') : (isDark ? '#1a2033' : 'gray.50')}
                px={3} py={1.5} borderRadius="full" cursor="pointer"
                onClick={() => setFilterStatus('all')}
                border="1px solid"
                borderColor={filterStatus === 'all' ? '#6366f1' : (isDark ? 'rgba(255, 255, 255, 0.1)' : 'gray.200')}
                transition="all 0.15s"
              >
                <Text fontSize="xs" fontWeight="bold" color={filterStatus === 'all' ? (isDark ? '#a5b4fc' : '#4338ca') : (isDark ? 'gray.300' : 'gray.600')}>
                  All {loans.length}
                </Text>
              </HStack>
              <HStack
                bg={filterStatus === 'Active' ? (isDark ? 'rgba(99, 102, 241, 0.2)' : 'rgba(99, 102, 241, 0.1)') : (isDark ? '#1a2033' : 'gray.50')}
                px={3} py={1.5} borderRadius="full" cursor="pointer"
                onClick={() => setFilterStatus('Active')}
                border="1px solid"
                borderColor={filterStatus === 'Active' ? '#6366f1' : (isDark ? 'rgba(255, 255, 255, 0.1)' : 'gray.200')}
                transition="all 0.15s"
              >
                <Box w="6px" h="6px" borderRadius="full" bg="#4f46e5" />
                <Text fontSize="xs" fontWeight="bold" color={filterStatus === 'Active' ? (isDark ? '#a5b4fc' : '#4338ca') : (isDark ? 'gray.300' : 'gray.600')}>
                  Active {activeCount}
                </Text>
              </HStack>
              <HStack
                bg={filterStatus === 'Pending' ? (isDark ? 'rgba(245, 158, 11, 0.2)' : 'orange.50') : (isDark ? '#1a2033' : 'gray.50')}
                px={3} py={1.5} borderRadius="full" cursor="pointer"
                onClick={() => setFilterStatus('Pending')}
                border="1px solid"
                borderColor={filterStatus === 'Pending' ? '#f59e0b' : (isDark ? 'rgba(255, 255, 255, 0.1)' : 'gray.200')}
                transition="all 0.15s"
              >
                <Box w="6px" h="6px" borderRadius="full" bg="#d97706" />
                <Text fontSize="xs" fontWeight="bold" color={filterStatus === 'Pending' ? (isDark ? '#fbbf24' : 'orange.700') : (isDark ? 'gray.300' : 'gray.600')}>
                  Pending {pendingCount}
                </Text>
              </HStack>
              <HStack
                bg={filterStatus === 'Paid' ? (isDark ? 'rgba(16, 185, 129, 0.2)' : 'green.50') : (isDark ? '#1a2033' : 'gray.50')}
                px={3} py={1.5} borderRadius="full" cursor="pointer"
                onClick={() => setFilterStatus('Paid')}
                border="1px solid"
                borderColor={filterStatus === 'Paid' ? '#10b981' : (isDark ? 'rgba(255, 255, 255, 0.1)' : 'gray.200')}
                transition="all 0.15s"
              >
                <Box w="6px" h="6px" borderRadius="full" bg="#059669" />
                <Text fontSize="xs" fontWeight="bold" color={filterStatus === 'Paid' ? (isDark ? '#34d399' : 'green.700') : (isDark ? 'gray.300' : 'gray.600')}>
                  Paid {paidCount}
                </Text>
              </HStack>
            </HStack>
          </HStack>
        </Flex>
      </Box>

      {/* Search & Sort Row */}
      <Flex gap={3} mb={6} direction={{ base: "column", sm: "row" }}>
        <Box position="relative" flex={1}>
          <Box position="absolute" left="14px" top="50%" transform="translateY(-50%)" zIndex={2}>
            <Search size={16} color="#9ca3af" />
          </Box>
          <Input
            placeholder="Search by loan number or type..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            pl="40px"
            bg={isDark ? "#131826" : "white"}
            border="1px solid"
            borderColor={isDark ? "rgba(255, 255, 255, 0.1)" : "gray.200"}
            h="44px"
            borderRadius="lg"
            fontSize="sm"
            color={isDark ? "gray.100" : "gray.800"}
            _focus={{ borderColor: "#6366f1", boxShadow: "0 0 0 3px rgba(99,102,241,0.15)" }}
            _placeholder={{ color: "gray.400" }}
          />
        </Box>
        <Button
          variant="outline"
          borderColor={isDark ? "rgba(255, 255, 255, 0.1)" : "gray.200"}
          bg={isDark ? "#131826" : "white"}
          color={isDark ? "gray.200" : "gray.600"}
          h="44px"
          px={4}
          borderRadius="lg"
          _hover={{ bg: isDark ? "#1a2033" : "gray.50" }}
          gap={2}
          fontSize="sm"
          onClick={() => {
            const opts: SortOption[] = ['newest', 'amount-desc', 'amount-asc', 'tenure-remaining'];
            const idx = opts.indexOf(sortBy);
            setSortBy(opts[(idx + 1) % opts.length]);
          }}
        >
          <ArrowUpDown size={14} />
          {sortBy === 'newest' ? 'Newest' :
            sortBy === 'amount-desc' ? 'Amount ↓' :
              sortBy === 'amount-asc' ? 'Amount ↑' : 'Tenure Left'}
        </Button>
      </Flex>

      {/* Loans Grid */}
      {loansLoading ? (
        <Flex align="center" justify="center" py={16} color="gray.400" gap={3}>
          <Box
            w="22px"
            h="22px"
            border="2.5px solid rgba(99, 102, 241, 0.1)"
            borderTopColor="#6366f1"
            borderRadius="full"
            animation="spin 1s linear infinite"
          />
          <Text fontSize="sm">Loading your loans...</Text>
        </Flex>
      ) : filteredLoans.length === 0 ? (
        <Flex direction="column" align="center" justify="center" py={16}>
          <Flex
            w="80px" h="80px" borderRadius="2xl" mb={4}
            bgGradient="to-br" gradientFrom="indigo.50" gradientTo="purple.50"
            align="center" justify="center"
          >
            <Wallet size={32} color="#6366f1" />
          </Flex>
          <Heading size="sm" fontWeight="bold" color="gray.700" mb={2}>
            {searchQuery || filterStatus !== 'all' ? 'No matching loans found' : 'No loans yet'}
          </Heading>
          <Text fontSize="sm" color="gray.400" mb={6} textAlign="center">
            {searchQuery || filterStatus !== 'all'
              ? 'Try adjusting your search or filters.'
              : 'Start tracking your loans by creating your first entry.'}
          </Text>
          {!searchQuery && filterStatus === 'all' && (
            <Button
              onClick={onAddLoan}
              bgGradient="to-r"
              gradientFrom="indigo.600"
              gradientTo="purple.600"
              color="white"
              px={6}
              borderRadius="lg"
              gap={2}
              _hover={{ opacity: 0.9 }}
            >
              <Plus size={16} /> Create First Loan
            </Button>
          )}
        </Flex>
      ) : (
        <Grid templateColumns={{ base: "1fr", md: "repeat(2, 1fr)", xl: "repeat(3, 1fr)" }} gap={5}>
          {filteredLoans.map((loan, index) => {
            const LoanIcon = getLoanTypeIcon(loan.loan_type);
            const loanMovements = movementsByLoanId[loan.id] || [];
            const loanEmiMovements = emiMovementsByLoanId[loan.id] || [];
            const { currentRate, currentEmi: emi } = getLoanSummaryMetrics(
              loan,
              loanMovements,
              loanEmiMovements
            );

            const statusColors = loan.status === 'Paid'
              ? { bg: isDark ? 'rgba(16, 185, 129, 0.16)' : '#dcfce7', color: isDark ? '#34d399' : '#166534' }
              : loan.status === 'Active'
                ? { bg: isDark ? 'rgba(16, 185, 129, 0.16)' : '#e6f0ec', color: isDark ? '#34d399' : '#064e3b' }
                : { bg: isDark ? 'rgba(245, 158, 11, 0.16)' : '#fef3c7', color: isDark ? '#fbbf24' : '#92400e' };

            const dividerColor = isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(15, 23, 42, 0.08)';

            return (
              <Box
                key={loan.id}
                className="animate-widget"
                style={{ animationDelay: `${Math.min(index * 60, 360)}ms` }}
                bg={isDark ? "#131826" : "white"}
                border="1px solid"
                borderColor={isDark ? "rgba(255, 255, 255, 0.1)" : "gray.200"}
                borderRadius="xl"
                p={5}
                transition="all 0.2s cubic-bezier(0.4, 0, 0.2, 1)"
                _hover={{
                  borderColor: isDark ? "#34d399" : "#064e3b",
                  boxShadow: isDark ? "0 8px 28px rgba(0, 0, 0, 0.35)" : "0 8px 24px rgba(15, 23, 42, 0.08)",
                  transform: "translateY(-2px)"
                }}
                cursor="pointer"
                onClick={() => onViewDetail(loan)}
              >
                {/* Card Header */}
                <Flex justify="space-between" align="flex-start" mb={4}>
                  <HStack gap={3.5}>
                    <Flex
                      w="44px"
                      h="44px"
                      borderRadius="lg"
                      bg={isDark ? "rgba(16, 185, 129, 0.14)" : "#e6f0ec"}
                      align="center"
                      justify="center"
                      flexShrink={0}
                    >
                      <LoanIcon size={20} color={isDark ? "#34d399" : "#064e3b"} />
                    </Flex>
                    <Box>
                      <Text
                        fontSize="md"
                        fontWeight="bold"
                        color={isDark ? "white" : "#111827"}
                        lineHeight="1.25"
                        letterSpacing="-0.01em"
                      >
                        {loan.loan_type} Loan
                      </Text>
                      <Text
                        fontSize="xs"
                        color={isDark ? "gray.400" : "gray.500"}
                        mt={0.5}
                      >
                        {loan.loan_number} · {loan.interest_type}
                      </Text>
                    </Box>
                  </HStack>
                  <Flex
                    bg={statusColors.bg}
                    color={statusColors.color}
                    px={2.5}
                    py={1}
                    borderRadius="md"
                    fontSize="10px"
                    fontWeight="bold"
                    letterSpacing="0.06em"
                    textTransform="uppercase"
                  >
                    {loan.status}
                  </Flex>
                </Flex>

                {/* Metrics Row with Hairline Dividers */}
                <Grid
                  templateColumns="repeat(3, 1fr)"
                  borderTop="1px solid"
                  borderBottom="1px solid"
                  borderColor={dividerColor}
                  py={3.5}
                  mb={4}
                >
                  <Box pr={3} borderRight="1px solid" borderColor={dividerColor}>
                    <Text fontSize="11px" color={isDark ? "gray.400" : "gray.500"} mb={1}>
                      EMI
                    </Text>
                    <Text
                      fontSize="md"
                      fontWeight="bold"
                      color={isDark ? "white" : "#111827"}
                    >
                      {rupeeFormatter.format(emi)}
                    </Text>
                  </Box>
                  <Box px={3} borderRight="1px solid" borderColor={dividerColor}>
                    <Text fontSize="11px" color={isDark ? "gray.400" : "gray.500"} mb={1}>
                      ROI
                    </Text>
                    <Text
                      fontSize="md"
                      fontWeight="bold"
                      color={isDark ? "#34d399" : "#065f46"}
                    >
                      {Number(currentRate).toFixed(2)}%
                    </Text>
                  </Box>
                  <Box pl={3}>
                    <Text fontSize="11px" color={isDark ? "gray.400" : "gray.500"} mb={1}>
                      Tenure
                    </Text>
                    <Text
                      fontSize="md"
                      fontWeight="bold"
                      color={isDark ? "white" : "#111827"}
                    >
                      {loan.tenure} mo
                    </Text>
                  </Box>
                </Grid>

                {/* Card Footer Actions */}
                <Flex justify="space-between" align="center" gap={2}>
                  <Button
                    size="sm"
                    bg="#064e3b"
                    color="white"
                    _hover={{ bg: "#04392b" }}
                    gap={2}
                    px={4}
                    h="36px"
                    borderRadius="lg"
                    fontWeight="semibold"
                    fontSize="xs"
                    onClick={(e) => { e.stopPropagation(); onViewDetail(loan); }}
                  >
                    View Detail <ArrowRight size={14} />
                  </Button>

                  <HStack gap={1.5}>
                    <Button
                      size="xs"
                      variant="outline"
                      bg={isDark ? "#1a2033" : "white"}
                      borderColor={isDark ? "whiteAlpha.200" : "#e5e7eb"}
                      color={isDark ? "gray.300" : "gray.600"}
                      _hover={{ borderColor: "#064e3b", color: isDark ? "#34d399" : "#064e3b" }}
                      onClick={(e) => { e.stopPropagation(); onOpenEmiMovements(loan); }}
                      p={0}
                      h="36px"
                      w="36px"
                      borderRadius="lg"
                      title="EMI Update"
                    >
                      <Banknote size={15} />
                    </Button>
                    <Button
                      size="xs"
                      variant="outline"
                      bg={isDark ? "#1a2033" : "white"}
                      borderColor={isDark ? "whiteAlpha.200" : "#e5e7eb"}
                      color={isDark ? "gray.300" : "gray.600"}
                      _hover={{ borderColor: "#064e3b", color: isDark ? "#34d399" : "#064e3b" }}
                      onClick={(e) => { e.stopPropagation(); onOpenRateMovements(loan); }}
                      p={0}
                      h="36px"
                      w="36px"
                      borderRadius="lg"
                      title="Interest Rate Movements"
                    >
                      <Percent size={15} />
                    </Button>
                    <Button
                      size="xs"
                      variant="outline"
                      bg={isDark ? "#1a2033" : "white"}
                      borderColor={isDark ? "whiteAlpha.200" : "#e5e7eb"}
                      color={isDark ? "gray.300" : "gray.600"}
                      _hover={{ borderColor: "#064e3b", color: isDark ? "#34d399" : "#064e3b" }}
                      onClick={(e) => { e.stopPropagation(); onEditLoan(loan); }}
                      p={0}
                      h="36px"
                      w="36px"
                      borderRadius="lg"
                      title="Edit Loan"
                    >
                      <Pencil size={15} />
                    </Button>
                    <Button
                      size="xs"
                      variant="outline"
                      bg={isDark ? "#1a2033" : "white"}
                      borderColor={isDark ? "whiteAlpha.200" : "#e5e7eb"}
                      color={isDark ? "gray.300" : "gray.600"}
                      _hover={{ borderColor: "red.400", color: isDark ? "#f87171" : "red.600", bg: isDark ? "rgba(239, 68, 68, 0.12)" : "red.50" }}
                      onClick={(e) => { e.stopPropagation(); onDeleteLoan(loan.id); }}
                      p={0}
                      h="36px"
                      w="36px"
                      borderRadius="lg"
                      title="Delete Loan"
                    >
                      <Trash2 size={15} />
                    </Button>
                  </HStack>
                </Flex>
              </Box>
            );
          })}
        </Grid>
      )}
    </Box>
  );
}
