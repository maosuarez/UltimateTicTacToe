import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { View, Text, StyleSheet } from 'react-native';
import { colors } from '@ultimate-tricki/ui';
import type { ConnectionFailure } from '../../types/network.types';
import { Button } from '../ui/Button';
import { FormScreen } from '../ui/FormScreen';
import { ScreenHeader } from '../ui/ScreenHeader';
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
    <FormScreen
      contentStyle={[s.content, { justifyContent: 'center' }]}
      header={<ScreenHeader title={t('online.title')} onBack={onLeave} backLabel={t('lobby.leave')} />}
      footer={
        <>
          <Button label={t('common.retry')} onPress={onRetry} />
          <Button kind="secondary" label={noHost ? t('lobby.failed.backToJoin') : t('lobby.leave')} onPress={onLeave} />
        </>
      }
    >
      <View style={s.card}>
        <Text style={s.h2} accessibilityRole="header">{noHost ? t('lobby.failed.noHostTitle') : t('lobby.failed.title')}</Text>
        <Text style={styles.reason} accessibilityRole="alert">{t(`lobby.failed.${reason}`)}</Text>
        <Text style={s.label}>{t('lobby.roomCode')}</Text>
        <Text style={styles.code} accessibilityLabel={`${t('lobby.roomCode')} ${roomCode}`}>{roomCode}</Text>
      </View>
    </FormScreen>
  );
};

const styles = StyleSheet.create({
  reason: { color: colors.redHi, fontSize: 15, lineHeight: 22 },
  code: { color: colors.text, fontSize: 28, fontWeight: '800', letterSpacing: 2 },
});
