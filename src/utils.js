// ---- Tarih yardımcıları (yerel saat dilimine göre "YYYY-AA-GG") ----
const pad = (n) => String(n).padStart(2, '0');

export const toDateStr = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayStr = () => toDateStr(new Date());
export const parseDate = (s) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const addDays = (s, n) => {
  const d = parseDate(s);
  d.setDate(d.getDate() + n);
  return toDateStr(d);
};
export const diffDays = (a, b) => Math.round((parseDate(b) - parseDate(a)) / 86400000);
export const startOfWeek = (s) => {
  const d = parseDate(s);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); // Pazartesi
  return toDateStr(d);
};
export const formatLong = (s) =>
  parseDate(s).toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long' });
export const formatShort = (s) => parseDate(s).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' });
export const weekdayShort = (s) => parseDate(s).toLocaleDateString('tr-TR', { weekday: 'short' });

export function relativeDayLabel(s, today) {
  const d = diffDays(today, s);
  if (d === 0) return 'Bugün';
  if (d === -1) return 'Dün';
  if (d === 1) return 'Yarın';
  return formatLong(s);
}

// ---- Kullanıcı adı: büyük/küçük harf ve Türkçe karakter duyarsız ----
export function normalizeUsername(s) {
  return String(s || '')
    .trim()
    .replace(/İ/g, 'i')
    .replace(/I/g, 'i')
    .toLowerCase()
    .replace(/ı/g, 'i')
    .replace(/ş/g, 's')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/\s+/g, '');
}
export const isValidUsername = (s) => /^[a-z0-9._-]{2,30}$/.test(s);

export const uid = () =>
  typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

export const initials = (name) =>
  String(name || '?')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toLocaleUpperCase('tr-TR'))
    .join('');

export const byName = (a, b) => a.fullName.localeCompare(b.fullName, 'tr');

// ---- Ödev durumu ----
export function statusOf(a, today) {
  if (a.feedbackTag) return 'reviewed';
  if (a.completed) return 'waiting';
  if (a.date < today) return 'missed';
  return 'pending';
}

// ---- Öğrenci istatistikleri ----
// Seri: ödevi olan günlerden, tüm ödevleri tamamlanan ardışık günlerin sayısı.
// Ödev olmayan günler seriyi bozmaz; bugün henüz bitmediyse seri dünden sayılır.
export function studentStats(list, today) {
  const upToToday = list.filter((a) => a.date <= today);
  const total = upToToday.length;
  const done = upToToday.filter((a) => a.completed).length;
  const percent = total ? Math.round((done / total) * 100) : 0;

  const byDate = {};
  upToToday.forEach((a) => (byDate[a.date] ||= []).push(a));
  const dates = Object.keys(byDate).sort();
  const dayDone = (d) => byDate[d].every((a) => a.completed);

  let streak = 0;
  for (let i = dates.length - 1; i >= 0; i--) {
    const d = dates[i];
    if (dayDone(d)) streak++;
    else if (d === today) continue;
    else break;
  }

  let best = 0;
  let run = 0;
  dates.forEach((d) => {
    if (dayDone(d)) {
      run++;
      best = Math.max(best, run);
    } else if (d !== today) run = 0;
  });

  return {
    total,
    done,
    pending: total - done,
    percent,
    streak,
    best,
    excellent: list.filter((a) => a.feedbackTag === 'mukemmel').length,
  };
}
