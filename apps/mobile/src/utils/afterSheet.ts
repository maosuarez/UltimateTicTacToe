import { Platform } from 'react-native';

/** Opens the next dialog once a sheet is gone: iOS does not show one modal while it closes another. */
export function afterSheet(open: () => void): void {
  if (Platform.OS === 'ios') setTimeout(open, 400);
  else open();
}
