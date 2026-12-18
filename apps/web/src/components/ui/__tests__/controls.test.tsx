import '@testing-library/jest-dom/vitest';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ColorChoice, Dialog, Switch, TabList, TabPanel } from '..';

afterEach(cleanup);

describe('Switch', () => {
  it('reports its state and toggles it', () => {
    const onChange = vi.fn();
    render(<Switch label="Coordinates" on onChange={onChange} />);
    const control = screen.getByRole('switch', { name: 'Coordinates' });
    expect(control).toBeChecked();
    fireEvent.click(control);
    expect(onChange).toHaveBeenCalledWith(false);
  });
});

describe('Tabs', () => {
  const TABS = [{ key: 'a', label: 'One' }, { key: 'b', label: 'Two' }, { key: 'c', label: 'Three' }] as const;
  function Example(): React.ReactElement {
    const [value, setValue] = useState<'a' | 'b' | 'c'>('a');
    return (
      <>
        <TabList id="x" label="Example" tabs={TABS} value={value} onChange={setValue} tabClassName={() => ''} />
        <TabPanel id="x" value={value}>{value}</TabPanel>
      </>
    );
  }

  it('has one tab stop and selects with the arrow keys, Home and End', () => {
    render(<Example />);
    const press = (key: string): void => { fireEvent.keyDown(document.activeElement!, { key }); };
    const tab = (name: string): HTMLElement => screen.getByRole('tab', { name });
    expect(screen.getAllByRole('tab').map((el) => el.tabIndex)).toEqual([0, -1, -1]);
    tab('One').focus();
    press('ArrowRight');
    expect(tab('Two')).toHaveFocus();
    expect(screen.getByRole('tabpanel', { name: 'Two' })).toHaveTextContent('b');
    press('End');
    expect(tab('Three')).toHaveAttribute('aria-selected', 'true');
    press('ArrowRight');
    expect(tab('One')).toHaveFocus();
  });
});

describe('ColorChoice', () => {
  it('is a group of named radio buttons', () => {
    const onChange = vi.fn();
    render(<ColorChoice name="x" label="X Color" colors={{ '#3B82F6': 'Blue', '#22C55E': 'Green' }} value="#3B82F6" onChange={onChange} />);
    expect(screen.getByRole('radiogroup', { name: 'X Color' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Blue' })).toBeChecked();
    fireEvent.click(screen.getByRole('radio', { name: 'Green' }));
    expect(onChange).toHaveBeenCalledWith('#22C55E');
  });
});

describe('Dialog', () => {
  function Example({ focusSelf }: { focusSelf?: boolean }): React.ReactElement {
    const [open, setOpen] = useState(false);
    return (
      <>
        <button onClick={() => setOpen(true)}>Open</button>
        {open && (
          <Dialog label="Question" width="300px" focusSelf={focusSelf} onClose={() => setOpen(false)}>
            <button>Yes</button>
            <button>No</button>
          </Dialog>
        )}
      </>
    );
  }
  const openIt = (): void => {
    screen.getByText('Open').focus();
    fireEvent.click(screen.getByText('Open'));
  };

  it('moves the focus in, keeps it there, and returns it on Escape', () => {
    render(<Example />);
    openIt();
    expect(screen.getByText('Yes')).toHaveFocus();
    fireEvent.keyDown(document.activeElement!, { key: 'Tab', shiftKey: true });
    expect(screen.getByText('No')).toHaveFocus();
    fireEvent.keyDown(document.activeElement!, { key: 'Tab' });
    expect(screen.getByText('Yes')).toHaveFocus();
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByText('Open')).toHaveFocus();
  });

  it('can take the focus itself', () => {
    render(<Example focusSelf />);
    openIt();
    expect(screen.getByRole('dialog', { name: 'Question' })).toHaveFocus();
  });
});
