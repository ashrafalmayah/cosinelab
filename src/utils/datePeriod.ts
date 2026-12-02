export function getCurrentMonthKey(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function getTodayDateInput(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function normalizeDigits(input: string): string {
  return input
    .replace(/[\u200e\u200f]/g, '')
    .replace(/[\u0660-\u0669]/g, ch => String(ch.charCodeAt(0) - 0x0660))
    .replace(/[\u06f0-\u06f9]/g, ch => String(ch.charCodeAt(0) - 0x06f0));
}

export function extractMonthKey(dateStr?: string, createdAt?: string): string | null {
  if (createdAt) {
    const parsed = new Date(createdAt);
    if (!Number.isNaN(parsed.getTime())) {
      return getCurrentMonthKey(parsed);
    }
  }

  if (!dateStr) return null;
  const normalized = normalizeDigits(dateStr).trim();

  // Matches YYYY-MM-DD or YYYY/MM/DD
  const ymdMatch = normalized.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (ymdMatch) {
    const year = ymdMatch[1];
    const monthNum = Number(ymdMatch[2]);
    if (monthNum >= 1 && monthNum <= 12) {
      return `${year}-${String(monthNum).padStart(2, '0')}`;
    }
  }

  // Matches D/M/YYYY or DD/MM/YYYY (ar-EG locale format)
  const dmyMatch = normalized.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (dmyMatch) {
    const year = dmyMatch[3];
    const monthNum = Number(dmyMatch[2]);
    if (monthNum >= 1 && monthNum <= 12) {
      return `${year}-${String(monthNum).padStart(2, '0')}`;
    }
  }

  const fallback = new Date(normalized);
  if (!Number.isNaN(fallback.getTime())) {
    return getCurrentMonthKey(fallback);
  }

  return null;
}

export function formatMonthLabel(monthKey: string): string {
  if (monthKey === 'all') return 'كل الفترات';
  const match = monthKey.match(/^(\d{4})-(\d{2})$/);
  if (!match) return monthKey;
  const year = Number(match[1]);
  const month = Number(match[2]);
  try {
    return new Intl.DateTimeFormat('ar-EG', {
      month: 'long',
      year: 'numeric'
    }).format(new Date(year, month - 1, 1));
  } catch {
    return monthKey;
  }
}
