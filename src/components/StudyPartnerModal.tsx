import React, { useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import { Check, Copy, Flame, Share2, UserPlus, Users, X } from 'lucide-react';
import { sanitizePlainText } from '../types/timetable';
import {
  loadEncryptedLocalJson,
  saveEncryptedLocalJson,
} from '../utils/cryptoSecurity';

interface StudyPartnerModalProps {
  open: boolean;
  onClose: () => void;
  user: User | null;
  studyStreak: number;
  onNotify: (message: string) => void;
}

interface LocalPartnerInfo {
  partnerName: string;
  partnerCode: string;
  dailyGoalHours: number;
}

const PARTNER_STORAGE_KEY = 'cadence-study-partner-v1';

async function loadLocalPartner(): Promise<LocalPartnerInfo> {
  const defaults: LocalPartnerInfo = {
    partnerName: '',
    partnerCode: '',
    dailyGoalHours: 8,
  };
  try {
    const parsed = await loadEncryptedLocalJson<Partial<LocalPartnerInfo>>(
      PARTNER_STORAGE_KEY,
    );
    if (!parsed) return defaults;
    return {
      partnerName:
        typeof parsed.partnerName === 'string'
          ? sanitizePlainText(parsed.partnerName, 60)
          : '',
      partnerCode:
        typeof parsed.partnerCode === 'string'
          ? sanitizePlainText(parsed.partnerCode, 32).toUpperCase()
          : '',
      dailyGoalHours:
        typeof parsed.dailyGoalHours === 'number' && Number.isFinite(parsed.dailyGoalHours)
          ? Math.max(1, Math.min(18, Math.round(parsed.dailyGoalHours)))
          : 8,
    };
  } catch {
    return defaults;
  }
}

export const StudyPartnerModal: React.FC<StudyPartnerModalProps> = ({
  open,
  onClose,
  user,
  studyStreak,
  onNotify,
}) => {
  const [partnerName, setPartnerName] = useState('');
  const [partnerCode, setPartnerCode] = useState('');
  const [dailyGoalHours, setDailyGoalHours] = useState(8);
  const [copiedType, setCopiedType] = useState<'code' | 'invite' | null>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;
    void loadLocalPartner().then((saved) => {
      if (!active) return;
      setPartnerName(saved.partnerName);
      setPartnerCode(saved.partnerCode);
      setDailyGoalHours(saved.dailyGoalHours);
    });
    setCopiedType(null);
    return () => {
      active = false;
    };
  }, [open]);

  const inviteCode = useMemo(() => {
    if (user?.uid) {
      return `PREP-${user.uid.slice(0, 6).toUpperCase()}`;
    }
    return 'PREP-STUDY';
  }, [user?.uid]);

  if (!open) return null;

  const displayName =
    user?.displayName || user?.email?.split('@')[0] || 'PrepSchedule Student';

  const shareMessage = `Join me on PrepSchedule! My Study Invite Code: ${inviteCode} | Current Streak: ${studyStreak} day(s). Open app: ${window.location.origin}`;

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(inviteCode);
      setCopiedType('code');
      onNotify(`Invite code ${inviteCode} copied!`);
      window.setTimeout(() => setCopiedType((c) => (c === 'code' ? null : c)), 2000);
    } catch {
      onNotify('Copy failed — please select and copy the code manually.');
    }
  };

  const handleCopyInvite = async () => {
    try {
      if (typeof navigator.share === 'function') {
        await navigator.share({
          title: 'PrepSchedule — Study Partner Invite',
          text: shareMessage,
          url: window.location.origin,
        });
        onNotify('Study partner invite shared!');
        return;
      }
    } catch {
      // Fall back to clipboard copy when share sheet is dismissed or unavailable
    }

    try {
      await navigator.clipboard.writeText(shareMessage);
      setCopiedType('invite');
      onNotify('Invite link & message copied to clipboard!');
      window.setTimeout(() => setCopiedType((c) => (c === 'invite' ? null : c)), 2000);
    } catch {
      onNotify('Could not access clipboard.');
    }
  };

  const handleSavePartner = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = sanitizePlainText(partnerName, 60);
    const cleanCode = sanitizePlainText(partnerCode, 32).toUpperCase();
    const cleanHours = Math.max(1, Math.min(18, Math.round(dailyGoalHours || 8)));
    try {
      await saveEncryptedLocalJson(PARTNER_STORAGE_KEY, {
        partnerName: cleanName,
        partnerCode: cleanCode,
        dailyGoalHours: cleanHours,
      });
      onNotify(
        cleanName
          ? `Study partner "${cleanName}" saved locally!`
          : 'Study partner preferences saved locally!',
      );
      onClose();
    } catch {
      onNotify('Unable to save partner settings in this browser.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="study-partner-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="theme-surface border rounded-t-3xl sm:rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b theme-border flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-accent-soft text-accent flex items-center justify-center shrink-0">
              <Users className="w-4 h-4" />
            </div>
            <div>
              <h2 id="study-partner-modal-title" className="text-base font-bold theme-text">
                Study Partner &amp; Invite Code
              </h2>
              <p className="text-xs theme-muted">
                Share your invite code &amp; track an accountability buddy
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close Study Partner dialog"
            onClick={onClose}
            className="p-2 theme-inset border rounded-lg theme-text hover:opacity-85 transition-colors tactile-btn"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5 max-h-[82vh] overflow-y-auto">
          {/* Personal Invite Code Card */}
          <div className="theme-inset border rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold theme-muted uppercase tracking-wider">
                Your Personal Invite Code
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-500 tabular-nums">
                <Flame className="w-3.5 h-3.5" />
                {studyStreak} day streak
              </span>
            </div>

            <div className="flex items-center gap-2">
              <div className="flex-1 theme-surface border rounded-xl px-3.5 py-2.5 font-mono text-base font-bold tracking-wider theme-text select-all tabular-nums">
                {inviteCode}
              </div>
              <button
                type="button"
                onClick={() => void handleCopyCode()}
                className="tactile-btn inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold theme-surface border theme-text rounded-xl hover:border-accent transition-colors whitespace-nowrap shrink-0"
              >
                {copiedType === 'code' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-accent" />
                    <span>Copy Code</span>
                  </>
                )}
              </button>
            </div>

            <p className="text-[11px] theme-muted leading-relaxed">
              Signed in as <strong className="theme-text">{displayName}</strong>. Send this invite code to a classmate or exam buddy so you both follow the same daily timetable targets.
            </p>

            <button
              type="button"
              onClick={() => void handleCopyInvite()}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold btn-accent rounded-xl transition-colors"
            >
              {copiedType === 'invite' ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>Invite Link Copied!</span>
                </>
              ) : (
                <>
                  <Share2 className="w-4 h-4" />
                  <span>Share Invite Link &amp; Message</span>
                </>
              )}
            </button>
          </div>

          {/* Local Accountability Partner Form (keeps Firestore collections untouched) */}
          <form onSubmit={(e) => void handleSavePartner(e)} className="theme-inset border rounded-xl p-4 space-y-3.5">
            <div className="flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-accent shrink-0" />
              <h3 className="text-sm font-semibold theme-text">
                Accountability Partner Note
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-medium theme-muted">Partner Name</span>
                <input
                  type="text"
                  maxLength={60}
                  value={partnerName}
                  onChange={(e) => setPartnerName(e.target.value)}
                  placeholder="e.g., Rahul Sharma"
                  className="w-full theme-surface border rounded-lg px-3 py-2 text-xs theme-text focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium theme-muted">Partner Invite Code</span>
                <input
                  type="text"
                  maxLength={32}
                  value={partnerCode}
                  onChange={(e) => setPartnerCode(e.target.value.toUpperCase())}
                  placeholder="e.g., MDR-9A4C2E"
                  className="w-full theme-surface border rounded-lg px-3 py-2 text-xs font-mono theme-text focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-medium theme-muted">
                Shared Daily Study Goal (hours)
              </span>
              <input
                type="number"
                min={1}
                max={18}
                value={dailyGoalHours}
                onChange={(e) => setDailyGoalHours(Number(e.target.value))}
                className="w-28 theme-surface border rounded-lg px-3 py-2 text-xs font-mono theme-text tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </label>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 text-xs font-medium theme-surface border rounded-lg theme-text hover:opacity-85"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold btn-accent rounded-lg"
              >
                Save Partner
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
