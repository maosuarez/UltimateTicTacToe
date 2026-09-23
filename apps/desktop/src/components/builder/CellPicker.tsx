import type { FC } from 'react';
import { useTranslation } from 'react-i18next';

export interface CellPickerProps {
  label: string;
  value: number;
  onChange: (cell: number) => void;
}

const CELLS = [0, 1, 2, 3, 4, 5, 6, 7, 8] as const;

/** Picks a small-board square (0-8) on a 3x3 grid, mirroring the board layout instead of a bare slider. */
export const CellPicker: FC<CellPickerProps> = ({ label, value, onChange }) => {
  const { t } = useTranslation();
  return (
    <div className="cell-picker" role="radiogroup" aria-label={label}>
      {CELLS.map((cell) => (
        <button
          key={cell}
          type="button"
          role="radio"
          aria-checked={cell === value}
          aria-label={t('builder.params.cellOption', { n: cell, defaultValue: `Square ${cell}` })}
          className={`cell-picker-cell nodrag${cell === value ? ' on' : ''}`}
          onClick={() => onChange(cell)}
        >
          {cell}
        </button>
      ))}
    </div>
  );
};
