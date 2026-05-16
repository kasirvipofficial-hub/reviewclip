# ReviewClip — Video Automation Dashboard

Transform the `tasks` dashboard into an end-to-end automation control center for generating product recommendation clips from YouTube, with a unified **Node.js/TypeScript** stack.

## User Review Required

> [!IMPORTANT]
> **Full TypeScript Stack**: Backend menggunakan Node.js (bukan Python), sehingga seluruh proyek menggunakan satu bahasa (TypeScript). Ini mempermudah sharing tipe data antara frontend dan backend.

> [!WARNING]
> **External Tools Required**: Server/PC Anda harus sudah menginstall:
> - **yt-dlp** — `pip install yt-dlp` atau download binary
> - **FFmpeg** — Download dari https://ffmpeg.org/download.html, pastikan masuk PATH
>
> Tanpa keduanya, pipeline tidak bisa berjalan.

> [!CAUTION]
> **API Keys Dibutuhkan**: Siapkan di file `.env`:
> - `OPENAI_API_KEY` — Untuk Whisper, GPT-4o-mini, dan TTS
> - `OPENAI_BASE_URL` — Endpoint compatible (misal `https://ai-api.ytclip.org/v1`)
> - `TELEGRAM_BOT_TOKEN` — Dari @BotFather
> - `TELEGRAM_CHAT_ID` — ID channel/group tujuan

## Open Questions

> [!IMPORTANT]
> 1. Apakah `https://ai-api.ytclip.org/v1` masih aktif dan akan digunakan sebagai endpoint OpenAI-compatible?
> 2. Apakah Anda sudah memiliki Telegram Bot Token dan Chat ID yang siap digunakan?
> 3. Untuk model TTS, apakah tetap menggunakan `gpt-4o-mini-tts` atau `tts-1`?

---

## Arsitektur Sistem

```mermaid
graph LR
    A["🌐 Next.js Frontend"] -->|REST API| B["📡 Next.js API Routes"]
    B -->|Read/Write| C["🗄️ SQLite via Prisma"]
    D["⚙️ Worker Process"] -->|Poll DB| C
    D -->|1| E["🔍 yt-dlp Search & Download"]
    D -->|2| F["🎤 Whisper Transcription"]
    D -->|3| G["🤖 GPT-4o-mini Analysis"]
    D -->|4| H["✂️ FFmpeg Cut Segments"]
    D -->|5| I["🔊 OpenAI TTS"]
    D -->|6| J["📝 Whisper on TTS"]
    D -->|7| K["🎬 FFmpeg Render + Subtitles"]
    D -->|8| L["📨 Telegram Bot Send"]
```

### Mengapa Arsitektur Ini?

| Keputusan | Alasan |
|---|---|
| **Next.js API Routes** (bukan Express terpisah) | Satu proyek, zero CORS, shared types |
| **Prisma + SQLite** (bukan JSON file) | Typed queries, migration support, Prisma Studio untuk debug |
| **Worker Polling DB** (bukan Redis/BullMQ) | Zero infrastructure tambahan, persistent across restart |
| **Pipeline Modular** (8 file terpisah) | Setiap step bisa di-test dan di-debug secara independen |

---

## Proposed Changes

### 1. Database Layer (Prisma + SQLite)

#### [NEW] prisma/schema.prisma

```prisma
datasource db {
  provider = "sqlite"
  url      = "file:./dev.db"
}

generator client {
  provider = "prisma-client-js"
}

model Task {
  id          String   @id @default(cuid())
  title       String                          // Topic pencarian
  youtubeUrl  String?                         // URL langsung (opsional)
  youtubeTitle String?                        // Judul video YT yang didownload
  category    String   @default("electronic")
  style       String   @default("tiktok")     // AI Style (tiktok/professional/funny)
  status      String   @default("pending")    // pending -> searching -> downloading -> ...
  statusLog   String?                         // Log detail proses terakhir
  progress    Int      @default(0)            // 0-100
  error       String?                         // Pesan error jika failed
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  clips       Clip[]
}

model Clip {
  id            String  @id @default(cuid())
  taskId        String
  title         String                        // Nama produk
  script        String                        // Script VO dari AI
  startTime     Float                         // Timestamp mulai di video asli
  endTime       Float                         // Timestamp selesai
  videoPath     String?                       // Path file video final
  audioPath     String?                       // Path file TTS audio
  subtitlePath  String?                       // Path file .ass subtitle
  telegramSent  Boolean @default(false)
  telegramMsgId String?
  createdAt     DateTime @default(now())

  task          Task    @relation(fields: [taskId], references: [id], onDelete: Cascade)
}
```

#### [NEW] src/lib/prisma.ts
- Singleton Prisma client untuk digunakan di API routes dan worker.

---

### 2. Next.js API Routes

#### [NEW] src/app/api/tasks/route.ts
- `GET` — List semua tasks beserta clips (pagination opsional)
- `POST` — Buat task baru, simpan ke DB dengan status `pending`

#### [NEW] src/app/api/tasks/[id]/route.ts
- `GET` — Detail satu task + clips
- `PATCH` — Update settings task (title, style, category)
- `DELETE` — Hapus task beserta clips dan file video terkait

#### [NEW] src/app/api/tasks/[id]/retry/route.ts
- `POST` — Reset status task failed ke `pending` agar worker memprosesnya ulang

#### [NEW] src/app/api/tasks/[id]/send-telegram/route.ts
- `POST` — Kirim semua clips task ke Telegram (bulk send)

#### [NEW] src/app/api/tasks/[id]/clips/[clipId]/send-telegram/route.ts
- `POST` — Kirim satu clip spesifik ke Telegram

---

### 3. Worker Pipeline (Background Processor)

#### [NEW] worker/index.ts
Entry point worker. Polling DB setiap 5 detik untuk task dengan status `pending`.

```typescript
// Pseudocode
async function main() {
  while (true) {
    const task = await prisma.task.findFirst({
      where: { status: "pending" },
      orderBy: { createdAt: "asc" },
    })

    if (task) {
      await processPipeline(task)
    }

    await sleep(5000)
  }
}
```

#### [NEW] worker/pipeline/01-search-download.ts
- Jika `youtubeUrl` kosong → `yt-dlp "ytsearch:{topic}" --print-json` untuk cari video
- Download video: `yt-dlp -f "bestvideo[height<=1080]+bestaudio" -o storage/{taskId}/source.mp4`
- Update status → `downloading`, lalu `transcribing` setelah selesai

#### [NEW] worker/pipeline/02-transcribe.ts
- Extract audio: `ffmpeg -i source.mp4 -vn -ar 16000 audio.wav`
- Kirim ke Whisper API (`POST /v1/audio/transcriptions`)
  - Model: `whisper-1`
  - Response format: `verbose_json` (untuk word-level timestamps)
- Simpan transcript JSON ke `storage/{taskId}/transcript.json`

#### [NEW] worker/pipeline/03-analyze.ts
- Kirim transcript ke GPT-4o-mini dengan prompt terstruktur:

```
Dari transkrip berikut, identifikasi semua produk yang direkomendasikan.
Untuk setiap produk, berikan:
1. Nama produk
2. Timestamp mulai (detik) dari bagian paling menarik
3. Timestamp selesai (detik) — maksimal 30 detik per segmen
4. Script narasi pendek (2-3 kalimat) untuk voiceover TikTok

Output dalam format JSON array.
```

- Parse response → buat record `Clip` di database untuk setiap produk

#### [NEW] worker/pipeline/04-cut-video.ts
- Untuk setiap clip, potong video:
  ```
  ffmpeg -i source.mp4 -ss {startTime} -to {endTime}
    -c:v libx264 -c:a aac segment_{clipId}.mp4
  ```

#### [NEW] worker/pipeline/05-generate-tts.ts
- Untuk setiap clip, generate TTS:
  ```typescript
  const response = await openai.audio.speech.create({
    model: "gpt-4o-mini-tts",
    voice: "nova",      // atau voice lain
    input: clip.script,
  })
  ```
- Simpan ke `storage/{taskId}/tts_{clipId}.mp3`

#### [NEW] worker/pipeline/06-transcribe-tts.ts
- Transcribe TTS audio untuk mendapatkan **word-level timestamps**
- Ini digunakan untuk membuat subtitle per-kata (TikTok style)
- Response: array `{ word: string, start: number, end: number }`

#### [NEW] worker/pipeline/07-render-subtitle.ts
- Generate file `.ass` (Advanced SubStation Alpha) dari word timestamps:
  ```ass
  Dialogue: 0,0:00:00.50,0:00:01.20,Default,,0,0,0,,{\an5\pos(540,1600)\fad(100,100)}Cek
  Dialogue: 0,0:00:01.20,0:00:01.80,Default,,0,0,0,,{\an5\pos(540,1600)\c&H00FFFF&}rice cooker
  ```
- Render final video:
  ```
  ffmpeg -i segment.mp4 -i tts.mp3
    -filter_complex "[0:v]ass=subtitle.ass[v];[1:a]volume=1.0[a]"
    -map "[v]" -map "[a]" final_{clipId}.mp4
  ```

#### [NEW] worker/pipeline/08-send-telegram.ts
- Menggunakan package `grammy` (modern Telegram Bot framework):
  ```typescript
  await bot.api.sendVideo(CHAT_ID, new InputFile(videoPath), {
    caption: `🎬 ${clip.title}\n\n${clip.script}`,
    parse_mode: "Markdown"
  })
  ```

---

### 4. Frontend Integration (Modifikasi)

#### [MODIFY] src/app/(dashboard)/tasks/page.tsx
- Ganti data source dari `tasks.json` → fetch ke `GET /api/tasks`
- Tambahkan **SWR** atau polling interval 5 detik untuk auto-refresh status
- Update stats cards untuk menghitung dari data real

#### [MODIFY] src/app/(dashboard)/tasks/components/add-task-modal.tsx
- Form submit sekarang memanggil `POST /api/tasks`
- Loading state saat menunggu response

#### [MODIFY] src/app/(dashboard)/tasks/components/video-results-modal.tsx
- Tombol "Send TG" memanggil `/api/tasks/{id}/clips/{clipId}/send-telegram`
- Tombol "Send All" memanggil `/api/tasks/{id}/send-telegram`
- Data clips di-fetch secara real-time dari API

#### [MODIFY] src/app/(dashboard)/tasks/components/data-table-row-actions.tsx
- "Delete Task" memanggil `DELETE /api/tasks/{id}`
- "Retry Process" memanggil `POST /api/tasks/{id}/retry`
- "Edit Settings" membuka modal edit yang memanggil `PATCH /api/tasks/{id}`

---

### 5. Environment & DevOps

#### [NEW] .env.example
```env
# OpenAI Compatible API
OPENAI_API_KEY=sk-xxx
OPENAI_BASE_URL=https://ai-api.ytclip.org/v1

# Telegram Bot
TELEGRAM_BOT_TOKEN=123456:ABC-xxx
TELEGRAM_CHAT_ID=-100xxx

# Database
DATABASE_URL="file:./prisma/dev.db"
```

#### [MODIFY] package.json
Tambahkan scripts dan dependencies baru:
```json
{
  "scripts": {
    "dev": "concurrently \"next dev\" \"tsx watch worker/index.ts\"",
    "worker": "tsx worker/index.ts",
    "db:migrate": "prisma migrate dev",
    "db:studio": "prisma studio"
  },
  "dependencies": {
    "openai": "^4.x",
    "grammy": "^1.x",
    "fluent-ffmpeg": "^2.x",
    "@prisma/client": "^6.x"
  },
  "devDependencies": {
    "prisma": "^6.x",
    "tsx": "^4.x",
    "concurrently": "^9.x",
    "@types/fluent-ffmpeg": "^2.x"
  }
}
```

---

### 6. File Storage Structure

```
d:\dev\reviewclip\
├── storage/
│   ├── VID-2024-001/
│   │   ├── source.mp4          # Video YouTube asli
│   │   ├── audio.wav           # Audio extracted
│   │   ├── transcript.json     # Hasil Whisper
│   │   ├── analysis.json       # Hasil GPT
│   │   ├── segment_clip1.mp4   # Video terpotong
│   │   ├── tts_clip1.mp3       # Audio TTS
│   │   ├── subtitle_clip1.ass  # Subtitle per-kata
│   │   └── final_clip1.mp4     # Video final dengan subtitle
│   └── VID-2024-002/
│       └── ...
```

---

## Verification Plan

### Automated Tests
1. **Unit test pipeline steps**: Mock yt-dlp dan ffmpeg output, test parsing logic
2. **API route tests**: Test CRUD operations terhadap SQLite test database
3. **Build check**: `npm run build` harus berhasil tanpa error

### Manual Verification
1. Jalankan `npm run dev` — pastikan Next.js dan Worker berjalan bersamaan
2. Buat task baru via dashboard → monitor progress bar berubah real-time
3. Buka Prisma Studio (`npm run db:studio`) untuk verifikasi data
4. Cek video final di folder `storage/` — pastikan subtitle dan TTS tersinkronisasi
5. Verifikasi video diterima di Telegram channel

### Urutan Implementasi
1. ✅ Frontend Dashboard (SELESAI)
2. ⬜ Setup Prisma + SQLite + API Routes
3. ⬜ Worker framework (polling + status update)
4. ⬜ Pipeline Step 1-2 (Download + Transcribe)
5. ⬜ Pipeline Step 3-4 (Analyze + Cut)
6. ⬜ Pipeline Step 5-7 (TTS + Subtitle + Render)
7. ⬜ Pipeline Step 8 (Telegram)
8. ⬜ Frontend ↔ API Integration (replace JSON with real data)
