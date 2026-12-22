import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { View, Text } from 'react-native';
import { colors } from '@ultimate-tricki/ui';
import type { Player } from '@ultimate-tricki/types';
import type { LocalSave } from '../../hooks/useLocalMatchSave';
import { useAnnounce } from '../../hooks/useAnnounce';
import { winnerText } from '../../utils/matchSummary';
import { Mark } from '../game/Mark';
import { Button } from '../ui/Button';
import { FormScreen } from '../ui/FormScreen';
import { MatchStats, type MatchStatsData } from '../result/MatchStats';
import { SaveActions } from './SaveActions';
import { onlineStyles as s } from '../online/styles';

interface Props {
  winner: Player | 'draw';
  playerX: string;
  playerO: string;
  /** Against a bot the title says Victory or Defeat: only X is a person. */
  vsBot?: boolean;
  stats: MatchStatsData;
  save: LocalSave;
  onRematch: () => void;
  onHome: () => void;
  onViewBoard: () => void;
  onSignIn: (() => void) | null;
}

/** Summary of a finished local game: winner, figures, Save, Rematch and Home. */
export const LocalResultView: FC<Props> = ({ winner, playerX, playerO, vsBot = false, stats, save, onRematch, onHome, onViewBoard, onSignIn }) => {
  const { t } = useTranslation();
  const title = vsBot && winner !== 'draw' ? t(winner === 'X' ? 'result.victory' : 'result.defeat') : winnerText(winner, playerX, playerO, t);
  useAnnounce(t('result.gameOver', { title }));
  return (
    <FormScreen
      contentStyle={[s.content, s.center]}
      footer={
        <>
          <Button label={t('local.rematch')} onPress={onRematch} />
          <View style={s.row}>
            <Button kind="secondary" style={s.half} label={t('common.home')} onPress={onHome} />
            <Button kind="secondary" style={s.half} label={t('local.viewBoard')} onPress={onViewBoard} />
          </View>
        </>
      }
    >
      <View testID="local-result" style={{ alignSelf: 'stretch', alignItems: 'center', gap: 16 }}>
        {winner !== 'draw' && <Mark player={winner} size={72} />}
        <Text
          style={{ color: winner === 'draw' ? colors.text : winner === 'X' ? colors.blueHi : colors.redHi, fontSize: 28, fontWeight: '800', textAlign: 'center' }}
          accessibilityRole="header"
          accessibilityLiveRegion="polite"
        >
          {title}
        </Text>
        <MatchStats {...stats} />
        <SaveActions save={save} onSignIn={onSignIn} />
      </View>
    </FormScreen>
  );
};
