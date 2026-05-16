import type { PrismaClient, Task } from "@prisma/client"
import { runCommand, getVideoDuration } from "../utils/ffmpeg"
import OpenAI from "openai"
import fs from "fs"
import path from "path"

const CHUNK_DURATION = 120 // 2 minutes per chunk

export async function transcribe(
  prisma: PrismaClient,
  task: Task,
  settings: Record<string, string>
) {
  const storageDir = path.join(process.cwd(), "storage", task.id)
  const sourcePath = path.join(storageDir, "source.mp4")
  const transcriptPath = path.join(storageDir, "transcript.json")

  if (fs.existsSync(transcriptPath)) {
    console.log("    Transcript already exists, skipping")
    return
  }

  const duration = await getVideoDuration(sourcePath)
  const numChunks = Math.ceil(duration / CHUNK_DURATION)
  
  console.log(`    Source duration: ${duration.toFixed(1)}s (${numChunks} chunks)`)

  const openai = new OpenAI({
    apiKey: settings.openai_api_key,
    baseURL: settings.openai_base_url,
  })

  const allSegments: any[] = []
  let fullText = ""

  for (let i = 0; i < numChunks; i++) {
    const startTime = i * CHUNK_DURATION
    const chunkAudioPath = path.join(storageDir, `chunk_${i}.mp3`)
    
    console.log(`    Processing chunk ${i+1}/${numChunks} (${startTime}s)...`)
    
    // Extract chunk
    await runCommand("ffmpeg", [
      "-ss", startTime.toString(),
      "-t", CHUNK_DURATION.toString(),
      "-i", sourcePath,
      "-vn", "-ar", "16000", "-ac", "1", "-b:a", "64k",
      "-y", chunkAudioPath,
    ])

    try {
      const response = await openai.audio.transcriptions.create({
        model: settings.whisper_model,
        file: fs.createReadStream(chunkAudioPath),
        response_format: "verbose_json",
      })

      const transcript = response as any
      
      // Offset segment timestamps
      if (transcript.segments) {
        for (const seg of transcript.segments) {
          seg.start += startTime
          seg.end += startTime
          allSegments.push(seg)
        }
      }

      fullText += (fullText ? " " : "") + transcript.text
      
      // Clean up chunk
      if (fs.existsSync(chunkAudioPath)) fs.unlinkSync(chunkAudioPath)
      
    } catch (error: any) {
      console.error(`    Transcription Error on chunk ${i} [${error.status}]: ${error.message}`)
      if (error.response?.data) {
        console.error("    API Error Details:", JSON.stringify(error.response.data, null, 2))
      }
      throw error
    }
  }

  const finalTranscript = {
    text: fullText,
    segments: allSegments,
  }

  fs.writeFileSync(transcriptPath, JSON.stringify(finalTranscript, null, 2))
  console.log(`    Transcript saved (${fullText.length} chars, ${allSegments.length} segments)`)
}
