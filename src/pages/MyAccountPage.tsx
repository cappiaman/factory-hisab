import React, { useEffect, useState } from 'react';
import {
  Calendar,
  CreditCard,
  Eye,
  FileText,
  KeyRound,
  ShieldCheck,
  Trash2,
  Upload,
  User,
} from 'lucide-react';
import { useAuth } from '@/store/useAuthStore';
import { useERP } from '@/store/useERPStore';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { formatDateShort, generateId, todayISO } from '@/lib/format';
import { Badge, Button, Card, PageHeader } from '@/components/ui/Atelier';

interface UserDoc {
  id: string;
  name: string;
  category: 'Aadhaar Card' | 'PAN / ID' | 'Bank Passbook' | 'Contract' | 'Other';
  dataUrl: string;
  uploadedAt: string;
}

function loadUserDocs(userId: string): UserDoc[] {
  try {
    const raw = localStorage.getItem(`vastraledger_user_docs_${userId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveUserDocs(userId: string, docs: UserDoc[]) {
  try {
    localStorage.setItem(`vastraledger_user_docs_${userId}`, JSON.stringify(docs));
  } catch {
    // ignore quota issues
  }
}

export const MyAccountPage: React.FC = () => {
  const { currentUser, resetUserPassword } = useAuth();
  const { state, updateEmployee, pushToast } = useERP();

  // Link to Employee directory record if names match
  const matchedEmp = state.employees.find(
    (e) => e.name.trim().toLowerCase() === (currentUser?.fullName || '').trim().toLowerCase()
  );

  // Personal & Aadhaar / Bank state
  const [phone, setPhone] = useState(matchedEmp?.phone || '');
  const [aadhaar, setAadhaar] = useState(matchedEmp?.aadhaarNumber || '');
  const [bankName, setBankName] = useState(matchedEmp?.bankName || '');
  const [bankAcc, setBankAcc] = useState(matchedEmp?.bankAccountNo || '');
  const [ifsc, setIfsc] = useState(matchedEmp?.ifscCode || '');
  const [upi, setUpi] = useState(matchedEmp?.bankOrUpi || '');
  const [address, setAddress] = useState(matchedEmp?.address || '');
  const [showAadhaar, setShowAadhaar] = useState(false);

  // Password Reset state
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [pwdBusy, setPwdBusy] = useState(false);

  // Uploaded documents & contracts state
  const [docs, setDocs] = useState<UserDoc[]>([]);
  const [uploadCat, setUploadCat] = useState<UserDoc['category']>('Aadhaar Card');
  const [contractTitle, setContractTitle] = useState('');

  useEffect(() => {
    if (!currentUser) return;
    setDocs(loadUserDocs(currentUser.id));
    // Load any saved self-profile extras for users not in Employee Directory
    try {
      const raw = localStorage.getItem(`vastraledger_user_kyc_${currentUser.id}`);
      if (raw && !matchedEmp) {
        const k = JSON.parse(raw);
        setPhone(k.phone || '');
        setAadhaar(k.aadhaar || '');
        setBankName(k.bankName || '');
        setBankAcc(k.bankAcc || '');
        setIfsc(k.ifsc || '');
        setUpi(k.upi || '');
        setAddress(k.address || '');
      }
    } catch {
      // ignore
    }
  }, [currentUser?.id, matchedEmp]);

  if (!currentUser) return null;

  const joiningDate = currentUser.createdAt ? currentUser.createdAt.slice(0, 10) : todayISO();

  const handleSaveKyc = () => {
    if (matchedEmp) {
      updateEmployee(matchedEmp.id, {
        phone: phone.trim(),
        aadhaarNumber: aadhaar.trim() || undefined,
        bankName: bankName.trim() || undefined,
        bankAccountNo: bankAcc.trim() || undefined,
        ifscCode: ifsc.trim().toUpperCase() || undefined,
        bankOrUpi: upi.trim(),
        address: address.trim() || undefined,
      });
    } else {
      try {
        localStorage.setItem(
          `vastraledger_user_kyc_${currentUser.id}`,
          JSON.stringify({ phone, aadhaar, bankName, bankAcc, ifsc, upi, address })
        );
      } catch {
        // ignore
      }
      pushToast({ title: 'Personal & Aadhaar details saved', tone: 'success' });
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPwd.length < 6) {
      pushToast({ title: 'Password must be at least 6 characters', tone: 'warning' });
      return;
    }
    if (newPwd !== confirmPwd) {
      pushToast({ title: 'Passwords do not match', tone: 'warning' });
      return;
    }
    setPwdBusy(true);
    try {
      if (isSupabaseConfigured && supabase) {
        const { error } = await supabase.auth.updateUser({ password: newPwd });
        if (error) {
          pushToast({ title: 'Could not update password', description: error.message, tone: 'error' });
          return;
        }
      } else {
        resetUserPassword(currentUser.id, newPwd);
      }
      setNewPwd('');
      setConfirmPwd('');
      pushToast({ title: 'Password updated successfully!', tone: 'success' });
    } finally {
      setPwdBusy(false);
    }
  };

  const handleFileUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    forcedCat?: UserDoc['category']
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const cat = forcedCat || uploadCat;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const newDoc: UserDoc = {
        id: generateId('doc'),
        name: forcedCat === 'Contract' && contractTitle.trim() ? contractTitle.trim() : file.name,
        category: cat,
        dataUrl: reader.result,
        uploadedAt: todayISO(),
      };
      const updated = [newDoc, ...docs];
      setDocs(updated);
      saveUserDocs(currentUser.id, updated);
      setContractTitle('');
      pushToast({ title: `Uploaded "${newDoc.name}"`, tone: 'success' });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleDeleteDoc = (id: string) => {
    const updated = docs.filter((d) => d.id !== id);
    setDocs(updated);
    saveUserDocs(currentUser.id, updated);
    pushToast({ title: 'Document removed', tone: 'info' });
  };

  const personalDocs = docs.filter((d) => d.category !== 'Contract');
  const contractDocs = docs.filter((d) => d.category === 'Contract');

  const maskedAadhaar = aadhaar
    ? aadhaar.replace(/\s+/g, '').length >= 4
      ? `XXXX XXXX ${aadhaar.replace(/\s+/g, '').slice(-4)}`
      : aadhaar
    : 'Not added yet';

  return (
    <div className="space-y-5">
      <PageHeader
        title="My Account"
        subtitle="Your profile, joining date, Aadhaar & bank details, password reset, documents, and contracts."
      />

      {/* Profile Header Summary */}
      <Card className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <span className="w-14 h-14 rounded-2xl bg-navy-soft text-navy font-bold text-xl flex items-center justify-center shrink-0">
            {currentUser.fullName
              .split(' ')
              .map((p) => p[0])
              .join('')
              .slice(0, 2)
              .toUpperCase()}
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xl font-bold text-slate-ink truncate">{currentUser.fullName}</h2>
              <Badge tone="navy">{currentUser.role}</Badge>
              <Badge tone={currentUser.approvalStatus === 'approved' ? 'sage' : 'ochre'}>
                {currentUser.approvalStatus}
              </Badge>
            </div>
            <div className="text-xs text-slate-muted mt-0.5 truncate">{currentUser.email}</div>
          </div>
        </div>
        <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-canvas border border-border-warm shrink-0">
          <Calendar className="w-4 h-4 text-navy" />
          <div>
            <div className="text-[10px] text-slate-subtle uppercase tracking-wide font-semibold">Joining Date</div>
            <div className="text-sm font-bold text-slate-ink">{formatDateShort(joiningDate)}</div>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* 1. Basic Details, Aadhaar & Bank Info */}
        <Card className="space-y-3.5">
          <div className="flex items-center gap-2">
            <User className="w-4 h-4 text-navy" />
            <h3 className="text-base font-bold text-slate-ink">Basic Details, Aadhaar &amp; Bank Account</h3>
          </div>

          <div className="rounded-xl bg-canvas border border-border-warm p-3 flex items-center justify-between gap-2">
            <div>
              <div className="text-[10px] text-slate-subtle uppercase tracking-wide font-semibold flex items-center gap-1">
                <ShieldCheck className="w-3 h-3 text-sage-text" /> Aadhaar Card Status
              </div>
              <div className="text-sm font-bold text-slate-ink tabular-nums mt-0.5">
                {showAadhaar ? aadhaar || 'Not added yet' : maskedAadhaar}
              </div>
            </div>
            {aadhaar && (
              <button
                type="button"
                onClick={() => setShowAadhaar((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-medium text-navy hover:underline"
              >
                <Eye className="w-3.5 h-3.5" /> {showAadhaar ? 'Hide' : 'Show'}
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="atelier-label">Aadhaar Number (12 digits)</label>
              <input className="atelier-input tabular-nums" placeholder="XXXX XXXX XXXX" value={aadhaar} onChange={(e) => setAadhaar(e.target.value)} />
            </div>
            <div>
              <label className="atelier-label">Phone / WhatsApp</label>
              <input className="atelier-input tabular-nums" placeholder="+91 98..." value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>
            <div>
              <label className="atelier-label">Bank Name</label>
              <input className="atelier-input" placeholder="e.g. SBI, HDFC" value={bankName} onChange={(e) => setBankName(e.target.value)} />
            </div>
            <div>
              <label className="atelier-label">Account Number</label>
              <input className="atelier-input tabular-nums" placeholder="Bank A/C number" value={bankAcc} onChange={(e) => setBankAcc(e.target.value)} />
            </div>
            <div>
              <label className="atelier-label">IFSC Code</label>
              <input className="atelier-input uppercase" placeholder="SBIN0001234" value={ifsc} onChange={(e) => setIfsc(e.target.value.toUpperCase())} />
            </div>
            <div>
              <label className="atelier-label">UPI ID</label>
              <input className="atelier-input" placeholder="name@upi" value={upi} onChange={(e) => setUpi(e.target.value)} />
            </div>
            <div className="sm:col-span-2">
              <label className="atelier-label">Address</label>
              <input className="atelier-input" placeholder="Full residential address" value={address} onChange={(e) => setAddress(e.target.value)} />
            </div>
          </div>

          <Button variant="primary" onClick={handleSaveKyc}>Save My Details</Button>
        </Card>

        {/* 2. Reset Password */}
        <Card className="space-y-3.5 h-fit">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-navy" />
            <h3 className="text-base font-bold text-slate-ink">Change / Reset Password</h3>
          </div>
          <p className="text-xs text-slate-muted">
            Update your login password immediately. Minimum 6 characters required.
          </p>
          <form onSubmit={handleResetPassword} className="space-y-3">
            <div>
              <label className="atelier-label">New Password</label>
              <input
                type="password"
                className="atelier-input"
                placeholder="Enter new password"
                value={newPwd}
                onChange={(e) => setNewPwd(e.target.value)}
                autoComplete="new-password"
              />
            </div>
            <div>
              <label className="atelier-label">Confirm New Password</label>
              <input
                type="password"
                className="atelier-input"
                placeholder="Re-enter new password"
                value={confirmPwd}
                onChange={(e) => setConfirmPwd(e.target.value)}
                autoComplete="new-password"
              />
            </div>
            <Button type="submit" variant="primary" disabled={pwdBusy}>
              <KeyRound className="w-4 h-4" />
              {pwdBusy ? 'Updating…' : 'Update Password'}
            </Button>
          </form>
        </Card>
      </div>

      {/* 3. Uploaded Documents (Aadhaar, PAN, Bank Passbook, etc.) */}
      <Card className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-navy" />
            <div>
              <h3 className="text-base font-bold text-slate-ink">Uploaded Documents ({personalDocs.length})</h3>
              <p className="text-xs text-slate-muted">Aadhaar copy, PAN card, bank passbook, cancelled cheque, or ID proof.</p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <select
              className="atelier-input w-auto min-h-[38px] text-xs"
              value={uploadCat}
              onChange={(e) => setUploadCat(e.target.value as UserDoc['category'])}
            >
              <option value="Aadhaar Card">Aadhaar Card</option>
              <option value="PAN / ID">PAN / ID</option>
              <option value="Bank Passbook">Bank Passbook</option>
              <option value="Other">Other Document</option>
            </select>
            <label className="inline-flex items-center gap-1.5 rounded-full bg-navy hover:bg-navy-hover text-white px-4 py-2 text-xs font-medium cursor-pointer transition min-h-[38px]">
              <Upload className="w-3.5 h-3.5" /> Upload Document
              <input type="file" accept="image/*,.pdf" className="hidden" onChange={(e) => handleFileUpload(e)} />
            </label>
          </div>
        </div>

        {personalDocs.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border-strong bg-canvas py-6 text-center text-xs text-slate-subtle">
            No documents uploaded yet. Upload your Aadhaar card photo or PDF above.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {personalDocs.map((d) => (
              <div key={d.id} className="rounded-xl border border-border-warm bg-canvas p-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <Badge tone="navy">{d.category}</Badge>
                  <div className="text-xs font-semibold text-slate-ink truncate mt-1">{d.name}</div>
                  <div className="text-[10px] text-slate-subtle">Uploaded {formatDateShort(d.uploadedAt)}</div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <a href={d.dataUrl} download={d.name} className="px-2.5 py-1.5 rounded-lg bg-white border border-border-warm text-[11px] font-medium text-navy hover:bg-navy-soft">
                    View
                  </a>
                  <button type="button" onClick={() => handleDeleteDoc(d.id)} className="p-1.5 rounded-lg text-slate-subtle hover:text-terracotta-text hover:bg-terracotta-bg">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* 4. Uploaded Contracts */}
      <Card className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-navy" />
            <div>
              <h3 className="text-base font-bold text-slate-ink">Uploaded Contracts ({contractDocs.length})</h3>
              <p className="text-xs text-slate-muted">Signed employment letters, karigar agreements, NDA, or rate contracts.</p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <input
              className="atelier-input w-48 min-h-[38px] text-xs"
              placeholder="Contract title (optional)"
              value={contractTitle}
              onChange={(e) => setContractTitle(e.target.value)}
            />
            <label className="inline-flex items-center gap-1.5 rounded-full bg-navy hover:bg-navy-hover text-white px-4 py-2 text-xs font-medium cursor-pointer transition min-h-[38px]">
              <Upload className="w-3.5 h-3.5" /> Upload Contract
              <input type="file" accept="image/*,.pdf,.doc,.docx" className="hidden" onChange={(e) => handleFileUpload(e, 'Contract')} />
            </label>
          </div>
        </div>

        {contractDocs.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border-strong bg-canvas py-6 text-center text-xs text-slate-subtle">
            No contracts uploaded yet.
          </div>
        ) : (
          <div className="divide-y divide-border-warm">
            {contractDocs.map((c) => (
              <div key={c.id} className="py-2.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-ink truncate">{c.name}</div>
                  <div className="text-[11px] text-slate-subtle">Uploaded {formatDateShort(c.uploadedAt)}</div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <a href={c.dataUrl} download={c.name} className="px-3 py-1.5 rounded-lg bg-white border border-border-warm text-xs font-medium text-navy hover:bg-navy-soft">
                    Download
                  </a>
                  <button type="button" onClick={() => handleDeleteDoc(c.id)} className="p-1.5 rounded-lg text-slate-subtle hover:text-terracotta-text hover:bg-terracotta-bg">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
};
