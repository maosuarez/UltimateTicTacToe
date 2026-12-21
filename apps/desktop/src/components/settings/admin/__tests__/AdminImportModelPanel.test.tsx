// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { IrModel } from '@ultimate-tricki/types';

vi.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({
    t: (k: string, o?: { detail?: string; id?: string }) => (o?.id ? `${k}|${o.id}` : o?.detail ? `${k}|${o.detail}` : k),
  }),
}));

import { useAiBuilderStore } from '@/stores/aiBuilderStore';
import { AdminImportModelPanel } from '../AdminImportModelPanel';

const files = import.meta.glob<IrModel>('../../../../../../../docs/reference-models/squeezer.json', { eager: true, import: 'default' });
const squeezer = Object.values(files)[0];

const onImported = vi.fn();
const builder = () => useAiBuilderStore.getState();
const paste = (text: string) => fireEvent.change(screen.getByLabelText('settings.admin.import.placeholder'), { target: { value: text } });

beforeEach(() => {
  builder().reset();
  onImported.mockReset();
});
afterEach(cleanup);

describe('AdminImportModelPanel', () => {
  it('loads a valid model onto an empty canvas and opens the builder', () => {
    render(<AdminImportModelPanel onImported={onImported} />);

    paste(JSON.stringify(squeezer));
    fireEvent.click(screen.getByText('settings.admin.import.import'));

    expect(builder().modelName).toBe('Squeezer');
    expect(builder().nodes.map((n) => n.id)).toEqual(expect.arrayContaining(squeezer.nodes.map((n) => n.id)));
    expect(onImported).toHaveBeenCalledTimes(1);
  });

  it('asks to click again before replacing a canvas that has blocks', () => {
    builder().addNode('prefer_center', { x: 0, y: 0 });
    render(<AdminImportModelPanel onImported={onImported} />);

    paste(JSON.stringify(squeezer));
    fireEvent.click(screen.getByText('settings.admin.import.import'));
    expect(onImported).not.toHaveBeenCalled();
    expect(builder().modelName).not.toBe('Squeezer');
    expect(screen.getByText('settings.admin.import.confirmHint')).toBeInTheDocument();

    fireEvent.click(screen.getByText('settings.admin.import.confirmReplace'));
    expect(builder().modelName).toBe('Squeezer');
    expect(onImported).toHaveBeenCalledTimes(1);
  });

  it('shows the error for an invalid model and leaves the canvas unchanged', () => {
    builder().addNode('prefer_center', { x: 0, y: 0 });
    const before = builder().nodes;
    render(<AdminImportModelPanel onImported={onImported} />);

    paste(JSON.stringify({ ...squeezer, nodes: [...squeezer.nodes, { id: 'mm_1', type: 'minimax' }] }));
    fireEvent.click(screen.getByText('settings.admin.import.import'));

    expect(screen.getByRole('alert')).toHaveTextContent(/settings\.admin\.import\.errors\.unknown_block\|.*mm_1/);
    expect(builder().nodes).toBe(before);
    expect(onImported).not.toHaveBeenCalled();
  });

  it('rejects malformed JSON', () => {
    render(<AdminImportModelPanel onImported={onImported} />);

    paste('{ nope');
    fireEvent.click(screen.getByText('settings.admin.import.import'));

    expect(screen.getByRole('alert')).toHaveTextContent('settings.admin.import.errors.invalid_json');
  });
});
