import { prisma } from "@/lib/prisma"
import { NextResponse } from "next/server"
import fs from "fs"
import path from "path"

export async function GET() {
  try {
    const tasks = await prisma.task.findMany({
      include: { clips: true },
      orderBy: { createdAt: "desc" },
    })
    return NextResponse.json(tasks)
  } catch (error) {
    return NextResponse.json({ error: "Failed to load tasks" }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const formData = await request.formData()
    const title = formData.get("title") as string
    const youtubeUrl = formData.get("youtubeUrl") as string
    const category = formData.get("category") as string
    const style = formData.get("style") as string
    let configStr = formData.get("config") as string
    const bgmFile = formData.get("bgmFile") as File | null
    const overlayFile = formData.get("overlayFile") as File | null

    if (!title || typeof title !== "string") {
      return NextResponse.json({ error: "Title is required" }, { status: 400 })
    }

    // Parse config if available
    let configObj: any = {}
    if (configStr) {
      try {
        configObj = JSON.parse(configStr)
      } catch (e) {
        console.error("Failed to parse config JSON", e)
      }
    }

    // 1. Create task to get ID
    const task = await prisma.task.create({
      data: {
        title,
        youtubeUrl: youtubeUrl || null,
        category: category || "electronic",
        style: style || "tiktok",
        status: "pending",
        progress: 0,
        config: configStr || null,
      },
    })

    // 2. Handle File Uploads (if any)
    let needsUpdate = false
    const storageDir = path.join(process.cwd(), "storage", task.id)
    
    if (bgmFile || overlayFile) {
      if (!fs.existsSync(storageDir)) {
        fs.mkdirSync(storageDir, { recursive: true })
      }

      if (bgmFile && bgmFile.size > 0) {
        const bgmExt = bgmFile.name.split('.').pop()
        const bgmDest = path.join(storageDir, `custom_bgm.${bgmExt}`)
        const arrayBuffer = await bgmFile.arrayBuffer()
        fs.writeFileSync(bgmDest, Buffer.from(arrayBuffer))
        configObj.bgmFile = `storage/${task.id}/custom_bgm.${bgmExt}`
        needsUpdate = true
      }

      if (overlayFile && overlayFile.size > 0) {
        const overlayExt = overlayFile.name.split('.').pop()
        const overlayDest = path.join(storageDir, `watermark.${overlayExt}`)
        const arrayBuffer = await overlayFile.arrayBuffer()
        fs.writeFileSync(overlayDest, Buffer.from(arrayBuffer))
        configObj.overlayFile = `storage/${task.id}/watermark.${overlayExt}`
        needsUpdate = true
      }
    }

    // 3. Update task config if files were uploaded
    if (needsUpdate) {
      const updatedConfigStr = JSON.stringify(configObj)
      await prisma.task.update({
        where: { id: task.id },
        data: { config: updatedConfigStr }
      })
      task.config = updatedConfigStr
    }

    return NextResponse.json(task, { status: 201 })
  } catch (error) {
    console.error("API Create Task Error:", error)
    return NextResponse.json({ error: "Failed to create task" }, { status: 500 })
  }
}
