import React, { useEffect, useMemo, useState } from 'react';
import {
  saveLoanInterestMovements,
  type InterestRateMovement,
  type Loan
} from '../supabase';
import {
  getCurrentInterestRate,
  getLoanSummaryMetrics
} from '../utils/loanCalculations';
import {
  X,
  TrendingUp,
  Percent,
  CalendarRange,
  Plus,
  Trash2,
  AlertTriangle,
  Check
} from 'lucide-react';
import { parseDate } from '@internationalized/date';
import {
  Box,
  Flex,
  Heading,
  Text,
  Button,
  Input,
  VStack,
  HStack,
  DatePicker,
  Portal
} from '@chakra-ui/react';

interface DraftMovement {
  effective_date: string;
  interest_rate: number;
}

interface InterestRateMovementsPanelProps {
  isOpen: boolean;
  onClose: () => void;
  loan: Loan | null;
  customerId: string;
  isDark?: boolean;
  movements: InterestRateMovement[];
  onMovementsSaved: (loanId: string, saved: InterestRateMovement[]) => void;
}

const rupeeFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0
});

function formatDisplayDate(dateStr: string): string {
  if (!dateStr) return '';
  const d = new Date(`${dateStr}T00:00:00`);
  if (isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
}

export function InterestRateMovementsPanel({
  isOpen,
  onClose,
  loan,
  customerId,
  isDark = false,
  movements,
  onMovementsSaved
}: InterestRateMovementsPanelProps) {
  const [draftMovements, setDraftMovements] = useState<DraftMovement[]>([]);
  const [newRate, setNewRate] = useState('');
  const [effectiveDate, setEffectiveDate] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && loan) {
      setDraftMovements(
        [...movements]
          .map((m) => ({
            effective_date: m.effective_date,
            interest_rate: Number(m.interest_rate)
          }))
          .sort((a, b) => a.effective_date.localeCompare(b.effective_date))
      );
      setNewRate('');
      setEffectiveDate('');
      setError(null);
      setLoading(false);
    }
  }, [isOpen, loan, movements]);

  const draftAsMovements: InterestRateMovement[] = useMemo(() => {
    if (!loan) return [];
    return draftMovements.map((m, idx) => ({
      id: `draft-${idx}`,
      loan_id: loan.id,
      effective_date: m.effective_date,
      interest_rate: m.interest_rate
    }));
  }, [draftMovements, loan]);

  const currentRate = useMemo(() => {
    if (!loan) return 0;
    return getCurrentInterestRate(loan, draftAsMovements);
  }, [loan, draftAsMovements]);

  const baseMetrics = useMemo(() => {
    if (!loan) return null;
    return getLoanSummaryMetrics(loan, []);
  }, [loan]);

  const updatedMetrics = useMemo(() => {
    if (!loan) return null;
    return getLoanSummaryMetrics(loan, draftAsMovements);
  }, [loan, draftAsMovements]);

  const handleAddRange = () => {
    setError(null);
    if (newRate === '' || isNaN(Number(newRate)) || Number(newRate) < 0) {
      setError('Please enter a valid interest rate (0% or higher).');
      return;
    }
    if (!effectiveDate) {
      setError('Please select an effective date.');
      return;
    }

    const rateVal = Number(newRate);
    setDraftMovements((prev) => {
      const filtered = prev.filter((m) => m.effective_date !== effectiveDate);
      return [...filtered, { effective_date: effectiveDate, interest_rate: rateVal }].sort(
        (a, b) => a.effective_date.localeCompare(b.effective_date)
      );
    });
    setNewRate('');
    setEffectiveDate('');
  };

  const handleRemoveRange = (dateToRemove: string) => {
    setDraftMovements((prev) => prev.filter((m) => m.effective_date !== dateToRemove));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loan) return;

    try {
      setLoading(true);
      setError(null);
      const saved = await saveLoanInterestMovements(loan.id, customerId, draftMovements);
      onMovementsSaved(loan.id, saved);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to save interest rate movements.');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen || !loan) return null;

  const interestDiff =
    updatedMetrics && baseMetrics
      ? updatedMetrics.totalInterestFull - baseMetrics.totalInterestFull
      : 0;

  return (
    <>
      {/* Backdrop */}
      <Box
        className="animate-backdrop"
        position="fixed"
        top={0}
        left={0}
        right={0}
        bottom={0}
        bg="blackAlpha.600"
        backdropFilter="blur(4px)"
        zIndex={999}
        onClick={onClose}
      />

      {/* Slide-out RHS Pane */}
      <Box
        position="fixed"
        top={0}
        right={0}
        bottom={0}
        maxH="100dvh"
        width={{ base: '100%', md: '460px' }}
        bg={isDark ? '#131826' : 'white'}
        color={isDark ? 'gray.100' : 'gray.800'}
        boxShadow="2xl"
        zIndex={1000}
        display="flex"
        flexDirection="column"
        style={{
          animation: 'slideInMovements 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards'
        }}
      >
        <style
          dangerouslySetInnerHTML={{
            __html: `
          @keyframes slideInMovements {
            from { transform: translateX(100%); }
            to { transform: translateX(0); }
          }
        `
          }}
        />

        {/* Header */}
        <Flex
          justify="space-between"
          align="center"
          p={{ base: 4, sm: 6 }}
          borderBottom="1px solid"
          borderColor={isDark ? 'rgba(255, 255, 255, 0.1)' : 'gray.200'}
        >
          <Box>
            <Heading size="md" fontWeight="extrabold" color={isDark ? 'white' : 'gray.950'} fontSize="xl" mb={1}>
              Interest Rate Movements
            </Heading>
            <Text fontSize="xs" color={isDark ? 'gray.400' : 'gray.500'}>
              {loan.loan_type} Loan • {loan.loan_number}
            </Text>
          </Box>
          <Button
            onClick={onClose}
            variant="ghost"
            borderRadius="full"
            p={0}
            minW="36px"
            h="36px"
            color={isDark ? 'gray.400' : 'gray.500'}
            _hover={{ bg: isDark ? 'whiteAlpha.100' : 'gray.100', color: isDark ? 'white' : 'gray.900' }}
          >
            <X size={18} />
          </Button>
        </Flex>

        {/* Body & Footer Form */}
        <Box
          as="form"
          onSubmit={handleSave}
          display="flex"
          flexDirection="column"
          flex={1}
          overflow="hidden"
          minHeight={0}
        >
          <Box flex={1} minH={0} overflowY="auto" p={{ base: 4, sm: 6 }}>
            {error && (
              <Flex
                align="center"
                gap={3}
                bg="red.50"
                border="1px solid"
                borderColor="red.200"
                color="red.800"
                p={4}
                borderRadius="xl"
                mb={5}
              >
                <AlertTriangle size={18} style={{ flexShrink: 0 }} />
                <Text fontSize="sm">{error}</Text>
              </Flex>
            )}

            {/* Current Interest Rate Banner */}
            <Box
              bg={isDark ? 'rgba(99, 102, 241, 0.12)' : 'rgba(99, 102, 241, 0.06)'}
              border="1px solid"
              borderColor={isDark ? 'rgba(99, 102, 241, 0.3)' : 'rgba(99, 102, 241, 0.2)'}
              borderRadius="xl"
              p={4}
              mb={6}
            >
              <Flex justify="space-between" align="center">
                <Box>
                  <Text
                    fontSize="11px"
                    fontWeight="bold"
                    color={isDark ? '#818cf8' : '#4f46e5'}
                    textTransform="uppercase"
                    letterSpacing="0.04em"
                    mb={0.5}
                  >
                    Current Interest Rate
                  </Text>
                  <Text fontSize="2xl" fontWeight="extrabold" color={isDark ? 'white' : 'gray.900'}>
                    {currentRate}% p.a.
                  </Text>
                  <Text fontSize="xs" color={isDark ? 'gray.400' : 'gray.500'} mt={0.5}>
                    Initial Rate: {loan.roi}% p.a. ({loan.interest_type})
                  </Text>
                </Box>
                <Flex
                  w="44px"
                  h="44px"
                  borderRadius="xl"
                  bg={isDark ? '#1a2033' : 'white'}
                  border="1px solid"
                  borderColor={isDark ? 'rgba(99, 102, 241, 0.3)' : 'rgba(99, 102, 241, 0.2)'}
                  align="center"
                  justify="center"
                >
                  <TrendingUp size={20} color={isDark ? '#818cf8' : '#4f46e5'} />
                </Flex>
              </Flex>
            </Box>

            {/* Add New Rate Movement */}
            <Box
              border="1px solid"
              borderColor={isDark ? 'rgba(255, 255, 255, 0.1)' : 'gray.200'}
              borderRadius="xl"
              p={4}
              mb={6}
              bg={isDark ? '#1a2033' : 'gray.50'}
            >
              <Text fontSize="xs" fontWeight="bold" color={isDark ? 'gray.200' : 'gray.700'} textTransform="uppercase" mb={4}>
                Add New Rate Change
              </Text>
              <VStack align="stretch" gap={4}>
                <Box>
                  <HStack mb={1.5} color={isDark ? 'gray.300' : 'gray.600'} fontSize="xs" fontWeight="bold" gap={2}>
                    <Percent size={14} color="#0d9488" />
                    <Text>NEW INTEREST RATE (% P.A.)</Text>
                  </HStack>
                  <Input
                    type="number"
                    step="0.01"
                    min={0}
                    value={newRate}
                    onChange={(e) => setNewRate(e.target.value)}
                    placeholder="e.g. 5.5 or 7.5"
                    bg={isDark ? '#131826' : 'white'}
                    borderColor={isDark ? 'rgba(255, 255, 255, 0.14)' : 'gray.200'}
                    color={isDark ? 'gray.100' : 'gray.800'}
                    h="44px"
                    px={4}
                    _focus={{ borderColor: '#6366f1', bg: isDark ? '#131826' : 'white' }}
                  />
                </Box>

                <Box position="relative">
                  <HStack mb={1.5} color={isDark ? 'gray.300' : 'gray.600'} fontSize="xs" fontWeight="bold" gap={2}>
                    <CalendarRange size={14} color="#2563eb" />
                    <Text>EFFECTIVE DATE</Text>
                  </HStack>
                  <DatePicker.Root
                    value={effectiveDate ? [parseDate(effectiveDate)] : []}
                    onValueChange={(details) => {
                      if (details.value && details.value.length > 0) {
                        setEffectiveDate(details.value[0].toString());
                      } else {
                        setEffectiveDate('');
                      }
                    }}
                  >
                    <DatePicker.Control position="relative" display="flex" w="100%">
                      <DatePicker.Input
                        placeholder="Select Effective Date"
                        bg={isDark ? '#131826' : 'white'}
                        borderColor={isDark ? 'rgba(255, 255, 255, 0.14)' : 'gray.200'}
                        color={isDark ? 'gray.100' : 'gray.800'}
                        h="44px"
                        w="100%"
                        fontSize="sm"
                        px={4}
                        borderRadius="md"
                        _focus={{ borderColor: '#6366f1', bg: isDark ? '#131826' : 'white' }}
                      />
                      <DatePicker.Trigger
                        style={{
                          position: 'absolute',
                          right: '0.75rem',
                          top: '50%',
                          transform: 'translateY(-50%)',
                          background: 'none',
                          border: 'none',
                          cursor: 'pointer',
                          color: isDark ? '#94a3b8' : '#6B7280',
                          zIndex: 2
                        }}
                      >
                        <CalendarRange size={16} />
                      </DatePicker.Trigger>
                    </DatePicker.Control>
                    <Portal>
                      <DatePicker.Positioner zIndex={1100}>
                        <DatePicker.Content
                          bg={isDark ? '#131826' : 'white'}
                          color={isDark ? 'gray.100' : 'gray.800'}
                          border="1px solid"
                          borderColor={isDark ? 'rgba(255, 255, 255, 0.14)' : 'gray.200'}
                          borderRadius="md"
                          boxShadow="lg"
                          p={4}
                        >
                          <DatePicker.View view="day">
                            <DatePicker.Header />
                            <DatePicker.DayTable />
                          </DatePicker.View>
                          <DatePicker.View view="month">
                            <DatePicker.Header />
                            <DatePicker.MonthTable />
                          </DatePicker.View>
                          <DatePicker.View view="year">
                            <DatePicker.Header />
                            <DatePicker.YearTable />
                          </DatePicker.View>
                        </DatePicker.Content>
                      </DatePicker.Positioner>
                    </Portal>
                  </DatePicker.Root>
                </Box>

                <Button
                  type="button"
                  onClick={handleAddRange}
                  bg="#4f46e5"
                  color="white"
                  _hover={{ bg: '#4338ca' }}
                  h="40px"
                  fontSize="sm"
                  fontWeight="semibold"
                  gap={2}
                >
                  <Plus size={16} /> Add Rate Range
                </Button>
              </VStack>
            </Box>

            {/* Rate Ranges Timeline */}
            <Box mb={6}>
              <Text fontSize="xs" fontWeight="bold" color={isDark ? 'gray.200' : 'gray.700'} textTransform="uppercase" mb={3}>
                Rate Schedule ({draftMovements.length + 1} {draftMovements.length === 0 ? 'stage' : 'stages'})
              </Text>
              <VStack align="stretch" gap={2.5}>
                {/* Base Rate Row */}
                <Flex
                  justify="space-between"
                  align="center"
                  p={3}
                  borderRadius="lg"
                  border="1px solid"
                  borderColor={isDark ? 'rgba(255, 255, 255, 0.1)' : 'gray.200'}
                  bg={isDark ? '#1a2033' : 'white'}
                >
                  <Box>
                    <Text fontSize="xs" fontWeight="bold" color={isDark ? 'gray.400' : 'gray.500'}>
                      From {formatDisplayDate(loan.installment_start_date)} (Initial)
                    </Text>
                    <Text fontSize="sm" fontWeight="bold" color={isDark ? 'white' : 'gray.900'}>
                      {loan.roi}% p.a.
                    </Text>
                  </Box>
                  <Box
                    px={2.5}
                    py={0.5}
                    borderRadius="full"
                    bg={isDark ? 'whiteAlpha.100' : 'gray.100'}
                    color={isDark ? 'gray.300' : 'gray.600'}
                    fontSize="10px"
                    fontWeight="bold"
                  >
                    BASE
                  </Box>
                </Flex>

                {draftMovements.map((m) => (
                  <Flex
                    key={m.effective_date}
                    justify="space-between"
                    align="center"
                    p={3}
                    borderRadius="lg"
                    border="1px solid"
                    borderColor={isDark ? 'rgba(99, 102, 241, 0.35)' : 'rgba(99, 102, 241, 0.25)'}
                    bg={isDark ? 'rgba(99, 102, 241, 0.12)' : 'rgba(99, 102, 241, 0.04)'}
                  >
                    <Box>
                      <Text fontSize="xs" fontWeight="bold" color={isDark ? '#818cf8' : '#4f46e5'}>
                        From {formatDisplayDate(m.effective_date)}
                      </Text>
                      <Text fontSize="sm" fontWeight="bold" color={isDark ? 'white' : 'gray.900'}>
                        {m.interest_rate}% p.a.
                      </Text>
                    </Box>
                    <Button
                      type="button"
                      size="xs"
                      variant="ghost"
                      color={isDark ? 'gray.400' : 'gray.500'}
                      _hover={{ bg: isDark ? 'rgba(239, 68, 68, 0.15)' : 'red.50', color: isDark ? '#f87171' : 'red.600' }}
                      onClick={() => handleRemoveRange(m.effective_date)}
                      p={1.5}
                      h="28px"
                      w="28px"
                      borderRadius="md"
                      title="Remove rate change"
                    >
                      <Trash2 size={14} />
                    </Button>
                  </Flex>
                ))}
              </VStack>
            </Box>

            {/* Recalculated Impact Preview */}
            {updatedMetrics && baseMetrics && (
              <Box
                border="1px solid"
                borderColor={isDark ? 'rgba(255, 255, 255, 0.1)' : 'gray.200'}
                borderRadius="xl"
                p={4}
                bg={isDark ? '#1a2033' : 'gray.50'}
              >
                <Text fontSize="xs" fontWeight="bold" color={isDark ? 'gray.200' : 'gray.700'} textTransform="uppercase" mb={3}>
                  Recalculated Impact
                </Text>
                <Flex justify="space-between" mb={2}>
                  <Text fontSize="xs" color={isDark ? 'gray.400' : 'gray.600'}>Current EMI</Text>
                  <Text fontSize="sm" fontWeight="bold" color={isDark ? 'white' : 'gray.900'}>
                    {rupeeFormatter.format(updatedMetrics.currentEmi)}
                  </Text>
                </Flex>
                <Flex justify="space-between" mb={2}>
                  <Text fontSize="xs" color={isDark ? 'gray.400' : 'gray.600'}>Total Projected Interest</Text>
                  <Text fontSize="sm" fontWeight="bold" color={isDark ? 'white' : 'gray.900'}>
                    {rupeeFormatter.format(updatedMetrics.totalInterestFull)}
                  </Text>
                </Flex>
                {draftMovements.length > 0 && (
                  <Flex justify="space-between">
                    <Text fontSize="xs" color={isDark ? 'gray.400' : 'gray.600'}>Difference vs Initial Rate</Text>
                    <Text
                      fontSize="xs"
                      fontWeight="bold"
                      color={interestDiff > 0 ? (isDark ? '#f87171' : 'red.600') : (isDark ? '#34d399' : 'green.600')}
                    >
                      {interestDiff > 0 ? '+' : ''}
                      {rupeeFormatter.format(interestDiff)}
                    </Text>
                  </Flex>
                )}
              </Box>
            )}
          </Box>

          {/* Fixed Footer */}
          <Flex
            gap={3}
            p={{ base: 4, sm: 6 }}
            borderTop="1px solid"
            borderColor={isDark ? 'rgba(255, 255, 255, 0.1)' : 'gray.200'}
            bg={isDark ? '#131826' : 'white'}
            direction="row"
            flexShrink={0}
          >
            <Button
              type="button"
              variant="outline"
              borderColor={isDark ? 'rgba(255, 255, 255, 0.18)' : 'gray.200'}
              color={isDark ? 'gray.200' : 'gray.700'}
              _hover={{ bg: isDark ? '#1a2033' : 'gray.50' }}
              onClick={onClose}
              flex={1}
              h="44px"
              fontSize="sm"
              fontWeight="medium"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={loading}
              bg="#4f46e5"
              bgGradient="to-r"
              gradientFrom="#4f46e5"
              gradientTo="#9333ea"
              color="white"
              _hover={{
                bg: '#4338ca',
                bgGradient: 'to-r',
                gradientFrom: '#4338ca',
                gradientTo: '#7e22ce'
              }}
              flex={1}
              h="44px"
              fontSize="sm"
              fontWeight="bold"
              gap={2}
            >
              {loading ? 'Saving...' : (
                <>
                  <Check size={16} /> Save Movements
                </>
              )}
            </Button>
          </Flex>
        </Box>
      </Box>
    </>
  );
}
