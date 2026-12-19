import { StyleSheet } from 'react-native';
import { colors, radii } from '@ultimate-tricki/ui';
import { touchBox, touchField, touchLink } from '../../theme/touch';

/** Fields and buttons shared by the sign-in, sign-up, guest and reset forms. */
export const authStyles = StyleSheet.create({
  label: { color: colors.text3, fontSize: 11, textTransform: 'uppercase', marginBottom: 4, marginTop: 8 },
  input: { backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.border, borderRadius: radii.md, color: colors.text, padding: 10, ...touchField },
  caption: { color: colors.text3, fontSize: 12, marginBottom: 12 },
  error: { color: colors.redHi, fontSize: 12, marginTop: 8 },
  note: { color: colors.text2, fontSize: 13, marginTop: 8 },
  btn: { ...touchBox, backgroundColor: colors.blueFill, borderRadius: radii.md, paddingVertical: 12, alignItems: 'center', marginTop: 16 },
  btnOff: { opacity: 0.6 },
  btnText: { color: '#fff', fontWeight: '600' },
  link: { ...touchLink, alignSelf: 'flex-end', marginTop: 4 },
  linkText: { color: colors.blueHi, fontSize: 13 },
});
