import type { PrismaClient, Task } from "@prisma/client"
import { runCommand } from "../utils/ffmpeg"
import fs from "fs"
import path from "path"

export async function prepareVision(
  prisma: PrismaClient,
  task: Task,
  _settings: Record<string, string>
) {
  const storageDir = path.join(process.cwd(), "storage", task.id)
  const sourcePath = path.join(storageDir, "source.mp4")
  const previewPath = path.join(storageDir, "preview.mp4")

  if (fs.existsSync(previewPath)) {
    console.log("    Preview for vision already exists, skipping")
    return
  }

  console.log("    Creating low-res preview for Vision AI...")
  
  // Downsample to 360p, 1fps, low bitrate to save bandwidth and token costs
  // We use -vf "scale=-2:360" to maintain aspect ratio with even dimensions
  await runCommand("ffmpeg", [
    "-i", sourcePath,
    "-vf", "scale=-2:360,fps=1",
    "-c:v", "libx264",
    "-preset", "ultrafast",
    "-crf", "32",
    "-b:v", "150k",
    "-an", // No audio needed for visual analysis
    "-y", previewPath,
  ])

  const stats = fs.statSync(previewPath)
  console.log(`    Preview created: ${(stats.size / 1024 / 1024).toFixed(2)} MB`)
}
