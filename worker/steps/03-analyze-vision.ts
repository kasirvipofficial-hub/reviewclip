import type { PrismaClient, Task } from "@prisma/client"
import OpenAI from "openai"
import fs from "fs"
import path from "path"

interface MultiSegmentResult {
  product_name: string
  segments: { start: number; end: number }[]
  use_original_audio: boolean
  script: string
}

function snapToTranscript(time: number, transcriptSegments: any[], type: "start" | "end") {
  let closest = time
  let minDiff = Infinity

  for (const seg of transcriptSegments) {
    const val = type === "start" ? seg.start : seg.end
    const diff = Math.abs(val - time)
    if (diff < minDiff && diff < 2.0) { // Only snap if within 2 seconds
      minDiff = diff
      closest = val
    }
  }
  return closest
}

export async function analyzeVision(
  prisma: PrismaClient,
  task: Task,
  settings: Record<string, string>
) {
  const storageDir = path.join(process.cwd(), "storage", task.id)
  const transcriptPath = path.join(storageDir, "transcript.json")
  const analysisPath = path.join(storageDir, "analysis.json")
  const previewPath = path.join(storageDir, "preview.mp4")

  // Check if clips already exist
  const existingClips = await prisma.clip.count({ where: { taskId: task.id } })
  if (existingClips > 0) {
    console.log("    Clips already analyzed, skipping")
    return
  }

  if (!fs.existsSync(previewPath)) {
    throw new Error("Preview video for vision analysis not found. Run Prepare Vision step first.")
  }

  const transcript = JSON.parse(fs.readFileSync(transcriptPath, "utf-8"))
  const transcriptSegments = transcript.segments || []
  
  const transcriptWithTime = transcriptSegments
    .map((s: any) => `[${s.start.toFixed(1)} - ${s.end.toFixed(1)}] ${s.text}`)
    .join("\n")

  // Read preview video and convert to base64
  console.log("    Reading and encoding preview video...")
  const videoBuffer = fs.readFileSync(previewPath)
  const videoBase64 = videoBuffer.toString("base64")

  console.log(`    Analyzing with Vision AI (${settings.vision_model})...`)
  
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), 600000) // 10 minutes

  let completion
  try {
    const response = await fetch(`${settings.vision_base_url}/chat/completions`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${settings.vision_api_key || settings.openai_api_key}`,
        "Content-Type": "application/json",
      },
      signal: controller.signal,
      body: JSON.stringify({
        model: settings.vision_model,
        messages: [
          {
            role: "system",
            content: `You are a high-end affiliate video editor. 
Your task is to analyze the provided video and its transcript to identify specific products and create 30-second compilations.
STRICT RULES:
1. DO NOT include clips of other products in a specific product's video.
2. Ensure segments start and end exactly when the reviewer starts/ends talking about THAT specific product.
3. Use the provided transcript timestamps to be precise.
4. Total compilation duration MUST be exactly 30 seconds.
5. If a product has less than 15 seconds of total relevant footage, skip it.`,
          },
          {
            role: "user",
            content: [
              {
                type: "text",
                text: `Analyze this video and its transcript to identify all distinct products. 
For each, plan a 30-second sequence of 3-8 segments.
Use the timestamps in the transcript below to ensure you don't cut mid-sentence.

Transcript with Timestamps:
${transcriptWithTime.slice(0, 8000)}

Respond ONLY with a JSON array:
[{"product_name":"...","segments":[{"start":10.2,"end":15.5},...],"use_original_audio":true,"script":"..."}]`
              },
              {
                type: "video_url",
                video_url: { url: `data:video/mp4;base64,${videoBase64}` }
              }
            ],
          },
        ],
        temperature: 0.1,
      })
    })

    if (!response.ok) {
        const errorText = await response.text()
        throw new Error(`API Error [${response.status}]: ${errorText}`)
    }

    completion = await response.json()
    clearTimeout(timeoutId)
  } catch (err: any) {
    clearTimeout(timeoutId)
    if (err.name === 'AbortError') {
      throw new Error("Vision AI analysis timed out after 10 minutes.")
    }
    throw err
  }

  let content = completion.choices?.[0]?.message?.content || "[]"
  
  // Clean up markdown if present
  if (content.includes("```json")) {
    content = content.split("```json")[1].split("```")[0].trim()
  } else if (content.includes("```")) {
    content = content.split("```")[1].split("```")[0].trim()
  }

  let results: MultiSegmentResult[] = []
  try {
    const parsed = JSON.parse(content)
    results = Array.isArray(parsed) ? parsed : (parsed.products || [])
  } catch (err) {
    console.error("    Failed to parse Vision AI response:", content)
    throw new Error("Invalid AI response format")
  }

  if (results.length === 0) {
    throw new Error("No products detected in this video. Task rejected.")
  }

  // Refine segments by snapping to transcript boundaries
  for (const res of results) {
    res.segments = res.segments.map((s: any) => ({
      start: snapToTranscript(s.start, transcriptSegments, "start"),
      end: snapToTranscript(s.end, transcriptSegments, "end")
    }))
  }

  fs.writeFileSync(analysisPath, JSON.stringify(results, null, 2))

  // Create clips in database
  for (const res of results) {
    await (prisma.clip as any).create({
      data: {
        taskId: task.id,
        title: res.product_name,
        script: res.script,
        startTime: res.segments[0]?.start || 0,
        endTime: res.segments[res.segments.length - 1]?.end || 0,
        segments: JSON.stringify(res.segments),
        useOriginalAudio: res.use_original_audio,
      },
    })
  }

  console.log(`    Found ${results.length} refined product compilations`)
}
