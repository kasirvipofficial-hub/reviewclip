import type { PrismaClient, Task } from "@prisma/client"
import { Bot, InputFile } from "grammy"
import fs from "fs"
import path from "path"

export async function sendTelegram(
  prisma: PrismaClient,
  task: Task,
  settings: Record<string, string>
) {
  const botToken = settings.telegram_bot_token
  const chatId = settings.telegram_chat_id

  if (!botToken || !chatId) {
    console.log("    Telegram Bot Token or Chat ID not configured, skipping send.")
    return
  }

  const bot = new Bot(botToken)
  const clips = await prisma.clip.findMany({ where: { taskId: task.id } })

  let sentCount = 0
  for (const clip of clips) {
    if (clip.telegramSent) continue

    const videoPath = clip.videoPath
      ? path.join(process.cwd(), clip.videoPath)
      : null

    if (!videoPath || !fs.existsSync(videoPath)) {
        console.log(`    Missing final video for ${clip.id}, skipping Telegram send`)
        continue
    }

    console.log(`    Sending to Telegram: ${clip.title}`)
    try {
      const result = await bot.api.sendVideo(chatId, new InputFile(videoPath), {
        caption: `🎬 *${clip.title}*\n\n${clip.script}`,
        parse_mode: "Markdown",
      })

      await prisma.clip.update({
        where: { id: clip.id },
        data: {
          telegramSent: true,
          telegramMsgId: String(result.message_id),
        },
      })
      sentCount++
    } catch (e: any) {
      console.error(`      Failed to send clip ${clip.id} to Telegram:`, e.message)
    }
  }

  console.log(`    Sent ${sentCount} clips to Telegram`)
}
