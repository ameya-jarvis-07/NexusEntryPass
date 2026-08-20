import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { Download, ShieldCheck, CheckCircle2 } from 'lucide-react';
import { Button } from './ui/Button';


export interface QRCodeDisplayProps {
  token: string;
  passId: string;
  className?: string;
}

export function QRCodeDisplay({ token, passId, className }: QRCodeDisplayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [copied, setCopied] = useState(false);
  const [renderError, setRenderError] = useState<string | null>(null);

  useEffect(() => {
    if (!token || !canvasRef.current) return;

    QRCode.toCanvas(
      canvasRef.current,
      token,
      {
        width: 260,
        margin: 2,
        color: {
          dark: '#000000',
          light: '#ffffff',
        },
        errorCorrectionLevel: 'H',
      },
      (error) => {
        if (error) {
          setRenderError('Failed to render QR Code');
        } else {
          setRenderError(null);
        }
      }
    );
  }, [token]);

  const handleDownload = () => {
    if (!canvasRef.current) return;
    const link = document.createElement('a');
    link.download = `EventPass-${passId}.png`;
    link.href = canvasRef.current.toDataURL('image/png');
    link.click();
  };

  const handleCopyPassId = () => {
    navigator.clipboard.writeText(passId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className={`flex flex-col items-center justify-center ${className || ''}`}>
      {/* High-Contrast QR Code Card */}
      <div className="relative rounded-2xl bg-white p-5 shadow-2xl border-4 border-slate-700/60">
        <canvas ref={canvasRef} className="rounded-lg max-w-full h-auto" />
        
        {renderError && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/90 text-rose-600 text-xs font-semibold p-4 text-center">
            {renderError}
          </div>
        )}
      </div>

      {/* Cryptographic Security Indicator */}
      <div className="mt-4 flex items-center gap-1.5 text-xs text-slate-400 bg-slate-900/60 px-3 py-1.5 rounded-full border border-slate-800">
        <ShieldCheck className="h-3.5 w-3.5 text-brand-400" />
        <span>Opaque Cryptographic Token • Zero PII Encoded</span>
      </div>

      {/* Pass Actions */}
      <div className="mt-5 flex flex-wrap gap-2.5 justify-center">
        <Button variant="secondary" size="sm" onClick={handleDownload}>
          <Download className="h-3.5 w-3.5 mr-1" />
          Save Pass Image
        </Button>
        <Button variant="ghost" size="sm" onClick={handleCopyPassId}>
          {copied ? (
            <>
              <CheckCircle2 className="h-3.5 w-3.5 mr-1 text-brand-400" />
              Copied ID
            </>
          ) : (
            `Pass ID: ${passId}`
          )}
        </Button>
      </div>
    </div>
  );
}
