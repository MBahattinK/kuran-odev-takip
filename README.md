# Kur'an Ödev Takip

Birebir veya küçük gruplara yönelik **Kur'an-ı Kerim eğitimi ve günlük ödev takip** uygulaması.
React + Tailwind CSS + Lucide Icons · Mobil öncelikli · Şifresiz kullanıcı adı ile giriş.

**Canlı:** https://mbahattink.github.io/kuran-odev-takip/

## Ekran akışı

```
Giriş (kullanıcı adı, büyük/küçük harf + Türkçe karakter duyarsız)
 ├── Eğitmen (egitmen)
 │    ├── Özet       → bugünkü durum, inceleme bekleyen ödevler (Mükemmel / Güzel / Tekrar Gerekli + not)
 │    ├── Çizelge    → öğrenci × hafta tablosu; hücreye dokun → o günün ödevlerini incele / sil / ekle
 │    ├── Ödev Ata   → tek, birkaç veya tüm öğrenciler; kategori; tarih veya tarih aralığı; eğitmen notu
 │    └── Öğrenciler → ekle / düzenle / sil, başarı yüzdesi ve seri
 └── Öğrenci (ahmet, ayse, yusuf…)
      ├── Ödevlerim  → günün ödevleri, "Tamamladım", tekrar sayısı, hocaya not, geri bildirim
      └── İlerleme   → başarı yüzdesi, seri (üst üste gün), son 14 gün grafiği, geçmiş
```

## Veri saklama

`src/firebaseConfig.js` boşsa veriler **yalnızca tarayıcıda (localStorage)** tutulur — deneme içindir.
Firebase bilgileri girildiğinde veriler **Firestore**'a taşınır ve tüm cihazlarda gerçek zamanlı ortak olur.
Veritabanı ilk açılışta boşsa örnek veriler (1 eğitmen + 3 öğrenci) otomatik yüklenir.

## Firebase kurulumu

1. https://console.firebase.google.com → **Proje ekle** (Google Analytics gerekmez).
2. **Build → Firestore Database → Create database** → konum: `eur3 (europe-west)` → **production mode**.
3. **Rules** sekmesine bu depodaki `firestore.rules` içeriğini yapıştırıp **Publish**.
4. **Proje Ayarları (⚙) → Genel → Uygulamalarınız → Web (`</>`)** → uygulama ekle → çıkan `firebaseConfig`
   değerlerini `src/firebaseConfig.js` dosyasına yazın, kaydedin ve `npm run deploy` çalıştırın (site yeniden yayınlanır), ardından değişikliği commit + push edin.

### Veritabanı yapısı (Firestore)

**`users`** koleksiyonu — belge kimliği = `id`

| Alan | Tür | Açıklama |
|---|---|---|
| `username` | string | küçük harf, benzersiz (`ahmet`) — giriş için |
| `fullName` | string | Ad Soyad |
| `role` | `"teacher"` \| `"student"` | |
| `createdAt` | number | zaman damgası (ms) |

**`assignments`** koleksiyonu — her öğrenci × her gün için bir belge

| Alan | Tür | Açıklama |
|---|---|---|
| `studentId` | string | `users` belgesine referans |
| `date` | string | `YYYY-AA-GG` |
| `category` | `okuma` \| `ezber` \| `tecvid` \| `tekrar` | |
| `title`, `teacherNote` | string | ödev metni ve eğitmen notu |
| `completed`, `completedAt` | bool, number\|null | öğrencinin "Tamamladım" işareti |
| `repeatCount`, `studentNote` | number\|null, string | öğrenci raporu |
| `feedbackTag` | `mukemmel` \| `guzel` \| `tekrar` \| null | eğitmen değerlendirmesi |
| `feedbackNote`, `reviewedAt` | string, number\|null | |

> **Supabase tercih edilirse:** aynı iki tablo (`users`, `assignments`) Postgres'te birebir kurulabilir;
> `assignments.student_id` → `users.id` (on delete cascade), `users.username` üzerinde `unique` index,
> `assignments(student_id, date)` üzerinde index. Gerçek zamanlı güncelleme için Supabase Realtime açılır.

### Güvenlik notu

Giriş şifresizdir: linki ve bir kullanıcı adını bilen herkes o hesaba (eğitmen dahil) girebilir.
Firestore kuralları yalnızca beklenen alan/biçimdeki yazmalara izin verir ama kimlik doğrulaması yapmaz.
Daha sıkı güvenlik gerekirse eğitmen girişine PIN veya Firebase Authentication eklenebilir.

## Geliştirme

```bash
npm install
npm run dev     # http://localhost:5173/kuran-odev-takip/
npm run build
npm run deploy  # dist klasörünü gh-pages dalına yayınlar
```
