import { PrismaClient } from "@prisma/client"

const prisma = new PrismaClient()

async function main() {
  const settings = await prisma.setting.findMany()
  console.log(JSON.stringify(settings.map(s => ({
    key: s.key,
    value: s.key.includes("key") ? "****" + s.value.slice(-4) : s.value
  })), null, 2))
}

main()
