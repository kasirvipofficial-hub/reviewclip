import { execFile } from "child_process"
import { promisify } from "util"

const execFileAsync = promisify(execFile)

export async function runCommand(
  cmd: string,
  args: string[],
  options?: { timeout?: number; cwd?: string }
): Promise<{ stdout: string; stderr: string }> {
  const timeout = options?.timeout || 300_000 // 5 minutes default
  try {
    const result = await execFileAsync(cmd, args, {
      maxBuffer: 1024 * 1024 * 50, // 50MB buffer
      timeout,
      cwd: options?.cwd,
    })
    return result
  } catch (error: any) {
    throw new Error(`Command failed: ${cmd} ${args.join(" ")}\n${error.stderr || error.message}`)
  }
}

export async function getVideoDimensions(videoPath: string): Promise<{ width: number; height: number }> {
  const { stdout } = await runCommand("ffprobe", [
    "-v", "error",
    "-select_streams", "v:0",
    "-show_entries", "stream=width,height",
    "-of", "json",
    videoPath,
  ])

  const info = JSON.parse(stdout)
  const stream = info.streams?.[0]
  return {
    width: stream?.width || 1920,
    height: stream?.height || 1080,
  }
}

export async function getVideoDuration(videoPath: string): Promise<number> {
  const { stdout } = await runCommand("ffprobe", [
    "-v", "error",
    "-show_entries", "format=duration",
    "-of", "default=noprint_wrappers=1:nokey=1",
    videoPath,
  ])
  return parseFloat(stdout.trim())
}

export function isPortrait(width: number, height: number): boolean {
  return height > width
}
