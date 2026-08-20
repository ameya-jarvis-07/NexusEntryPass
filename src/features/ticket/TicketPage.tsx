import { useEffect, useState } from 'react';
import { useParams, useLocation, Link } from 'react-router-dom';
import { ArrowLeft, RefreshCw, ShieldCheck } from 'lucide-react';

import { ParticipantVerification } from '../participant/ParticipantVerification';
import { TicketCard } from '../../components/TicketCard';
import { Button } from '../../components/ui/Button';
import { LoadingState } from '../../components/LoadingState';
import { ErrorState } from '../../components/ErrorState';
import { supabase } from '../../lib/supabase';
import type { CreateVisitorPassResponse } from './ticket.api';

export function TicketPage() {
  const { passId } = useParams<{ passId?: string }>();
  const location = useLocation();
  const stateData = (location.state as { passData?: CreateVisitorPassResponse })?.passData;

  const [passData, setPassData] = useState<CreateVisitorPassResponse | null>(stateData || null);
  const [loading, setLoading] = useState<boolean>(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  // Fetch pass by passId if arrived via direct link
  useEffect(() => {
    if (!passId || stateData) return;

    let isMounted = true;
    setLoading(true);
    setFetchError(null);

    async function loadPass() {
      try {
        const { data: pass, error: passErr } = await supabase
          .from('visitor_passes')
          .select(`
            id,
            visitor_pass_id,
            status,
            checked_in,
            checked_in_at,
            gate,
            participant_id,
            participants (
              id,
              name,
              college,
              year,
              branch,
              registrations (
                registration_id,
                events (
                  name,
                  code,
                  event_start
                )
              )
            )
          `)
          .eq('visitor_pass_id', passId)
          .single();

        if (!isMounted) return;

        if (passErr || !pass) {
          setFetchError('Visitor pass not found. Please verify your registration.');
          setLoading(false);
          return;
        }

        interface ParticipantWithRegistrations {
          id: string;
          name: string;
          college: string;
          year?: string | null;
          branch?: string | null;
          registrations?: Array<{
            registration_id: string;
            events?: {
              name?: string;
              code?: string;
              event_start?: string | null;
            };
          }>;
        }

        const participant = pass.participants as unknown as ParticipantWithRegistrations;
        const events = (participant?.registrations || []).map((r) => ({
          registration_id: r.registration_id,
          name: r.events?.name || 'College Event',
          code: r.events?.code || 'EVT',
          event_start: r.events?.event_start || null,
        }));


        setPassData({
          visitor_pass_id: pass.visitor_pass_id,
          qr_token: null, // Note: Direct URL fetch won't have raw token if hash is stored, participant should verify
          status: pass.status,
          checked_in: pass.checked_in,
          checked_in_at: pass.checked_in_at,
          gate: pass.gate,
          participant: {
            name: participant?.name || 'Visitor',
            college: participant?.college || 'Institution',
            year: participant?.year,
            branch: participant?.branch,
          },
          events: events,
        });
      } catch {
        if (isMounted) setFetchError('Failed to load visitor pass.');
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadPass();

    return () => {
      isMounted = false;
    };
  }, [passId, stateData]);

  return (
    <div className="min-h-screen bg-navy-950 px-4 py-8 md:py-12 flex flex-col items-center">
      {/* Top Header */}
      <div className="w-full max-w-lg flex items-center justify-between mb-6">
        <Link
          to="/"
          className="inline-flex items-center text-xs font-mono text-slate-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5 mr-1" />
          EventPass Home
        </Link>
        <div className="flex items-center gap-1 text-xs font-mono text-brand-400">
          <ShieldCheck className="h-3.5 w-3.5" />
          <span>Gate Pass Portal</span>
        </div>
      </div>

      {loading ? (
        <LoadingState message="Retrieving pass records..." />
      ) : fetchError ? (
        <div className="w-full max-w-lg space-y-4">
          <ErrorState
            title="Pass Not Found"
            message={fetchError}
            actionText="Verify Registration"
            onRetry={() => {
              setFetchError(null);
              setPassData(null);
            }}
          />
          <ParticipantVerification />
        </div>
      ) : passData ? (
        <div className="w-full max-w-lg space-y-6">
          <TicketCard
            passId={passData.visitor_pass_id}
            qrToken={passData.qr_token}
            status={passData.status}
            checkedIn={passData.checked_in}
            checkedInAt={passData.checked_in_at}
            gate={passData.gate}
            participant={passData.participant}
            events={passData.events}
          />

          <div className="text-center">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setPassData(null);
              }}
            >
              <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
              Verify Another Registration
            </Button>
          </div>
        </div>
      ) : (
        /* Default verification lookup view */
        <ParticipantVerification />
      )}
    </div>
  );
}
