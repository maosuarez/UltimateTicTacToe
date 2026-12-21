import { useRef, useState } from 'react';
import { supabaseService } from '../services/supabase.service';
import { errorKeyOf, type ErrorKey } from '../utils/errorMessage';

interface PasswordReset {
  sending: boolean;
  sent: boolean;
  error: ErrorKey | null;
  request: (email: string) => Promise<void>;
}

/** Password reset request. `sent` reads the same whether or not the account exists. */
export function usePasswordReset(): PasswordReset {
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<ErrorKey | null>(null);
  // A ref, not state: a second tap can arrive before the re-render that disables the button.
  const running = useRef(false);

  const request = async (email: string): Promise<void> => {
    if (running.current) return;
    running.current = true;
    setSending(true);
    setSent(false);
    setError(null);
    try {
      await supabaseService.auth.resetPasswordForEmail(email.trim());
      setSent(true);
    } catch (err) {
      console.warn('[reset] failed:', err);
      setError(errorKeyOf(err));
    } finally {
      running.current = false;
      setSending(false);
    }
  };

  return { sending, sent, error, request };
}
