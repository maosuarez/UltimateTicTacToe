import { useState, type FC } from 'react';
import { StyleSheet, View } from 'react-native';
import { DemoBoard } from './DemoBoard';

const MAX_DEMO = 300;
/** Under this the board is too small to read, so it is not drawn. */
const MIN_DEMO = 96;

/** Takes the height the rest of the screen leaves and shows the board that plays by itself in it. */
export const DemoArea: FC<{ minHeight?: number }> = ({ minHeight = 0 }) => {
  const [size, setSize] = useState(0);
  return (
    <View
      testID="board-area"
      style={[styles.area, { minHeight }]}
      onLayout={({ nativeEvent: { layout } }) => setSize(Math.floor(Math.min(MAX_DEMO, layout.width, layout.height)))}
    >
      {/* Out of the flow, so the board never holds the area at its own size. */}
      <View style={styles.board}>{size >= MIN_DEMO && <DemoBoard size={size} />}</View>
    </View>
  );
};

const styles = StyleSheet.create({
  area: { flex: 1 },
  board: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center' },
});
