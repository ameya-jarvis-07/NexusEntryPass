import { useEffect, useState } from 'react';
import { CheckCircle2, XCircle, AlertOctagon, ShieldAlert, ArrowRight, Clock, MapPin, User, School } from 'lucide-react';
import { Button } from './ui/Button';

import { formatDate, formatTimeOnly } from '../lib/utils';
import type { ScanResultType } from '../types/database';

export interface ScanResultData {
  result: ScanResultType;
  success: boolean;
  message?: string;
  data?: {
    visitor_pass_id?: string;
    name?: string;
    college?: string;
    year?: string | null;
    branch?: string | null;
    gate?: string | null;
    checked_in_at?: string | null;
    scanned_by?: string | null;
    previous_checked_in_at?: string | null;
    previous_gate?: string | null;
    previous_scanned_by?: string | null;
  };
}


export interface ScanResultProps {
  resultData: ScanResultData;
  onReset: () => void;
  autoResetDelay?: number; // milliseconds
}

export function ScanResult({
  resultData,
  onReset,
  autoResetDelay = 5000,
}: ScanResultProps) {
  const [secondsRemaining, setSecondsRemaining] = useState<number>(Math.ceil(autoResetDelay / 1000));
  const { result, data } = resultData;

  useEffect(() => {
    const timer = setInterval(() => {
      setSecondsRemaining((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          onReset();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [autoResetDelay, onReset]);

  // Audio / Haptic feedback on result mount
  useEffect(() => {
    if ('vibrate' in navigator) {
      if (result === 'APPROVED') {
        navigator.vibrate([100, 50, 100]);
      } else {
        navigator.vibrate([300, 100, 300]);
      }
    }
  }, [result]);

  if (result === 'APPROVED') {
    return (
      <div className="w-full max-w-md mx-auto rounded-2xl bg-emerald-950/90 border-2 border-emerald-500 p-6 text-white shadow-[0_0_50px_rgba(16,185,129,0.3)] animate-in fade-in zoom-in-95 duration-200">
        {/* Approved Header */}
        <div className="flex flex-col items-center text-center pb-6 border-b border-emerald-800/80">
          <div className="w-20 h-20 rounded-full bg-emerald-500/20 border-2 border-emerald-400 flex items-center justify-center mb-3">
            <CheckCircle2 className="w-12 h-12 text-emerald-400" />
          </div>
          <span className="text-xs font-mono font-bold tracking-widest text-emerald-300 uppercase">
            Gate Authorization
          </span>
          <h2 className="text-3xl font-black text-white mt-1">ENTRY APPROVED</h2>
          <p className="text-xs text-emerald-300/80 mt-1">Single-entry access granted</p>
        </div>

        {/* Participant Details */}
        <div className="py-5 space-y-3.5 text-sm">
          <div className="bg-emerald-900/40 p-4 rounded-xl border border-emerald-800/60 flex items-start gap-3">
            <User className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <span className="text-[10px] uppercase font-mono tracking-wider text-emerald-300/80">Participant</span>
              <p className="text-lg font-bold text-white">{data?.name || 'Authorized Visitor'}</p>
              <p className="text-xs text-emerald-200">{data?.year || 'Student'} • {data?.branch || 'General'}</p>
            </div>
          </div>

          <div className="bg-emerald-900/40 p-4 rounded-xl border border-emerald-800/60 flex items-start gap-3">
            <School className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <span className="text-[10px] uppercase font-mono tracking-wider text-emerald-300/80">Institution</span>
              <p className="text-sm font-semibold text-white">{data?.college || 'External College'}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="bg-emerald-900/40 p-3 rounded-lg border border-emerald-800/60">
              <span className="text-emerald-300/80 flex items-center gap-1 text-[10px] uppercase font-mono">
                <MapPin className="h-3 w-3" /> Gate
              </span>
              <p className="font-bold text-white mt-0.5">{data?.gate || 'Main Gate'}</p>
            </div>

            <div className="bg-emerald-900/40 p-3 rounded-lg border border-emerald-800/60">
              <span className="text-emerald-300/80 flex items-center gap-1 text-[10px] uppercase font-mono">
                <Clock className="h-3 w-3" /> Time
              </span>
              <p className="font-bold text-white mt-0.5">{formatTimeOnly(data?.checked_in_at)}</p>
            </div>
          </div>
        </div>

        {/* Reset / Next Action */}
        <div className="pt-4 border-t border-emerald-800/80 flex items-center justify-between">
          <span className="text-xs font-mono text-emerald-300/70">Next scan in {secondsRemaining}s...</span>
          <Button variant="primary" size="md" onClick={onReset} className="bg-emerald-400 text-black hover:bg-emerald-300">
            Scan Next <ArrowRight className="h-4 w-4 ml-1.5" />
          </Button>
        </div>
      </div>
    );
  }

  if (result === 'ALREADY_USED') {
    return (
      <div className="w-full max-w-md mx-auto rounded-2xl bg-rose-950/95 border-2 border-rose-500 p-6 text-white shadow-[0_0_50px_rgba(244,63,94,0.3)] animate-in fade-in zoom-in-95 duration-200">
        {/* Already Used Header */}
        <div className="flex flex-col items-center text-center pb-6 border-b border-rose-900/80">
          <div className="w-20 h-20 rounded-full bg-rose-500/20 border-2 border-rose-400 flex items-center justify-center mb-3">
            <AlertOctagon className="w-12 h-12 text-rose-400" />
          </div>
          <span className="text-xs font-mono font-bold tracking-widest text-rose-300 uppercase">
            Access Denied
          </span>
          <h2 className="text-3xl font-black text-rose-300 mt-1">ALREADY USED</h2>
          <p className="text-xs text-rose-300/80 mt-1">Pass was previously validated at the gate</p>
        </div>

        {/* Duplicate Scan Incident Details */}
        <div className="py-5 space-y-3.5 text-sm">
          {data?.name && (
            <div className="bg-rose-900/40 p-4 rounded-xl border border-rose-800/60">
              <span className="text-[10px] uppercase font-mono tracking-wider text-rose-300/80">Participant</span>
              <p className="text-base font-bold text-white">{data.name}</p>
              <p className="text-xs text-rose-200">{data.college}</p>
            </div>
          )}

          <div className="bg-rose-900/40 p-4 rounded-xl border border-rose-800/60 space-y-2">
            <span className="text-[10px] uppercase font-mono tracking-wider text-rose-300/80">Prior Check-In Record</span>
            <div className="flex items-center justify-between text-xs">
              <span className="text-rose-300/80">Checked in at:</span>
              <span className="font-bold text-white">{formatDate(data?.previous_checked_in_at)}</span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-rose-300/80">Gate location:</span>
              <span className="font-bold text-white">{data?.previous_gate || 'Main Gate'}</span>
            </div>
          </div>
        </div>

        {/* Next Action */}
        <div className="pt-4 border-t border-rose-900/80 flex items-center justify-between">
          <span className="text-xs font-mono text-rose-300/70">Next scan in {secondsRemaining}s...</span>
          <Button variant="danger" size="md" onClick={onReset}>
            Scan Next <ArrowRight className="h-4 w-4 ml-1.5" />
          </Button>
        </div>
      </div>
    );
  }

  // INVALID_QR / PASS_REVOKED / UNAUTHORIZED
  return (
    <div className="w-full max-w-md mx-auto rounded-2xl bg-rose-950/95 border-2 border-rose-600 p-6 text-white shadow-[0_0_50px_rgba(225,29,72,0.3)] animate-in fade-in zoom-in-95 duration-200">
      <div className="flex flex-col items-center text-center pb-6 border-b border-rose-900/80">
        <div className="w-20 h-20 rounded-full bg-rose-600/20 border-2 border-rose-500 flex items-center justify-center mb-3">
          {result === 'UNAUTHORIZED' ? (
            <ShieldAlert className="w-12 h-12 text-rose-400" />
          ) : (
            <XCircle className="w-12 h-12 text-rose-400" />
          )}
        </div>
        <span className="text-xs font-mono font-bold tracking-widest text-rose-300 uppercase">
          Security Alert
        </span>
        <h2 className="text-3xl font-black text-rose-300 mt-1">
          {result === 'UNAUTHORIZED'
            ? 'UNAUTHORIZED'
            : result === 'PASS_REVOKED'
            ? 'PASS REVOKED'
            : 'INVALID QR'}
        </h2>
        <p className="text-xs text-rose-300/80 mt-1">
          {resultData.message || 'QR code token is not recognized in the system.'}
        </p>
      </div>

      <div className="py-6 text-center text-xs text-rose-200/80 max-w-xs mx-auto">
        Please direct the participant to the Help Desk / Registration Desk for manual assistance.
      </div>

      <div className="pt-4 border-t border-rose-900/80 flex items-center justify-between">
        <span className="text-xs font-mono text-rose-300/70">Next scan in {secondsRemaining}s...</span>
        <Button variant="danger" size="md" onClick={onReset}>
          Scan Next <ArrowRight className="h-4 w-4 ml-1.5" />
        </Button>
      </div>
    </div>
  );
}
