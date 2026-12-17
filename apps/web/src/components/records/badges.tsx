import type { CodeLabel, TextLevel } from '@resqyn/shared';
import { Badge } from '@/components/ui/badge';

const TEXT_LEVEL: Record<
  TextLevel,
  { tone: 'info' | 'success' | 'neutral'; short: string; long: string }
> = {
  abstract: { tone: 'info', short: 'Abstract', long: 'Abstract only' },
  open_access_full_text: { tone: 'success', short: 'Open text', long: 'Open full text' },
  title_only: { tone: 'neutral', short: 'Title only', long: 'Title only' },
};

export function textLevelLabel(level: TextLevel): string {
  return TEXT_LEVEL[level].long;
}

export function TextLevelBadge({ level }: { level: TextLevel }) {
  const { tone, short } = TEXT_LEVEL[level];
  return <Badge tone={tone}>{short}</Badge>;
}

/** "Not applicable" is a real value and "Not reported" means the source gave none: never merged. */
export function PhaseBadge({ phase }: { phase: CodeLabel }) {
  return <Badge tone={phase.code === 'UNKNOWN' ? 'warning' : 'info'}>{phase.label}</Badge>;
}

const STATUS_TONE: Record<string, 'success' | 'info' | 'warning' | 'danger' | 'neutral'> = {
  RECRUITING: 'success',
  ENROLLING_BY_INVITATION: 'success',
  NOT_YET_RECRUITING: 'info',
  ACTIVE_NOT_RECRUITING: 'info',
  COMPLETED: 'info',
  SUSPENDED: 'warning',
  TERMINATED: 'danger',
  WITHDRAWN: 'danger',
  UNKNOWN: 'neutral',
};

/** Unknown status stays "Unknown": it is never presented as completed. */
export function StatusBadge({ status }: { status: CodeLabel }) {
  return <Badge tone={STATUS_TONE[status.code] ?? 'neutral'}>{status.label}</Badge>;
}
