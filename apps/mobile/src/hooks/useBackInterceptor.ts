import { useEffect, useRef } from 'react';
import { registerBackInterceptor, type BackInterceptor } from '../utils/backRegistry';

// Registers for the screen's lifetime; the ref keeps the latest closure.
export function useBackInterceptor(handler: BackInterceptor): void {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => registerBackInterceptor(() => ref.current()), []);
}
