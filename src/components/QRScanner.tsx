import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import { Camera, RefreshCw, AlertCircle, Keyboard, SwitchCamera } from 'lucide-react';
import { Button } from './ui/Button';
import { Input } from './ui/Input';

export interface QRScannerProps {
  onScanSuccess: (decodedText: string) => void;
  onScanError?: (errorMessage: string) => void;
  isScanningActive?: boolean;
}

export function QRScanner({
  onScanSuccess,
  onScanError,
  isScanningActive = true,
}: QRScannerProps) {
  const scannerContainerId = 'eventpass-qr-reader';
  const html5QrCodeRef = useRef<Html5Qrcode | null>(null);
  const [cameras, setCameras] = useState<Array<{ id: string; label: string }>>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string>('');
  const [isInitializing, setIsInitializing] = useState<boolean>(true);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isManualMode, setIsManualMode] = useState<boolean>(false);
  const [manualToken, setManualToken] = useState<string>('');

  const stopScanner = useCallback(async () => {
    if (html5QrCodeRef.current && html5QrCodeRef.current.isScanning) {
      try {
        await html5QrCodeRef.current.stop();
      } catch {
        // Ignore stop error on unmount
      }

    }
  }, []);

  const startScanner = useCallback(
    async (cameraId: string) => {
      try {
        setCameraError(null);
        await stopScanner();

        if (!html5QrCodeRef.current) {
          html5QrCodeRef.current = new Html5Qrcode(scannerContainerId, {
            formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE],
            verbose: false,
          });
        }

        const config = {
          fps: 15,
          qrbox: { width: 250, height: 250 },
          aspectRatio: 1.0,
        };

        await html5QrCodeRef.current.start(
          cameraId ? { deviceId: { exact: cameraId } } : { facingMode: 'environment' },
          config,
          (decodedText) => {
            if (isScanningActive) {
              onScanSuccess(decodedText);
            }
          },
          (errorMessage) => {
            if (onScanError && typeof errorMessage === 'string') {
              onScanError(errorMessage);
            }
          }
        );
        setIsInitializing(false);
      } catch (err: unknown) {
        const error = err as Error;
        setCameraError(error.message || 'Camera permission denied or camera not available.');
        setIsInitializing(false);
      }
    },
    [isScanningActive, onScanSuccess, onScanError, stopScanner]
  );

  // Discover cameras on mount
  useEffect(() => {
    let isMounted = true;

    Html5Qrcode.getCameras()
      .then((devices) => {
        if (!isMounted) return;
        if (devices && devices.length) {
          setCameras(devices);
          // Prefer back camera if available
          const backCam = devices.find((d) =>
            d.label.toLowerCase().includes('back') || d.label.toLowerCase().includes('rear')
          );
          const defaultCamId = backCam ? backCam.id : devices[0].id;
          setSelectedCameraId(defaultCamId);
          startScanner(defaultCamId);
        } else {
          setCameraError('No camera found on this device.');
          setIsInitializing(false);
        }
      })
      .catch(() => {
        if (!isMounted) return;
        setCameraError('Camera access required. Please enable camera permissions in your browser.');
        setIsInitializing(false);
      });

    return () => {
      isMounted = false;
      stopScanner();
    };
  }, [startScanner, stopScanner]);

  const handleCameraSwitch = () => {
    if (cameras.length <= 1) return;
    const currentIndex = cameras.findIndex((c) => c.id === selectedCameraId);
    const nextIndex = (currentIndex + 1) % cameras.length;
    const nextCameraId = cameras[nextIndex].id;
    setSelectedCameraId(nextCameraId);
    startScanner(nextCameraId);
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (manualToken.trim()) {
      onScanSuccess(manualToken.trim());
      setManualToken('');
    }
  };

  return (
    <div className="w-full flex flex-col items-center">
      {/* Viewfinder Area */}
      <div className="relative w-full max-w-sm aspect-square bg-slate-950 rounded-2xl overflow-hidden border-2 border-slate-700 shadow-2xl">
        {!isManualMode ? (
          <>
            <div id={scannerContainerId} className="w-full h-full object-cover" />
            
            {/* Viewfinder Target Overlays */}
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="relative w-56 h-56 border-2 border-brand-500/80 rounded-xl">
                {/* Corner Accents */}
                <div className="absolute -top-1 -left-1 w-6 h-6 border-t-4 border-l-4 border-brand-400 rounded-tl-lg" />
                <div className="absolute -top-1 -right-1 w-6 h-6 border-t-4 border-r-4 border-brand-400 rounded-tr-lg" />
                <div className="absolute -bottom-1 -left-1 w-6 h-6 border-b-4 border-l-4 border-brand-400 rounded-bl-lg" />
                <div className="absolute -bottom-1 -right-1 w-6 h-6 border-b-4 border-r-4 border-brand-400 rounded-br-lg" />
                {/* Laser scan animation line */}
                <div className="absolute left-0 right-0 h-0.5 bg-gradient-to-r from-transparent via-brand-400 to-transparent shadow-[0_0_12px_#22c55e] animate-bounce" style={{ top: '50%' }} />
              </div>
            </div>

            {/* Error or Initializing Backdrop */}
            {(isInitializing || cameraError) && (
              <div className="absolute inset-0 bg-slate-950/95 flex flex-col items-center justify-center p-6 text-center z-20">
                {isInitializing ? (
                  <>
                    <RefreshCw className="h-8 w-8 text-brand-400 animate-spin mb-3" />
                    <p className="text-sm font-medium text-slate-300">Initializing Gate Camera...</p>
                  </>
                ) : (
                  <>
                    <AlertCircle className="h-10 w-10 text-rose-400 mb-3" />
                    <p className="text-sm font-bold text-slate-100 mb-1">Camera Unavailable</p>
                    <p className="text-xs text-slate-400 mb-4">{cameraError}</p>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => selectedCameraId && startScanner(selectedCameraId)}
                    >
                      <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
                      Retry Camera
                    </Button>
                  </>
                )}
              </div>
            )}
          </>
        ) : (
          /* Manual Token Entry Mode */
          <div className="w-full h-full bg-slate-900/95 flex flex-col items-center justify-center p-6 text-center">
            <Keyboard className="h-8 w-8 text-brand-400 mb-3" />
            <h4 className="text-sm font-bold text-slate-100 mb-1">Manual Token Entry</h4>
            <p className="text-xs text-slate-400 mb-4">Type or paste raw visitor pass token</p>
            <form onSubmit={handleManualSubmit} className="w-full space-y-3">
              <Input
                placeholder="ep_..."
                value={manualToken}
                onChange={(e) => setManualToken(e.target.value)}
                autoFocus
              />
              <Button type="submit" variant="primary" size="sm" className="w-full" disabled={!manualToken.trim()}>
                Validate Token
              </Button>
            </form>
          </div>
        )}
      </div>

      {/* Control Buttons */}
      <div className="mt-4 flex items-center gap-3">
        {cameras.length > 1 && !isManualMode && (
          <Button variant="outline" size="sm" onClick={handleCameraSwitch}>
            <SwitchCamera className="h-4 w-4 mr-1.5" />
            Switch Camera ({cameras.length})
          </Button>
        )}
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setIsManualMode(!isManualMode)}
        >
          {isManualMode ? (
            <>
              <Camera className="h-4 w-4 mr-1.5" />
              Use Camera
            </>
          ) : (
            <>
              <Keyboard className="h-4 w-4 mr-1.5" />
              Manual Input
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
