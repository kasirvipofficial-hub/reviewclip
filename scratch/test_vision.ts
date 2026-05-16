import OpenAI from "openai"
import fs from "fs"
import path from "path"
import * as dotenv from "dotenv"

dotenv.config()

async function testVision() {
  const taskId = "cmp5zvy6y0001uvq47rdn7riv" // Adjust to an existing task ID
  const storageDir = path.join(process.cwd(), "storage", taskId)
  const previewPath = path.join(storageDir, "preview.mp4")
  const transcriptPath = path.join(storageDir, "transcript.json")

  if (!fs.existsSync(previewPath) || !fs.existsSync(transcriptPath)) {
    console.error("Required files (preview.mp4 or transcript.json) not found in storage!")
    return
  }

  const transcript = JSON.parse(fs.readFileSync(transcriptPath, "utf-8"))
  const transcriptSegments = transcript.segments || []
  const transcriptWithTime = transcriptSegments
    .slice(0, 50) // Limit to first 50 segments for test
    .map((s: any) => `[${s.start.toFixed(1)} - ${s.end.toFixed(1)}] ${s.text}`)
    .join("\n")

  console.log("Encoding video to Base64...")
  const videoBase64 = fs.readFileSync(previewPath).toString("base64")

  // Use settings from DB or ENV
  // For standalone test, we'll try to find settings from the DB first
  const { PrismaClient } = await import("@prisma/client")
  const prisma = new PrismaClient()
  const rows = await prisma.setting.findMany()
  const settings: Record<string, string> = {}
  rows.forEach(r => settings[r.key] = r.value)

  const visionApiKey = settings.vision_api_key || process.env.OPENAI_API_KEY
  const visionBaseUrl = settings.vision_base_url || "https://api.openai.com/v1"
  const visionModel = settings.vision_model || "seed-2-0-pro"

  console.log(`Using Model: ${visionModel}`)
  console.log(`Using Base URL: ${visionBaseUrl}`)

  const openai = new OpenAI({
    apiKey: visionApiKey,
    baseURL: visionBaseUrl,
    timeout: 300000, // 5 minutes
  })

  console.log("Sending request to Vision AI...")
  try {
    const completion = await openai.chat.completions.create({
      model: visionModel,
      messages: [
        {
          role: "system",
          content: "You are a professional affiliate video editor. Identify products and plan 30s compilations.",
        },
        {
          role: "user",
          content: [
            {
              type: "text",
              text: `Analyze this video and its transcript to identify distinct products. 
Transcript:
${transcriptWithTime}

Respond ONLY with a JSON array:
[{"product_name":"...","segments":[{"start":10.2,"end":15.5},...],"use_original_audio":true,"script":"..."}]`
            },
            {
              type: "video_url" as any,
              video_url: { url: `data:video/mp4;base64,${videoBase64}` }
            }
          ],
        },
      ],
      temperature: 0.1,
    })

    console.log("--- AI RESPONSE ---")
    console.log(completion.choices[0]?.message?.content)
    console.log("-------------------")
  } catch (error: any) {
    console.error("Vision API Error:", error.message)
    if (error.response) {
        console.error("Response Data:", JSON.stringify(error.response.data, null, 2))
    }
  } finally {
    await prisma.$disconnect()
  }
}

testVision()
