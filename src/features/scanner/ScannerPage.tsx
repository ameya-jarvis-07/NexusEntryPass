import { useState, useEffect, useCallback } from 'react';
import { ShieldCheck, LogOut, WifiOff, MapPin, Sparkles } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';

import { QRScanner } from '../../components/QRScanner';
import { ScanResult, type ScanResultData } from '../../components/ScanResult';
import { Button } from '../../components/ui/Button';
import { validateQR } from './scanner.api';

const GATE_OPTIONS = ['Main Gate', 'North Gate', 'South Gate', 'Auditorium Gate'];

export function ScannerPage() {
  const { volunteer, signOut } = useAuth();
  const [currentGate, setCurrentGate] = useState<string>(volunteer?.gate || 'Main Gate');
  const [scanResult, setScanResult] = useState<ScanResultData | null>(null);
  const [isValidating, setIsValidating] = useState<boolean>(false);
  const [isOffline, setIsOffline] = useState<boolean>(!navigator.onLine);

  // Network liveness tracking (Section 25)
  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const handleScan = useCallback(
    async (decodedText: string) => {
      if (isValidating || scanResult) return;

      if (!navigator.onLine) {
        setScanResult({
          success: false,
          result: 'INVALID_QR',
          message: 'Network unavailable — unable to verify entry securely.',
        });
        return;
      }

      setIsValidating(true);

      try {
        const response = await validateQR(decodedText, currentGate);

        if (!response.success && response.error) {
          setScanResult({
            success: false,
            result: 'INVALID_QR',
            message: response.error.message || 'Invalid or malformed QR token.',
          });
        } else if (response.data) {
          setScanResult({
            success: response.data.success,
            result: response.data.result,
            message: response.data.message,
            data: response.data.data,
          });
        } else {
          setScanResult({
            success: false,
            result: 'INVALID_QR',
            message: 'Unable to communicate with verification gateway.',
          });
        }
      } catch {
        setScanResult({
          success: false,
          result: 'INVALID_QR',
          message: 'Network verification failed.',
        });
      } finally {
        setIsValidating(false);
      }
    },
    [isValidating, scanResult, currentGate]
  );

  const handleResetScan = () => {
    setScanResult(null);
    setIsValidating(false);
  };

  return (
    <div className="min-h-screen bg-navy-950 text-slate-100 flex flex-col justify-between p-4 md:p-6 max-w-lg mx-auto">
      {/* Volunteer Header Bar */}
      <div className="flex items-center justify-between pb-4 border-b border-slate-800">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-brand-500/20 border border-brand-500/40 flex items-center justify-center text-brand-400">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-sm font-bold text-white leading-tight">EVENTPASS GATE</h1>
            <p className="text-[11px] text-slate-400 font-mono">
              Staff: <span className="text-slate-200">{volunteer?.name || 'Gate Volunteer'}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Gate Selector */}
          <div className="relative">
            <select
              value={currentGate}
              onChange={(e) => setCurrentGate(e.target.value)}
              className="bg-slate-900 border border-slate-700 text-slate-200 text-xs rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-brand-500"
            >
              {GATE_OPTIONS.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>

          <Button variant="ghost" size="sm" onClick={() => signOut()} className="px-2">
            <LogOut className="h-4 w-4 text-slate-400 hover:text-rose-400" />
          </Button>
        </div>
      </div>

      {/* Offline Alert Banner */}
      {isOffline && (
        <div className="my-3 p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 flex items-center gap-2.5 text-xs text-amber-300">
          <WifiOff className="h-4 w-4 shrink-0 text-amber-400" />
          <span>Network disconnected. Offline scanning is prohibited for security.</span>
        </div>
      )}

      {/* Main Scanner or Result Display Area */}
      <div className="my-auto py-4 flex flex-col items-center">
        {scanResult ? (
          <ScanResult
            resultData={scanResult}
            onReset={handleResetScan}
            autoResetDelay={4000}
          />
        ) : (
          <div className="w-full flex flex-col items-center">
            {/* Gate location indicator */}
            <div className="mb-4 flex items-center gap-1.5 text-xs font-mono text-slate-400 bg-slate-900/80 px-3 py-1 rounded-full border border-slate-800">
              <MapPin className="h-3.5 w-3.5 text-brand-400" />
              <span>Scanning at: <strong className="text-slate-200">{currentGate}</strong></span>
            </div>

            {/* Camera QR Scanner */}
            <QRScanner
              onScanSuccess={handleScan}
              isScanningActive={!isValidating && !scanResult}
            />

            {isValidating && (
              <div className="mt-4 flex items-center gap-2 text-xs font-mono text-brand-400 animate-pulse">
                <Sparkles className="h-4 w-4 animate-spin" />
                <span>Authorizing token at database...</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Footer Security Note */}
      <div className="pt-4 border-t border-slate-800 text-center">
        <p className="text-[11px] font-mono text-slate-500">
          One-Time Cryptographic Gate Access • Concurrent-Safe Verification
        </p>
      </div>
    </div>
  );
}
