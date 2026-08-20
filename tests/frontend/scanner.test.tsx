import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';

import { ScanResult } from '../../src/components/ScanResult';

describe('ScanResult Component', () => {
  it('renders ENTRY APPROVED screen correctly (Section 12)', () => {
    const onReset = vi.fn();
    render(
      <ScanResult
        resultData={{
          success: true,
          result: 'APPROVED',
          data: {
            visitor_pass_id: 'VIS-26-001837',
            name: 'Ameya Ramteke',
            college: 'XYZ College of Engineering',
            year: '2nd Year',
            branch: 'Computer Science',
            gate: 'Main Gate',
            checked_in_at: '2026-08-20T09:15:00Z',
          },
        }}
        onReset={onReset}
      />
    );

    expect(screen.getByText('ENTRY APPROVED')).toBeInTheDocument();
    expect(screen.getByText('Ameya Ramteke')).toBeInTheDocument();
    expect(screen.getByText('XYZ College of Engineering')).toBeInTheDocument();
    expect(screen.getByText('Main Gate')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Scan Next/i }));
    expect(onReset).toHaveBeenCalled();
  });

  it('renders ALREADY USED screen with previous check-in details (Rule 7 & Section 12)', () => {
    const onReset = vi.fn();
    render(
      <ScanResult
        resultData={{
          success: false,
          result: 'ALREADY_USED',
          message: 'Pass has already been used for entry.',
          data: {
            visitor_pass_id: 'VIS-26-001837',
            name: 'Ameya Ramteke',
            college: 'XYZ College of Engineering',
            previous_gate: 'North Gate',
            previous_checked_in_at: '2026-08-20T08:30:00Z',
          },
        }}
        onReset={onReset}
      />
    );

    expect(screen.getByText('ALREADY USED')).toBeInTheDocument();
    expect(screen.getByText('Ameya Ramteke')).toBeInTheDocument();
    expect(screen.getByText('North Gate')).toBeInTheDocument();
  });

  it('renders INVALID QR error state on unrecognized token', () => {
    const onReset = vi.fn();
    render(
      <ScanResult
        resultData={{
          success: false,
          result: 'INVALID_QR',
          message: 'QR code is not recognized in the system.',
        }}
        onReset={onReset}
      />
    );

    expect(screen.getByText('INVALID QR')).toBeInTheDocument();
    expect(screen.getByText(/QR code is not recognized in the system/i)).toBeInTheDocument();
  });

  it('triggers auto reset callback when timer expires', () => {
    vi.useFakeTimers();
    const onReset = vi.fn();

    render(
      <ScanResult
        resultData={{
          success: true,
          result: 'APPROVED',
          data: {
            name: 'Test Visitor',
          },
        }}
        onReset={onReset}
        autoResetDelay={2000}
      />
    );

    act(() => {
      vi.advanceTimersByTime(2500);
    });

    expect(onReset).toHaveBeenCalled();
    vi.useRealTimers();
  });
});
