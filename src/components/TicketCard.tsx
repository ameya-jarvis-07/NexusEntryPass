import { ShieldCheck, Calendar, School, User, Layers } from 'lucide-react';
import { Card } from './ui/Card';
import { Badge } from './ui/Badge';

import { QRCodeDisplay } from './QRCodeDisplay';
import { formatDate } from '../lib/utils';

export interface TicketCardProps {
  passId: string;
  qrToken?: string | null;
  status: string;
  checkedIn: boolean;
  checkedInAt?: string | null;
  gate?: string | null;
  participant: {
    name: string;
    college: string;
    year?: string | null;
    branch?: string | null;
  };
  events: Array<{
    registration_id?: string;
    name: string;
    code: string;
    event_start?: string | null;
  }>;
}

export function TicketCard({
  passId,
  qrToken,
  status,
  checkedIn,
  checkedInAt,
  gate,
  participant,
  events,
}: TicketCardProps) {
  return (
    <div className="w-full max-w-md mx-auto">
      {/* Outer Ticket Card */}
      <Card className="p-0 overflow-hidden border-2 border-slate-700/80 bg-gradient-to-b from-slate-900 to-navy-900 shadow-2xl relative">
        
        {/* Pass Header Banner */}
        <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 p-6 border-b border-slate-800 text-center relative">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-1.5 text-xs font-mono text-brand-400 uppercase tracking-widest font-semibold">
              <ShieldCheck className="h-4 w-4" />
              <span>Visitor Entry Pass</span>
            </div>
            <Badge variant={checkedIn ? 'danger' : status === 'ACTIVE' ? 'success' : 'warning'}>
              {checkedIn ? 'USED / CHECKED IN' : status}
            </Badge>
          </div>

          <h2 className="text-2xl font-extrabold text-white tracking-tight">{participant.name}</h2>
          <p className="text-xs text-slate-400 mt-0.5">{participant.college}</p>
        </div>

        {/* Pass QR Section */}
        <div className="p-6 bg-slate-950/70 border-b border-dashed border-slate-800 flex flex-col items-center">
          {checkedIn ? (
            <div className="py-8 text-center px-4">
              <div className="mx-auto w-14 h-14 rounded-full bg-rose-500/10 border border-rose-500/30 flex items-center justify-center text-rose-400 mb-3">
                <span className="text-xl font-bold">✓</span>
              </div>
              <h4 className="text-lg font-bold text-rose-400">Entry Already Completed</h4>
              <p className="text-xs text-slate-400 mt-1 max-w-xs">
                This visitor pass was checked in at <strong className="text-slate-200">{gate || 'Main Gate'}</strong> on{' '}
                <strong className="text-slate-200">{formatDate(checkedInAt)}</strong>. Single-entry policy applied.
              </p>
            </div>
          ) : qrToken ? (
            <QRCodeDisplay token={qrToken} passId={passId} />
          ) : (
            <div className="py-8 text-center text-xs text-slate-400">
              Pass active. Check-in token will be provided at gate.
            </div>
          )}
        </div>

        {/* Ticket Details Body */}
        <div className="p-6 space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-slate-900/80 p-3 rounded-lg border border-slate-800">
              <span className="text-slate-400 flex items-center gap-1 font-mono uppercase text-[10px]">
                <User className="h-3 w-3 text-slate-400" />
                Participant
              </span>
              <p className="font-semibold text-slate-100 mt-1 truncate">{participant.name}</p>
              <p className="text-[11px] text-slate-400 truncate">{participant.year || 'Student'} • {participant.branch || 'General'}</p>
            </div>

            <div className="bg-slate-900/80 p-3 rounded-lg border border-slate-800">
              <span className="text-slate-400 flex items-center gap-1 font-mono uppercase text-[10px]">
                <School className="h-3 w-3 text-slate-400" />
                Institution
              </span>
              <p className="font-semibold text-slate-100 mt-1 truncate">{participant.college}</p>
              <p className="text-[11px] text-brand-400 font-mono">External Visitor</p>
            </div>
          </div>

          {/* Registered Events List */}
          <div className="bg-slate-900/80 p-3.5 rounded-lg border border-slate-800">
            <span className="text-slate-400 flex items-center gap-1 font-mono uppercase text-[10px] mb-2">
              <Layers className="h-3 w-3 text-brand-400" />
              Registered Events ({events.length})
            </span>
            <div className="space-y-1.5">
              {events.map((evt, idx) => (
                <div key={idx} className="flex items-center justify-between text-xs py-1 border-b border-slate-800/60 last:border-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[10px] text-brand-400 px-1.5 py-0.5 rounded bg-brand-500/10 border border-brand-500/20">
                      {evt.code}
                    </span>
                    <span className="font-medium text-slate-200">{evt.name}</span>
                  </div>
                  {evt.event_start && (
                    <span className="text-[11px] text-slate-400 flex items-center gap-1">
                      <Calendar className="h-2.5 w-2.5" />
                      {formatDate(evt.event_start)}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Pass ID Footer */}
          <div className="pt-2 flex items-center justify-between text-[11px] font-mono text-slate-400">
            <span>Pass ID: <strong className="text-slate-200">{passId}</strong></span>
            <span>Single Entry Only</span>
          </div>
        </div>
      </Card>
    </div>
  );
}
