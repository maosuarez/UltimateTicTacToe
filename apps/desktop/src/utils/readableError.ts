import i18n from '@/services/i18n';
import { errorKeyOf } from './errorMessage';

/** For error text built outside React: readable message in the current language, detail kept in the console. */
export function readableError(err: unknown): string {
  console.error('[error]', err);
  return i18n.t(errorKeyOf(err));
}
