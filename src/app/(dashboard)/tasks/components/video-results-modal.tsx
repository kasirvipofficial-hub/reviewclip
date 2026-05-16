"use client"

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Download, Send, Video, AlertCircle, Play } from "lucide-react"
import type { Task } from "../data/schema"
import { Badge } from "@/components/ui/badge"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import { cn } from "@/lib/utils"
import { useState } from "react"
import { Loader2 } from "lucide-react"

interface VideoResultsModalProps {
  task: Task | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function VideoResultsModal({ task, open, onOpenChange }: VideoResultsModalProps) {
  const [isSendingAll, setIsSendingAll] = useState(false)
  const [sendingClipId, setSendingClipId] = useState<string | null>(null)

  if (!task) return null

  const isCompleted = task.status === "completed"
  const hasClips = task.clips && task.clips.length > 0
  const isPortraitStyle = task.style === "tiktok"

  const handleSendAll = async () => {
    setIsSendingAll(true)
    try {
      const res = await fetch(`/api/tasks/${task.id}/send-telegram`, { method: "POST" })
      if (!res.ok) throw new Error("Failed to send to Telegram")
      const data = await res.json()
      alert(`Sent ${data.sent} clips to Telegram!`)
    } catch (error) {
      console.error(error)
      alert("Error sending to Telegram")
    } finally {
      setIsSendingAll(false)
    }
  }

  const handleSendSingle = async (clipId: string) => {
    setSendingClipId(clipId)
    try {
      const res = await fetch(`/api/tasks/${task.id}/send-telegram`, { 
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clipId })
      })
      if (!res.ok) throw new Error("Failed to send clip to Telegram")
      await res.json()
      alert("Clip sent to Telegram successfully!")
    } catch (error) {
      console.error(error)
      alert("Error sending clip to Telegram")
    } finally {
      setSendingClipId(null)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent 
        className={cn(
          "h-[90vh] flex flex-col p-0 overflow-hidden gap-0 transition-all duration-300",
          isPortraitStyle 
            ? "!max-w-[95vw] sm:!max-w-[1000px]" // Narrower for portrait focus
            : "!max-w-[95vw] sm:!max-w-[1200px]" // Wider for landscape focus
        )}
        showCloseButton={true}
      >
        <DialogHeader className="p-6 pb-4 bg-muted/30 shrink-0">
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <DialogTitle className="text-2xl font-bold flex items-center gap-3">
                <div className="p-2 bg-primary/10 rounded-lg">
                  <Video className="w-6 h-6 text-primary" />
                </div>
                {task.title}
              </DialogTitle>
              <DialogDescription className="sr-only">
                View results and download clips for the task: {task.title}
              </DialogDescription>
              <div className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                ID: <span className="text-foreground">{task.id}</span>
                <Separator orientation="vertical" className="h-3" />
                Category: <span className="text-foreground capitalize">{task.category}</span>
                <Separator orientation="vertical" className="h-3" />
                Style: <span className="text-primary font-bold uppercase text-[10px]">{task.style}</span>
              </div>
            </div>
            <div className="flex items-center gap-3">
              {isCompleted && hasClips && (
                <Button 
                  size="sm" 
                  onClick={handleSendAll}
                  disabled={isSendingAll}
                  className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl gap-2 h-9 px-4 cursor-pointer"
                >
                  {isSendingAll ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  {isSendingAll ? "Sending..." : "Send All to Telegram"}
                </Button>
              )}
              <Badge 
                variant={isCompleted ? "default" : "secondary"} 
                className={cn(
                  "px-4 py-1 text-sm font-semibold uppercase tracking-wider h-9 flex items-center",
                  task.status === "failed" && "bg-destructive text-destructive-foreground"
                )}
              >
                {task.status}
              </Badge>
            </div>
          </div>
        </DialogHeader>

        <Separator className="shrink-0" />

        <div className="flex-1 overflow-hidden">
          <ScrollArea className="h-full">
            <div className="p-6">
              {!hasClips ? (
                <div className="flex flex-col items-center justify-center py-20 text-center border-2 border-dashed rounded-2xl bg-muted/10">
                  {task.status === "failed" ? (
                    <>
                      <AlertCircle className="w-12 h-12 text-destructive mb-4" />
                      <h3 className="text-xl font-bold text-destructive">Processing Failed</h3>
                      <p className="text-muted-foreground max-w-sm mt-2">
                        An error occurred during the automation process.
                      </p>
                    </>
                  ) : (
                    <>
                      <div className="relative mb-6">
                        <LoaderIcon className="w-14 h-14 text-primary animate-spin" />
                        <Video className="w-6 h-6 text-primary absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
                      </div>
                      <h3 className="text-xl font-bold">Generating Your Clips</h3>
                      <p className="text-muted-foreground max-w-sm mt-2">
                        Our AI is currently analyzing the video...
                      </p>
                    </>
                  )}
                </div>
              ) : (
                <div className={cn(
                  "grid gap-6",
                  isPortraitStyle 
                    ? "grid-cols-1 md:grid-cols-2 lg:grid-cols-3" // Grid for Portrait
                    : "flex flex-col" // List for Landscape
                )}>
                  {task.clips?.map((clip, index) => (
                    <div 
                      key={clip.id} 
                      className={cn(
                        "group flex border rounded-2xl bg-card overflow-hidden shadow-sm hover:shadow-xl hover:border-primary/50 transition-all duration-300",
                        isPortraitStyle ? "flex-col" : "flex-col md:flex-row h-auto md:h-[220px]"
                      )}
                    >
                      {/* Video Thumbnail Area */}
                      <div className={cn(
                        "bg-neutral-900 shrink-0 relative flex items-center justify-center overflow-hidden border-border/50",
                        isPortraitStyle 
                          ? "w-full aspect-[9/16]" 
                          : "w-full md:w-[380px] aspect-video border-b md:border-b-0 md:border-r"
                      )}>
                        {clip.videoPath ? (
                          <video 
                            src={clip.videoPath} 
                            className="h-full w-full object-cover" 
                            controls
                          />
                        ) : (
                          <div className="flex flex-col items-center justify-center gap-2 text-muted-foreground p-4 text-center">
                            <Loader2 className="w-8 h-8 animate-spin opacity-20" />
                            <p className="text-[10px] font-bold uppercase tracking-widest opacity-50">Processing...</p>
                          </div>
                        )}
                        <div className="absolute top-2 left-2 z-20">
                          <Badge className="bg-black/60 backdrop-blur-md border-none text-[10px] h-5 px-2">
                            #{index + 1}
                          </Badge>
                        </div>
                      </div>
                      
                      {/* Content Area */}
                      <div className="p-5 flex flex-col flex-1 justify-between gap-4">
                        <div className="space-y-3">
                          <h4 className="font-bold text-base leading-tight group-hover:text-primary transition-colors line-clamp-1">
                            {clip.title}
                          </h4>
                          <div className="bg-muted/50 p-3 rounded-xl border border-border/50 relative overflow-hidden">
                            <p className="text-[11px] text-muted-foreground leading-relaxed italic line-clamp-3">
                              "{clip.script}"
                            </p>
                          </div>
                        </div>
                        
                        <div className="flex items-center gap-2">
                          <Button size="sm" variant="outline" className="flex-1 gap-2 rounded-xl h-10 text-[10px] font-bold cursor-pointer hover:bg-primary hover:text-white transition-all shadow-sm" asChild>
                            <a href={clip.videoPath || "#"} download>
                              <Download className="w-3.5 h-3.5" />
                              Download
                            </a>
                          </Button>
                          <Button 
                            size="sm" 
                            variant={clip.telegramSent ? "secondary" : "default"} 
                            onClick={() => handleSendSingle(clip.id)}
                            disabled={sendingClipId === clip.id}
                            className={cn(
                              "flex-1 gap-2 rounded-xl h-10 text-[10px] font-bold cursor-pointer transition-all shadow-sm",
                              !clip.telegramSent ? "bg-blue-600 hover:bg-blue-700" : ""
                            )}
                          >
                            {sendingClipId === clip.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                            {sendingClipId === clip.id ? "Sending..." : clip.telegramSent ? "Resend TG" : "Send TG"}
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </ScrollArea>
        </div>
      </DialogContent>
    </Dialog>
  )
}

function LoaderIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 2v4" />
      <path d="m16.2 7.8 2.9-2.9" />
      <path d="M18 12h4" />
      <path d="m16.2 16.2 2.9 2.9" />
      <path d="M12 18v4" />
      <path d="m4.9 19.1 2.9-2.9" />
      <path d="M2 12h4" />
      <path d="m4.9 4.9 2.9 2.9" />
    </svg>
  )
}
