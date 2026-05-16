import { PrismaClient } from "@prisma/client"

const prisma = new PrismaClient()

async function main() {
  console.log("Checking Prisma Client for new fields...")
  const clip = await prisma.clip.findFirst()
  console.log("Fields in Clip:", Object.keys(clip || {}))
  
  // Test creation
  try {
    const testClip = await prisma.clip.create({
      data: {
        taskId: "test",
        title: "test",
        script: "test",
        startTime: 0,
        endTime: 30,
        segments: "[]",
        useOriginalAudio: true
      }
    })
    console.log("Successfully created test clip with new fields!")
    await prisma.clip.delete({ where: { id: testClip.id } })
  } catch (e: any) {
    console.error("Failed to create clip:", e.message)
  }
}

main()
