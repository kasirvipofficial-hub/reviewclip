import type { PrismaClient, Task } from "@prisma/client"
import { runCommand } from "../utils/ffmpeg"
import fs from "fs"
import path from "path"

export async function searchAndDownload(
  prisma: PrismaClient,
  task: Task,
  _settings: Record<string, string>
) {
  const storageDir = path.join(process.cwd(), "storage", task.id)
  fs.mkdirSync(storageDir, { recursive: true })

  const outputPath = path.join(storageDir, "source.mp4")

  if (fs.existsSync(outputPath)) {
    console.log("    Source video already exists, skipping download")
    return
  }

  let videoUrl = task.youtubeUrl

  // If no URL provided, search YouTube
  if (!videoUrl) {
    console.log(`    Searching YouTube for: "${task.title}"`)
    const { stdout } = await runCommand("yt-dlp", [
      `ytsearch1:${task.title}`,
      "--print", "webpage_url",
      "--no-download",
    ])
    videoUrl = stdout.trim()
    console.log(`    Found: ${videoUrl}`)
  }

  if (!videoUrl) {
    throw new Error("Could not find a YouTube video for this topic")
  }

  // Get video title
  try {
    const { stdout: titleOut } = await runCommand("yt-dlp", [
      videoUrl,
      "--print", "title",
      "--no-download",
    ])
    await prisma.task.update({
      where: { id: task.id },
      data: { youtubeUrl: videoUrl, youtubeTitle: titleOut.trim() },
    })
  } catch {
    // Non-critical, continue
  }

  // Download video
  console.log(`    Downloading: ${videoUrl}`)
  await runCommand("yt-dlp", [
    videoUrl,
    "-f", "bestvideo[height<=1080]+bestaudio/best[height<=1080]",
    "--merge-output-format", "mp4",
    "-o", outputPath,
    "--no-playlist",
  ], { timeout: 600_000 }) // 10 minutes timeout for download

  if (!fs.existsSync(outputPath)) {
    throw new Error("Download completed but output file not found")
  }

  console.log(`    Downloaded to: ${outputPath}`)
}
