import React, { useCallback, useEffect, useState } from 'react';
import { Download, FileCheck2, Printer, Trash2, Upload, X } from 'lucide-react';
import {
  type CertificateCategory,
  type CertificateRecord,
  type PortalUser,
} from '../types/portal.ts';
import { apiRequest } from '../lib/api.ts';

interface CertificatesModuleProps {
  user: PortalUser;
}

const CATEGORIES: CertificateCategory[] = [
  'Academic Memo',
  'Bonafide',
  'Internship',
  'Workshop',
  'Course Completion',
  'Merit',
];

export const CertificatesModule: React.FC<CertificatesModuleProps> = ({ user }) => {
  const [certificates, setCertificates] = useState<CertificateRecord[]>([]);
  const [students, setStudents] = useState<PortalUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [targetRegNo, setTargetRegNo] = useState<string>(
    user.role === 'student' ? user.regNo : '23471A0501'
  );
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<CertificateCategory>('Course Completion');
  const [issuer, setIssuer] = useState('Narasaraopet Engineering College');
  const [issueDate, setIssueDate] = useState(new Date().toISOString().slice(0, 10));
  const [credentialId, setCredentialId] = useState('');
  const [fileName, setFileName] = useState<string | undefined>(undefined);
  const [fileType, setFileType] = useState<string | undefined>(undefined);
  const [fileDataUrl, setFileDataUrl] = useState<string | undefined>(undefined);

  const [previewCert, setPreviewCert] = useState<CertificateRecord | null>(null);

  const loadCertificates = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const certRes = await apiRequest<{ certificates: CertificateRecord[] }>('/api/certificates');
      setCertificates(certRes.certificates);
      if (user.role === 'admin') {
        const rosterRes = await apiRequest<{ students: PortalUser[] }>('/api/students');
        setStudents(rosterRes.students);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load certificates.');
    } finally {
      setLoading(false);
    }
  }, [user.role]);

  useEffect(() => {
    loadCertificates();
  }, [loadCertificates]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) {
      setFileName(undefined);
      setFileType(undefined);
      setFileDataUrl(undefined);
      return;
    }
    if (file.size > 600 * 1024) {
      setError('Certificate attachment must be under 600 KB.');
      e.target.value = '';
      return;
    }
    setError(null);
    const reader = new FileReader();
    reader.onload = () => {
      setFileName(file.name);
      setFileType(file.type);
      setFileDataUrl(typeof reader.result === 'string' ? reader.result : undefined);
    };
    reader.readAsDataURL(file);
  };

  const handleStoreCertificate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      await apiRequest('/api/certificates', {
        method: 'POST',
        body: JSON.stringify({
          regNo: user.role === 'admin' ? targetRegNo : user.regNo,
          title,
          category,
          issuer,
          issueDate,
          credentialId,
          fileName,
          fileType,
          fileDataUrl,
        }),
      });
      setTitle('');
      setCredentialId('');
      setFileName(undefined);
      setFileType(undefined);
      setFileDataUrl(undefined);
      setFeedback('Certificate stored safely in the college vault.');
      await loadCertificates();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to store certificate.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setError(null);
    try {
      await apiRequest(`/api/certificates/${encodeURIComponent(id)}`, { method: 'DELETE' });
      setFeedback('Certificate removed from vault.');
      await loadCertificates();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove certificate.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Store Certificate Form */}
      <div className="bg-white border border-slate-200 p-6">
        <div className="flex items-center gap-2 text-xs font-medium text-[#B45309]">
          <FileCheck2 className="w-4 h-4" />
          <span>Certificate Storage Vault</span>
        </div>
        <h2 className="text-xl font-bold text-[#0F172A] mt-1">
          {user.role === 'admin'
            ? 'Issue & Store Student Certificates'
            : 'Store Your Academic & Achievement Certificates'}
        </h2>
        <p className="text-sm text-slate-600 mt-1">
          Archive official grade memos, bonafide certificates, internships, and technical badges in
          rectangular digital records.
        </p>

        <form onSubmit={handleStoreCertificate} className="mt-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {user.role === 'admin' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Student Registration No.
                </label>
                <select
                  value={targetRegNo}
                  onChange={(e) => setTargetRegNo(e.target.value)}
                  className="w-full h-10 px-3 bg-white border border-slate-300 rounded-none font-mono text-sm"
                >
                  {students.map((s) => (
                    <option key={s.regNo} value={s.regNo}>
                      {s.regNo} — {s.name} ({s.department})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className={user.role === 'admin' ? 'lg:col-span-2' : 'lg:col-span-2'}>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Certificate Title
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Cloud Computing Internship Certificate"
                className="w-full h-10 px-3 bg-white border border-slate-300 rounded-none text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as CertificateCategory)}
                className="w-full h-10 px-3 bg-white border border-slate-300 rounded-none text-sm"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Issuing Authority
              </label>
              <input
                type="text"
                required
                value={issuer}
                onChange={(e) => setIssuer(e.target.value)}
                className="w-full h-10 px-3 bg-white border border-slate-300 rounded-none text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Issue Date</label>
              <input
                type="date"
                required
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
                className="w-full h-10 px-3 bg-white border border-slate-300 rounded-none font-mono text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Credential / Memo ID
              </label>
              <input
                type="text"
                required
                value={credentialId}
                onChange={(e) => setCredentialId(e.target.value)}
                placeholder="e.g. NEC-2026-841"
                className="w-full h-10 px-3 bg-white border border-slate-300 rounded-none font-mono text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Attach Document (Optional PDF / Image, max 600 KB)
              </label>
              <label className="h-10 px-3 border border-slate-300 bg-slate-50 hover:bg-slate-100 flex items-center justify-between text-sm text-slate-700 cursor-pointer">
                <span className="truncate">
                  {fileName ? `Attached: ${fileName}` : 'Choose PDF, PNG, or JPG file...'}
                </span>
                <Upload className="w-4 h-4 text-slate-500 shrink-0 ml-2" />
                <input
                  type="file"
                  accept=".pdf,image/png,image/jpeg,image/webp"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {feedback && (
            <div className="p-3 border border-emerald-300 bg-emerald-50 text-emerald-900 text-sm">
              {feedback}
            </div>
          )}

          {error && (
            <div className="p-3 border border-red-300 bg-red-50 text-red-800 text-sm">{error}</div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="h-10 px-6 bg-[#0B1F3A] hover:bg-[#132E54] disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
            >
              {saving ? 'Storing...' : 'Store Certificate'}
            </button>
          </div>
        </form>
      </div>

      {/* Rectangular Certificates Grid */}
      <div className="bg-white border border-slate-200 p-6">
        <div className="pb-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-900">
            Stored Certificates ({certificates.length})
          </h3>
        </div>

        {loading ? (
          <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="h-36 bg-slate-100 animate-pulse" />
            <div className="h-36 bg-slate-100 animate-pulse" />
          </div>
        ) : certificates.length === 0 ? (
          <div className="py-10 text-sm text-slate-500">
            No certificates stored yet. Use the form above to archive your first certificate.
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-4">
            {certificates.map((cert) => (
              <div
                key={cert.id}
                className="border border-slate-300 bg-white p-5 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span className="font-semibold text-[#B45309]">{cert.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{cert.issueDate}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{cert.regNo}</span>
                  </div>
                  <h4 className="text-base font-bold text-[#0F172A] mt-2 leading-snug">
                    {cert.title}
                  </h4>
                  <p className="text-sm text-slate-600 mt-1">{cert.issuer}</p>
                  <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                    <span>Student: {cert.studentName}</span>
                    <span className="font-mono text-slate-700">ID: {cert.credentialId}</span>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setPreviewCert(cert)}
                      className="h-9 px-3 border border-slate-300 hover:border-[#0B1F3A] text-xs font-semibold text-[#0B1F3A] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>View Record</span>
                    </button>

                    {cert.fileDataUrl && (
                      <a
                        href={cert.fileDataUrl}
                        download={cert.fileName || `${cert.credentialId}.pdf`}
                        className="h-9 px-3 bg-[#0B1F3A] text-white hover:bg-[#132E54] text-xs font-semibold inline-flex items-center gap-1.5"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download</span>
                      </a>
                    )}
                  </div>

                  {(user.role === 'admin' || cert.regNo === user.regNo) && (
                    <button
                      type="button"
                      onClick={() => handleDelete(cert.id)}
                      aria-label={`Delete ${cert.title}`}
                      className="h-9 px-3 border border-slate-200 hover:border-red-300 hover:text-red-700 text-xs font-medium text-slate-500 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Rectangular Official Certificate Preview Modal */}
      {previewCert && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white border-2 border-[#0B1F3A] w-full max-w-2xl p-8">
            <div className="flex items-start justify-between pb-4 border-b border-slate-200">
              <div>
                <p className="text-xs font-semibold text-[#B45309]">
                  Narasaraopet Engineering College · Verified Vault Record
                </p>
                <h3 className="text-xl font-bold text-[#0F172A] mt-1">{previewCert.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewCert(null)}
                aria-label="Close certificate preview"
                className="p-1.5 text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-6 border border-slate-300 p-6 bg-slate-50/50 space-y-4">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-xs text-slate-500">Recipient Name</p>
                  <p className="font-semibold text-slate-900 mt-0.5">{previewCert.studentName}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Registration Number</p>
                  <p className="font-mono font-semibold text-[#0B1F3A] mt-0.5">
                    {previewCert.regNo}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Department</p>
                  <p className="font-medium text-slate-900 mt-0.5">
                    {previewCert.department}
                    {previewCert.section ? ` · Section ${previewCert.section}` : ''}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Credential ID</p>
                  <p className="font-mono font-medium text-slate-900 mt-0.5">
                    {previewCert.credentialId}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Issuing Authority</p>
                  <p className="font-medium text-slate-900 mt-0.5">{previewCert.issuer}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Issue Date</p>
                  <p className="font-mono text-slate-900 mt-0.5">{previewCert.issueDate}</p>
                </div>
              </div>

              {previewCert.fileDataUrl && previewCert.fileType?.startsWith('image/') && (
                <div className="pt-4 border-t border-slate-200">
                  <img
                    src={previewCert.fileDataUrl}
                    alt={previewCert.title}
                    referrerPolicy="no-referrer"
                    className="max-h-72 mx-auto border border-slate-200 object-contain bg-white"
                  />
                </div>
              )}
            </div>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => window.print()}
                className="h-10 px-4 border border-slate-300 text-slate-700 hover:bg-slate-50 text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>Print</span>
              </button>
              <button
                type="button"
                onClick={() => setPreviewCert(null)}
                className="h-10 px-5 bg-[#0B1F3A] text-white text-sm font-semibold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
