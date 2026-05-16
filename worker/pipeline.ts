import type { PrismaClient, Task } from "@prisma/client"
import { searchAndDownload } from "./steps/01-search-download"
import { transcribe } from "./steps/02-transcribe"
import { prepareVision } from "./steps/02b-prepare-vision"
import { analyzeVision } from "./steps/03-analyze-vision"
import { assembleVideo } from "./steps/04-assemble-video"
import { generateTTS } from "./steps/05-generate-tts"
import { transcribeTTS } from "./steps/06-transcribe-tts"
import { renderSubtitle } from "./steps/07-render-subtitle"
import { sendTelegram } from "./steps/08-send-telegram"
import { getSettings } from "./utils/settings"

type StepFn = (prisma: PrismaClient, task: Task, settings: Record<string, string>) => Promise<void>

const STEPS: { name: string; status: string; progress: number; fn: StepFn }[] = [
  { name: "Search & Download", status: "downloading", progress: 10, fn: searchAndDownload },
  { name: "Transcribe", status: "transcribing", progress: 20, fn: transcribe },
  { name: "Prepare Vision", status: "analyzing", progress: 30, fn: prepareVision },
  { name: "Analyze Vision", status: "analyzing", progress: 45, fn: analyzeVision },
  { name: "Assemble Video", status: "assembling", progress: 60, fn: assembleVideo },
  { name: "Generate TTS", status: "rendering", progress: 70, fn: generateTTS },
  { name: "Transcribe TTS", status: "rendering", progress: 80, fn: transcribeTTS },
  { name: "Render Subtitle", status: "rendering", progress: 90, fn: renderSubtitle },
  { name: "Send Telegram", status: "sending", progress: 95, fn: sendTelegram },
]

export async function processPipeline(prisma: PrismaClient, task: Task) {
  const settings = await getSettings(prisma)

  for (const step of STEPS) {
    try {
      console.log(`  ⏳ Step: ${step.name}...`)
      await prisma.task.update({
        where: { id: task.id },
        data: {
          status: step.status,
          progress: step.progress,
          statusLog: `Processing: ${step.name}`,
        },
      })

      await step.fn(prisma, task, settings)
      console.log(`  ✅ ${step.name} done`)
    } catch (error: any) {
      console.error(`  ❌ ${step.name} failed:`, error.message)
      await prisma.task.update({
        where: { id: task.id },
        data: {
          status: "failed",
          error: `${step.name}: ${error.message}`,
          statusLog: `Failed at: ${step.name}`,
        },
      })
      return
    }
  }

  await prisma.task.update({
    where: { id: task.id },
    data: {
      status: "completed",
      progress: 100,
      statusLog: "All steps completed successfully",
    },
  })

  console.log(`  🎉 Task ${task.id} completed!`)
}
