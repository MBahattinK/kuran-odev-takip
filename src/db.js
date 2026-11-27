// Veri katmanı: Firebase ayarı varsa Firestore (çok cihazlı, gerçek zamanlı),
// yoksa tarayıcının localStorage'ı kullanılır. Arayüz iki durumda da aynıdır.
import { firebaseConfig } from './firebaseConfig';

export const isCloud = Boolean(firebaseConfig?.apiKey && firebaseConfig?.projectId);

const LS_KEY = 'kuran-odev-takip:data:v2';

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

// Öğrencinin günlük kaydı ("Bugün ne yaptım"): her öğrenci × gün için tek belge
export const journalId = (studentId, date) => `${studentId}_${date}`;
export function makeJournal(studentId, date, extra = {}) {
  return {
    id: journalId(studentId, date),
    studentId,
    date,
    text: '',
    pages: null,
    minutes: null,
    updatedAt: Date.now(),
    teacherComment: '',
    commentedAt: null,
    ...extra,
  };
}

// Başlangıç verileri: yalnızca iki eğitmen, öğrenci ve ödev yok.
// Öğrencileri eğitmenler kendi panellerinden ekler.
function buildSeed() {
  const now = Date.now();
  return {
    users: [
      { id: 'u_mbhtk', username: 'mbhtk', fullName: 'mbhtk', role: 'teacher', createdAt: now },
      { id: 'u_frkyvz', username: 'frkyvz', fullName: 'frkyvz', role: 'teacher', createdAt: now },
    ],
    assignments: [],
    journals: [],
  };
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
  state.journals ||= [];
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
        journals: state.journals.filter((j) => j.studentId !== id),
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
    // Günlüğü oluşturur veya yalnızca verilen alanları günceller
    async saveJournal(id, data) {
      const exists = state.journals.some((j) => j.id === id);
      set({
        ...state,
        journals: exists ? state.journals.map((j) => (j.id === id ? { ...j, ...data } : j)) : [...state.journals, data],
      });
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
  const jrnCol = fs.collection(db, 'journals');

  // Veritabanı boşsa iki eğitmeni oluştur (sabit kimlikler sayesinde tekrar çalışsa da çoğaltmaz)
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
      let journals = null;
      const emit = () => users && assignments && journals && cb({ users, assignments, journals });
      const u1 = fs.onSnapshot(usersCol, (s) => {
        users = s.docs.map((d) => ({ ...d.data(), id: d.id }));
        emit();
      }, onError);
      const u2 = fs.onSnapshot(asgCol, (s) => {
        assignments = s.docs.map((d) => ({ ...d.data(), id: d.id }));
        emit();
      }, onError);
      const u3 = fs.onSnapshot(jrnCol, (s) => {
        journals = s.docs.map((d) => ({ ...d.data(), id: d.id }));
        emit();
      }, onError);
      return () => {
        u1();
        u2();
        u3();
      };
    },
    saveUser: (u) => fs.setDoc(fs.doc(usersCol, u.id), u),
    async deleteUser(id) {
      const q = await fs.getDocs(fs.query(asgCol, fs.where('studentId', '==', id)));
      const qj = await fs.getDocs(fs.query(jrnCol, fs.where('studentId', '==', id)));
      const ops = [...q.docs, ...qj.docs].map((d) => (b) => b.delete(d.ref));
      ops.push((b) => b.delete(fs.doc(usersCol, id)));
      await commitInChunks(ops);
    },
    saveAssignments: (list) => commitInChunks(list.map((a) => (b) => b.set(fs.doc(asgCol, a.id), a))),
    updateAssignment: (id, patch) => fs.updateDoc(fs.doc(asgCol, id), patch),
    deleteAssignment: (id) => fs.deleteDoc(fs.doc(asgCol, id)),
    // Günlüğü oluşturur veya yalnızca verilen alanları günceller (merge)
    saveJournal: (id, data) => fs.setDoc(fs.doc(jrnCol, id), data, { merge: true }),
    resetDemo: null,
  };
}

export function createStore() {
  return isCloud ? createCloudStore() : Promise.resolve(createLocalStore());
}
