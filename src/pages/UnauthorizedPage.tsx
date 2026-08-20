import { Link } from 'react-router-dom';
import { ShieldAlert, ArrowLeft } from 'lucide-react';

import { Button } from '../components/ui/Button';

export function UnauthorizedPage() {
  return (
    <div className="min-h-screen bg-navy-950 flex flex-col items-center justify-center p-4 text-center">
      <div className="w-16 h-16 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center text-rose-400 mb-4">
        <ShieldAlert className="w-8 h-8" />
      </div>
      <h1 className="text-3xl font-black text-white mb-2">Access Restricted</h1>
      <p className="text-sm text-slate-400 max-w-md mb-6">
        Your current staff account does not have sufficient role privileges to view this section.
      </p>
      <div className="flex gap-3">
        <Link to="/">
          <Button variant="secondary" size="sm">
            <ArrowLeft className="h-4 w-4 mr-1.5" />
            Home
          </Button>
        </Link>
        <Link to="/login">
          <Button variant="primary" size="sm">
            Switch Staff Account
          </Button>
        </Link>
      </div>
    </div>
  );
}
