import { NextResponse } from "next/server"
import fs from "fs"
import path from "path"

export async function GET(
  request: Request,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const { path: pathSegments } = await params
  const filePath = path.join(process.cwd(), "storage", ...pathSegments)

  if (!fs.existsSync(filePath)) {
    return new NextResponse("File not found", { status: 404 })
  }

  const fileBuffer = fs.readFileSync(filePath)
  const ext = path.extname(filePath).toLowerCase()
  
  let contentType = "application/octet-stream"
  if (ext === ".mp4") contentType = "video/mp4"
  if (ext === ".mp3") contentType = "audio/mpeg"
  if (ext === ".ass") contentType = "text/plain"
  if (ext === ".json") contentType = "application/json"

  return new NextResponse(fileBuffer, {
    headers: {
      "Content-Type": contentType,
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  })
}
