import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { View, Text, ActivityIndicator, StyleSheet } from 'react-native';
import { colors, radii } from '@ultimate-tricki/ui';
import { supabaseService } from '../../services/supabase.service';
import { useAsyncData } from '../../hooks/useAsyncData';
import { LoadFailed } from '../ui/LoadFailed';
import { matchResultText, resultLabelText, sideOf } from '../../utils/matchResultText';
import { displayPlayerName } from '../../utils/playerName';

export const CloudMatchList: FC<{ userId: string }> = ({ userId }) => {
  const { t } = useTranslation();
  const { data, loading, error, retry } = useAsyncData(() => supabaseService.matches.getUserMatches(userId, { limit: 20 }), true, [userId]);

  return (
    <View style={styles.list}>
      <Text style={styles.h2}>{t('account.matchHistory')}</Text>
      {error ? <LoadFailed compact message={t(error)} onRetry={retry} retrying={loading} /> : null}
      {data === null && loading ? <ActivityIndicator color={colors.blue} accessibilityLabel={t('account.loadingMatches')} /> : null}
      {data?.length === 0 && !error ? <Text style={styles.caption}>{t('account.noMatches')}</Text> : null}
      {(data ?? []).map((m) => (
        <View key={m.id} style={styles.row}>
          <Text style={styles.body}>
            {t('account.matchLine', {
              x: displayPlayerName(m.playerXName, t),
              o: displayPlayerName(m.playerOName, t),
              result: resultLabelText(matchResultText({ result: m.result, mode: m.mode, side: sideOf(userId, m.playerXId, m.playerOId), nameX: m.playerXName, nameO: m.playerOName }).label, t),
              mode: t(`matchMode.${m.mode}`, { defaultValue: m.mode }),
              count: m.totalMoves,
            })}
          </Text>
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  list: { width: '100%', maxWidth: 480, gap: 8 },
  h2: { color: colors.text, fontSize: 18, fontWeight: '600' },
  body: { color: colors.text, fontSize: 14, textAlign: 'center' },
  caption: { color: colors.text3, fontSize: 12, textAlign: 'center' },
  row: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radii.sm, padding: 10 },
});
