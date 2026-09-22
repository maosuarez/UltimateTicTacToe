import type { FC } from 'react';
import { FastForwardViewer } from '@/components/game/FastForwardViewer';
import { useFastForward } from '@/hooks/useFastForward';

/** Connects the presentational viewer to the followed match and the frame buffer. */
export const FastForwardPanel: FC<{ blueColor: string; redColor: string }> = ({ blueColor, redColor }) => {
  const { matchId, modelXName, modelOName, readFrame } = useFastForward();
  return (
    <FastForwardViewer
      matchId={matchId}
      modelXName={modelXName}
      modelOName={modelOName}
      readFrame={readFrame}
      blueColor={blueColor}
      redColor={redColor}
    />
  );
};
