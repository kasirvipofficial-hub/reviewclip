import { prisma } from "@/lib/prisma"
import { NextResponse } from "next/server"

const DEFAULT_SETTINGS: Record<string, string> = {
  openai_base_url: process.env.OPENAI_BASE_URL || "https://ai-api.ytclip.org/v1",
  openai_api_key: process.env.OPENAI_API_KEY || "",
  whisper_model: "whisper-1",
  chat_model: "gpt-4o-mini",
  tts_model: "tts-1",
  tts_voice: "nova",
  vision_base_url: "https://api.openai.com/v1",
  vision_api_key: "",
  vision_model: "seed-2-0-pro",
  bg_music_path: "public/assets/bg-music.mp3",
  telegram_bot_token: process.env.TELEGRAM_BOT_TOKEN || "",
  telegram_chat_id: process.env.TELEGRAM_CHAT_ID || "",
}

export async function GET() {
  try {
    const settings = await prisma.setting.findMany()
    const settingsMap: Record<string, string> = { ...DEFAULT_SETTINGS }

    for (const s of settings) {
      settingsMap[s.key] = s.value
    }

    // Mask API key for security
    if (settingsMap.openai_api_key) {
      const key = settingsMap.openai_api_key
      settingsMap.openai_api_key_masked =
        key.length > 8 ? key.slice(0, 4) + "****" + key.slice(-4) : "****"
    }

    return NextResponse.json(settingsMap)
  } catch (error) {
    return NextResponse.json({ error: "Failed to load settings" }, { status: 500 })
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json()
    const allowedKeys = Object.keys(DEFAULT_SETTINGS)

    const updates: { key: string; value: string }[] = []

    for (const [key, value] of Object.entries(body)) {
      if (allowedKeys.includes(key) && typeof value === "string") {
        updates.push({ key, value })
      }
    }

    for (const { key, value } of updates) {
      await prisma.setting.upsert({
        where: { key },
        update: { value },
        create: { key, value },
      })
    }

    return NextResponse.json({ success: true, updated: updates.length })
  } catch (error) {
    return NextResponse.json({ error: "Failed to save settings" }, { status: 500 })
  }
}
