import { useState, type FC } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { CAN_VIBRATE } from '../../hooks/useMoveInput';
import { usePrefsStore } from '../../stores/prefsStore';
import { ListGroup, ListRow, ListSwitch } from '../ui/ListGroup';
import { MarkColorsSheet } from './MarkColorsSheet';

/** How matches are played on this phone. */
export const MatchSettings: FC = () => {
  const { t } = useTranslation();
  const prefs = usePrefsStore();
  const [picking, setPicking] = useState(false);
  return (
    <>
      <ListGroup title={t('settings.match')}>
        {CAN_VIBRATE ? <ListSwitch icon="vibrate" label={t('match.vibrate')} on={prefs.vibrate} onChange={(v) => prefs.setPref('vibrate', v)} /> : null}
        <ListSwitch icon="tap" label={t('match.confirmMoves')} on={prefs.confirmMoves} onChange={(v) => prefs.setPref('confirmMoves', v)} />
        <ListSwitch icon="flag" label={t('settings.confirmResign')} on={prefs.confirmResign} onChange={(v) => prefs.setPref('confirmResign', v)} />
        <ListSwitch icon="last-move" label={t('settings.lastMove')} on={prefs.highlightLastMove} onChange={(v) => prefs.setPref('highlightLastMove', v)} />
        <ListRow
          icon="palette"
          label={t('settings.colors.title')}
          onPress={() => setPicking(true)}
          opens
          value={<View style={styles.dots}>{[prefs.colorX, prefs.colorO].map((c) => <View key={c} style={[styles.dot, { backgroundColor: c }]} />)}</View>}
        />
      </ListGroup>
      <MarkColorsSheet visible={picking} onClose={() => setPicking(false)} />
    </>
  );
};

const styles = StyleSheet.create({
  dots: { flexDirection: 'row', gap: 6 },
  dot: { width: 22, height: 22, borderRadius: 11 },
});
