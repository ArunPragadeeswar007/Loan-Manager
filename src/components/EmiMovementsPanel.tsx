import React, { useEffect, useMemo, useState } from 'react';
import {
  saveLoanEmiMovements,
  type EmiMovement,
  type InterestRateMovement,
  type Loan
} from '../supabase';
import { getLoanSummaryMetrics } from '../utils/loanCalculations';
import {
  X,
  IndianRupee,
  CalendarRange,
  Plus,
  Trash2,
  AlertTriangle,
  Check,
  Wallet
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

interface DraftEmiMovement {
  effective_date: string;
  emi_amount: number;
}

interface EmiMovementsPanelProps {
  isOpen: boolean;
  onClose: () => void;
  loan: Loan | null;
  customerId: string;
  isDark?: boolean;
  rateMovements: InterestRateMovement[];
  emiMovements: EmiMovement[];
  onEmiMovementsSaved: (loanId: string, saved: EmiMovement[]) => void;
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

export function EmiMovementsPanel({
  isOpen,
  onClose,
  loan,
  customerId,
  isDark = false,
  rateMovements,
  emiMovements,
  onEmiMovementsSaved
}: EmiMovementsPanelProps) {
  const [draftMovements, setDraftMovements] = useState<DraftEmiMovement[]>([]);
  const [newEmi, setNewEmi] = useState('');
  const [effectiveDate, setEffectiveDate] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && loan) {
      setDraftMovements(
        [...emiMovements]
          .map((m) => ({
            effective_date: m.effective_date,
            emi_amount: Number(m.emi_amount)
          }))
          .sort((a, b) => a.effective_date.localeCompare(b.effective_date))
      );
      setNewEmi('');
      setEffectiveDate('');
      setError(null);
      setLoading(false);
    }
  }, [isOpen, loan, emiMovements]);

  const draftAsMovements: EmiMovement[] = useMemo(() => {
    if (!loan) return [];
    return draftMovements.map((m, idx) => ({
      id: `draft-emi-${idx}`,
      loan_id: loan.id,
      effective_date: m.effective_date,
      emi_amount: m.emi_amount
    }));
  }, [draftMovements, loan]);

  const baseMetrics = useMemo(() => {
    if (!loan) return null;
    return getLoanSummaryMetrics(loan, rateMovements, []);
  }, [loan, rateMovements]);

  const updatedMetrics = useMemo(() => {
    if (!loan) return null;
    return getLoanSummaryMetrics(loan, rateMovements, draftAsMovements);
  }, [loan, rateMovements, draftAsMovements]);

  const handleAddRange = () => {
    setError(null);
    if (newEmi === '' || isNaN(Number(newEmi)) || Number(newEmi) <= 0) {
      setError('Please enter a valid EMI amount greater than 0.');
      return;
    }
    if (!effectiveDate) {
      setError('Please select an effective date.');
      return;
    }

    const emiVal = Number(newEmi);
    setDraftMovements((prev) => {
      const filtered = prev.filter((m) => m.effective_date !== effectiveDate);
      return [...filtered, { effective_date: effectiveDate, emi_amount: emiVal }].sort((a, b) =>
        a.effective_date.localeCompare(b.effective_date)
      );
    });
    setNewEmi('');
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
      const saved = await saveLoanEmiMovements(loan.id, customerId, draftMovements);
      onEmiMovementsSaved(loan.id, saved);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to save EMI updates.');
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
          animation: 'slideInEmi 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards'
        }}
      >
        <style
          dangerouslySetInnerHTML={{
            __html: `
          @keyframes slideInEmi {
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
              EMI Updates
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

            {/* Current EMI Banner */}
            <Box
              bg={isDark ? 'rgba(16, 185, 129, 0.12)' : 'rgba(16, 185, 129, 0.06)'}
              border="1px solid"
              borderColor={isDark ? 'rgba(16, 185, 129, 0.3)' : 'rgba(16, 185, 129, 0.25)'}
              borderRadius="xl"
              p={4}
              mb={6}
            >
              <Flex justify="space-between" align="center">
                <Box>
                  <Text
                    fontSize="11px"
                    fontWeight="bold"
                    color={isDark ? '#34d399' : '#059669'}
                    textTransform="uppercase"
                    letterSpacing="0.04em"
                    mb={0.5}
                  >
                    Current EMI Amount
                  </Text>
                  <Text fontSize="2xl" fontWeight="extrabold" color={isDark ? 'white' : 'gray.900'}>
                    {rupeeFormatter.format(updatedMetrics?.currentEmi || 0)}/mo
                  </Text>
                  <Text fontSize="xs" color={isDark ? 'gray.400' : 'gray.500'} mt={0.5}>
                    Initial Calculated EMI: {rupeeFormatter.format(baseMetrics?.schedule[0]?.emi || 0)}/mo
                  </Text>
                </Box>
                <Flex
                  w="44px"
                  h="44px"
                  borderRadius="xl"
                  bg={isDark ? '#1a2033' : 'white'}
                  border="1px solid"
                  borderColor={isDark ? 'rgba(16, 185, 129, 0.3)' : 'rgba(16, 185, 129, 0.25)'}
                  align="center"
                  justify="center"
                >
                  <Wallet size={20} color={isDark ? '#34d399' : '#059669'} />
                </Flex>
              </Flex>
            </Box>

            {/* Add New EMI Update */}
            <Box
              border="1px solid"
              borderColor={isDark ? 'rgba(255, 255, 255, 0.1)' : 'gray.200'}
              borderRadius="xl"
              p={4}
              mb={6}
              bg={isDark ? '#1a2033' : 'gray.50'}
            >
              <Text fontSize="xs" fontWeight="bold" color={isDark ? 'gray.200' : 'gray.700'} textTransform="uppercase" mb={4}>
                Add New EMI Change
              </Text>
              <VStack align="stretch" gap={4}>
                <Box>
                  <HStack mb={1.5} color={isDark ? 'gray.300' : 'gray.600'} fontSize="xs" fontWeight="bold" gap={2}>
                    <IndianRupee size={14} color="#059669" />
                    <Text>UPDATED EMI AMOUNT (INR)</Text>
                  </HStack>
                  <Input
                    type="number"
                    step="1"
                    min={1}
                    value={newEmi}
                    onChange={(e) => setNewEmi(e.target.value)}
                    placeholder="e.g. 35000"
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
                  <Plus size={16} /> Add EMI Range
                </Button>
              </VStack>
            </Box>

            {/* EMI Ranges Timeline */}
            <Box mb={6}>
              <Text fontSize="xs" fontWeight="bold" color={isDark ? 'gray.200' : 'gray.700'} textTransform="uppercase" mb={3}>
                EMI Schedule ({draftMovements.length + 1} {draftMovements.length === 0 ? 'stage' : 'stages'})
              </Text>
              <VStack align="stretch" gap={2.5}>
                {/* Base EMI Row */}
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
                      From {formatDisplayDate(loan.installment_start_date)} (Calculated)
                    </Text>
                    <Text fontSize="sm" fontWeight="bold" color={isDark ? 'white' : 'gray.900'}>
                      {rupeeFormatter.format(baseMetrics?.schedule[0]?.emi || 0)}/mo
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
                    borderColor={isDark ? 'rgba(16, 185, 129, 0.35)' : 'rgba(16, 185, 129, 0.3)'}
                    bg={isDark ? 'rgba(16, 185, 129, 0.12)' : 'rgba(16, 185, 129, 0.05)'}
                  >
                    <Box>
                      <Text fontSize="xs" fontWeight="bold" color={isDark ? '#34d399' : '#059669'}>
                        From {formatDisplayDate(m.effective_date)}
                      </Text>
                      <Text fontSize="sm" fontWeight="bold" color={isDark ? 'white' : 'gray.900'}>
                        {rupeeFormatter.format(m.emi_amount)}/mo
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
                      title="Remove EMI update"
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
                  <Text fontSize="xs" color={isDark ? 'gray.400' : 'gray.600'}>Payoff Duration</Text>
                  <Text fontSize="sm" fontWeight="bold" color={isDark ? 'white' : 'gray.900'}>
                    {updatedMetrics.schedule.length} months (vs {loan.tenure} mo)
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
                    <Text fontSize="xs" color={isDark ? 'gray.400' : 'gray.600'}>Interest Difference</Text>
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
                  <Check size={16} /> Save EMI Updates
                </>
              )}
            </Button>
          </Flex>
        </Box>
      </Box>
    </>
  );
}
