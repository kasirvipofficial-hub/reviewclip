import type { PrismaClient, Task } from "@prisma/client"
import { runCommand, getVideoDimensions, isPortrait } from "../utils/ffmpeg"
import fs from "fs"
import path from "path"

export async function assembleVideo(
  prisma: PrismaClient,
  task: Task,
  settings: Record<string, string>
) {
  const storageDir = path.join(process.cwd(), "storage", task.id)
  const sourcePath = path.join(storageDir, "source.mp4")
  const clips = await prisma.clip.findMany({ where: { taskId: task.id } })

  const { width, height } = await getVideoDimensions(sourcePath)
  const sourceIsPortrait = isPortrait(width, height)

  for (const clip of clips) {
    const finalSegmentPath = path.join(storageDir, `segment_${clip.id}.mp4`)

    if (fs.existsSync(finalSegmentPath)) {
      console.log(`    Segment ${clip.id} already exists, skipping`)
      continue
    }

    const segments = JSON.parse(clip.segments || "[]")
    if (segments.length === 0) continue

    console.log(`    Assembling ${segments.length} segments for: ${clip.title}`)

    // Create complex filter for selecting and concatenating segments
    // We also handle cropping/scaling to 9:16 portrait
    let videoFilters = ""
    let audioFilters = ""
    
    segments.forEach((seg: any, i: number) => {
      videoFilters += `[0:v]trim=start=${seg.start}:end=${seg.end},setpts=PTS-STARTPTS`
      if (!sourceIsPortrait) {
        videoFilters += `,crop=ih*9/16:ih:(iw-ih*9/16)/2:0,scale=1080:1920`
      } else {
        videoFilters += `,scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2`
      }
      videoFilters += `[v${i}];`
      
      // Add a subtle 0.1s fade in/out to each audio segment for smoother transitions
      const duration = seg.end - seg.start
      audioFilters += `[0:a]atrim=start=${seg.start}:end=${seg.end},asetpts=PTS-STARTPTS,afade=t=in:st=0:d=0.1,afade=t=out:st=${(duration - 0.1).toFixed(2)}:d=0.1[a${i}];`
    })

    const concatVideo = segments.map((_: any, i: number) => `[v${i}]`).join("")
    const concatAudio = segments.map((_: any, i: number) => `[a${i}]`).join("")
    
    const filterComplex = `${videoFilters}${audioFilters}${concatVideo}concat=n=${segments.length}:v=1:a=0[vout];${concatAudio}concat=n=${segments.length}:v=0:a=1[aout]`

    await runCommand("ffmpeg", [
      "-i", sourcePath,
      "-filter_complex", filterComplex,
      "-map", "[vout]",
      "-map", "[aout]",
      "-c:v", "libx264",
      "-preset", "fast",
      "-crf", "23",
      "-c:a", "aac",
      "-t", "30", // Hard limit to 30 seconds
      "-y", finalSegmentPath,
    ])

    await prisma.clip.update({
      where: { id: clip.id },
      data: { videoPath: `storage/${task.id}/segment_${clip.id}.mp4` },
    })
  }
}
