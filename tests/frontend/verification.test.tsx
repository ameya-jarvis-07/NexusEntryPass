import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

import { BrowserRouter } from 'react-router-dom';
import { ParticipantVerification } from '../../src/features/participant/ParticipantVerification';
import * as participantApi from '../../src/features/participant/participant.api';

vi.mock('../../src/features/participant/participant.api');


describe('ParticipantVerification Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders lookup form inputs correctly', () => {
    render(
      <BrowserRouter>
        <ParticipantVerification />
      </BrowserRouter>
    );

    expect(screen.getByLabelText(/Registration ID/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Registered Email or Phone/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Verify Registration/i })).toBeInTheDocument();
  });

  it('handles valid external participant verification with multiple events (Rule 1 & Rule 8)', async () => {
    vi.spyOn(participantApi, 'verifyRegistration').mockResolvedValue({
      success: true,
      data: {
        participant_type: 'EXTERNAL',
        participant_id: 'part-12345',
        name: 'Ameya Ramteke',
        college: 'XYZ College of Engineering',
        year: '3rd Year',
        branch: 'Computer Science',
        events: [
          { registration_id: 'REG-26-HACK-004821', name: 'Nexus Hackathon', code: 'HACK' },
          { registration_id: 'REG-26-QUIZ-005127', name: 'Tech Quiz', code: 'QUIZ' },
          { registration_id: 'REG-26-DEB-005891', name: 'National Debate', code: 'DEB' },
        ],
        pass: null,
      },
    });

    render(
      <BrowserRouter>
        <ParticipantVerification />
      </BrowserRouter>
    );

    fireEvent.change(screen.getByLabelText(/Registration ID/i), {
      target: { value: 'REG-26-HACK-004821' },
    });
    fireEvent.change(screen.getByLabelText(/Registered Email or Phone/i), {
      target: { value: 'ameya@example.com' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Verify Registration/i }));

    await waitFor(() => {
      expect(screen.getByText('Ameya Ramteke')).toBeInTheDocument();
      expect(screen.getByText('XYZ College of Engineering • 3rd Year')).toBeInTheDocument();
      expect(screen.getByText('Nexus Hackathon')).toBeInTheDocument();
      expect(screen.getByText('Tech Quiz')).toBeInTheDocument();
      expect(screen.getByText('National Debate')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Generate Campus Visitor Pass/i })).toBeInTheDocument();
    });
  });

  it('handles internal college students properly (Rule 5 & Rule 21: Visitor pass not required)', async () => {
    vi.spyOn(participantApi, 'verifyRegistration').mockResolvedValue({
      success: true,
      data: {
        participant_type: 'INTERNAL',
        name: 'Rahul Sharma',
        college: 'Host College of Engineering',
        message: 'Internal participant — visitor pass not required.',
      },
    });

    render(
      <BrowserRouter>
        <ParticipantVerification />
      </BrowserRouter>
    );

    fireEvent.change(screen.getByLabelText(/Registration ID/i), {
      target: { value: 'REG-26-HACK-001122' },
    });
    fireEvent.change(screen.getByLabelText(/Registered Email or Phone/i), {
      target: { value: 'rahul@host.edu' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Verify Registration/i }));

    await waitFor(() => {
      expect(screen.getByText('Internal College Student')).toBeInTheDocument();
      expect(screen.getByText('Visitor Pass Not Required')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /Generate Campus Visitor Pass/i })).not.toBeInTheDocument();
    });
  });

  it('displays user-friendly error when registration is not found', async () => {
    vi.spyOn(participantApi, 'verifyRegistration').mockResolvedValue({
      success: false,
      error: {
        code: 'REGISTRATION_NOT_FOUND',
        message: 'Registration ID not found. If you recently registered via Google Forms, synchronization may take a few moments. Please try again shortly.',
      },
    });

    render(
      <BrowserRouter>
        <ParticipantVerification />
      </BrowserRouter>
    );

    fireEvent.change(screen.getByLabelText(/Registration ID/i), {
      target: { value: 'REG-26-FAKE-999999' },
    });
    fireEvent.change(screen.getByLabelText(/Registered Email or Phone/i), {
      target: { value: 'fake@example.com' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Verify Registration/i }));

    await waitFor(() => {
      expect(screen.getByText(/Registration ID not found/i)).toBeInTheDocument();
    });
  });
});
