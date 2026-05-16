import type { PrismaClient, Task } from "@prisma/client"
import { runCommand, getVideoDimensions, isPortrait } from "../utils/ffmpeg"
import fs from "fs"
import path from "path"

export async function cutVideo(
  prisma: PrismaClient,
  task: Task,
  _settings: Record<string, string>
) {
  const storageDir = path.join(process.cwd(), "storage", task.id)
  const sourcePath = path.join(storageDir, "source.mp4")
  const clips = await prisma.clip.findMany({ where: { taskId: task.id } })

  // Detect source video dimensions
  const { width, height } = await getVideoDimensions(sourcePath)
  const sourceIsPortrait = isPortrait(width, height)
  console.log(`    Source video: ${width}x${height} (${sourceIsPortrait ? "portrait" : "landscape"})`)

  for (const clip of clips) {
    const segmentPath = path.join(storageDir, `segment_${clip.id}.mp4`)

    if (fs.existsSync(segmentPath)) {
      console.log(`    Segment ${clip.id} already exists, skipping`)
      continue
    }

    let config: any = {}
    if (task.config) {
      try {
        config = JSON.parse(task.config)
      } catch(e) {}
    }

    const aspectRatio = config.aspectRatio || "9:16"
    const cropConfig = config.crop || "center"
    const flipConfig = config.flip || false
    const overlayFile = config.overlayFile ? path.join(process.cwd(), config.overlayFile) : null

    // Determine target dimensions
    let outW = 1080, outH = 1920
    if (aspectRatio === "16:9") { outW = 1920; outH = 1080 }
    else if (aspectRatio === "1:1") { outW = 1080; outH = 1080 }

    const filters: string[] = []
    
    // 1. Crop or Fit
    const sourceRatio = width / height
    const targetRatio = outW / outH

    if (cropConfig === "center") {
      if (sourceRatio > targetRatio) {
        // Source is wider, crop width
        filters.push(`crop=ih*${targetRatio}:ih:(iw-ih*${targetRatio})/2:0`)
      } else {
        // Source is taller, crop height
        filters.push(`crop=iw:iw/${targetRatio}:0:(ih-iw/${targetRatio})/2`)
      }
      filters.push(`scale=${outW}:${outH}`)
    } else {
      // Fit (Letterbox/Pillarbox)
      filters.push(`scale=${outW}:${outH}:force_original_aspect_ratio=decrease`)
      filters.push(`pad=${outW}:${outH}:(ow-iw)/2:(oh-ih)/2`)
    }

    // 2. Flip
    if (flipConfig) {
      filters.push("hflip")
    }

    let filterStr = filters.join(",")
    let ffmpegArgs = [
      "-i", sourcePath,
    ]

    // 3. Overlay
    if (overlayFile && fs.existsSync(overlayFile)) {
      ffmpegArgs.push("-i", overlayFile)
      // Link the first filter chain to [v0], then overlay with [1:v]
      filterStr = `[0:v]${filterStr}[bg];[bg][1:v]overlay=W-w-20:H-h-20`
    }

    ffmpegArgs.push(
      "-ss", String(clip.startTime),
      "-to", String(clip.endTime),
      "-filter_complex", filterStr,
      "-c:v", "libx264",
      "-preset", "fast",
      "-c:a", "aac",
      "-y", segmentPath
    )

    console.log(`    Cutting clip: ${clip.title} (${clip.startTime}s - ${clip.endTime}s)`)
    await runCommand("ffmpeg", ffmpegArgs)

    await prisma.clip.update({
      where: { id: clip.id },
      data: { videoPath: `storage/${task.id}/segment_${clip.id}.mp4` },
    })
  }

  console.log(`    Cut ${clips.length} clips`)
}
