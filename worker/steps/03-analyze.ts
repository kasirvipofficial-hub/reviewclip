import type { PrismaClient, Task } from "@prisma/client"
import OpenAI from "openai"
import fs from "fs"
import path from "path"

interface SegmentResult {
  product_name: string
  start_time: number
  end_time: number
  script: string
}

export async function analyzeSegments(
  prisma: PrismaClient,
  task: Task,
  settings: Record<string, string>
) {
  const storageDir = path.join(process.cwd(), "storage", task.id)
  const transcriptPath = path.join(storageDir, "transcript.json")
  const analysisPath = path.join(storageDir, "analysis.json")

  // Check if clips already exist
  const existingClips = await prisma.clip.count({ where: { taskId: task.id } })
  if (existingClips > 0) {
    console.log("    Clips already analyzed, skipping")
    return
  }

  const transcript = JSON.parse(fs.readFileSync(transcriptPath, "utf-8"))
  const text = transcript.text || ""

  const openai = new OpenAI({
    apiKey: settings.openai_api_key,
    baseURL: settings.openai_base_url,
  })

  console.log("    Analyzing transcript with AI...")
  const completion = await openai.chat.completions.create({
    model: settings.chat_model,
    messages: [
      {
        role: "system",
        content: `You are a video content analyst. Analyze product review transcripts and extract product segments. 
Always respond in valid JSON array format, no markdown.`,
      },
      {
        role: "user",
        content: `From this transcript, identify all products being recommended.
For each product, provide:
1. product_name: the product name
2. start_time: start timestamp in seconds of the most interesting part
3. end_time: end timestamp in seconds (max 30 seconds per segment)
4. script: a short 2-3 sentence narration script in Indonesian for a ${task.style} style voiceover

Transcript:
${text.slice(0, 8000)}

Respond ONLY with a JSON array like:
[{"product_name":"...","start_time":10,"end_time":40,"script":"..."}]`,
      },
    ],
    temperature: 0.7,
  })

  const content = completion.choices[0]?.message?.content || "[]"

  // Parse JSON from response (handle markdown code blocks)
  let segments: SegmentResult[] = []
  try {
    const cleaned = content.replace(/```json?\n?/g, "").replace(/```/g, "").trim()
    segments = JSON.parse(cleaned)
  } catch {
    throw new Error(`Failed to parse AI response: ${content.slice(0, 200)}`)
  }

  if (!Array.isArray(segments) || segments.length === 0) {
    throw new Error("AI did not find any product segments")
  }

  fs.writeFileSync(analysisPath, JSON.stringify(segments, null, 2))

  // Create clips in database
  for (const seg of segments) {
    await prisma.clip.create({
      data: {
        taskId: task.id,
        title: seg.product_name,
        script: seg.script,
        startTime: seg.start_time,
        endTime: Math.min(seg.end_time, seg.start_time + 30), // Max 30s
      },
    })
  }

  console.log(`    Found ${segments.length} product segments`)
}
