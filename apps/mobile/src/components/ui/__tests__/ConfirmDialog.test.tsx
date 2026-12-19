import { render, screen, fireEvent, act, within } from '@testing-library/react-native';

let mockModalProps: { onRequestClose: () => void } | null = null;
jest.mock('react-native', () => {
  const actual = jest.requireActual('react-native');
  const { createElement } = jest.requireActual('react');
  const Text = (p: Record<string, unknown>) => createElement('Text', p);
  // Modal pulls in the native renderer, which this environment cannot load.
  const Modal = (p: { visible: boolean; onRequestClose: () => void }) => {
    mockModalProps = p;
    return p.visible ? createElement('Modal', p) : null;
  };
  const stand: Record<string, unknown> = { Text, Modal };
  return new Proxy(actual, {
    get: (target, key) => (typeof key === 'string' && key in stand ? stand[key] : target[key as keyof typeof target]),
  });
});

import { ConfirmDialog } from '../ConfirmDialog';
import { ERROR_TEXT } from '../../../utils/errorMessage';

const setup = async (visible = true) => {
  const onConfirm = jest.fn();
  const onCancel = jest.fn();
  await render(
    <ConfirmDialog visible={visible} title="Sure?" message="It will be lost." confirmLabel="Do it" onConfirm={onConfirm} onCancel={onCancel} />,
  );
  return { onConfirm, onCancel };
};

describe('ConfirmDialog', () => {
  it('shows title, message and labels, and routes the buttons', async () => {
    const { onConfirm, onCancel } = await setup();
    expect(screen.getByText('Sure?')).toBeTruthy();
    expect(screen.getByText('It will be lost.')).toBeTruthy();
    await fireEvent.press(screen.getByText('Cancel'));
    expect(onCancel).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByText('Do it'));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('renders nothing when hidden and cancels on system back (onRequestClose)', async () => {
    const { onCancel } = await setup(false);
    expect(screen.queryByText('Sure?')).toBeNull();
    await render(<ConfirmDialog visible title="T" message="m" confirmLabel="Go" onConfirm={jest.fn()} onCancel={onCancel} />);
    mockModalProps?.onRequestClose();
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('draws its backdrop under the system bars', async () => {
    await setup();
    expect(mockModalProps).toMatchObject({ statusBarTranslucent: true, navigationBarTranslucent: true });
  });

  it('cancels when the backdrop is tapped', async () => {
    const { onCancel } = await setup();
    await fireEvent.press(screen.getByTestId('confirm-backdrop', { includeHiddenElements: true }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('is an alert dialog named by its title, with Cancel before the confirm button', async () => {
    await setup();
    // Not itself accessible (that would swallow the buttons for screen readers), so read its props.
    const card = screen.getByLabelText('Sure?', { includeHiddenElements: true });
    expect(card.props).toMatchObject({ role: 'alertdialog', 'aria-modal': true });
    const buttons = screen.getAllByRole('button');
    expect(buttons).toHaveLength(2);
    expect(within(buttons[0]).getByText('Cancel')).toBeTruthy();
    expect(within(buttons[1]).getByText('Do it')).toBeTruthy();
  });

  it('runs the action once on a double tap', async () => {
    const { onConfirm } = await setup();
    await act(async () => { fireEvent.press(screen.getByText('Do it')); fireEvent.press(screen.getByText('Do it')); });
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('shows progress while an async action runs and ignores cancel meanwhile', async () => {
    let finish: () => void = () => {};
    const onConfirm = jest.fn(() => new Promise<void>((r) => { finish = r; }));
    const onCancel = jest.fn();
    await render(<ConfirmDialog visible title="T" message="m" confirmLabel="Go" onConfirm={onConfirm} onCancel={onCancel} />);
    await act(async () => { fireEvent.press(screen.getByText('Go')); });
    expect(screen.queryByText('Go')).toBeNull();
    expect(screen.getByLabelText('Working')).toBeTruthy();
    await act(async () => { fireEvent.press(screen.getByText('Cancel')); mockModalProps?.onRequestClose(); });
    expect(onCancel).not.toHaveBeenCalled();
    await act(async () => { finish(); });
    expect(screen.getByText('Go')).toBeTruthy();
  });

  it('stays open with the error when the async action fails, and can be retried', async () => {
    const onConfirm = jest.fn().mockRejectedValueOnce(new Error('relation "friendships" does not exist')).mockResolvedValue(undefined);
    await render(<ConfirmDialog visible title="T" message="m" confirmLabel="Go" onConfirm={onConfirm} onCancel={jest.fn()} />);
    await act(async () => { fireEvent.press(screen.getByText('Go')); });
    // Raw database text never reaches the player; the detail goes to the console.
    expect(screen.queryByText(/friendships/)).toBeNull();
    expect(screen.getByText(ERROR_TEXT.generic)).toBeTruthy();
    await act(async () => { fireEvent.press(screen.getByText('Go')); });
    expect(onConfirm).toHaveBeenCalledTimes(2);
    expect(screen.queryByText(ERROR_TEXT.generic)).toBeNull();
  });
});
