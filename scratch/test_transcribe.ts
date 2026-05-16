import { PrismaClient } from "@prisma/client"
import OpenAI from "openai"
import fs from "fs"
import path from "path"
import dotenv from "dotenv"

dotenv.config()

async function getSettings() {
  const prisma = new PrismaClient()
  const rows = await prisma.setting.findMany()
  const map: Record<string, string> = {}
  for (const row of rows) {
    map[row.key] = row.value
  }
  await prisma.$disconnect()

  return {
    openai_base_url: map.openai_base_url || process.env.OPENAI_BASE_URL || "https://ai-api.ytclip.org/v1",
    openai_api_key: map.openai_api_key || process.env.OPENAI_API_KEY || "",
    whisper_model: map.whisper_model || "whisper-1",
  }
}

async function main() {
  const audioFile = process.argv[2]
  if (!audioFile) {
    console.error("Usage: npx tsx scratch/test_transcribe.ts <path_to_audio_file>")
    process.exit(1)
  }

  if (!fs.existsSync(audioFile)) {
    console.error(`File not found: ${audioFile}`)
    process.exit(1)
  }

  const settings = await getSettings()
  console.log("Using Settings:")
  console.log(`- Base URL: ${settings.openai_base_url}`)
  console.log(`- Model: ${settings.whisper_model}`)
  console.log(`- API Key: ${settings.openai_api_key.slice(0, 8)}...`)
  console.log(`- File: ${audioFile} (${(fs.statSync(audioFile).size / 1024 / 1024).toFixed(2)} MB)`)

  const openai = new OpenAI({
    apiKey: settings.openai_api_key,
    baseURL: settings.openai_base_url,
  })

  console.log("\nStarting transcription...")
  const startTime = Date.now()

  try {
    // We use createReadStream for better compatibility with large files and custom proxies
    const response = await openai.audio.transcriptions.create({
      model: settings.whisper_model,
      file: fs.createReadStream(audioFile),
      response_format: "verbose_json",
    })

    const duration = (Date.now() - startTime) / 1000
    console.log(`\n✅ Transcription Success! (took ${duration.toFixed(1)}s)`)
    console.log("-----------------------------------")
    console.log((response as any).text.slice(0, 500) + "...")
    console.log("-----------------------------------")
    
    const outputPath = "scratch/test_transcript_result.json"
    fs.writeFileSync(outputPath, JSON.stringify(response, null, 2))
    console.log(`Full result saved to: ${outputPath}`)

  } catch (error: any) {
    const duration = (Date.now() - startTime) / 1000
    console.error(`\n❌ Transcription Failed after ${duration.toFixed(1)}s`)
    console.error(`Error Status: ${error.status}`)
    console.error(`Error Message: ${error.message}`)
    
    if (error.response?.data) {
      console.error("API Error Details:", JSON.stringify(error.response.data, null, 2))
    } else if (error.body) {
        console.error("Error Body:", error.body)
    }

    console.log("\nPossible causes:")
    console.log("1. File size exceeds proxy limit (often 1MB on cheap proxies)")
    console.log("2. Duration exceeds proxy timeout")
    console.log("3. API Key or Model name is incorrect for this endpoint")
  }
}

main()
