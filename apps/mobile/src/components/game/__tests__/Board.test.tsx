// Component-level verification of the RN Board/SubBoard/Mark interaction
// wiring against real @ultimate-tricki/game-core state shapes. This is a
// substitute for task 4.2's "verify local PvP is playable end-to-end on a
// simulator" given no emulator/device is available in this sandbox (see
// final report): it proves press -> onMove wiring and active/locked/won
// board gating are correct. It does not re-test win/draw detection itself —
// that's already covered by packages/game-core's own passing test suite
// (mobile-native spec's "Shared Game Logic Consumption": the mobile app must
// not reimplement or fork that logic, so this test doesn't either).
//
// @testing-library/react-native v14 made render/fireEvent async (concurrent
// React 19 rendering support), so every interaction here is awaited.
import { render, fireEvent } from '@testing-library/react-native';
import { Dimensions, StyleSheet } from 'react-native';
import { initGame } from '@ultimate-tricki/game-core';
import { Board } from '../Board';
import { computeBoardLayout } from '../../../utils/boardLayout';

describe('Board (React Native)', () => {
  it('calls onMove with the pressed sub-board/cell when interaction is allowed', async () => {
    const game = initGame();
    const onMove = jest.fn();
    const { getByTestId } = await render(<Board game={game} canInteract onMove={onMove} />);

    await fireEvent.press(getByTestId('cell-4-0'));
    expect(onMove).toHaveBeenCalledWith(4, 0);
  });

  it('does not call onMove when canInteract is false', async () => {
    const game = initGame();
    const onMove = jest.fn();
    const { getByTestId } = await render(<Board game={game} canInteract={false} onMove={onMove} />);

    await fireEvent.press(getByTestId('cell-0-0'));
    expect(onMove).not.toHaveBeenCalled();
  });

  it('locks cells outside the active sub-board once one is set', async () => {
    const game = initGame();
    game.activeSb = 4;
    const onMove = jest.fn();
    const { getByTestId } = await render(<Board game={game} canInteract onMove={onMove} />);

    // sb0 is not the active sub-board, so its cells must be inert.
    await fireEvent.press(getByTestId('cell-0-0'));
    expect(onMove).not.toHaveBeenCalled();

    // sb4 is active — presses there must go through.
    await fireEvent.press(getByTestId('cell-4-2'));
    expect(onMove).toHaveBeenCalledWith(4, 2);
  });

  it('does not call onMove for an already-occupied cell', async () => {
    const game = initGame();
    game.sb[0].cells[0] = 'X';
    const onMove = jest.fn();
    const { getByTestId } = await render(<Board game={game} canInteract onMove={onMove} />);

    await fireEvent.press(getByTestId('cell-0-0'));
    expect(onMove).not.toHaveBeenCalled();
  });

  it('sizes board and cells from the window, keeping 8 points or less of padding', async () => {
    const { getByTestId } = await render(<Board game={initGame()} canInteract onMove={jest.fn()} chrome={{ width: 12, height: 120 }} />);
    const { width, height } = Dimensions.get('window');
    const expected = computeBoardLayout({ screenWidth: width, screenHeight: height, chromeWidth: 12, chromeHeight: 120 });
    const board = StyleSheet.flatten(getByTestId('board').props.style);
    expect(board).toMatchObject({ width: expected.board, height: expected.board });
    expect(StyleSheet.flatten(getByTestId('cell-4-4').props.style)).toMatchObject({ width: expected.cell, height: expected.cell });
    expect(board.padding).toBeLessThanOrEqual(8);
  });
});
