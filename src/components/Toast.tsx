import { Box, Flex, Text, Button } from '@chakra-ui/react';
import { CheckCircle2, AlertTriangle, X } from 'lucide-react';

export interface ToastMessage {
  id: number;
  title: string;
  description?: string;
  type: 'success' | 'error';
}

interface ToastContainerProps {
  toasts: ToastMessage[];
  isDark?: boolean;
  onDismiss: (id: number) => void;
}

export function ToastContainer({ toasts, isDark = false, onDismiss }: ToastContainerProps) {
  if (toasts.length === 0) return null;

  return (
    <Flex
      position="fixed"
      top="80px"
      right={{ base: 4, sm: 6 }}
      zIndex={2000}
      direction="column"
      gap={3}
      maxW="360px"
      w="calc(100% - 2rem)"
      pointerEvents="none"
    >
      {toasts.map((toast) => {
        const isSuccess = toast.type === 'success';
        return (
          <Flex
            key={toast.id}
            className="animate-toast"
            pointerEvents="auto"
            align="flex-start"
            gap={3}
            p={4}
            borderRadius="xl"
            bg={isDark ? '#1a2033' : 'white'}
            border="1px solid"
            borderColor={
              isSuccess
                ? isDark
                  ? 'rgba(16, 185, 129, 0.35)'
                  : 'rgba(16, 185, 129, 0.3)'
                : isDark
                  ? 'rgba(239, 68, 68, 0.35)'
                  : 'rgba(239, 68, 68, 0.3)'
            }
            boxShadow="0 16px 35px -8px rgba(0, 0, 0, 0.25)"
          >
            <Box mt={0.5} flexShrink={0}>
              {isSuccess ? (
                <CheckCircle2 size={18} color={isDark ? '#34d399' : '#059669'} />
              ) : (
                <AlertTriangle size={18} color={isDark ? '#f87171' : '#dc2626'} />
              )}
            </Box>
            <Box flex={1}>
              <Text fontSize="sm" fontWeight="bold" color={isDark ? 'white' : 'gray.900'}>
                {toast.title}
              </Text>
              {toast.description && (
                <Text fontSize="xs" color={isDark ? 'gray.400' : 'gray.500'} mt={0.5}>
                  {toast.description}
                </Text>
              )}
            </Box>
            <Button
              size="xs"
              variant="ghost"
              p={0}
              minW="24px"
              h="24px"
              borderRadius="full"
              color="gray.400"
              _hover={{ bg: isDark ? 'whiteAlpha.100' : 'gray.100', color: isDark ? 'white' : 'gray.700' }}
              onClick={() => onDismiss(toast.id)}
            >
              <X size={14} />
            </Button>
          </Flex>
        );
      })}
    </Flex>
  );
}
