// Veri katmanı: Firebase ayarı varsa Firestore (çok cihazlı, gerçek zamanlı),
// yoksa tarayıcının localStorage'ı kullanılır. Arayüz iki durumda da aynıdır.
import { firebaseConfig } from './firebaseConfig';
import { todayStr, addDays } from './utils';

export const isCloud = Boolean(firebaseConfig?.apiKey && firebaseConfig?.projectId);

const LS_KEY = 'kuran-odev-takip:data:v1';

function makeAssignment(id, studentId, date, category, title, extra = {}) {
  return {
    id,
    studentId,
    date,
    category,
    title,
    teacherNote: '',
    completed: false,
    completedAt: null,
    repeatCount: null,
    studentNote: '',
    feedbackTag: null,
    feedbackNote: '',
    reviewedAt: null,
    createdAt: Date.now(),
    ...extra,
  };
}
export { makeAssignment };

// Örnek veriler: 1 eğitmen + 3 öğrenci ve son günlere ait ödevler
function buildSeed() {
  const t = todayStr();
  const d = (n) => addDays(t, n);
  const now = Date.now();
  const users = [
    { id: 'u_egitmen', username: 'egitmen', fullName: 'Eğitmen Hoca', role: 'teacher', createdAt: now },
    { id: 'u_ahmet', username: 'ahmet', fullName: 'Ahmet Yılmaz', role: 'student', createdAt: now },
    { id: 'u_ayse', username: 'ayse', fullName: 'Ayşe Demir', role: 'student', createdAt: now },
    { id: 'u_yusuf', username: 'yusuf', fullName: 'Yusuf Kaya', role: 'student', createdAt: now },
  ];
  const done = (extra = {}) => ({ completed: true, completedAt: now, ...extra });
  const A = makeAssignment;
  const assignments = [
    // Ahmet – 4 günlük seri
    A('seed_a1', 'u_ahmet', d(-3), 'okuma', 'Elif-Ba 11. sayfa okuma', done({ repeatCount: 3, feedbackTag: 'mukemmel', feedbackNote: 'Harflerin mahreçleri çok güzel.', reviewedAt: now })),
    A('seed_a2', 'u_ahmet', d(-2), 'okuma', 'Elif-Ba 12. sayfa okuma', done({ repeatCount: 4, feedbackTag: 'guzel', reviewedAt: now })),
    A('seed_a3', 'u_ahmet', d(-1), 'okuma', 'Elif-Ba 13. sayfa okuma', done({ repeatCount: 3, studentNote: 'Peltek se harfinde zorlandım.' })),
    A('seed_a4', 'u_ahmet', d(-1), 'ezber', 'Kevser Suresi ezber', done({ repeatCount: 10 })),
    A('seed_a5', 'u_ahmet', t, 'okuma', 'Elif-Ba 14. sayfa okuma', { teacherNote: 'Med harflerini uzatmayı unutma.' }),
    A('seed_a6', 'u_ahmet', t, 'ezber', 'Mülk Suresi 1-10. ayetler ezber'),
    // Ayşe
    A('seed_b1', 'u_ayse', d(-2), 'ezber', 'Nebe Suresi 1-15. ayetler ezber', done({ repeatCount: 7, feedbackTag: 'tekrar', feedbackNote: '12. ayette kelime atlıyorsun, bir daha bakalım.', reviewedAt: now })),
    A('seed_b2', 'u_ayse', d(-1), 'tecvid', 'İhfa kuralı – Amme cüzünden 5 örnek bul', done({ studentNote: 'Nebe Suresinde 3 tane buldum.' })),
    A('seed_b3', 'u_ayse', t, 'okuma', '30. Cüz, 582-583. sayfalar'),
    A('seed_b4', 'u_ayse', t, 'tekrar', 'Nebe Suresi 1-15 tekrar', { teacherNote: 'Sabah namazından sonra 3 kez.' }),
    // Yusuf
    A('seed_c1', 'u_yusuf', d(-2), 'tekrar', 'Fatiha ve Fil Suresi tekrarı', done({ repeatCount: 5, feedbackTag: 'mukemmel', reviewedAt: now })),
    A('seed_c2', 'u_yusuf', d(-1), 'ezber', 'Kureyş Suresi ezber'),
    A('seed_c3', 'u_yusuf', t, 'tecvid', 'İdgam-ı Bilâ Ğunne kuralını oku ve dinle'),
    A('seed_c4', 'u_yusuf', d(1), 'ezber', 'Maun Suresi ezber'),
  ];
  return { users, assignments };
}

// ------------------------- localStorage -------------------------
function createLocalStore() {
  const load = () => {
    try {
      const raw = localStorage.getItem(LS_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  };
  let state = load();
  if (!state) {
    state = buildSeed();
    localStorage.setItem(LS_KEY, JSON.stringify(state));
  }
  const listeners = new Set();
  const set = (next) => {
    state = next;
    localStorage.setItem(LS_KEY, JSON.stringify(state));
    listeners.forEach((l) => l(state));
  };
  // Aynı tarayıcıda başka sekmede yapılan değişiklikleri yansıt
  window.addEventListener('storage', (e) => {
    if (e.key === LS_KEY) {
      state = load() || buildSeed();
      listeners.forEach((l) => l(state));
    }
  });

  return {
    mode: 'local',
    subscribe(cb) {
      listeners.add(cb);
      cb(state);
      return () => listeners.delete(cb);
    },
    async saveUser(u) {
      const exists = state.users.some((x) => x.id === u.id);
      set({ ...state, users: exists ? state.users.map((x) => (x.id === u.id ? u : x)) : [...state.users, u] });
    },
    async deleteUser(id) {
      set({
        users: state.users.filter((u) => u.id !== id),
        assignments: state.assignments.filter((a) => a.studentId !== id),
      });
    },
    async saveAssignments(list) {
      set({ ...state, assignments: [...state.assignments, ...list] });
    },
    async updateAssignment(id, patch) {
      set({ ...state, assignments: state.assignments.map((a) => (a.id === id ? { ...a, ...patch } : a)) });
    },
    async deleteAssignment(id) {
      set({ ...state, assignments: state.assignments.filter((a) => a.id !== id) });
    },
    async resetDemo() {
      set(buildSeed());
    },
  };
}

// --------------------------- Firestore ---------------------------
async function createCloudStore() {
  const { initializeApp } = await import('firebase/app');
  const fs = await import('firebase/firestore');
  const app = initializeApp(firebaseConfig);
  const db = fs.getFirestore(app);
  const usersCol = fs.collection(db, 'users');
  const asgCol = fs.collection(db, 'assignments');

  // Veritabanı boşsa örnek verileri yükle (sabit kimlikler sayesinde tekrar çalışsa da çoğaltmaz)
  const snap = await fs.getDocs(usersCol);
  if (snap.empty) {
    const seed = buildSeed();
    const batch = fs.writeBatch(db);
    seed.users.forEach((u) => batch.set(fs.doc(usersCol, u.id), u));
    seed.assignments.forEach((a) => batch.set(fs.doc(asgCol, a.id), a));
    await batch.commit();
  }

  const commitInChunks = async (ops) => {
    for (let i = 0; i < ops.length; i += 450) {
      const batch = fs.writeBatch(db);
      ops.slice(i, i + 450).forEach((op) => op(batch));
      await batch.commit();
    }
  };

  return {
    mode: 'cloud',
    subscribe(cb, onError) {
      let users = null;
      let assignments = null;
      const emit = () => users && assignments && cb({ users, assignments });
      const u1 = fs.onSnapshot(usersCol, (s) => {
        users = s.docs.map((d) => ({ ...d.data(), id: d.id }));
        emit();
      }, onError);
      const u2 = fs.onSnapshot(asgCol, (s) => {
        assignments = s.docs.map((d) => ({ ...d.data(), id: d.id }));
        emit();
      }, onError);
      return () => {
        u1();
        u2();
      };
    },
    saveUser: (u) => fs.setDoc(fs.doc(usersCol, u.id), u),
    async deleteUser(id) {
      const q = await fs.getDocs(fs.query(asgCol, fs.where('studentId', '==', id)));
      const ops = q.docs.map((d) => (b) => b.delete(d.ref));
      ops.push((b) => b.delete(fs.doc(usersCol, id)));
      await commitInChunks(ops);
    },
    saveAssignments: (list) => commitInChunks(list.map((a) => (b) => b.set(fs.doc(asgCol, a.id), a))),
    updateAssignment: (id, patch) => fs.updateDoc(fs.doc(asgCol, id), patch),
    deleteAssignment: (id) => fs.deleteDoc(fs.doc(asgCol, id)),
    resetDemo: null,
  };
}

export function createStore() {
  return isCloud ? createCloudStore() : Promise.resolve(createLocalStore());
}
