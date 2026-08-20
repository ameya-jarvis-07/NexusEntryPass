import { Link } from 'react-router-dom';
import { ShieldCheck, QrCode, Scan, BarChart3, ArrowRight, CheckCircle2, Lock, Sparkles, Building2 } from 'lucide-react';

import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';

export function HomePage() {
  return (
    <div className="min-h-screen bg-navy-950 text-slate-100 flex flex-col justify-between selection:bg-brand-500 selection:text-black">
      {/* Top Navbar */}
      <header className="border-b border-slate-800/80 bg-slate-950/60 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-brand-500/20 border border-brand-500/40 flex items-center justify-center text-brand-400">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <span className="font-extrabold text-lg text-white tracking-tight">EventPass</span>
              <span className="text-[10px] ml-2 font-mono text-brand-400 bg-brand-500/10 px-1.5 py-0.5 rounded border border-brand-500/20">
                GATE CONTROL
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs">
            <Link to="/ticket">
              <Button variant="outline" size="sm">
                Get Visitor Pass
              </Button>
            </Link>
            <Link to="/login">
              <Button variant="ghost" size="sm">
                Staff Login
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Main Hero Section */}
      <main className="max-w-5xl mx-auto px-4 py-12 md:py-20 flex-1 flex flex-col items-center justify-center text-center">
        {/* Security Badge */}
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-brand-500/10 border border-brand-500/30 text-brand-400 text-xs font-mono mb-6">
          <Sparkles className="h-3.5 w-3.5" />
          <span>External Participant QR Entry & Verification System</span>
        </div>

        <h1 className="text-4xl sm:text-5xl md:text-6xl font-black text-white tracking-tight max-w-3xl leading-tight">
          One Participant. <br className="hidden sm:inline" />
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-brand-400 via-emerald-300 to-teal-200">
            One Visitor Pass.
          </span>
        </h1>

        <p className="mt-5 text-sm sm:text-base text-slate-400 max-w-2xl leading-relaxed">
          Registered for college events via Google Forms? EventPass verifies your registration and issues your secure, one-time campus entry pass.
        </p>

        {/* Primary Action Buttons */}
        <div className="mt-8 flex flex-col sm:flex-row items-center gap-3.5 w-full max-w-md justify-center">
          <Link to="/ticket" className="w-full sm:w-auto">
            <Button variant="primary" size="lg" className="w-full sm:w-auto">
              <QrCode className="h-4 w-4 mr-2" />
              Generate Gate Pass
              <ArrowRight className="h-4 w-4 ml-2" />
            </Button>
          </Link>

          <Link to="/scan" className="w-full sm:w-auto">
            <Button variant="secondary" size="lg" className="w-full sm:w-auto">
              <Scan className="h-4 w-4 mr-2 text-brand-400" />
              Gate Scanner
            </Button>
          </Link>
        </div>

        {/* Feature Grid */}
        <div className="mt-16 grid grid-cols-1 md:grid-cols-3 gap-6 w-full text-left">
          {/* Card 1 */}
          <Card className="border-slate-800 bg-slate-900/50 hoverEffect">
            <div className="w-10 h-10 rounded-lg bg-brand-500/10 border border-brand-500/30 flex items-center justify-center text-brand-400 mb-3">
              <QrCode className="h-5 w-5" />
            </div>
            <h3 className="text-base font-bold text-white mb-1.5">Single Pass Guarantee</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Register for 1 or 5 events — you receive exactly <strong>ONE</strong> visitor entry pass for the college campus.
            </p>
          </Card>

          {/* Card 2 */}
          <Card className="border-slate-800 bg-slate-900/50 hoverEffect">
            <div className="w-10 h-10 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 mb-3">
              <Lock className="h-5 w-5" />
            </div>
            <h3 className="text-base font-bold text-white mb-1.5">Cryptographic Privacy</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              QR codes encode zero personal info or event names. Only secure opaque tokens are stored and verified.
            </p>
          </Card>

          {/* Card 3 */}
          <Card className="border-slate-800 bg-slate-900/50 hoverEffect">
            <div className="w-10 h-10 rounded-lg bg-sky-500/10 border border-sky-500/30 flex items-center justify-center text-sky-400 mb-3">
              <BarChart3 className="h-5 w-5" />
            </div>
            <h3 className="text-base font-bold text-white mb-1.5">Atomic Gate Audit</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              High-concurrency atomic check-ins prevent duplicate entry while recording full audit logs across all gates.
            </p>
          </Card>
        </div>

        {/* Policy Summary Callout */}
        <div className="mt-12 w-full max-w-3xl bg-slate-900/40 border border-slate-800 rounded-xl p-5 text-xs text-slate-400 text-left">
          <h4 className="font-bold text-slate-200 text-xs uppercase tracking-wider mb-2 flex items-center gap-1.5">
            <Building2 className="h-4 w-4 text-brand-400" />
            Visitor Entry Policy
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-brand-400 shrink-0" />
              <span>External students must have $\ge 1$ confirmed event registration.</span>
            </div>
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-brand-400 shrink-0" />
              <span>Internal students enter using standard college ID cards.</span>
            </div>
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-brand-400 shrink-0" />
              <span>Visitor QR passes are strictly one-time-use per participant.</span>
            </div>
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-brand-400 shrink-0" />
              <span>Real-time Google Forms sync ensures last-minute admission.</span>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-900 py-6 text-center text-xs text-slate-500 font-mono">
        EventPass Campus Gate Verification System • Production Ready
      </footer>
    </div>
  );
}
