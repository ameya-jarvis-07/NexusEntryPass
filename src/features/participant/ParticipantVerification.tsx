import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, ShieldAlert, ArrowRight, Layers, Sparkles, Building2 } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';
import { verifyRegistration, type VerifyRegistrationResponse } from './participant.api';
import { createVisitorPass } from '../ticket/ticket.api';

export function ParticipantVerification() {
  const navigate = useNavigate();
  const [registrationId, setRegistrationId] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [loading, setLoading] = useState(false);
  const [passGenerating, setPassGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [verifiedData, setVerifiedData] = useState<VerifyRegistrationResponse | null>(null);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!registrationId.trim() || !identifier.trim()) {
      setError('Please provide both your Registration ID and Email/Phone.');
      return;
    }

    setError(null);
    setVerifiedData(null);
    setLoading(true);

    try {
      const response = await verifyRegistration(registrationId, identifier);

      if (!response.success || !response.data) {
        setError(
          response.error?.message ||
            'Registration could not be verified. If you just registered via Google Forms, please wait a moment and try again.'
        );
        setLoading(false);
        return;
      }

      setVerifiedData(response.data);
    } catch {
      setError('A connection error occurred while verifying registration.');
    } finally {
      setLoading(false);
    }
  };

  const handleGeneratePass = async () => {
    if (!verifiedData?.participant_id) return;

    setPassGenerating(true);
    setError(null);

    try {
      const res = await createVisitorPass(verifiedData.participant_id, registrationId);
      if (res.success && res.data) {
        // Navigate to pass view with state
        navigate(`/ticket/${res.data.visitor_pass_id}`, { state: { passData: res.data } });
      } else {
        setError(res.error?.message || 'Failed to generate visitor pass.');
      }
    } catch {
      setError('Failed to generate visitor pass due to network error.');
    } finally {
      setPassGenerating(false);
    }
  };

  return (
    <div className="w-full max-w-lg mx-auto space-y-6">
      {/* Verification Card */}
      <Card className="border-slate-800 bg-slate-900/80 shadow-2xl">
        <CardHeader className="text-center">
          <div className="mx-auto w-12 h-12 rounded-xl bg-brand-500/10 border border-brand-500/30 flex items-center justify-center text-brand-400 mb-2">
            <Search className="w-6 h-6" />
          </div>
          <CardTitle className="text-2xl font-black text-white">Find Your Registration</CardTitle>
          <CardDescription>
            Enter the Registration ID from your Google Form confirmation email to generate your gate pass.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleVerify} className="space-y-4">
            <Input
              label="Registration ID"
              placeholder="e.g. REG-26-HACK-004821"
              value={registrationId}
              onChange={(e) => setRegistrationId(e.target.value.toUpperCase())}
              helperText="Format: REG-YY-EVENT-XXXXXX"
              disabled={loading || passGenerating}
              required
            />

            <Input
              label="Registered Email or Phone"
              placeholder="e.g. ameya@example.com or 9876543210"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              helperText="Must match the contact provided in your registration form."
              disabled={loading || passGenerating}
              required
            />

            {error && (
              <div className="p-3.5 rounded-lg bg-rose-500/10 border border-rose-500/30 flex items-start gap-2.5 text-xs text-rose-300">
                <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-rose-400" />
                <span>{error}</span>
              </div>
            )}

            <Button
              type="submit"
              variant="primary"
              size="lg"
              className="w-full"
              loading={loading}
              disabled={loading || passGenerating}
            >
              Verify Registration
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Verification Results Panel */}
      {verifiedData && (
        <div className="animate-in fade-in slide-in-from-bottom-4 duration-300">
          {verifiedData.participant_type === 'INTERNAL' ? (
            /* INTERNAL PARTICIPANT STATE (Rule 5 & 21) */
            <Card className="border-sky-800/80 bg-sky-950/30 text-center p-6">
              <div className="w-12 h-12 rounded-full bg-sky-500/20 text-sky-400 mx-auto flex items-center justify-center mb-3">
                <Building2 className="w-6 h-6" />
              </div>
              <Badge variant="info" className="mb-2">Internal College Student</Badge>
              <h3 className="text-xl font-bold text-white mb-1">{verifiedData.name}</h3>
              <p className="text-xs text-slate-400 mb-4">{verifiedData.college}</p>
              
              <div className="bg-sky-900/30 p-4 rounded-xl border border-sky-800/50 text-xs text-sky-200 leading-relaxed text-left">
                <p className="font-semibold text-white mb-1">Visitor Pass Not Required</p>
                <p>
                  Internal students are admitted through standard campus access protocols. Please present your official college student ID card at the entry turnstile.
                </p>
              </div>
            </Card>
          ) : (
            /* EXTERNAL PARTICIPANT STATE */
            <Card className="border-brand-500/40 bg-slate-900/90 shadow-2xl p-6">
              <div className="flex items-center justify-between pb-4 border-b border-slate-800">
                <div>
                  <Badge variant="success" className="mb-1.5">External Participant Verified</Badge>
                  <h3 className="text-xl font-extrabold text-white">{verifiedData.name}</h3>
                  <p className="text-xs text-slate-400">{verifiedData.college} • {verifiedData.year || 'Student'}</p>
                </div>
              </div>

              {/* Registered Events (Rule 1 & Rule 8) */}
              <div className="py-4 space-y-2">
                <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <Layers className="h-3.5 w-3.5 text-brand-400" />
                  Confirmed Event Registrations ({verifiedData.events?.length || 0})
                </span>
                <div className="space-y-1.5">
                  {verifiedData.events?.map((evt, idx) => (
                    <div key={idx} className="flex items-center justify-between bg-slate-950/60 p-2.5 rounded-lg border border-slate-800">
                      <span className="text-xs font-semibold text-slate-200">{evt.name}</span>
                      <span className="font-mono text-[10px] text-brand-400 px-2 py-0.5 rounded bg-brand-500/10 border border-brand-500/20">
                        {evt.code}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Notice that 1 Pass covers all events */}
              <p className="text-xs text-slate-400 pb-4">
                Exactly <strong>one visitor pass</strong> authorizes your entry to the college campus for all confirmed events above.
              </p>

              <Button
                variant="primary"
                size="lg"
                className="w-full"
                onClick={handleGeneratePass}
                loading={passGenerating}
                disabled={passGenerating}
              >
                <Sparkles className="h-4 w-4 mr-2" />
                {verifiedData.pass ? 'View Campus Visitor Pass' : 'Generate Campus Visitor Pass'}
                <ArrowRight className="h-4 w-4 ml-2" />
              </Button>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
