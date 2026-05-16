import type { PrismaClient, Task, Clip } from "@prisma/client"
import { runCommand } from "../utils/ffmpeg"
import fs from "fs"
import path from "path"

function formatAsTime(seconds: number): string {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = Math.floor(seconds % 60)
  const cs = Math.floor((seconds % 1) * 100)
  return `${h}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}.${cs.toString().padStart(2, "0")}`
}

function generateDynamicAssFile(transcript: any, outputPath: string, productTitle: string, config: any) {
  const font = config?.subtitle?.font || "Arial"
  const size = config?.subtitle?.size || 80
  const color = config?.subtitle?.color || "&H00FFFFFF"
  const placement = config?.subtitle?.placement || "bottom"
  const anim = config?.subtitle?.animation || "pop"
  
  // Placement mapping to ASS MarginV
  let marginV = 400 // Bottom
  if (placement === "center") marginV = 960
  if (placement === "top") marginV = 1600
  
  // Convert Title scale based on size
  const titleSize = Math.floor(size * 0.9)

  const assContent = `[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,${font},${size},${color},&H000000FF,&H00000000,&H80000000,-1,0,0,0,100,100,0,0,1,4,2,5,30,30,${marginV},1
Style: Active,${font},${Math.floor(size * 1.2)},&H0000FFFF,&H000000FF,&H00000000,&H80000000,-1,0,0,0,100,100,0,0,1,4,2,5,30,30,${marginV},1
Style: Title,${font},${titleSize},&H0000FFFF,&H000000FF,&H00000000,&H00000000,-1,0,0,0,100,100,0,0,1,3,0,8,30,30,100,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
Dialogue: 0,0:00:00.00,0:00:30.00,Title,,0,0,0,,{\\b1}${productTitle.toUpperCase()}{\\b0}
`
  
  let events = ""
  let items = []
  if (transcript.words) {
    items = transcript.words
  } else if (transcript.segments) {
    transcript.segments.forEach((seg: any) => {
        if (seg.words) {
            items.push(...seg.words)
        } else {
            items.push(seg)
        }
    })
  }

  for (const item of items) {
    if (item.start === undefined || item.end === undefined) continue
    const start = formatAsTime(item.start)
    const end = formatAsTime(item.end)
    const text = (item.word || item.text || "").trim().toUpperCase()
    if (!text) continue
    
    if (anim === "pop") {
      events += `Dialogue: 0,${start},${end},Active,,0,0,0,,{\\fscx110\\fscy110}${text}\n`
    } else if (anim === "highlight") {
      events += `Dialogue: 0,${start},${end},Active,,0,0,0,,{\\c&H00FFFF&}${text}\n`
    } else {
      events += `Dialogue: 0,${start},${end},Default,,0,0,0,,${text}\n`
    }
  }

  fs.writeFileSync(outputPath, assContent + events)
}

export async function renderSubtitle(
  prisma: PrismaClient,
  task: Task,
  settings: Record<string, string>
) {
  const storageDir = path.join(process.cwd(), "storage", task.id)
  const clips = await prisma.clip.findMany({ where: { taskId: task.id } })
  
  let config: any = {}
  if (task.config) {
    try {
      config = JSON.parse(task.config)
    } catch(e) {}
  }

  let bgMusicPath: string | null = null
  const bgmType = config.bgmType || "default"
  
  if (bgmType === "default") {
    bgMusicPath = settings.bg_music_path ? path.join(process.cwd(), settings.bg_music_path) : null
  } else if (bgmType === "upload" && config.bgmFile) {
    bgMusicPath = path.join(process.cwd(), config.bgmFile)
  }

  for (const clip of clips) {
    const finalVideoPath = path.join(storageDir, `final_${clip.id}.mp4`)
    const ttsTranscriptPath = path.join(storageDir, `tts_transcript_${clip.id}.json`)
    const assPath = path.join(storageDir, `subtitle_${clip.id}.ass`)

    if (fs.existsSync(finalVideoPath)) {
      console.log(`    Final video for ${clip.id} already exists, skipping`)
      continue
    }

    console.log(`    Rendering final video for: ${clip.title}`)

    let hasSubtitles = false
    if (fs.existsSync(ttsTranscriptPath)) {
      const transcript = JSON.parse(fs.readFileSync(ttsTranscriptPath, "utf-8"))
      generateDynamicAssFile(transcript, assPath, clip.title, config)
      hasSubtitles = true
      
      await prisma.clip.update({
        where: { id: clip.id },
        data: { subtitlePath: `storage/${task.id}/subtitle_${clip.id}.ass` },
      })
    }

    const videoInput = path.join(process.cwd(), clip.videoPath || "")
    const audioInput = clip.audioPath ? path.join(process.cwd(), clip.audioPath) : null
    
    if (!fs.existsSync(videoInput)) {
         console.log(`    Missing video input for ${clip.id}, skipping render`)
         continue
    }

    const relVideoInput = path.relative(storageDir, videoInput)
    const relFinalVideoPath = path.relative(storageDir, finalVideoPath)
    const relAssPath = path.relative(storageDir, assPath)

    let filterComplex = ""
    const inputs = ["-i", relVideoInput]
    let audioMixedLabel = "[0:a]"

    const isOriginal = config.voiceOver === "original" || (clip as any).useOriginalAudio
    if (audioInput && !isOriginal) {
        inputs.push("-i", path.relative(storageDir, audioInput))
        audioMixedLabel = "[1:a]"
    }

    if (bgmType !== "none" && bgMusicPath && fs.existsSync(bgMusicPath)) {
        const relBgMusic = path.relative(storageDir, bgMusicPath)
        const bgIdx = inputs.length / 2
        inputs.push("-i", relBgMusic)
        filterComplex += `${audioMixedLabel}volume=1.0[v_speech];[${bgIdx}:a]volume=0.15,aloop=loop=-1:size=2e9[v_bg];[v_speech][v_bg]amix=inputs=2:duration=shortest[amixout];`
        audioMixedLabel = "[amixout]"
    }

    const ffmpegArgs = [...inputs]
    
    let videoFilter = ""
    if (hasSubtitles) {
        videoFilter = `ass='${relAssPath}'`
    }

    if (filterComplex || videoFilter) {
        let fc = filterComplex
        if (videoFilter) {
            fc += `[0:v]${videoFilter}[vout]`
        }
        ffmpegArgs.push("-filter_complex", fc || `[0:v]copy[vout]`)
        
        if (videoFilter) ffmpegArgs.push("-map", "[vout]")
        else ffmpegArgs.push("-map", "0:v")
        
        if (audioMixedLabel.includes("amixout")) {
            ffmpegArgs.push("-map", "[amixout]")
        } else {
            const streamIdx = audioMixedLabel.replace(/[\[\]]/g, "")
            ffmpegArgs.push("-map", streamIdx)
        }
    } else {
        ffmpegArgs.push("-c:v", "copy", "-c:a", "copy")
    }

    ffmpegArgs.push("-c:v", "libx264", "-preset", "fast", "-c:a", "aac", "-shortest", "-y", relFinalVideoPath)

    try {
      await runCommand("ffmpeg", ffmpegArgs, { cwd: storageDir })
      
      await prisma.clip.update({
        where: { id: clip.id },
        data: { videoPath: `storage/${task.id}/final_${clip.id}.mp4` },
      })
    } catch (e: any) {
        console.error(`      Failed to render video for clip ${clip.id}: ${e.message}`)
    }
  }
}
