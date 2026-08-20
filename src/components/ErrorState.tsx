import { AlertTriangle } from 'lucide-react';
import { Button } from './ui/Button';
import { cn } from '../lib/utils';


export interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  className?: string;
  actionText?: string;
}

export function ErrorState({
  title = 'Something went wrong',
  message,
  onRetry,
  className,
  actionText = 'Try Again',
}: ErrorStateProps) {
  return (
    <div className={cn('rounded-xl border border-rose-900/50 bg-rose-950/20 p-6 text-center backdrop-blur-sm', className)}>
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-500/10 text-rose-400 mb-4">
        <AlertTriangle className="h-6 w-6" />
      </div>
      <h3 className="text-base font-bold text-slate-100 mb-1">{title}</h3>
      <p className="text-sm text-slate-400 max-w-md mx-auto mb-6">{message}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          {actionText}
        </Button>
      )}
    </div>
  );
}
