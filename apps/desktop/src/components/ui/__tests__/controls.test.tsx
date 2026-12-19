// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ColorChoice, Dialog, RadioCard, Switch, TabList, TabPanel } from '..';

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

describe('option cards', () => {
  it('are native radio buttons of a group, which a disabled card leaves out', () => {
    const onSelect = vi.fn();
    render(
      <div role="radiogroup" aria-label="Mode">
        <RadioCard name="m" label="Local, two players" checked onSelect={() => {}} />
        <RadioCard name="m" label="Online, soon" checked={false} onSelect={onSelect} disabled />
        <RadioCard name="m" label="Private, with a code" checked={false} onSelect={onSelect} />
      </div>,
    );
    expect(screen.getByRole('radio', { name: 'Local, two players' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Online, soon' })).toBeDisabled();
    fireEvent.click(screen.getByRole('radio', { name: 'Private, with a code' }));
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it('color choices are named radio buttons', () => {
    const onChange = vi.fn();
    render(<ColorChoice name="x" label="X Color" colors={{ '#3B82F6': 'Blue', '#22C55E': 'Green' }} value="#3B82F6" onChange={onChange} />);
    expect(screen.getByRole('radiogroup', { name: 'X Color' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Blue' })).toBeChecked();
    fireEvent.click(screen.getByRole('radio', { name: 'Green' }));
    expect(onChange).toHaveBeenCalledWith('#22C55E');
  });
});

describe('Dialog', () => {
  function Example({ focusSelf, dismissible = true }: { focusSelf?: boolean; dismissible?: boolean }): React.ReactElement {
    const [open, setOpen] = useState(false);
    return (
      <>
        <button onClick={() => setOpen(true)}>Open</button>
        {open && (
          <Dialog label="Question" width="300px" focusSelf={focusSelf} onClose={dismissible ? () => setOpen(false) : undefined}>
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
  const press = (key: string, shiftKey = false): void => { fireEvent.keyDown(document.activeElement!, { key, shiftKey }); };

  it('moves the focus in, keeps it there, and returns it on Escape', () => {
    render(<Example />);
    openIt();
    expect(screen.getByRole('dialog', { name: 'Question' })).toHaveAttribute('aria-modal', 'true');
    expect(screen.getByText('Yes')).toHaveFocus();
    press('Tab', true);
    expect(screen.getByText('No')).toHaveFocus();
    press('Tab');
    expect(screen.getByText('Yes')).toHaveFocus();
    press('Escape');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByText('Open')).toHaveFocus();
  });

  it('can take the focus itself, so that a repeated key press confirms nothing', () => {
    render(<Example focusSelf />);
    openIt();
    expect(screen.getByRole('dialog', { name: 'Question' })).toHaveFocus();
    press('Enter');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    press('Tab');
    expect(screen.getByText('Yes')).toHaveFocus();
  });

  it('stays open on Escape when it cannot be dismissed', () => {
    render(<Example dismissible={false} />);
    openIt();
    press('Escape');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('lets only the dialog on top answer Escape', () => {
    const outer = vi.fn();
    const inner = vi.fn();
    render(
      <>
        <Dialog label="Outer" width="300px" onClose={outer}><button>a</button></Dialog>
        <Dialog label="Inner" width="300px" onClose={inner}><button>b</button></Dialog>
      </>,
    );
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(inner).toHaveBeenCalledTimes(1);
    expect(outer).not.toHaveBeenCalled();
  });
});
