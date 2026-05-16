import { PrismaClient } from "@prisma/client"
import { Bot, InputFile } from "grammy"
import fs from "fs"
import path from "path"

const prisma = new PrismaClient()

async function main() {
  const settingsList = await prisma.setting.findMany()
  const settings = settingsList.reduce((acc, s) => ({ ...acc, [s.key]: s.value }), {} as Record<string, string>)

  const botToken = settings.telegram_bot_token
  const chatId = settings.telegram_chat_id

  if (!botToken || !chatId) {
    console.error("Telegram settings missing")
    return
  }

  const bot = new Bot(botToken)
  const clips = await prisma.clip.findMany({
    where: { telegramSent: false },
    include: { task: true }
  })

  console.log(`Found ${clips.length} unsent clips`)

  for (const clip of clips) {
    if (!clip.videoPath) continue
    
    const videoPath = path.join(process.cwd(), clip.videoPath)
    if (!fs.existsSync(videoPath)) {
      console.log(`❌ Video file not found: ${videoPath}`)
      continue
    }

    console.log(`Sending clip: ${clip.title} (${clip.id})`)
    try {
      const caption = `🎬 *${clip.title}*\n\n${clip.script}\n\n#ReviewClip #${clip.task.category}`
      const result = await bot.api.sendVideo(chatId, new InputFile(videoPath), {
        caption: caption,
        parse_mode: "Markdown",
      })
      
      await prisma.clip.update({
        where: { id: clip.id },
        data: { 
          telegramSent: true,
          telegramMsgId: String(result.message_id)
        }
      })
      console.log(`✅ Sent successfully! Msg ID: ${result.message_id}`)
    } catch (error: any) {
      console.error(`❌ Failed to send ${clip.id}:`, error.message)
    }
  }
}

main().catch(console.error).finally(() => prisma.$disconnect())
