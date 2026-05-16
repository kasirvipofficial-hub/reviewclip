import { prisma } from "@/lib/prisma"
import { NextResponse } from "next/server"

type RouteParams = { params: Promise<{ id: string }> }

export async function POST(_request: Request, { params }: RouteParams) {
  const { id } = await params
  try {
    const task = await prisma.task.findUnique({ where: { id } })

    if (!task) {
      console.warn(`[RETRY] Task ${id} not found`)
      return NextResponse.json({ error: "Task not found" }, { status: 404 })
    }

    if (task.status !== "failed") {
      console.warn(`[RETRY] Task ${id} is not in failed status (current: ${task.status})`)
      return NextResponse.json({ error: "Only failed tasks can be retried" }, { status: 400 })
    }

    const updated = await prisma.task.update({
      where: { id },
      data: {
        status: "pending",
        progress: 0,
        error: null,
        statusLog: "Retry queued",
      },
    })

    console.log(`[RETRY] Successfully queued task ${id}`)
    return NextResponse.json(updated)
  } catch (error: any) {
    console.error(`[RETRY] Error retrying task ${id}:`, error.message)
    return NextResponse.json({ error: "Failed to retry task", details: error.message }, { status: 500 })
  }
}
