import { PrismaClient } from "@prisma/client"

const prisma = new PrismaClient()

async function main() {
  await prisma.setting.upsert({
    where: { key: "telegram_bot_token" },
    update: { value: "8640853556:AAH5GSW1gvS4xTDCTDkT7SqaDsFQzC4B4jE" },
    create: { key: "telegram_bot_token", value: "8640853556:AAH5GSW1gvS4xTDCTDkT7SqaDsFQzC4B4jE" }
  })
  
  await prisma.setting.upsert({
    where: { key: "telegram_chat_id" },
    update: { value: "2047148935" },
    create: { key: "telegram_chat_id", value: "2047148935" }
  })
  
  console.log("Telegram settings updated successfully")
}

main().catch(console.error).finally(() => prisma.$disconnect())
