import type { FC, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text } from 'react-native';
import { colors } from '@ultimate-tricki/ui';
import { CAN_VIBRATE } from '../../hooks/useMoveInput';
import { usePrefsStore } from '../../stores/prefsStore';
import { Sheet } from '../ui/Sheet';
import { SwitchRow } from '../ui/SwitchRow';

interface Props {
  visible: boolean;
  title: string;
  onClose: () => void;
  /** Above the settings: what kind of match this is. */
  info?: ReactNode;
  /** Below them, apart: ways out of the match. */
  children?: ReactNode;
}

/** Quick settings of a match. */
export const MatchOptionsSheet: FC<Props> = ({ visible, title, onClose, info, children }) => {
  const { t } = useTranslation();
  const { vibrate, confirmMoves, setPref } = usePrefsStore();
  return (
    <Sheet visible={visible} title={title} onClose={onClose}>
      {info}
      {CAN_VIBRATE && (
        <SwitchRow value={vibrate} onChange={(v) => setPref('vibrate', v)} label={t('match.vibrate')}>
          <Text style={styles.name}>{t('match.vibrate')}</Text>
        </SwitchRow>
      )}
      <SwitchRow value={confirmMoves} onChange={(v) => setPref('confirmMoves', v)} label={t('match.confirmMoves')}>
        <Text style={styles.name}>{t('match.confirmMoves')}</Text>
        <Text style={styles.hint}>{t('match.confirmMovesHint')}</Text>
      </SwitchRow>
      {children}
    </Sheet>
  );
};

const styles = StyleSheet.create({
  name: { color: colors.text, fontSize: 16 },
  hint: { color: colors.text2, fontSize: 13, lineHeight: 18 },
});
