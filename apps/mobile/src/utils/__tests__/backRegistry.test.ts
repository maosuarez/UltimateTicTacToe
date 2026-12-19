import { registerBackInterceptor, runBackInterceptors } from '../backRegistry';

describe('backRegistry', () => {
  it('returns false with no interceptors', () => {
    expect(runBackInterceptors()).toBe(false);
  });

  it('runs the most recent first and stops at the first that handles it', () => {
    const order: string[] = [];
    const off1 = registerBackInterceptor(() => { order.push('screen'); return true; });
    const off2 = registerBackInterceptor(() => { order.push('dialog'); return true; });
    expect(runBackInterceptors()).toBe(true);
    expect(order).toEqual(['dialog']);
    off2();
    expect(runBackInterceptors()).toBe(true);
    expect(order).toEqual(['dialog', 'screen']);
    off1();
    expect(runBackInterceptors()).toBe(false);
  });

  it('falls through when an interceptor declines', () => {
    const off1 = registerBackInterceptor(() => true);
    const off2 = registerBackInterceptor(() => false);
    expect(runBackInterceptors()).toBe(true);
    off1(); off2();
  });
});
