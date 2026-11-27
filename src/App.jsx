import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award, BookOpen, Brain, CalendarDays, CalendarPlus, Check, ChevronLeft, ChevronRight, Circle, CircleAlert,
  CircleCheck, ClipboardList, Cloud, Flame, HardDrive, Hourglass, Inbox, Info, LayoutDashboard, LoaderCircle,
  LogOut, MessageSquare, Minus, Pencil, Plus, RefreshCw, Repeat, RotateCcw, ScrollText, Send, Star, ThumbsUp,
  Trash2, TrendingUp, UserPlus, Users, X,
} from 'lucide-react';
import { createStore, isCloud, makeAssignment } from './db';
import {
  addDays, byName, diffDays, formatLong, formatShort, initials, isValidUsername, normalizeUsername,
  relativeDayLabel, startOfWeek, statusOf, studentStats, todayStr, uid, weekdayShort,
} from './utils';

// ============================ Sabitler ============================
const SESSION_KEY = 'kuran-odev-takip:session';

const CATEGORIES = {
  okuma: { label: 'Yüzünden Okuma', hint: 'Cüz / Sayfa', icon: BookOpen, cls: 'bg-brand-soft text-brand', placeholder: 'Örn: Elif-Ba 14. sayfa okuma' },
  ezber: { label: 'Ezber', hint: 'Sure / Ayet', icon: Brain, cls: 'bg-gold-soft text-gold-dark', placeholder: 'Örn: Mülk Suresi 1-10. ayetler ezber' },
  tecvid: { label: 'Tecvid Kuralı', hint: 'Kural / Örnek', icon: ScrollText, cls: 'bg-[#E6EEF4] text-[#2C4A63]', placeholder: 'Örn: İhfa kuralı – 5 örnek bul' },
  tekrar: { label: 'Tekrar', hint: 'Önceki dersler', icon: Repeat, cls: 'bg-[#EFE9F3] text-[#5B3F6E]', placeholder: 'Örn: Fatiha ve Fil Suresi tekrarı' },
};

const FEEDBACK = {
  mukemmel: { label: 'Mükemmel', icon: Star, active: 'bg-brand text-white border-brand', soft: 'bg-brand-soft text-brand' },
  guzel: { label: 'Güzel', icon: ThumbsUp, active: 'bg-brand-light text-white border-brand-light', soft: 'bg-[#EAF3EE] text-brand-light' },
  tekrar: { label: 'Tekrar Gerekli', icon: RotateCcw, active: 'bg-gold-dark text-white border-gold-dark', soft: 'bg-gold-soft text-gold-dark' },
};

const STATUS = {
  reviewed: { label: 'Değerlendirildi', cls: 'bg-brand-soft text-brand' },
  waiting: { label: 'Onay bekliyor', cls: 'bg-gold-soft text-gold-dark' },
  missed: { label: 'Yapılmadı', cls: 'bg-red-50 text-red-700' },
  pending: { label: 'Bekliyor', cls: 'bg-stone-100 text-stone-600' },
};

// ============================ Uygulama ============================
export default function App() {
  const [store, setStore] = useState(null);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [sessionId, setSessionId] = useState(() => localStorage.getItem(SESSION_KEY));
  const [toast, setToast] = useState(null);
  const [today, setToday] = useState(todayStr);

  useEffect(() => {
    let unsub;
    let cancelled = false;
    createStore()
      .then((s) => {
        if (cancelled) return;
        setStore(s);
        unsub = s.subscribe(setData, (e) => setError(e.message || String(e)));
      })
      .catch((e) => setError(e.message || String(e)));
    return () => {
      cancelled = true;
      unsub && unsub();
    };
  }, []);

  // Gece yarısı geçerse "bugün" güncellensin
  useEffect(() => {
    const t = setInterval(() => setToday(todayStr()), 60000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  const notify = useCallback((msg, type = 'success') => setToast({ msg, type, key: Date.now() }), []);

  // Tüm veri işlemleri buradan geçer: hata olursa kullanıcıya bildirilir
  const api = useMemo(() => {
    if (!store) return null;
    const run = (fn, okMsg) => async (...args) => {
      try {
        await fn(...args);
        if (okMsg) notify(typeof okMsg === 'function' ? okMsg(...args) : okMsg);
        return true;
      } catch (e) {
        console.error(e);
        notify('İşlem başarısız: ' + (e.message || e), 'error');
        return false;
      }
    };
    return {
      saveUser: run(store.saveUser),
      deleteUser: run(store.deleteUser, 'Öğrenci silindi'),
      saveAssignments: run(store.saveAssignments),
      updateAssignment: (id, patch, msg) => run(store.updateAssignment, msg)(id, patch),
      deleteAssignment: run(store.deleteAssignment, 'Ödev silindi'),
      resetDemo: store.resetDemo ? run(store.resetDemo, 'Örnek veriler yeniden yüklendi') : null,
      notify,
    };
  }, [store, notify]);

  const user = data?.users.find((u) => u.id === sessionId);

  const login = (u) => {
    localStorage.setItem(SESSION_KEY, u.id);
    setSessionId(u.id);
  };
  const logout = () => {
    localStorage.removeItem(SESSION_KEY);
    setSessionId(null);
  };

  let screen;
  if (error) screen = <ErrorScreen message={error} />;
  else if (!data || !api) screen = <LoadingScreen />;
  else if (!user) screen = <LoginScreen users={data.users} onLogin={login} />;
  else if (user.role === 'teacher')
    screen = <TeacherPanel user={user} data={data} api={api} today={today} onLogout={logout} />;
  else screen = <StudentPanel user={user} data={data} api={api} today={today} onLogout={logout} />;

  return (
    <>
      {screen}
      {toast && <Toast key={toast.key} msg={toast.msg} type={toast.type} />}
    </>
  );
}

// ============================ Ortak bileşenler ============================
function LoadingScreen() {
  return (
    <div className="min-h-screen grid place-items-center pattern-bg">
      <div className="flex flex-col items-center gap-3 text-brand">
        <LoaderCircle className="w-10 h-10 animate-spin" />
        <p className="font-semibold">Yükleniyor…</p>
      </div>
    </div>
  );
}

function ErrorScreen({ message }) {
  return (
    <div className="min-h-screen grid place-items-center p-6 pattern-bg">
      <div className="max-w-md w-full bg-white rounded-2xl border border-line p-6 text-center shadow-sm">
        <CircleAlert className="w-10 h-10 text-red-600 mx-auto mb-3" />
        <h1 className="text-lg font-bold mb-2">Veritabanına bağlanılamadı</h1>
        <p className="text-sm text-muted mb-4">
          Firebase ayarlarını ve Firestore güvenlik kurallarını kontrol edin.
        </p>
        <code className="block text-xs bg-stone-100 rounded-lg p-3 text-left break-words">{message}</code>
        <button onClick={() => location.reload()} className="mt-4 inline-flex items-center gap-2 bg-brand text-white px-4 py-2.5 rounded-xl font-semibold">
          <RefreshCw className="w-4 h-4" /> Tekrar dene
        </button>
      </div>
    </div>
  );
}

function Toast({ msg, type }) {
  return (
    <div className="fixed z-[60] left-1/2 -translate-x-1/2 bottom-24 md:bottom-8 px-4 w-full max-w-sm pointer-events-none">
      <div
        className={`animate-slide-up flex items-center gap-2 rounded-2xl px-4 py-3 shadow-lg text-sm font-semibold ${
          type === 'error' ? 'bg-red-700 text-white' : 'bg-brand text-white'
        }`}
      >
        {type === 'error' ? <CircleAlert className="w-5 h-5 shrink-0" /> : <CircleCheck className="w-5 h-5 shrink-0 text-gold" />}
        <span>{msg}</span>
      </div>
    </div>
  );
}

function Modal({ title, subtitle, onClose, children }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/40" onClick={onClose}>
      <div
        className="animate-slide-up bg-cream w-full md:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-3xl md:rounded-3xl shadow-xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div className="sticky top-0 bg-cream/95 backdrop-blur flex items-start justify-between gap-3 px-5 pt-5 pb-3 border-b border-line">
          <div>
            <h2 className="text-lg font-bold text-brand">{title}</h2>
            {subtitle && <p className="text-sm text-muted">{subtitle}</p>}
          </div>
          <button onClick={onClose} className="p-2 -m-1 rounded-full hover:bg-stone-200/60" aria-label="Kapat">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-5 pb-safe">{children}</div>
      </div>
    </div>
  );
}

function Avatar({ name, size = 'md' }) {
  const s = size === 'sm' ? 'w-8 h-8 text-xs' : size === 'lg' ? 'w-12 h-12 text-base' : 'w-10 h-10 text-sm';
  return (
    <div className={`${s} shrink-0 rounded-full bg-brand text-gold font-bold grid place-items-center`}>{initials(name)}</div>
  );
}

function CategoryBadge({ category, compact }) {
  const c = CATEGORIES[category] || CATEGORIES.okuma;
  const Icon = c.icon;
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${c.cls}`}>
      <Icon className="w-3.5 h-3.5" />
      {!compact && c.label}
    </span>
  );
}

function StatusBadge({ a, today }) {
  const s = STATUS[statusOf(a, today)];
  return <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${s.cls}`}>{s.label}</span>;
}

function FeedbackBadge({ tag }) {
  const f = FEEDBACK[tag];
  if (!f) return null;
  const Icon = f.icon;
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${f.soft}`}>
      <Icon className="w-3.5 h-3.5" /> {f.label}
    </span>
  );
}

function EmptyState({ icon: Icon = Inbox, title, text }) {
  return (
    <div className="text-center py-10 px-6 bg-white/60 border border-dashed border-line rounded-2xl">
      <Icon className="w-10 h-10 mx-auto text-gold mb-3" />
      <p className="font-bold text-ink">{title}</p>
      {text && <p className="text-sm text-muted mt-1">{text}</p>}
    </div>
  );
}

function ProgressBar({ value, className = '' }) {
  return (
    <div className={`h-2.5 rounded-full bg-stone-200/80 overflow-hidden ${className}`}>
      <div className="h-full rounded-full bg-gradient-to-r from-brand-light to-brand transition-all duration-500" style={{ width: `${value}%` }} />
    </div>
  );
}

function ProgressRing({ value, size = 132 }) {
  const r = (size - 14) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#E8E4DC" strokeWidth="12" />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#1B4332" strokeWidth="12" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c - (c * value) / 100} className="transition-all duration-700"
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <div className="text-3xl font-extrabold text-brand">%{value}</div>
          <div className="text-xs text-muted font-semibold">başarı</div>
        </div>
      </div>
    </div>
  );
}

function StatCard({ icon: Icon, label, value, accent }) {
  return (
    <div className="bg-white rounded-2xl border border-line p-4 flex items-center gap-3">
      <div className={`w-10 h-10 rounded-xl grid place-items-center ${accent || 'bg-brand-soft text-brand'}`}>
        <Icon className="w-5 h-5" />
      </div>
      <div className="min-w-0">
        <div className="text-xl font-extrabold leading-tight">{value}</div>
        <div className="text-xs text-muted font-semibold truncate">{label}</div>
      </div>
    </div>
  );
}

function Field({ label, children, hint }) {
  return (
    <label className="block">
      <span className="block text-sm font-bold text-ink mb-1.5">{label}</span>
      {children}
      {hint && <span className="block text-xs text-muted mt-1">{hint}</span>}
    </label>
  );
}

const inputCls =
  'w-full rounded-xl border border-line bg-white px-3.5 py-3 outline-none focus:border-brand focus:ring-2 focus:ring-brand/15 transition';
const btnPrimary =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-brand text-white font-bold px-4 py-3 hover:bg-brand-light active:scale-[.98] transition disabled:opacity-50';
const btnGhost =
  'inline-flex items-center justify-center gap-2 rounded-xl border border-line bg-white font-bold px-4 py-3 hover:bg-stone-50 active:scale-[.98] transition';

// Uygulama iskeleti: üst başlık + (mobilde alt, masaüstünde üst) sekme menüsü
function Shell({ user, tabs, tab, setTab, onLogout, wide, children }) {
  return (
    <div className="min-h-screen pb-24 md:pb-10">
      <header className="sticky top-0 z-30 bg-brand text-white shadow-md">
        <div className={`mx-auto ${wide ? 'max-w-5xl' : 'max-w-3xl'} px-4 py-3 flex items-center gap-3`}>
          <div className="w-9 h-9 rounded-xl bg-white/10 grid place-items-center">
            <BookOpen className="w-5 h-5 text-gold" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[11px] uppercase tracking-widest text-gold/90 font-bold leading-none mb-0.5">
              {user.role === 'teacher' ? 'Eğitmen Paneli' : 'Öğrenci Paneli'}
            </div>
            <div className="font-bold truncate">{user.fullName}</div>
          </div>
          <span
            className="hidden sm:inline-flex items-center gap-1 text-xs font-semibold bg-white/10 rounded-full px-2.5 py-1"
            title={isCloud ? 'Veriler bulutta, tüm cihazlarda ortak' : 'Veriler yalnızca bu tarayıcıda'}
          >
            {isCloud ? <Cloud className="w-3.5 h-3.5" /> : <HardDrive className="w-3.5 h-3.5" />}
            {isCloud ? 'Bulut' : 'Bu cihaz'}
          </span>
          <button onClick={onLogout} className="inline-flex items-center gap-1.5 text-sm font-semibold rounded-xl px-3 py-2 bg-white/10 hover:bg-white/20">
            <LogOut className="w-4 h-4" /> <span className="hidden sm:inline">Çıkış</span>
          </button>
        </div>
        <nav className={`hidden md:flex mx-auto ${wide ? 'max-w-5xl' : 'max-w-3xl'} px-4 gap-1`}>
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`relative flex items-center gap-2 px-4 py-2.5 text-sm font-bold rounded-t-xl transition ${
                tab === t.id ? 'bg-cream text-brand' : 'text-white/80 hover:text-white hover:bg-white/10'
              }`}
            >
              <t.icon className="w-4 h-4" /> {t.label}
              {t.badge > 0 && <span className="ml-1 rounded-full bg-gold text-brand text-[11px] px-1.5 min-w-5">{t.badge}</span>}
            </button>
          ))}
        </nav>
      </header>

      <main className={`mx-auto ${wide ? 'max-w-5xl' : 'max-w-3xl'} px-4 pt-5`}>{children}</main>

      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-line pb-safe">
        <div className="flex">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`relative flex-1 flex flex-col items-center gap-0.5 pt-2.5 pb-1 text-[11px] font-bold transition ${
                tab === t.id ? 'text-brand' : 'text-stone-400'
              }`}
            >
              <span className={`rounded-full px-4 py-1 transition ${tab === t.id ? 'bg-brand-soft' : ''}`}>
                <t.icon className="w-5 h-5" />
              </span>
              {t.label}
              {t.badge > 0 && (
                <span className="absolute top-1.5 left-1/2 ml-3 rounded-full bg-gold text-brand text-[10px] px-1.5 min-w-4 leading-4">{t.badge}</span>
              )}
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}

function SectionTitle({ children, right }) {
  return (
    <div className="flex items-center justify-between gap-3 mb-3 mt-1">
      <h2 className="text-lg font-extrabold text-brand">{children}</h2>
      {right}
    </div>
  );
}

// ============================ Giriş ============================
function LoginScreen({ users, onLogin }) {
  const [name, setName] = useState('');
  const [err, setErr] = useState('');

  const tryLogin = (value) => {
    const n = normalizeUsername(value);
    if (!n) return setErr('Lütfen kullanıcı adınızı yazın.');
    const u = users.find((x) => x.username === n);
    if (!u) return setErr(`"${value.trim()}" adında bir kullanıcı bulunamadı. Hocanıza danışın.`);
    onLogin(u);
  };

  const sorted = [...users].sort((a, b) => (a.role === b.role ? byName(a, b) : a.role === 'teacher' ? -1 : 1));

  return (
    <div className="min-h-screen pattern-bg flex flex-col">
      <div className="bg-brand text-white rounded-b-[2.5rem] px-6 pt-12 pb-16 text-center shadow-lg">
        <p className="font-arabic text-3xl md:text-4xl text-gold leading-relaxed" dir="rtl" lang="ar">
          بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيمِ
        </p>
        <h1 className="mt-4 text-2xl md:text-3xl font-extrabold">Kur'an Ödev Takip</h1>
        <p className="text-white/75 mt-1 text-sm">Kur'an-ı Kerim eğitimi · Günlük ödev ve ilerleme</p>
      </div>

      <div className="px-5 -mt-10 flex-1">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            tryLogin(name);
          }}
          className="mx-auto max-w-sm bg-white rounded-3xl shadow-lg border border-line p-6"
        >
          <Field label="Kullanıcı Adı">
            <input
              className={inputCls}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setErr('');
              }}
              placeholder="örn: ahmet"
              autoCapitalize="none"
              autoCorrect="off"
              autoComplete="username"
              spellCheck="false"
              autoFocus
            />
          </Field>
          {err && (
            <p className="mt-2 text-sm text-red-700 flex items-start gap-1.5">
              <CircleAlert className="w-4 h-4 mt-0.5 shrink-0" /> {err}
            </p>
          )}
          <button type="submit" className={`${btnPrimary} w-full mt-4 text-base py-3.5`}>
            Giriş Yap <ChevronRight className="w-5 h-5" />
          </button>
          <p className="text-xs text-muted text-center mt-3">Şifre gerekmez · Büyük/küçük harf fark etmez</p>
        </form>

        {sorted.length > 0 && (
          <div className="mx-auto max-w-sm mt-6 mb-10">
            <p className="text-xs font-bold uppercase tracking-wider text-muted text-center mb-3">Hızlı giriş</p>
            <div className="flex flex-wrap justify-center gap-2">
              {sorted.map((u) => (
                <button
                  key={u.id}
                  onClick={() => onLogin(u)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm font-bold active:scale-95 transition ${
                    u.role === 'teacher'
                      ? 'bg-gold-soft border-gold/40 text-gold-dark hover:bg-gold/25'
                      : 'bg-white border-line text-brand hover:bg-brand-soft'
                  }`}
                >
                  {u.role === 'teacher' ? <Award className="w-4 h-4" /> : <Circle className="w-2 h-2 fill-current" />}
                  {u.username}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ============================ Öğrenci Paneli ============================
function StudentPanel({ user, data, api, today, onLogout }) {
  const [tab, setTab] = useState('bugun');
  const mine = useMemo(() => data.assignments.filter((a) => a.studentId === user.id), [data.assignments, user.id]);
  const stats = useMemo(() => studentStats(mine, today), [mine, today]);
  const tabs = [
    { id: 'bugun', label: 'Ödevlerim', icon: ClipboardList },
    { id: 'ilerleme', label: 'İlerleme', icon: TrendingUp },
  ];
  return (
    <Shell user={user} tabs={tabs} tab={tab} setTab={setTab} onLogout={onLogout}>
      {tab === 'bugun' ? (
        <StudentToday user={user} mine={mine} stats={stats} api={api} today={today} />
      ) : (
        <StudentProgress mine={mine} stats={stats} today={today} />
      )}
    </Shell>
  );
}

function StudentToday({ user, mine, stats, api, today }) {
  const [date, setDate] = useState(today);
  const list = mine.filter((a) => a.date === date).sort((a, b) => a.createdAt - b.createdAt);
  const done = list.filter((a) => a.completed).length;
  const overdue = date === today ? mine.filter((a) => a.date < today && !a.completed).sort((a, b) => (a.date < b.date ? 1 : -1)) : [];
  const firstName = user.fullName.split(' ')[0];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-muted text-sm font-semibold">Selâmün aleyküm,</p>
          <h1 className="text-2xl font-extrabold text-brand">{firstName}</h1>
        </div>
        <div className={`flex items-center gap-1.5 rounded-2xl px-3 py-2 font-extrabold ${stats.streak > 0 ? 'bg-gold-soft text-gold-dark' : 'bg-stone-100 text-stone-500'}`}>
          <Flame className={`w-5 h-5 ${stats.streak > 0 ? 'fill-gold text-gold-dark' : ''}`} />
          {stats.streak} gün
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-line p-2 flex items-center gap-2">
        <button onClick={() => setDate(addDays(date, -1))} className="p-3 rounded-xl hover:bg-stone-100" aria-label="Önceki gün">
          <ChevronLeft className="w-5 h-5" />
        </button>
        <div className="flex-1 text-center">
          <div className="font-extrabold text-brand">{relativeDayLabel(date, today)}</div>
          <div className="text-xs text-muted font-semibold">{formatLong(date)}</div>
        </div>
        <button onClick={() => setDate(addDays(date, 1))} className="p-3 rounded-xl hover:bg-stone-100" aria-label="Sonraki gün">
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>
      {date !== today && (
        <button onClick={() => setDate(today)} className="w-full -mt-3 text-sm font-bold text-brand underline underline-offset-4">
          Bugüne dön
        </button>
      )}

      {list.length > 0 && (
        <div className="bg-brand text-white rounded-2xl p-4">
          <div className="flex items-center justify-between mb-2 text-sm font-bold">
            <span>Günlük ilerleme</span>
            <span className="text-gold">
              {done}/{list.length} tamamlandı
            </span>
          </div>
          <div className="h-2.5 rounded-full bg-white/15 overflow-hidden">
            <div className="h-full bg-gold rounded-full transition-all duration-500" style={{ width: `${(done / list.length) * 100}%` }} />
          </div>
          {done === list.length && <p className="text-sm mt-2 text-gold font-semibold">Mâşallah! Bu günün tüm ödevleri tamam. 🌿</p>}
        </div>
      )}

      <div className="space-y-3">
        {list.length === 0 ? (
          <EmptyState icon={CalendarDays} title="Bu gün için ödev yok" text="Hocanız ödev atadığında burada görünecek." />
        ) : (
          list.map((a) => <TaskCard key={a.id} a={a} today={today} api={api} />)
        )}
      </div>

      {overdue.length > 0 && (
        <div>
          <SectionTitle>Tamamlanmamış önceki ödevler</SectionTitle>
          <div className="space-y-3">
            {overdue.map((a) => (
              <TaskCard key={a.id} a={a} today={today} api={api} showDate />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function TaskCard({ a, today, api, showDate }) {
  const [open, setOpen] = useState(false);
  const [repeat, setRepeat] = useState(a.repeatCount ?? 0);
  const [note, setNote] = useState(a.studentNote || '');
  const [pop, setPop] = useState(false);

  useEffect(() => {
    setRepeat(a.repeatCount ?? 0);
    setNote(a.studentNote || '');
  }, [a.repeatCount, a.studentNote]);

  const reviewed = !!a.feedbackTag;
  const dirty = (repeat || 0) !== (a.repeatCount || 0) || note.trim() !== (a.studentNote || '');

  const toggle = async () => {
    if (reviewed) return;
    if (!a.completed) {
      setPop(true);
      setOpen(true);
      await api.updateAssignment(a.id, { completed: true, completedAt: Date.now() }, 'Mâşallah! Ödev tamamlandı.');
    } else {
      await api.updateAssignment(a.id, { completed: false, completedAt: null }, 'İşaret kaldırıldı');
    }
  };

  const saveReport = () =>
    api.updateAssignment(a.id, { repeatCount: repeat > 0 ? repeat : null, studentNote: note.trim() }, 'Notun hocana iletildi');

  const resubmit = () =>
    api.updateAssignment(
      a.id,
      { feedbackTag: null, feedbackNote: '', reviewedAt: null, completed: true, completedAt: Date.now() },
      'Yeniden hocana gönderildi',
    );

  return (
    <div className={`bg-white rounded-2xl border transition ${a.completed ? 'border-brand/25' : 'border-line'} overflow-hidden`}>
      <div className="flex items-start gap-3 p-4">
        <button
          onClick={toggle}
          disabled={reviewed}
          onAnimationEnd={() => setPop(false)}
          className={`mt-0.5 w-11 h-11 shrink-0 rounded-xl border-2 grid place-items-center transition active:scale-90 ${
            a.completed ? 'bg-brand border-brand text-gold' : 'border-stone-300 text-transparent hover:border-brand'
          } ${pop ? 'animate-pop' : ''} ${reviewed ? 'cursor-default' : ''}`}
          aria-label={a.completed ? 'Tamamlandı işaretini kaldır' : 'Tamamlandı olarak işaretle'}
        >
          <Check className="w-6 h-6" strokeWidth={3} />
        </button>
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
            <CategoryBadge category={a.category} />
            {showDate && <span className="text-xs font-bold text-red-700">{formatShort(a.date)}</span>}
            {reviewed ? <FeedbackBadge tag={a.feedbackTag} /> : a.completed && <StatusBadge a={a} today={today} />}
          </div>
          <p className={`font-bold leading-snug ${a.completed ? 'text-brand' : 'text-ink'}`}>{a.title}</p>
          {a.teacherNote && (
            <p className="mt-2 text-sm bg-gold-soft/70 text-gold-dark rounded-xl px-3 py-2 flex gap-2">
              <Info className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{a.teacherNote}</span>
            </p>
          )}
          {!a.completed && (
            <button onClick={toggle} className="mt-3 text-sm font-bold text-brand inline-flex items-center gap-1">
              <CircleCheck className="w-4 h-4" /> Tamamladım
            </button>
          )}
        </div>
      </div>

      {reviewed && (
        <div className={`mx-4 mb-4 rounded-xl p-3 text-sm ${FEEDBACK[a.feedbackTag].soft}`}>
          <p className="font-bold flex items-center gap-1.5">
            <MessageSquare className="w-4 h-4" /> Hocanın değerlendirmesi: {FEEDBACK[a.feedbackTag].label}
          </p>
          {a.feedbackNote && <p className="mt-1">{a.feedbackNote}</p>}
          {a.feedbackTag === 'tekrar' && (
            <button onClick={resubmit} className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-white/80 px-3 py-2 font-bold">
              <RotateCcw className="w-4 h-4" /> Tekrar çalıştım, yeniden gönder
            </button>
          )}
        </div>
      )}

      {a.completed && !reviewed && (
        <div className="border-t border-line">
          <button onClick={() => setOpen(!open)} className="w-full flex items-center justify-between px-4 py-3 text-sm font-bold text-muted hover:bg-stone-50">
            <span className="flex items-center gap-1.5">
              <MessageSquare className="w-4 h-4" />
              {a.repeatCount || a.studentNote ? 'Raporum' : 'Hocana not bırak (isteğe bağlı)'}
              {a.repeatCount ? <span className="text-brand">· {a.repeatCount} tekrar</span> : null}
            </span>
            <ChevronRight className={`w-4 h-4 transition ${open ? 'rotate-90' : ''}`} />
          </button>
          {open && (
            <div className="px-4 pb-4 space-y-3 animate-slide-up">
              <div>
                <span className="block text-sm font-bold mb-1.5">Kaç kez tekrar ettim?</span>
                <div className="flex items-center gap-2">
                  <button onClick={() => setRepeat(Math.max(0, repeat - 1))} className="w-11 h-11 rounded-xl border border-line grid place-items-center active:scale-90" aria-label="Azalt">
                    <Minus className="w-5 h-5" />
                  </button>
                  <div className="w-16 text-center text-2xl font-extrabold text-brand">{repeat}</div>
                  <button onClick={() => setRepeat(Math.min(999, repeat + 1))} className="w-11 h-11 rounded-xl border border-line grid place-items-center active:scale-90" aria-label="Artır">
                    <Plus className="w-5 h-5" />
                  </button>
                </div>
              </div>
              <Field label="Zorlandığım yerler / Hocama notum">
                <textarea
                  className={`${inputCls} min-h-20`}
                  value={note}
                  maxLength={500}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Örn: 7. ayette med kuralında zorlandım."
                />
              </Field>
              <button onClick={saveReport} disabled={!dirty} className={`${btnPrimary} w-full`}>
                <Send className="w-4 h-4" /> Hocama gönder
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function StudentProgress({ mine, stats, today }) {
  const days = Array.from({ length: 14 }, (_, i) => addDays(today, i - 13));
  const history = mine
    .filter((a) => a.date <= today)
    .sort((a, b) => (a.date === b.date ? a.createdAt - b.createdAt : a.date < b.date ? 1 : -1))
    .slice(0, 40);
  const grouped = [];
  history.forEach((a) => {
    const g = grouped[grouped.length - 1];
    if (g && g.date === a.date) g.items.push(a);
    else grouped.push({ date: a.date, items: [a] });
  });

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-3xl border border-line p-5 flex flex-col sm:flex-row items-center gap-5">
        <ProgressRing value={stats.percent} />
        <div className="flex-1 w-full grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-gold-soft p-3 text-gold-dark">
            <Flame className="w-5 h-5 fill-gold" />
            <div className="text-2xl font-extrabold mt-1">{stats.streak}</div>
            <div className="text-xs font-bold">gün üst üste</div>
          </div>
          <div className="rounded-2xl bg-brand-soft p-3 text-brand">
            <Award className="w-5 h-5" />
            <div className="text-2xl font-extrabold mt-1">{stats.best}</div>
            <div className="text-xs font-bold">en uzun seri</div>
          </div>
          <div className="rounded-2xl bg-stone-100 p-3">
            <CircleCheck className="w-5 h-5 text-brand" />
            <div className="text-2xl font-extrabold mt-1">{stats.done}</div>
            <div className="text-xs font-bold text-muted">tamamlanan</div>
          </div>
          <div className="rounded-2xl bg-stone-100 p-3">
            <Hourglass className="w-5 h-5 text-gold-dark" />
            <div className="text-2xl font-extrabold mt-1">{stats.pending}</div>
            <div className="text-xs font-bold text-muted">bekleyen</div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-3xl border border-line p-5">
        <SectionTitle right={<span className="text-xs text-muted font-semibold flex items-center gap-1"><Star className="w-3.5 h-3.5 text-gold" />{stats.excellent} mükemmel</span>}>
          Son 14 gün
        </SectionTitle>
        <div className="flex items-end gap-1.5 h-32">
          {days.map((d) => {
            const items = mine.filter((a) => a.date === d);
            const ratio = items.length ? items.filter((a) => a.completed).length / items.length : 0;
            return (
              <div key={d} className="flex-1 flex flex-col items-center gap-1 h-full justify-end" title={`${formatShort(d)}: ${items.filter((a) => a.completed).length}/${items.length}`}>
                <div className="w-full flex-1 flex items-end">
                  <div
                    className={`w-full rounded-md transition-all ${items.length === 0 ? 'bg-stone-100' : ratio === 1 ? 'bg-brand' : ratio > 0 ? 'bg-gold' : 'bg-red-200'}`}
                    style={{ height: items.length === 0 ? '8%' : `${Math.max(12, ratio * 100)}%` }}
                  />
                </div>
                <span className={`text-[10px] font-bold ${d === today ? 'text-brand' : 'text-muted'}`}>{weekdayShort(d).slice(0, 2)}</span>
              </div>
            );
          })}
        </div>
        <div className="flex flex-wrap gap-3 mt-3 text-xs text-muted font-semibold">
          <Legend cls="bg-brand" label="Tamamı" />
          <Legend cls="bg-gold" label="Kısmen" />
          <Legend cls="bg-red-200" label="Yapılmadı" />
          <Legend cls="bg-stone-100 border border-line" label="Ödev yok" />
        </div>
      </div>

      <div>
        <SectionTitle>Geçmiş ödevler</SectionTitle>
        {grouped.length === 0 ? (
          <EmptyState title="Henüz geçmiş ödev yok" />
        ) : (
          <div className="space-y-4">
            {grouped.map((g) => (
              <div key={g.date}>
                <p className="text-xs font-bold uppercase tracking-wider text-muted mb-2">{relativeDayLabel(g.date, today)} · {formatShort(g.date)}</p>
                <div className="bg-white rounded-2xl border border-line divide-y divide-line">
                  {g.items.map((a) => (
                    <div key={a.id} className="p-3.5 flex items-start gap-3">
                      <CategoryBadge category={a.category} compact />
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-sm">{a.title}</p>
                        {a.feedbackNote && <p className="text-xs text-muted mt-0.5">“{a.feedbackNote}”</p>}
                      </div>
                      {a.feedbackTag ? <FeedbackBadge tag={a.feedbackTag} /> : <StatusBadge a={a} today={today} />}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function Legend({ cls, label }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`w-3 h-3 rounded ${cls}`} /> {label}
    </span>
  );
}

// ============================ Eğitmen Paneli ============================
function TeacherPanel({ user, data, api, today, onLogout }) {
  const [tab, setTab] = useState('ozet');
  const [prefill, setPrefill] = useState(null);
  const [cell, setCell] = useState(null); // { studentId, date }

  const students = useMemo(() => data.users.filter((u) => u.role === 'student').sort(byName), [data.users]);
  const studentMap = useMemo(() => Object.fromEntries(students.map((s) => [s.id, s])), [students]);
  const assignments = useMemo(() => data.assignments.filter((a) => studentMap[a.studentId]), [data.assignments, studentMap]);
  const waiting = assignments
    .filter((a) => a.completed && !a.feedbackTag)
    .sort((a, b) => (a.completedAt || 0) - (b.completedAt || 0));

  const goAssign = (p) => {
    setPrefill({ ...p, key: Date.now() });
    setCell(null);
    setTab('ata');
  };

  const tabs = [
    { id: 'ozet', label: 'Özet', icon: LayoutDashboard, badge: waiting.length },
    { id: 'cizelge', label: 'Çizelge', icon: CalendarDays },
    { id: 'ata', label: 'Ödev Ata', icon: CalendarPlus },
    { id: 'ogrenciler', label: 'Öğrenciler', icon: Users },
  ];

  return (
    <Shell user={user} tabs={tabs} tab={tab} setTab={setTab} onLogout={onLogout} wide>
      {!isCloud && (
        <div className="mb-4 rounded-2xl bg-gold-soft border border-gold/30 text-gold-dark text-sm p-3 flex gap-2">
          <HardDrive className="w-4 h-4 mt-0.5 shrink-0" />
          <span>
            <b>Deneme modu:</b> Veriler şu an yalnızca bu tarayıcıda saklanıyor. Öğrencilerin kendi telefonlarından görmesi için Firebase bağlantısı gerekir.
          </span>
        </div>
      )}
      {tab === 'ozet' && (
        <TeacherOverview students={students} studentMap={studentMap} assignments={assignments} waiting={waiting} api={api} today={today} onAssign={goAssign} onOpenCell={setCell} />
      )}
      {tab === 'cizelge' && <WeekGrid students={students} assignments={assignments} today={today} onOpenCell={setCell} />}
      {tab === 'ata' && (
        <AssignForm key={prefill?.key || 'default'} students={students} today={today} prefill={prefill} api={api} onDone={() => setPrefill(null)} />
      )}
      {tab === 'ogrenciler' && <StudentsManager students={students} users={data.users} assignments={assignments} api={api} today={today} onAssign={goAssign} />}

      {cell && studentMap[cell.studentId] && (
        <CellModal
          student={studentMap[cell.studentId]}
          date={cell.date}
          items={assignments.filter((a) => a.studentId === cell.studentId && a.date === cell.date)}
          today={today}
          api={api}
          onClose={() => setCell(null)}
          onAssign={() => goAssign({ studentIds: [cell.studentId], date: cell.date })}
        />
      )}
    </Shell>
  );
}

function TeacherOverview({ students, studentMap, assignments, waiting, api, today, onAssign, onOpenCell }) {
  const todays = assignments.filter((a) => a.date === today);
  const todayDone = todays.filter((a) => a.completed).length;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-muted text-sm font-semibold">{formatLong(today)}</p>
        <h1 className="text-2xl font-extrabold text-brand">Hayırlı dersler</h1>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard icon={Users} label="Öğrenci" value={students.length} />
        <StatCard icon={ClipboardList} label="Bugünkü ödev" value={`${todayDone}/${todays.length}`} />
        <StatCard icon={Hourglass} label="İnceleme bekleyen" value={waiting.length} accent="bg-gold-soft text-gold-dark" />
        <StatCard icon={Star} label="Mükemmel (toplam)" value={assignments.filter((a) => a.feedbackTag === 'mukemmel').length} accent="bg-gold-soft text-gold-dark" />
      </div>

      <div>
        <SectionTitle>İnceleme bekleyenler</SectionTitle>
        {waiting.length === 0 ? (
          <EmptyState icon={CircleCheck} title="Bekleyen inceleme yok" text="Öğrenciler ödevlerini tamamladıkça burada görünür." />
        ) : (
          <div className="grid md:grid-cols-2 gap-3">
            {waiting.map((a) => (
              <div key={a.id} className="bg-white rounded-2xl border border-line p-4">
                <div className="flex items-center gap-3 mb-3">
                  <Avatar name={studentMap[a.studentId].fullName} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-sm truncate">{studentMap[a.studentId].fullName}</p>
                    <p className="text-xs text-muted">{relativeDayLabel(a.date, today)} · {formatShort(a.date)}</p>
                  </div>
                  <CategoryBadge category={a.category} compact />
                </div>
                <AssignmentReview a={a} api={api} />
              </div>
            ))}
          </div>
        )}
      </div>

      <div>
        <SectionTitle>Bugün öğrenciler</SectionTitle>
        {students.length === 0 ? (
          <EmptyState icon={UserPlus} title="Henüz öğrenci yok" text="Öğrenciler sekmesinden ekleyebilirsiniz." />
        ) : (
          <div className="bg-white rounded-2xl border border-line divide-y divide-line">
            {students.map((s) => {
              const list = todays.filter((a) => a.studentId === s.id);
              const d = list.filter((a) => a.completed).length;
              return (
                <div key={s.id} className="flex items-center gap-3 p-3.5">
                  <button onClick={() => onOpenCell({ studentId: s.id, date: today })} className="flex items-center gap-3 flex-1 min-w-0 text-left">
                    <Avatar name={s.fullName} size="sm" />
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-sm truncate">{s.fullName}</p>
                      {list.length ? <ProgressBar value={(d / list.length) * 100} className="mt-1.5 max-w-48" /> : <p className="text-xs text-muted">Bugün ödev yok</p>}
                    </div>
                    {list.length > 0 && <span className="text-sm font-extrabold text-brand">{d}/{list.length}</span>}
                  </button>
                  <button onClick={() => onAssign({ studentIds: [s.id], date: today })} className="p-2.5 rounded-xl hover:bg-brand-soft text-brand" aria-label={`${s.fullName} için ödev ata`}>
                    <Plus className="w-5 h-5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

// Öğrencinin raporunu gösterir ve eğitmenin değerlendirme yapmasını sağlar
function AssignmentReview({ a, api }) {
  const [tag, setTag] = useState(a.feedbackTag);
  const [note, setNote] = useState(a.feedbackNote || '');
  useEffect(() => {
    setTag(a.feedbackTag);
    setNote(a.feedbackNote || '');
  }, [a.feedbackTag, a.feedbackNote]);
  const dirty = tag !== a.feedbackTag || note.trim() !== (a.feedbackNote || '');

  const save = () =>
    api.updateAssignment(a.id, { feedbackTag: tag, feedbackNote: note.trim(), reviewedAt: Date.now() }, 'Değerlendirme kaydedildi');

  return (
    <div className="space-y-3">
      <p className="font-bold leading-snug">{a.title}</p>
      {(a.repeatCount || a.studentNote) && (
        <div className="rounded-xl bg-stone-50 border border-line p-3 text-sm space-y-1">
          {a.repeatCount ? (
            <p className="flex items-center gap-1.5 font-semibold text-brand">
              <Repeat className="w-4 h-4" /> {a.repeatCount} kez tekrar etti
            </p>
          ) : null}
          {a.studentNote && (
            <p className="flex gap-1.5">
              <MessageSquare className="w-4 h-4 mt-0.5 shrink-0 text-muted" /> <span>“{a.studentNote}”</span>
            </p>
          )}
        </div>
      )}
      <div className="grid grid-cols-3 gap-2">
        {Object.entries(FEEDBACK).map(([k, f]) => (
          <button
            key={k}
            onClick={() => setTag(tag === k ? null : k)}
            className={`flex flex-col items-center gap-1 rounded-xl border px-2 py-2.5 text-xs font-bold transition active:scale-95 ${tag === k ? f.active : 'bg-white border-line text-ink hover:bg-stone-50'}`}
          >
            <f.icon className="w-5 h-5" />
            {f.label}
          </button>
        ))}
      </div>
      <input className={inputCls} value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} placeholder="Kısa geri bildirim notu (isteğe bağlı)" />
      <button onClick={save} disabled={!tag || !dirty} className={`${btnPrimary} w-full`}>
        <Check className="w-4 h-4" /> {a.feedbackTag ? 'Değerlendirmeyi güncelle' : 'Onayla ve kaydet'}
      </button>
    </div>
  );
}

function WeekGrid({ students, assignments, today, onOpenCell }) {
  const [weekStart, setWeekStart] = useState(() => startOfWeek(today));
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const index = useMemo(() => {
    const m = {};
    assignments.forEach((a) => (m[`${a.studentId}|${a.date}`] ||= []).push(a));
    return m;
  }, [assignments]);

  const cellView = (list, date) => {
    if (!list?.length) return { cls: 'bg-transparent text-stone-300', text: '–' };
    const done = list.filter((a) => a.completed).length;
    const reviewed = list.filter((a) => a.feedbackTag).length;
    const needsRework = list.some((a) => a.feedbackTag === 'tekrar');
    let cls;
    if (reviewed === list.length) cls = needsRework ? 'bg-gold-dark text-white' : 'bg-brand text-white';
    else if (done === list.length) cls = 'bg-gold text-brand';
    else if (done > 0) cls = 'bg-gold-soft text-gold-dark';
    else if (date < today) cls = 'bg-red-50 text-red-700 border border-red-200';
    else cls = 'bg-white text-ink border border-line';
    return { cls, text: `${done}/${list.length}`, waiting: done > reviewed && list.some((a) => a.completed && !a.feedbackTag) };
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <button onClick={() => setWeekStart(addDays(weekStart, -7))} className={`${btnGhost} px-3`} aria-label="Önceki hafta">
          <ChevronLeft className="w-5 h-5" />
        </button>
        <div className="flex-1 text-center">
          <p className="font-extrabold text-brand">
            {formatShort(days[0])} – {formatShort(days[6])}
          </p>
          {weekStart !== startOfWeek(today) && (
            <button onClick={() => setWeekStart(startOfWeek(today))} className="text-xs font-bold text-brand underline underline-offset-2">
              Bu haftaya dön
            </button>
          )}
        </div>
        <button onClick={() => setWeekStart(addDays(weekStart, 7))} className={`${btnGhost} px-3`} aria-label="Sonraki hafta">
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>

      {students.length === 0 ? (
        <EmptyState icon={UserPlus} title="Henüz öğrenci yok" />
      ) : (
        <div className="bg-white rounded-2xl border border-line overflow-x-auto">
          <table className="w-full border-separate border-spacing-0 text-sm">
            <thead>
              <tr>
                <th className="sticky left-0 z-10 bg-white text-left px-3 py-3 font-bold text-muted border-b border-line min-w-32">Öğrenci</th>
                {days.map((d) => (
                  <th key={d} className={`px-1 py-2 text-center border-b border-line min-w-12 ${d === today ? 'text-brand' : 'text-muted'}`}>
                    <div className="text-[11px] font-bold uppercase">{weekdayShort(d)}</div>
                    <div className={`mx-auto mt-0.5 w-7 h-7 grid place-items-center rounded-full text-sm font-extrabold ${d === today ? 'bg-brand text-gold' : ''}`}>
                      {Number(d.slice(8))}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {students.map((s) => (
                <tr key={s.id}>
                  <td className="sticky left-0 z-10 bg-white px-3 py-2 border-b border-line">
                    <div className="flex items-center gap-2">
                      <Avatar name={s.fullName} size="sm" />
                      <span className="font-bold truncate max-w-28 md:max-w-none">{s.fullName}</span>
                    </div>
                  </td>
                  {days.map((d) => {
                    const v = cellView(index[`${s.id}|${d}`], d);
                    return (
                      <td key={d} className="p-1 border-b border-line text-center">
                        <button
                          onClick={() => onOpenCell({ studentId: s.id, date: d })}
                          className={`relative w-full min-w-11 h-11 rounded-xl text-xs font-extrabold transition hover:ring-2 hover:ring-brand/30 active:scale-95 ${v.cls}`}
                          aria-label={`${s.fullName}, ${formatShort(d)}`}
                        >
                          {v.text}
                          {v.waiting && <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-red-500 ring-2 ring-white" />}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted font-semibold">
        <Legend cls="bg-brand" label="Onaylandı" />
        <Legend cls="bg-gold-dark" label="Tekrar gerekli" />
        <Legend cls="bg-gold" label="Tamamlandı, onay bekliyor" />
        <Legend cls="bg-gold-soft" label="Kısmen" />
        <Legend cls="bg-red-50 border border-red-200" label="Yapılmadı" />
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-red-500" /> İnceleme bekliyor
        </span>
      </div>
      <p className="text-xs text-muted">Hücreye dokunarak o günün ödevlerini inceleyebilir, onaylayabilir veya yeni ödev ekleyebilirsiniz.</p>
    </div>
  );
}

function CellModal({ student, date, items, today, api, onClose, onAssign }) {
  const sorted = [...items].sort((a, b) => a.createdAt - b.createdAt);
  return (
    <Modal title={student.fullName} subtitle={`${relativeDayLabel(date, today)} · ${formatLong(date)}`} onClose={onClose}>
      <div className="space-y-3">
        {sorted.length === 0 && <EmptyState icon={CalendarDays} title="Bu gün için ödev yok" />}
        {sorted.map((a) => (
          <div key={a.id} className="bg-white rounded-2xl border border-line p-4">
            <div className="flex items-center gap-2 mb-2">
              <CategoryBadge category={a.category} />
              <StatusBadge a={a} today={today} />
              <button
                onClick={() => window.confirm(`"${a.title}" ödevi silinsin mi?`) && api.deleteAssignment(a.id)}
                className="ml-auto p-2 -m-1 rounded-lg text-stone-400 hover:text-red-700 hover:bg-red-50"
                aria-label="Ödevi sil"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
            {a.teacherNote && <p className="text-xs text-gold-dark mb-2">Notunuz: {a.teacherNote}</p>}
            {a.completed ? (
              <AssignmentReview a={a} api={api} />
            ) : (
              <>
                <p className="font-bold">{a.title}</p>
                <p className="text-sm text-muted mt-1">Öğrenci henüz tamamlamadı.</p>
              </>
            )}
          </div>
        ))}
        <button onClick={onAssign} className={`${btnGhost} w-full text-brand`}>
          <Plus className="w-4 h-4" /> Bu güne ödev ekle
        </button>
      </div>
    </Modal>
  );
}

function AssignForm({ students, today, prefill, api, onDone }) {
  const [targets, setTargets] = useState(() => prefill?.studentIds || 'all');
  const [category, setCategory] = useState('ezber');
  const [title, setTitle] = useState('');
  const [startDate, setStartDate] = useState(prefill?.date || today);
  const [endDate, setEndDate] = useState('');
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const selectedIds = targets === 'all' ? students.map((s) => s.id) : targets.filter((id) => students.some((s) => s.id === id));
  const dayCount = endDate && endDate >= startDate ? diffDays(startDate, endDate) + 1 : 1;

  const toggleStudent = (id) => {
    const cur = targets === 'all' ? [] : targets;
    const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
    setTargets(next);
  };

  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    if (!selectedIds.length) return setErr('En az bir öğrenci seçin.');
    if (!title.trim()) return setErr('Ödev başlığını yazın.');
    if (!startDate) return setErr('Tarih seçin.');
    if (endDate && endDate < startDate) return setErr('Bitiş tarihi başlangıçtan önce olamaz.');
    if (dayCount > 31) return setErr('En fazla 31 günlük plan oluşturabilirsiniz.');

    const list = [];
    const now = Date.now();
    for (let i = 0; i < dayCount; i++) {
      const date = addDays(startDate, i);
      selectedIds.forEach((sid, j) =>
        list.push(makeAssignment(uid(), sid, date, category, title.trim(), { teacherNote: note.trim(), createdAt: now + i * 100 + j })),
      );
    }
    setBusy(true);
    const ok = await api.saveAssignments(list);
    setBusy(false);
    if (ok) {
      api.notify(`${list.length} ödev atandı`);
      setTitle('');
      setNote('');
      onDone?.();
    }
  };

  return (
    <form onSubmit={submit} className="max-w-2xl space-y-5">
      <h1 className="text-2xl font-extrabold text-brand">Ödev Ata</h1>

      <div className="bg-white rounded-2xl border border-line p-4 space-y-3">
        <span className="block text-sm font-bold">Kime?</span>
        {students.length === 0 ? (
          <p className="text-sm text-muted">Önce öğrenci ekleyin.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setTargets('all')}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm font-bold transition ${targets === 'all' ? 'bg-brand text-white border-brand' : 'bg-white border-line'}`}
            >
              <Users className="w-4 h-4" /> Tüm öğrenciler ({students.length})
            </button>
            {students.map((s) => {
              const on = targets !== 'all' && targets.includes(s.id);
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => toggleStudent(s.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm font-bold transition ${on ? 'bg-brand-soft border-brand text-brand' : 'bg-white border-line'}`}
                >
                  {on && <Check className="w-4 h-4" />}
                  {s.fullName}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="bg-white rounded-2xl border border-line p-4 space-y-4">
        <div>
          <span className="block text-sm font-bold mb-2">Kategori</span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {Object.entries(CATEGORIES).map(([k, c]) => (
              <button
                key={k}
                type="button"
                onClick={() => setCategory(k)}
                className={`rounded-xl border p-3 text-left transition active:scale-95 ${category === k ? 'border-brand ring-2 ring-brand/15 bg-brand-soft/50' : 'border-line bg-white'}`}
              >
                <span className={`inline-grid place-items-center w-8 h-8 rounded-lg ${c.cls}`}>
                  <c.icon className="w-4 h-4" />
                </span>
                <span className="block font-bold text-sm mt-1.5">{c.label}</span>
                <span className="block text-xs text-muted">{c.hint}</span>
              </button>
            ))}
          </div>
        </div>
        <Field label="Ödev">
          <input className={inputCls} value={title} maxLength={140} onChange={(e) => setTitle(e.target.value)} placeholder={CATEGORIES[category].placeholder} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Tarih">
            <input type="date" className={inputCls} value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </Field>
          <Field label="Bitiş (isteğe bağlı)">
            <input type="date" className={inputCls} value={endDate} min={startDate} onChange={(e) => setEndDate(e.target.value)} />
          </Field>
        </div>
        <div className="flex flex-wrap gap-2 -mt-1">
          {[
            ['Bugün', today, ''],
            ['Yarın', addDays(today, 1), ''],
            ['Bu hafta her gün', today, addDays(startOfWeek(today), 6)],
            ['7 gün', today, addDays(today, 6)],
          ].map(([label, s, e]) => (
            <button
              key={label}
              type="button"
              onClick={() => {
                setStartDate(s);
                setEndDate(e);
              }}
              className="rounded-full bg-stone-100 hover:bg-stone-200 px-3 py-1.5 text-xs font-bold"
            >
              {label}
            </button>
          ))}
        </div>
        <Field label="Eğitmen notu (isteğe bağlı)">
          <textarea className={`${inputCls} min-h-20`} value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} placeholder="Örn: Med harflerine dikkat, sabah 3 kez oku." />
        </Field>
      </div>

      {err && (
        <p className="text-sm text-red-700 flex items-center gap-1.5">
          <CircleAlert className="w-4 h-4" /> {err}
        </p>
      )}
      <button type="submit" disabled={busy || students.length === 0} className={`${btnPrimary} w-full text-base py-3.5`}>
        {busy ? <LoaderCircle className="w-5 h-5 animate-spin" /> : <CalendarPlus className="w-5 h-5" />}
        {selectedIds.length} öğrenciye{dayCount > 1 ? ` ${dayCount} gün boyunca` : ''} ödev ata
      </button>
    </form>
  );
}

function StudentsManager({ students, users, assignments, api, today, onAssign }) {
  const [editing, setEditing] = useState(null); // null | 'new' | student
  const statsById = useMemo(() => {
    const m = {};
    students.forEach((s) => (m[s.id] = studentStats(assignments.filter((a) => a.studentId === s.id), today)));
    return m;
  }, [students, assignments, today]);

  const remove = (s) => {
    const n = assignments.filter((a) => a.studentId === s.id).length;
    if (window.confirm(`${s.fullName} silinsin mi?\nÖğrenciye ait ${n} ödev de silinecek. Bu işlem geri alınamaz.`)) api.deleteUser(s.id);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold text-brand">Öğrenciler</h1>
        <button onClick={() => setEditing('new')} className={btnPrimary}>
          <UserPlus className="w-5 h-5" /> <span>Yeni öğrenci</span>
        </button>
      </div>

      {students.length === 0 ? (
        <EmptyState icon={UserPlus} title="Henüz öğrenci yok" text="“Yeni öğrenci” ile ilk öğrencinizi ekleyin." />
      ) : (
        <div className="grid md:grid-cols-2 gap-3">
          {students.map((s) => {
            const st = statsById[s.id];
            return (
              <div key={s.id} className="bg-white rounded-2xl border border-line p-4">
                <div className="flex items-center gap-3">
                  <Avatar name={s.fullName} size="lg" />
                  <div className="flex-1 min-w-0">
                    <p className="font-bold truncate">{s.fullName}</p>
                    <p className="text-sm text-muted">@{s.username}</p>
                  </div>
                  <button onClick={() => setEditing(s)} className="p-2.5 rounded-xl hover:bg-stone-100" aria-label="Düzenle">
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button onClick={() => remove(s)} className="p-2.5 rounded-xl hover:bg-red-50 text-red-700" aria-label="Sil">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <div className="mt-3">
                  <div className="flex justify-between text-xs font-bold text-muted mb-1">
                    <span>Başarı %{st.percent}</span>
                    <span className="flex items-center gap-1 text-gold-dark">
                      <Flame className="w-3.5 h-3.5" /> {st.streak} gün seri
                    </span>
                  </div>
                  <ProgressBar value={st.percent} />
                  <div className="flex justify-between items-center mt-3">
                    <span className="text-xs text-muted">
                      {st.done} tamamlanan · {st.pending} bekleyen · {st.excellent} mükemmel
                    </span>
                    <button onClick={() => onAssign({ studentIds: [s.id], date: today })} className="text-sm font-bold text-brand inline-flex items-center gap-1">
                      <Plus className="w-4 h-4" /> Ödev
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {api.resetDemo && (
        <div className="pt-4">
          <button
            onClick={() => window.confirm('Bu tarayıcıdaki tüm veriler silinip örnek veriler yeniden yüklensin mi?') && api.resetDemo()}
            className="text-sm font-bold text-muted inline-flex items-center gap-1.5 hover:text-ink"
          >
            <RefreshCw className="w-4 h-4" /> Örnek verileri sıfırla (deneme modu)
          </button>
        </div>
      )}

      {editing && <StudentForm student={editing === 'new' ? null : editing} users={users} api={api} onClose={() => setEditing(null)} />}
    </div>
  );
}

function StudentForm({ student, users, api, onClose }) {
  const [fullName, setFullName] = useState(student?.fullName || '');
  const [username, setUsername] = useState(student?.username || '');
  const [touched, setTouched] = useState(!!student);
  const [err, setErr] = useState('');

  const onName = (v) => {
    setFullName(v);
    if (!touched) setUsername(normalizeUsername(v.split(' ')[0] || ''));
  };

  const submit = async (e) => {
    e.preventDefault();
    const name = fullName.trim().replace(/\s+/g, ' ');
    const un = normalizeUsername(username);
    if (name.length < 2) return setErr('Ad Soyad girin.');
    if (!isValidUsername(un)) return setErr('Kullanıcı adı 2-30 karakter olmalı; sadece harf, rakam, nokta, tire ve alt çizgi.');
    if (users.some((u) => u.username === un && u.id !== student?.id)) return setErr(`"${un}" kullanıcı adı zaten kullanılıyor.`);
    const ok = await api.saveUser(
      student ? { ...student, fullName: name, username: un } : { id: uid(), fullName: name, username: un, role: 'student', createdAt: Date.now() },
    );
    if (ok) {
      api.notify(student ? 'Öğrenci güncellendi' : `${name} eklendi · Giriş: ${un}`);
      onClose();
    }
  };

  return (
    <Modal title={student ? 'Öğrenciyi düzenle' : 'Yeni öğrenci'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Ad Soyad">
          <input className={inputCls} value={fullName} onChange={(e) => onName(e.target.value)} placeholder="Örn: Zeynep Arslan" autoFocus />
        </Field>
        <Field label="Kullanıcı adı" hint="Öğrenci giriş yaparken bunu yazacak. Türkçe karakterler otomatik dönüştürülür (ş→s, ı→i…).">
          <input
            className={inputCls}
            value={username}
            onChange={(e) => {
              setTouched(true);
              setUsername(e.target.value);
            }}
            onBlur={() => setUsername(normalizeUsername(username))}
            placeholder="örn: zeynep"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck="false"
          />
        </Field>
        {err && (
          <p className="text-sm text-red-700 flex items-start gap-1.5">
            <CircleAlert className="w-4 h-4 mt-0.5 shrink-0" /> {err}
          </p>
        )}
        <div className="flex gap-2">
          <button type="button" onClick={onClose} className={`${btnGhost} flex-1`}>
            Vazgeç
          </button>
          <button type="submit" className={`${btnPrimary} flex-1`}>
            <Check className="w-4 h-4" /> Kaydet
          </button>
        </div>
      </form>
    </Modal>
  );
}
