import { PrismaClient } from "@prisma/client"
import { processPipeline } from "./pipeline"

const prisma = new PrismaClient()

async function main() {
  console.log("🔄 ReviewClip Worker started. Polling for tasks...")

  while (true) {
    try {
      const task = await prisma.task.findFirst({
        where: { status: "pending" },
        orderBy: { createdAt: "asc" },
      })

      if (task) {
        console.log(`\n🎬 Processing task: ${task.id} — "${task.title}"`)
        await processPipeline(prisma, task)
      }
    } catch (error) {
      console.error("Worker error:", error)
    }

    await new Promise((resolve) => setTimeout(resolve, 5000))
  }
}

main().catch(console.error)
