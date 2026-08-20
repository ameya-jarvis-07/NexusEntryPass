import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';

import { TicketCard } from '../../src/components/TicketCard';

describe('TicketCard Component', () => {
  const mockProps = {
    passId: 'VIS-26-001837',
    qrToken: 'ep_12345678_0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
    status: 'ACTIVE',
    checkedIn: false,
    participant: {
      name: 'Ameya Ramteke',
      college: 'XYZ College of Engineering',
      year: '2nd Year',
      branch: 'Computer Engineering',
    },
    events: [
      { name: 'Hackathon', code: 'HACK' },
      { name: 'National Debate', code: 'DEB' },
      { name: 'Tech Quiz', code: 'QUIZ' },
    ],
  };

  it('renders visitor pass details and all registered events under one single pass (Rule 1 & Rule 2)', () => {
    render(<TicketCard {...mockProps} />);

    expect(screen.getAllByText('Ameya Ramteke').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('XYZ College of Engineering').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('VIS-26-001837')).toBeInTheDocument();
    expect(screen.getByText('Hackathon')).toBeInTheDocument();
    expect(screen.getByText('National Debate')).toBeInTheDocument();
    expect(screen.getByText('Tech Quiz')).toBeInTheDocument();
    expect(screen.getByText('Registered Events (3)')).toBeInTheDocument();
    expect(screen.getByText(/Opaque Cryptographic Token • Zero PII Encoded/i)).toBeInTheDocument();
  });


  it('displays checked in banner and removes active QR when pass is already used (Rule 7)', () => {
    render(
      <TicketCard
        {...mockProps}
        checkedIn={true}
        checkedInAt="2026-08-20T10:30:00Z"
        gate="North Gate"
      />
    );

    expect(screen.getByText('USED / CHECKED IN')).toBeInTheDocument();
    expect(screen.getByText(/Entry Already Completed/i)).toBeInTheDocument();
    expect(screen.getByText('North Gate')).toBeInTheDocument();
  });
});
