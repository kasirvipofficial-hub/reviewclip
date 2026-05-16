import type { PrismaClient, Task } from "@prisma/client"
import OpenAI from "openai"
import fs from "fs"
import path from "path"

export async function generateTTS(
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

  let config: any = {}
  if (task.config) {
    try {
      config = JSON.parse(task.config)
    } catch(e) {}
  }

  for (const clip of clips) {
    const ttsPath = path.join(storageDir, `tts_${clip.id}.mp3`)

    // Override with task config
    const isOriginal = config.voiceOver === "original" || clip.useOriginalAudio
    if (isOriginal) {
      console.log(`    Using original audio for ${clip.id}, skipping TTS`)
      continue
    }

    if (fs.existsSync(ttsPath)) {
      console.log(`    TTS for ${clip.id} already exists, skipping`)
      continue
    }

    const ttsVoice = config.aiVoiceActor || settings.tts_voice

    console.log(`    Generating TTS for: ${clip.title} (Voice: ${ttsVoice})`)
    const response = await openai.audio.speech.create({
      model: settings.tts_model,
      voice: ttsVoice as any,
      input: clip.script,
    })

    const buffer = Buffer.from(await response.arrayBuffer())
    fs.writeFileSync(ttsPath, buffer)

    await prisma.clip.update({
      where: { id: clip.id },
      data: { audioPath: `storage/${task.id}/tts_${clip.id}.mp3` },
    })
  }

  console.log(`    Generated TTS for ${clips.length} clips`)
}
