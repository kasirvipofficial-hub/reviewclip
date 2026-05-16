import { prisma } from "@/lib/prisma"
import { NextResponse } from "next/server"
import { Bot, InputFile } from "grammy"
import fs from "fs"
import path from "path"

async function getSettings() {
  const settings = await prisma.setting.findMany()
  const map: Record<string, string> = {}
  for (const s of settings) {
    map[s.key] = s.value
  }
  return {
    botToken: map.telegram_bot_token || process.env.TELEGRAM_BOT_TOKEN || "",
    chatId: map.telegram_chat_id || process.env.TELEGRAM_CHAT_ID || "",
  }
}

type RouteParams = { params: Promise<{ id: string }> }

export async function POST(request: Request, { params }: RouteParams) {
  const { id } = await params
  try {
    let body: any = {}
    try {
      body = await request.json()
    } catch (e) {}
    
    const { clipId } = body

    const task = await prisma.task.findUnique({
      where: { id },
      include: { clips: true },
    })

    if (!task) {
      return NextResponse.json({ error: "Task not found" }, { status: 404 })
    }

    const { botToken, chatId } = await getSettings()
    if (!botToken || !chatId) {
      return NextResponse.json({ error: "Telegram not configured" }, { status: 400 })
    }

    const bot = new Bot(botToken)
    let sentCount = 0

    for (const clip of task.clips) {
      if (clipId && clip.id !== clipId) continue
      if (clip.telegramSent && !clipId) continue // Allow resending if explicitly requested by clipId

      const videoPath = clip.videoPath
        ? path.join(process.cwd(), clip.videoPath)
        : null

      if (!videoPath || !fs.existsSync(videoPath)) continue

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
      } catch (e) {
        console.error(`Failed to send clip ${clip.id}:`, e)
      }
    }

    return NextResponse.json({ success: true, sent: sentCount })
  } catch (error) {
    return NextResponse.json({ error: "Failed to send to Telegram" }, { status: 500 })
  }
}
