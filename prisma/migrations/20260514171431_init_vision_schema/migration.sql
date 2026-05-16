-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Clip" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "taskId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "script" TEXT NOT NULL,
    "startTime" REAL NOT NULL,
    "endTime" REAL NOT NULL,
    "segments" TEXT,
    "useOriginalAudio" BOOLEAN NOT NULL DEFAULT false,
    "videoPath" TEXT,
    "audioPath" TEXT,
    "subtitlePath" TEXT,
    "telegramSent" BOOLEAN NOT NULL DEFAULT false,
    "telegramMsgId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Clip_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "Task" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_Clip" ("audioPath", "createdAt", "endTime", "id", "script", "startTime", "subtitlePath", "taskId", "telegramMsgId", "telegramSent", "title", "videoPath") SELECT "audioPath", "createdAt", "endTime", "id", "script", "startTime", "subtitlePath", "taskId", "telegramMsgId", "telegramSent", "title", "videoPath" FROM "Clip";
DROP TABLE "Clip";
ALTER TABLE "new_Clip" RENAME TO "Clip";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
