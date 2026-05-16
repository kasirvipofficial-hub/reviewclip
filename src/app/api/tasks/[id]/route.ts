import { prisma } from "@/lib/prisma"
import { NextResponse } from "next/server"
import fs from "fs"
import path from "path"

type RouteParams = { params: Promise<{ id: string }> }

export async function GET(_request: Request, { params }: RouteParams) {
  const { id } = await params
  try {
    const task = await prisma.task.findUnique({
      where: { id },
      include: { clips: true },
    })

    if (!task) {
      return NextResponse.json({ error: "Task not found" }, { status: 404 })
    }

    return NextResponse.json(task)
  } catch (error) {
    return NextResponse.json({ error: "Failed to load task" }, { status: 500 })
  }
}

export async function PATCH(request: Request, { params }: RouteParams) {
  const { id } = await params
  try {
    const body = await request.json()
    const { title, category, style } = body

    const task = await prisma.task.update({
      where: { id },
      data: {
        ...(title && { title }),
        ...(category && { category }),
        ...(style && { style }),
      },
    })

    return NextResponse.json(task)
  } catch (error) {
    return NextResponse.json({ error: "Failed to update task" }, { status: 500 })
  }
}

export async function DELETE(_request: Request, { params }: RouteParams) {
  const { id } = await params
  try {
    // Delete storage files
    const storagePath = path.join(process.cwd(), "storage", id)
    if (fs.existsSync(storagePath)) {
      fs.rmSync(storagePath, { recursive: true, force: true })
    }

    await prisma.task.delete({ where: { id } })
    return NextResponse.json({ success: true })
  } catch (error) {
    return NextResponse.json({ error: "Failed to delete task" }, { status: 500 })
  }
}
