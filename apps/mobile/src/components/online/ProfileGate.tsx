import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { View, Text, Pressable } from 'react-native';
import { colors } from '@ultimate-tricki/ui';
import { BackLink } from '../ui/BackLink';
import { onlineStyles as s } from './styles';

interface Props {
  failed: boolean;
  onRetry: () => void;
  onBack: () => void;
}

/** Shown instead of the online menu until the username is known: creating or joining needs it. */
export const ProfileGate: FC<Props> = ({ failed, onRetry, onBack }) => {
  const { t } = useTranslation();
  return (
  <View style={s.page}>
    <Text style={s.h1}>{t('online.title')}</Text>
    <View style={s.card}>
      <Text style={[s.body, failed && { color: colors.redHi }]} accessibilityRole={failed ? 'alert' : undefined}>
        {failed ? t('online.profileFailed') : t('online.profileLoading')}
      </Text>
      {failed && (
        <Pressable style={s.btn} onPress={onRetry} accessibilityRole="button">
          <Text style={s.btnText}>{t('common.retry')}</Text>
        </Pressable>
      )}
    </View>
    <BackLink label={t('common.home')} onPress={onBack} />
  </View>
  );
};
