import { StyleSheet } from 'react-native';
import { colors } from '@ultimate-tricki/ui';

/** What the sign-in, sign-up, guest and reset forms share. */
export const authStyles = StyleSheet.create({
  form: { gap: 10 },
  error: { color: colors.redHi, fontSize: 14 },
  note: { color: colors.text2, fontSize: 15, lineHeight: 22 },
  link: { alignSelf: 'flex-end', marginVertical: -4 },
});
