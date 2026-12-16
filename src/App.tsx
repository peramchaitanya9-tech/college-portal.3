/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import { apiRequest, getStoredToken, setStoredToken } from './lib/api.ts';
import type { PortalUser } from './types/portal.ts';
import { LoginScreen } from './components/LoginScreen.tsx';
import { PortalWorkspace } from './components/PortalWorkspace.tsx';

export default function App() {
  const [user, setUser] = useState<PortalUser | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);

  useEffect(() => {
    let active = true;
    const restoreSession = async () => {
      try {
        const res = await apiRequest<{ user: PortalUser }>('/api/auth/me');
        if (active) {
          setUser(res.user);
        }
      } catch {
        if (getStoredToken()) {
          setStoredToken(null);
        }
      } finally {
        if (active) {
          setCheckingAuth(false);
        }
      }
    };
    restoreSession();
    return () => {
      active = false;
    };
  }, []);

  const handleLogout = async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // Ignore logout network error
    }
    setStoredToken(null);
    setUser(null);
  };

  if (checkingAuth) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
        <div className="border border-slate-200 bg-white px-8 py-6 text-sm font-medium text-slate-700">
          Loading Narasaraopet Engineering College Portal...
        </div>
      </div>
    );
  }

  if (!user) {
    return <LoginScreen onLoginSuccess={setUser} />;
  }

  return <PortalWorkspace user={user} onLogout={handleLogout} />;
}
