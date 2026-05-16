import type { PrismaClient } from "@prisma/client"

export async function getSettings(prisma: PrismaClient): Promise<Record<string, string>> {
  const rows = await prisma.setting.findMany()
  const map: Record<string, string> = {}
  for (const row of rows) {
    map[row.key] = row.value
  }

  return {
    openai_base_url: map.openai_base_url || process.env.OPENAI_BASE_URL || "https://ai-api.ytclip.org/v1",
    openai_api_key: map.openai_api_key || process.env.OPENAI_API_KEY || "",
    whisper_model: map.whisper_model || "whisper-1",
    chat_model: map.chat_model || "gpt-4o-mini",
    tts_model: map.tts_model || "tts-1",
    tts_voice: map.tts_voice || "nova",
    vision_base_url: map.vision_base_url || "https://api.openai.com/v1",
    vision_api_key: map.vision_api_key || "",
    vision_model: map.vision_model || "seed-2-0-pro",
    bg_music_path: map.bg_music_path || "public/assets/bg-music.mp3",
    telegram_bot_token: map.telegram_bot_token || process.env.TELEGRAM_BOT_TOKEN || "",
    telegram_chat_id: map.telegram_chat_id || process.env.TELEGRAM_CHAT_ID || "",
  }
}
