import { render, screen, fireEvent } from '@testing-library/react-native';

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
    expect(mockModalProps?.onRequestClose).toBe(onCancel);
  });

  it('draws its backdrop under the system bars', async () => {
    await setup();
    expect(mockModalProps).toMatchObject({ statusBarTranslucent: true, navigationBarTranslucent: true });
  });
});
