import { render, fireEvent, screen } from '@testing-library/react';
import { CalendarDatePicker } from './CalendarDatePicker';

describe('CalendarDatePicker', () => {
  it('shows the formatted value and opens on the selected month', () => {
    render(<CalendarDatePicker value="2026-12-09" onChange={() => {}} ariaLabel="Start Date" />);
    const trigger = screen.getByRole('button', { name: 'Start Date' });
    expect(trigger.textContent).toContain('Dec 9, 2026');
    fireEvent.click(trigger);
    expect(screen.getByText('December 2026')).toBeTruthy();
  });

  it('calls onChange with the picked day and closes', () => {
    const handleChange = vi.fn();
    render(<CalendarDatePicker value="2026-12-09" onChange={handleChange} ariaLabel="Start Date" />);
    fireEvent.click(screen.getByRole('button', { name: 'Start Date' }));
    fireEvent.click(screen.getByRole('button', { name: 'Next month' }));
    expect(screen.getByText('January 2027')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '15' }));
    expect(handleChange).toHaveBeenCalledWith('2027-01-15');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('clears the value when allowed', () => {
    const handleChange = vi.fn();
    render(<CalendarDatePicker value="2026-12-09" onChange={handleChange} allowClear ariaLabel="Start Date" />);
    fireEvent.click(screen.getByRole('button', { name: 'Start Date' }));
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(handleChange).toHaveBeenCalledWith('');
  });
});
