import { Link } from 'react-router-dom';
import { FileQuestion, ArrowLeft } from 'lucide-react';

import { Button } from '../components/ui/Button';

export function NotFoundPage() {
  return (
    <div className="min-h-screen bg-navy-950 flex flex-col items-center justify-center p-4 text-center">
      <div className="w-16 h-16 rounded-2xl bg-slate-800 border border-slate-700 flex items-center justify-center text-slate-400 mb-4">
        <FileQuestion className="w-8 h-8" />
      </div>
      <h1 className="text-4xl font-black text-white mb-2 font-mono">404</h1>
      <h2 className="text-xl font-bold text-slate-200 mb-2">Page Not Found</h2>
      <p className="text-xs text-slate-400 max-w-sm mb-6">
        The requested verification route does not exist or has expired.
      </p>
      <Link to="/">
        <Button variant="secondary" size="sm">
          <ArrowLeft className="h-4 w-4 mr-1.5" />
          Back to EventPass Home
        </Button>
      </Link>
    </div>
  );
}
