import type { PrismaClient, Task } from "@prisma/client"
import OpenAI, { toFile } from "openai"
import fs from "fs"
import path from "path"

export async function transcribeTTS(
  prisma: PrismaClient,
  task: Task,
  settings: Record<string, string>
) {
  const storageDir = path.join(process.cwd(), "storage", task.id)
  const clips = await prisma.clip.findMany({ where: { taskId: task.id } })

  const openai = new OpenAI({
    apiKey: settings.openai_api_key,
    baseURL: settings.openai_base_url,
  })

  for (const clip of clips) {
    const ttsTranscriptPath = path.join(storageDir, `tts_transcript_${clip.id}.json`)
    if (fs.existsSync(ttsTranscriptPath)) {
      console.log(`    Transcript for ${clip.id} already exists, skipping`)
      continue
    }

    console.log(`    Transcribing audio for word-timestamps: ${clip.title}`)
    let audioPath = ""
    
    if (clip.useOriginalAudio) {
        // Transcribe the assembled segment (which has the original audio)
        audioPath = path.join(storageDir, `segment_${clip.id}.mp4`)
    } else if (clip.audioPath) {
        audioPath = path.join(process.cwd(), clip.audioPath)
    }

    if (!audioPath || !fs.existsSync(audioPath)) {
        console.log(`    No audio source found for ${clip.id}, skipping transcription`)
        continue
    }

    let transcriptionFile = audioPath
    const isMp4 = audioPath.endsWith(".mp4")
    const tempAudioPath = path.join(storageDir, `temp_audio_${clip.id}.mp3`)

    if (isMp4) {
        // Extract audio from MP4 to MP3 for better compatibility
        const { runCommand } = await import("../utils/ffmpeg")
        await runCommand("ffmpeg", [
            "-i", audioPath,
            "-vn", "-ar", "16000", "-ac", "1", "-b:a", "64k",
            "-y", tempAudioPath
        ])
        transcriptionFile = tempAudioPath
    }

    try {
        const response = await openai.audio.transcriptions.create({
            model: settings.whisper_model,
            file: fs.createReadStream(transcriptionFile),
            response_format: "verbose_json",
        })
        
        fs.writeFileSync(ttsTranscriptPath, JSON.stringify(response, null, 2))
        
        // Clean up temp file
        if (isMp4 && fs.existsSync(tempAudioPath)) fs.unlinkSync(tempAudioPath)
    } catch (e: any) {
        console.error(`      Failed to transcribe TTS for clip ${clip.id}: ${e.message}`)
        // Don't throw, we can still render video without subtitles if this fails
    }
  }

  console.log(`    Transcribed TTS for ${clips.length} clips`)
}
