import { useState, type FC } from 'react';
import { StyleSheet, View } from 'react-native';
import { DemoBoard } from './DemoBoard';

/** Under this the board is too small to read, so it is not drawn. */
const MIN_DEMO = 96;
/** Air above and below the board where the height allows it. */
const AIR = 24;

interface Props {
  minHeight?: number;
  /** Widest the board grows. */
  max?: number;
  /** One position of the game, not moving. */
  still?: boolean;
}

/** Takes the height the rest of the screen leaves and shows the board of a demo game in it. */
export const DemoArea: FC<Props> = ({ minHeight = 0, max = 300, still = false }) => {
  const [size, setSize] = useState(0);
  return (
    <View
      testID="board-area"
      // A still board only takes its own height; what is left over goes to the choices under it.
      style={[styles.area, { minHeight }, still && { flexGrow: 1000, maxHeight: max + AIR }]}
      onLayout={({ nativeEvent: { layout } }) => setSize(Math.floor(Math.min(max, layout.width, layout.height)))}
    >
      {/* Out of the flow, so the board never holds the area at its own size. */}
      <View style={styles.board}>{size >= MIN_DEMO && <DemoBoard size={size} still={still} />}</View>
    </View>
  );
};

const styles = StyleSheet.create({
  area: { flex: 1 },
  board: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center' },
});
