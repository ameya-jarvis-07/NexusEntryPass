import { useEffect, useState, useCallback } from 'react';
import {
  Users,
  ShieldCheck,

  CheckCircle2,
  Clock,
  LogOut,
  Building,
  RefreshCw,
  QrCode,
  ShieldAlert,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { useAuth } from '../../hooks/useAuth';
import { Card, CardHeader, CardTitle } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { LoadingState } from '../../components/LoadingState';
import { formatDate } from '../../lib/utils';
import { fetchAdminStats, type AdminStatsFilters } from './admin.api';
import type { AdminDashboardData } from './admin.types';

export function AdminDashboard() {
  const { signOut } = useAuth();

  const [data, setData] = useState<AdminDashboardData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [autoRefresh, setAutoRefresh] = useState<boolean>(true);

  // Filter states
  const [selectedGate, setSelectedGate] = useState<string>('');
  const [collegeQuery, setCollegeQuery] = useState<string>('');
  const [selectedType, setSelectedType] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'all' | 'approved' | 'duplicate' | 'invalid'>('all');

  const loadData = useCallback(async () => {
    try {
      const filters: AdminStatsFilters = {};
      if (selectedGate) filters.gate = selectedGate;
      if (collegeQuery) filters.college = collegeQuery;
      if (selectedType) filters.participant_type = selectedType;

      const res = await fetchAdminStats(filters);
      if (res.success && res.data) {
        setData(res.data);
        setError(null);
      } else {
        setError(res.error?.message || 'Failed to fetch admin metrics.');
      }
    } catch {
      setError('Connection failure while loading dashboard statistics.');
    } finally {
      setLoading(false);
    }
  }, [selectedGate, collegeQuery, selectedType]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Periodic polling for live updates
  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(() => {
      loadData();
    }, 15000); // 15s refresh
    return () => clearInterval(interval);
  }, [autoRefresh, loadData]);

  const summary = data?.summary;
  const charts = data?.charts;
  const recentLogs = data?.recent_logs || [];

  const filteredLogs = recentLogs.filter((log) => {
    if (activeTab === 'approved') return log.result === 'APPROVED';
    if (activeTab === 'duplicate') return log.result === 'ALREADY_USED';
    if (activeTab === 'invalid') return log.result === 'INVALID_QR' || log.result === 'PASS_REVOKED';
    return true;
  });

  return (
    <div className="min-h-screen bg-navy-950 text-slate-100 p-4 md:p-8">
      {/* Top Header */}
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-mono font-bold tracking-widest text-brand-400 uppercase">
              Security Operations Center
            </span>
            <span className="flex h-2 w-2 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-brand-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-brand-500"></span>
            </span>
          </div>
          <h1 className="text-2xl md:text-3xl font-black text-white tracking-tight">
            EventPass Command Center
          </h1>
          <p className="text-xs text-slate-400">
            Real-time participant entry metrics, gate distribution, and incident tracking.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setAutoRefresh(!autoRefresh)}
            className={autoRefresh ? 'border-brand-500/50 text-brand-400' : ''}
          >
            <RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${autoRefresh ? 'animate-spin' : ''}`} style={{ animationDuration: '6s' }} />
            {autoRefresh ? 'Live (15s)' : 'Paused'}
          </Button>

          <Button variant="secondary" size="sm" onClick={() => loadData()}>
            Refresh
          </Button>

          <Button variant="ghost" size="sm" onClick={() => signOut()}>
            <LogOut className="h-4 w-4 mr-1 text-slate-400" />
            Sign Out
          </Button>
        </div>
      </div>

      <div className="max-w-7xl mx-auto mt-6 space-y-6">
        {/* KPI Stat Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-4 gap-4">
          {/* Card 1: Total Registrations */}
          <Card className="p-4 border-slate-800 bg-slate-900/60">
            <div className="flex items-center justify-between text-slate-400 text-xs font-mono uppercase mb-2">
              <span>Registrations</span>
              <Users className="h-4 w-4 text-brand-400" />
            </div>
            <div className="text-2xl font-black text-white">{summary?.total_registrations ?? '—'}</div>
            <div className="text-[11px] text-slate-400 mt-1 flex gap-2">
              <span>Ext: <strong className="text-brand-400">{summary?.external_participants ?? 0}</strong></span>
              <span>•</span>
              <span>Int: <strong className="text-sky-400">{summary?.internal_participants ?? 0}</strong></span>
            </div>
          </Card>

          {/* Card 2: Visitor Passes Generated */}
          <Card className="p-4 border-slate-800 bg-slate-900/60">
            <div className="flex items-center justify-between text-slate-400 text-xs font-mono uppercase mb-2">
              <span>Passes Issued</span>
              <QrCode className="h-4 w-4 text-sky-400" />
            </div>
            <div className="text-2xl font-black text-white">{summary?.visitor_passes_generated ?? '—'}</div>
            <p className="text-[11px] text-slate-400 mt-1">1 Unique pass per external participant</p>
          </Card>

          {/* Card 3: Checked In vs Remaining */}
          <Card className="p-4 border-slate-800 bg-slate-900/60">
            <div className="flex items-center justify-between text-slate-400 text-xs font-mono uppercase mb-2">
              <span>Admitted Entry</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            </div>
            <div className="text-2xl font-black text-emerald-400">{summary?.checked_in ?? '—'}</div>
            <p className="text-[11px] text-slate-400 mt-1">
              Remaining: <strong className="text-slate-200">{summary?.remaining ?? 0}</strong>
            </p>
          </Card>

          {/* Card 4: Security Incidents */}
          <Card className="p-4 border-slate-800 bg-slate-900/60">
            <div className="flex items-center justify-between text-slate-400 text-xs font-mono uppercase mb-2">
              <span>Denied Scans</span>
              <ShieldAlert className="h-4 w-4 text-rose-400" />
            </div>
            <div className="text-2xl font-black text-rose-400">
              {(summary?.duplicate_scans ?? 0) + (summary?.invalid_scans ?? 0)}
            </div>
            <div className="text-[11px] text-slate-400 mt-1 flex gap-2">
              <span>Duplicate: <strong className="text-rose-400">{summary?.duplicate_scans ?? 0}</strong></span>
              <span>•</span>
              <span>Invalid: <strong className="text-amber-400">{summary?.invalid_scans ?? 0}</strong></span>
            </div>
          </Card>
        </div>

        {/* Filter Controls Bar */}
        <Card className="p-4 border-slate-800 bg-slate-900/40">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="block text-[11px] font-mono text-slate-400 uppercase mb-1">Gate Filter</label>
              <select
                value={selectedGate}
                onChange={(e) => setSelectedGate(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 text-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:border-brand-500"
              >
                <option value="">All Gates</option>
                <option value="Main Gate">Main Gate</option>
                <option value="North Gate">North Gate</option>
                <option value="South Gate">South Gate</option>
                <option value="Auditorium Gate">Auditorium Gate</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-mono text-slate-400 uppercase mb-1">Participant Type</label>
              <select
                value={selectedType}
                onChange={(e) => setSelectedType(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 text-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:border-brand-500"
              >
                <option value="">All Types</option>
                <option value="EXTERNAL">External Visitors Only</option>
                <option value="INTERNAL">Internal Students Only</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-mono text-slate-400 uppercase mb-1">College Search</label>
              <input
                type="text"
                placeholder="Filter by college name..."
                value={collegeQuery}
                onChange={(e) => setCollegeQuery(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 text-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:border-brand-500"
              />
            </div>
          </div>
        </Card>

        {loading && !data ? (
          <LoadingState message="Loading live analytics..." />
        ) : error ? (
          <div className="p-6 rounded-xl bg-rose-950/40 border border-rose-800 text-center text-xs text-rose-300">
            {error}
          </div>
        ) : (
          <>
            {/* Visual Analytics Charts */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Chart 1: Check-ins Over Time */}
              <Card className="p-5 border-slate-800 bg-slate-900/60">
                <CardHeader className="mb-4">
                  <CardTitle className="text-sm font-bold text-white flex items-center gap-2">
                    <Clock className="h-4 w-4 text-brand-400" />
                    Check-in Velocity (Hourly Flow)
                  </CardTitle>
                </CardHeader>
                <div className="h-64 w-full">
                  {charts?.checkins_over_time && charts.checkins_over_time.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={charts.checkins_over_time}>
                        <defs>
                          <linearGradient id="checkinGradient" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#22c55e" stopOpacity={0.4} />
                            <stop offset="95%" stopColor="#22c55e" stopOpacity={0.0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                        <XAxis dataKey="time" stroke="#64748b" fontSize={11} />
                        <YAxis stroke="#64748b" fontSize={11} allowDecimals={false} />
                        <Tooltip
                          contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '8px', color: '#fff' }}
                        />
                        <Area type="monotone" dataKey="count" stroke="#22c55e" strokeWidth={2} fillOpacity={1} fill="url(#checkinGradient)" name="Check-ins" />
                      </AreaChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-full flex items-center justify-center text-xs text-slate-500">
                      No check-in timeline records available yet.
                    </div>
                  )}
                </div>
              </Card>

              {/* Chart 2: Gate Distribution */}
              <Card className="p-5 border-slate-800 bg-slate-900/60">
                <CardHeader className="mb-4">
                  <CardTitle className="text-sm font-bold text-white flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-sky-400" />
                    Check-ins by Gate Location
                  </CardTitle>
                </CardHeader>
                <div className="h-64 w-full">
                  {charts?.checkins_by_gate && charts.checkins_by_gate.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={charts.checkins_by_gate}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                        <XAxis dataKey="gate" stroke="#64748b" fontSize={11} />
                        <YAxis stroke="#64748b" fontSize={11} allowDecimals={false} />
                        <Tooltip
                          contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '8px', color: '#fff' }}
                        />
                        <Bar dataKey="count" fill="#38bdf8" radius={[4, 4, 0, 0]} name="Admissions" />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-full flex items-center justify-center text-xs text-slate-500">
                      No gate admissions recorded yet.
                    </div>
                  )}
                </div>
              </Card>

              {/* Chart 3: Registrations by Event */}
              <Card className="p-5 border-slate-800 bg-slate-900/60">
                <CardHeader className="mb-4">
                  <CardTitle className="text-sm font-bold text-white flex items-center gap-2">
                    <Users className="h-4 w-4 text-emerald-400" />
                    Registrations by College Event
                  </CardTitle>
                </CardHeader>
                <div className="h-64 w-full">
                  {charts?.registrations_by_event && charts.registrations_by_event.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={charts.registrations_by_event}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                        <XAxis dataKey="event_code" stroke="#64748b" fontSize={11} />
                        <YAxis stroke="#64748b" fontSize={11} allowDecimals={false} />
                        <Tooltip
                          contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '8px', color: '#fff' }}
                        />
                        <Bar dataKey="count" fill="#22c55e" radius={[4, 4, 0, 0]} name="Registered" />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-full flex items-center justify-center text-xs text-slate-500">
                      No event registrations loaded.
                    </div>
                  )}
                </div>
              </Card>

              {/* Chart 4: Participants by College */}
              <Card className="p-5 border-slate-800 bg-slate-900/60">
                <CardHeader className="mb-4">
                  <CardTitle className="text-sm font-bold text-white flex items-center gap-2">
                    <Building className="h-4 w-4 text-indigo-400" />
                    Top Participating Colleges
                  </CardTitle>
                </CardHeader>
                <div className="h-64 w-full">
                  {charts?.participants_by_college && charts.participants_by_college.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={charts.participants_by_college} layout="vertical">
                        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                        <XAxis type="number" stroke="#64748b" fontSize={11} allowDecimals={false} />
                        <YAxis dataKey="college" type="category" stroke="#64748b" fontSize={10} width={120} />
                        <Tooltip
                          contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '8px', color: '#fff' }}
                        />
                        <Bar dataKey="external" stackId="a" fill="#818cf8" radius={[0, 0, 0, 0]} name="External" />
                        <Bar dataKey="internal" stackId="a" fill="#38bdf8" radius={[0, 4, 4, 0]} name="Internal" />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-full flex items-center justify-center text-xs text-slate-500">
                      No participating college data.
                    </div>
                  )}
                </div>
              </Card>
            </div>

            {/* Audit Log Table Section */}
            <Card className="p-6 border-slate-800 bg-slate-900/60">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
                <div>
                  <h3 className="text-base font-bold text-white">Live Gate Audit Log</h3>
                  <p className="text-xs text-slate-400">Chronological feed of gate scan events and security attempts.</p>
                </div>

                {/* Tab selector */}
                <div className="flex gap-1.5 p-1 bg-slate-950 rounded-lg border border-slate-800 text-xs">
                  <button
                    onClick={() => setActiveTab('all')}
                    className={`px-3 py-1 rounded-md font-medium transition-colors ${activeTab === 'all' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-slate-200'}`}
                  >
                    All ({recentLogs.length})
                  </button>
                  <button
                    onClick={() => setActiveTab('approved')}
                    className={`px-3 py-1 rounded-md font-medium transition-colors ${activeTab === 'approved' ? 'bg-emerald-500/20 text-emerald-300' : 'text-slate-400 hover:text-slate-200'}`}
                  >
                    Approved
                  </button>
                  <button
                    onClick={() => setActiveTab('duplicate')}
                    className={`px-3 py-1 rounded-md font-medium transition-colors ${activeTab === 'duplicate' ? 'bg-rose-500/20 text-rose-300' : 'text-slate-400 hover:text-slate-200'}`}
                  >
                    Duplicates
                  </button>
                  <button
                    onClick={() => setActiveTab('invalid')}
                    className={`px-3 py-1 rounded-md font-medium transition-colors ${activeTab === 'invalid' ? 'bg-amber-500/20 text-amber-300' : 'text-slate-400 hover:text-slate-200'}`}
                  >
                    Invalid
                  </button>
                </div>
              </div>

              {/* Table */}
              <div className="overflow-x-auto mt-4">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400 font-mono uppercase text-[10px]">
                      <th className="py-2.5 px-3">Timestamp</th>
                      <th className="py-2.5 px-3">Result</th>
                      <th className="py-2.5 px-3">Pass ID</th>
                      <th className="py-2.5 px-3">Participant</th>
                      <th className="py-2.5 px-3">College</th>
                      <th className="py-2.5 px-3">Gate</th>
                      <th className="py-2.5 px-3">Volunteer</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {filteredLogs.length > 0 ? (
                      filteredLogs.map((log) => (
                        <tr key={log.id} className="hover:bg-slate-800/40 transition-colors">
                          <td className="py-2.5 px-3 font-mono text-slate-400 whitespace-nowrap">
                            {formatDate(log.scanned_at)}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            {log.result === 'APPROVED' ? (
                              <Badge variant="success">APPROVED</Badge>
                            ) : log.result === 'ALREADY_USED' ? (
                              <Badge variant="danger">ALREADY USED</Badge>
                            ) : log.result === 'UNAUTHORIZED' ? (
                              <Badge variant="danger">UNAUTHORIZED</Badge>
                            ) : (
                              <Badge variant="warning">{log.result}</Badge>
                            )}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-slate-300 whitespace-nowrap">
                            {log.visitor_pass_id}
                          </td>
                          <td className="py-2.5 px-3 font-medium text-white whitespace-nowrap">
                            {log.participant_name}
                          </td>
                          <td className="py-2.5 px-3 text-slate-400 max-w-xs truncate">
                            {log.participant_college}
                          </td>
                          <td className="py-2.5 px-3 text-slate-300 font-mono whitespace-nowrap">
                            {log.gate}
                          </td>
                          <td className="py-2.5 px-3 text-slate-400 whitespace-nowrap">
                            {log.scanned_by}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={7} className="py-8 text-center text-slate-500">
                          No scan events matching the selected filter.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          </>
        )}
      </div>
    </div>
  );
}
