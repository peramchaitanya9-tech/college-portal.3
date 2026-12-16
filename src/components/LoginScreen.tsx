import React, { useState } from 'react';
import { ArrowRight, Eye, EyeOff, GraduationCap } from 'lucide-react';
import type { PortalUser } from '../types/portal.ts';
import { apiRequest, setStoredToken } from '../lib/api.ts';

interface LoginScreenProps {
  onLoginSuccess: (user: PortalUser) => void;
}

const NEC_LOGO_URL = '/src/assets/images/nec_college_logo_1797407613986.jpg';
const NEC_CAMPUS_URL = '/src/assets/images/nec_campus_hero_1797407614183.jpg';

export const LoginScreen: React.FC<LoginScreenProps> = ({ onLoginSuccess }) => {
  const [regNo, setRegNo] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [logoError, setLogoError] = useState(false);
  const [campusError, setCampusError] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmedReg = regNo.trim();
    if (!trimmedReg || !password) {
      setError('Enter both your registration number and password.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await apiRequest<{ user: PortalUser; token: string }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ regNo: trimmedReg, password }),
      });
      setStoredToken(result.token);
      onLoginSuccess(result.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  const fillCredential = (demoReg: string, demoPass: string) => {
    setRegNo(demoReg);
    setPassword(demoPass);
    setError(null);
  };

  return (
    <div className="min-h-screen w-full grid grid-cols-1 lg:grid-cols-12 bg-[#F8FAFC]">
      {/* Left Institutional Showcase Panel */}
      <div className="relative lg:col-span-7 min-h-[300px] lg:min-h-screen bg-[#0B1F3A] overflow-hidden flex flex-col justify-between">
        {!campusError ? (
          <img
            src={NEC_CAMPUS_URL}
            alt="Narasaraopet Engineering College Campus"
            referrerPolicy="no-referrer"
            onError={() => setCampusError(true)}
            className="absolute inset-0 w-full h-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-[#0B1F3A] via-[#132E54] to-[#1E3A5F]" />
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-[#0B1F3A]/95 via-[#0B1F3A]/55 to-[#0B1F3A]/35" />

        <div className="relative z-10 p-8 lg:p-12 flex items-center gap-4">
          <div className="w-16 h-16 bg-white border border-white/20 p-1 shrink-0 flex items-center justify-center">
            {!logoError ? (
              <img
                src={NEC_LOGO_URL}
                alt="Narasaraopet Engineering College Emblem"
                referrerPolicy="no-referrer"
                onError={() => setLogoError(true)}
                className="w-full h-full object-contain"
              />
            ) : (
              <GraduationCap className="w-8 h-8 text-[#0B1F3A]" />
            )}
          </div>
          <div className="text-white">
            <p className="text-xs tracking-wide text-[#FCD34D] font-medium">
              Autonomous · Affiliated to JNTUK
            </p>
            <h2 className="text-xl lg:text-2xl font-bold tracking-tight">
              Narasaraopet Engineering College
            </h2>
          </div>
        </div>

        <div className="relative z-10 p-8 lg:p-12 max-w-2xl">
          <h1 className="text-3xl lg:text-4xl font-bold text-white tracking-tight leading-tight text-balance">
            Academic Records, Department Timetables &amp; Student Vault
          </h1>
          <p className="mt-4 text-sm lg:text-base text-slate-200 leading-relaxed max-w-xl">
            Access section-wise class schedules assigned by faculty, live attendance registers,
            semester examination results, and verified institutional certificates from one unified
            portal.
          </p>
          <div className="mt-8 pt-6 border-t border-white/20 grid grid-cols-2 sm:grid-cols-4 gap-6 text-white">
            <div>
              <p className="font-mono text-lg font-semibold tabular-nums">7</p>
              <p className="text-xs text-slate-300 mt-0.5">Engineering Depts</p>
            </div>
            <div>
              <p className="font-mono text-lg font-semibold tabular-nums">A · B · C</p>
              <p className="text-xs text-slate-300 mt-0.5">Section Schedules</p>
            </div>
            <div>
              <p className="font-mono text-lg font-semibold tabular-nums">1998</p>
              <p className="text-xs text-slate-300 mt-0.5">Established</p>
            </div>
            <div>
              <p className="font-mono text-lg font-semibold tabular-nums">NAAC A+</p>
              <p className="text-xs text-slate-300 mt-0.5">Accreditation</p>
            </div>
          </div>
        </div>
      </div>

      {/* Right Rectangular Login Panel */}
      <div className="lg:col-span-5 flex items-center justify-center p-6 sm:p-10 lg:p-14 bg-white border-t lg:border-t-0 lg:border-l border-slate-200">
        <div className="w-full max-w-md">
          <div className="flex items-center gap-3.5 pb-6 border-b border-slate-200">
            <div className="w-12 h-12 border border-slate-200 bg-white p-1 shrink-0 flex items-center justify-center">
              {!logoError ? (
                <img
                  src={NEC_LOGO_URL}
                  alt="NEC Seal"
                  referrerPolicy="no-referrer"
                  onError={() => setLogoError(true)}
                  className="w-full h-full object-contain"
                />
              ) : (
                <GraduationCap className="w-6 h-6 text-[#0B1F3A]" />
              )}
            </div>
            <div>
              <p className="text-xs font-medium text-[#B45309]">NEC Student &amp; Faculty Sign In</p>
              <h2 className="text-xl font-bold text-[#0F172A] tracking-tight">
                Narasaraopet Engineering College
              </h2>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="mt-8 space-y-5">
            <div>
              <label
                htmlFor="regNo"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                Registration Number
              </label>
              <input
                id="regNo"
                type="text"
                autoComplete="username"
                value={regNo}
                onChange={(e) => setRegNo(e.target.value)}
                placeholder="e.g. 23471A0501 or NEC-ADMIN-01"
                className="w-full h-11 px-3.5 bg-white border border-slate-300 rounded-none font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0B1F3A] focus:ring-1 focus:ring-[#0B1F3A]"
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full h-11 pl-3.5 pr-11 bg-white border border-slate-300 rounded-none text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0B1F3A] focus:ring-1 focus:ring-[#0B1F3A]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-0 top-0 h-11 w-11 flex items-center justify-center text-slate-500 hover:text-slate-800"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="p-3 border border-red-300 bg-red-50 text-red-800 text-sm"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-11 px-5 bg-[#0B1F3A] hover:bg-[#132E54] disabled:opacity-60 text-white font-semibold text-sm rounded-none flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <span>{submitting ? 'Verifying...' : 'Next'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {/* Quick Demo Access */}
          <div className="mt-8 pt-6 border-t border-slate-200">
            <p className="text-xs font-medium text-slate-500 mb-3">
              Demo Credentials — Click to auto-fill
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => fillCredential('23471A0501', 'nec@2026')}
                className="text-left p-3 border border-slate-200 hover:border-[#0B1F3A] hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <p className="text-xs font-semibold text-[#0B1F3A]">Student Login</p>
                <p className="font-mono text-xs text-slate-600 mt-1">23471A0501</p>
                <p className="font-mono text-xs text-slate-400">Pass: nec@2026</p>
              </button>

              <button
                type="button"
                onClick={() => fillCredential('NEC-ADMIN-01', 'admin@2026')}
                className="text-left p-3 border border-slate-200 hover:border-[#B45309] hover:bg-amber-50/40 transition-colors cursor-pointer"
              >
                <p className="text-xs font-semibold text-[#B45309]">Admin / Faculty Login</p>
                <p className="font-mono text-xs text-slate-600 mt-1">NEC-ADMIN-01</p>
                <p className="font-mono text-xs text-slate-400">Pass: admin@2026</p>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
