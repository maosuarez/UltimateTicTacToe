import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { colors } from '@ultimate-tricki/ui';
import type { ConnectionFailure } from '../../types/network.types';
import { FormScreen } from '../ui/FormScreen';
import { onlineStyles as s } from './styles';

interface Props {
  reason: ConnectionFailure;
  roomCode: string;
  onRetry: () => void;
  onLeave: () => void;
}

/** The room cannot be used: says why, keeps the code, and offers Retry and a way back. */
export const LobbyFailed: FC<Props> = ({ reason, roomCode, onRetry, onLeave }) => {
  const { t } = useTranslation();
  const noHost = reason === 'no_host';
  return (
    <FormScreen contentStyle={styles.content}>
      <View style={s.card}>
        <Text style={s.h2} accessibilityRole="header">{noHost ? t('lobby.failed.noHostTitle') : t('lobby.failed.title')}</Text>
        <Text style={styles.reason} accessibilityRole="alert">{t(`lobby.failed.${reason}`)}</Text>
        <Text style={s.label}>{t('lobby.roomCode')}</Text>
        <Text style={styles.code} accessibilityLabel={`${t('lobby.roomCode')} ${roomCode}`}>{roomCode}</Text>
      </View>
      <Pressable style={s.btn} onPress={onRetry} accessibilityRole="button">
        <Text style={s.btnText}>{t('common.retry')}</Text>
      </Pressable>
      <Pressable style={s.btnSecondary} onPress={onLeave} accessibilityRole="button">
        <Text style={s.btnSecondaryText}>{noHost ? t('lobby.failed.backToJoin') : t('lobby.leave')}</Text>
      </Pressable>
    </FormScreen>
  );
};

const styles = StyleSheet.create({
  content: { padding: 16, gap: 14 },
  reason: { color: colors.redHi, fontSize: 14 },
  code: { color: colors.text, fontSize: 28, fontWeight: '800', letterSpacing: 2 },
});
