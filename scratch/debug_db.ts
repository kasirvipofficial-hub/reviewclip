import { PrismaClient } from "@prisma/client"

const prisma = new PrismaClient()

async function main() {
  const settings = await prisma.setting.findMany()
  console.log("SETTINGS:", JSON.stringify(settings, null, 2))
  
  const tasks = await prisma.task.findMany({
    orderBy: { createdAt: "desc" },
    take: 1
  })
  console.log("LATEST TASK:", JSON.stringify(tasks, null, 2))
}

main().catch(console.error).finally(() => prisma.$disconnect())
