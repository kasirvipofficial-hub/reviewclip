import { z } from "zod"

// We're keeping a simple non-relational schema here.
// IRL, you will have a schema for your data models.
export const clipSchema = z.object({
  id: z.string(),
  taskId: z.string(),
  title: z.string(),
  script: z.string(),
  startTime: z.number(),
  endTime: z.number(),
  videoPath: z.string().nullable().optional(),
  audioPath: z.string().nullable().optional(),
  subtitlePath: z.string().nullable().optional(),
  telegramSent: z.boolean(),
  telegramMsgId: z.string().nullable().optional(),
  createdAt: z.string().or(z.date()).optional(),
})

export type Clip = z.infer<typeof clipSchema>

export const taskSchema = z.object({
  id: z.string(),
  title: z.string(),
  youtubeUrl: z.string().nullable().optional(),
  youtubeTitle: z.string().nullable().optional(),
  category: z.string(),
  style: z.string(), // Renamed from priority to match backend
  status: z.string(),
  statusLog: z.string().nullable().optional(),
  progress: z.number().optional().default(0),
  error: z.string().nullable().optional(),
  createdAt: z.string().or(z.date()).optional(),
  clips: z.array(clipSchema).optional(),
})

export type Task = z.infer<typeof taskSchema>
