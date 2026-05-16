"use client"

import { useState } from "react"
import { Plus, Youtube, Search, Video, Loader2, Settings2 } from "lucide-react"
import { z } from "zod"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Switch } from "@/components/ui/switch"

import { priorities, categories } from "../data/data"
import type { Task } from "../data/schema"

const automationFormSchema = z.object({
  id: z.string(),
  title: z.string().min(1, "Topic is required"),
  youtubeUrl: z.string().url("Invalid YouTube URL").optional().or(z.literal("")),
  category: z.string(),
  style: z.string(),
})

type AutomationFormData = z.infer<typeof automationFormSchema>

export interface AdvancedConfig {
  aspectRatio: string;
  crop: string;
  flip: boolean;
  voiceOver: string;
  aiVoiceActor: string;
  bgmType: string;
  subtitle: {
    font: string;
    size: number;
    color: string;
    placement: string;
    animation: string;
  };
}

const defaultAdvancedConfig: AdvancedConfig = {
  aspectRatio: "9:16",
  crop: "center",
  flip: false,
  voiceOver: "ai",
  aiVoiceActor: "nova",
  bgmType: "default",
  subtitle: {
    font: "Arial",
    size: 24,
    color: "&H00FFFFFF",
    placement: "bottom",
    animation: "pop",
  }
}

interface AddTaskModalProps {
  onAddTask?: (task: Task) => void
  trigger?: React.ReactNode
}

export function AddTaskModal({ onAddTask, trigger }: AddTaskModalProps) {
  const [open, setOpen] = useState(false)
  const [formData, setFormData] = useState<AutomationFormData>({
    id: "",
    title: "",
    youtubeUrl: "",
    category: "electronic",
    style: "tiktok",
  })
  
  const [advancedConfig, setAdvancedConfig] = useState<AdvancedConfig>(defaultAdvancedConfig)
  const [bgmFile, setBgmFile] = useState<File | null>(null)
  const [overlayFile, setOverlayFile] = useState<File | null>(null)

  const [errors, setErrors] = useState<Record<string, string>>({})
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    try {
      const validatedData = automationFormSchema.parse({
        ...formData,
        id: "temp-id",
      })

      setSubmitting(true)
      
      const submitData = new FormData()
      submitData.append("title", validatedData.title)
      if (validatedData.youtubeUrl) submitData.append("youtubeUrl", validatedData.youtubeUrl)
      submitData.append("category", validatedData.category)
      submitData.append("style", validatedData.style)
      submitData.append("config", JSON.stringify(advancedConfig))
      
      if (bgmFile) submitData.append("bgmFile", bgmFile)
      if (overlayFile) submitData.append("overlayFile", overlayFile)

      const res = await fetch("/api/tasks", {
        method: "POST",
        body: submitData,
      })

      if (!res.ok) {
         throw new Error("Failed to create task")
      }
      
      const newTask = await res.json()

      onAddTask?.(newTask)
      setFormData({
        id: "",
        title: "",
        youtubeUrl: "",
        category: "electronic",
        style: "tiktok",
      })
      setAdvancedConfig(defaultAdvancedConfig)
      setBgmFile(null)
      setOverlayFile(null)
      setErrors({})
      setOpen(false)
    } catch (error) {
      if (error instanceof z.ZodError) {
        const newErrors: Record<string, string> = {}
        error.issues.forEach((issue) => {
          if (issue.path[0]) newErrors[issue.path[0] as string] = issue.message
        })
        setErrors(newErrors)
      } else {
          console.error("Error creating task:", error)
      }
    } finally {
        setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger || (
          <Button variant="default" size="sm" className="cursor-pointer bg-primary">
            <Plus className="w-4 h-4 mr-2" />
            New Automation
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-[700px] h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Video className="w-5 h-5 text-primary" />
            New Video Automation
          </DialogTitle>
          <DialogDescription>
            Configure your video generation task with AI features.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6">
          <Tabs defaultValue="basic" className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="basic">Basic Info</TabsTrigger>
              <TabsTrigger value="advanced" className="gap-2">
                <Settings2 className="w-4 h-4" />
                Advanced Settings
              </TabsTrigger>
            </TabsList>

            <TabsContent value="basic" className="space-y-6 mt-4">
              <div className="space-y-2">
                <Label htmlFor="title" className="flex items-center gap-2">
                  <Search className="w-4 h-4" />
                  Product Topic *
                </Label>
                <Input
                  id="title"
                  placeholder="e.g., Mejikom Mini Terbaik 2024"
                  value={formData.title}
                  onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
                  className={errors.title ? "border-red-500" : ""}
                />
                {errors.title && <p className="text-sm text-red-500">{errors.title}</p>}
              </div>

              <div className="space-y-2">
                <Label htmlFor="youtubeUrl" className="flex items-center gap-2">
                  <Youtube className="w-4 h-4" />
                  Direct YouTube URL (Optional)
                </Label>
                <Input
                  id="youtubeUrl"
                  placeholder="https://youtube.com/watch?v=..."
                  value={formData.youtubeUrl}
                  onChange={(e) => setFormData(prev => ({ ...prev, youtubeUrl: e.target.value }))}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="category">Category</Label>
                  <Select
                    value={formData.category}
                    onValueChange={(value) => setFormData(prev => ({ ...prev, category: value }))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select category" />
                    </SelectTrigger>
                    <SelectContent>
                      {categories.map((category) => (
                        <SelectItem key={category.value} value={category.value}>
                          {category.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="style">AI Video Style</Label>
                  <Select
                    value={formData.style}
                    onValueChange={(value) => setFormData(prev => ({ ...prev, style: value }))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select style" />
                    </SelectTrigger>
                    <SelectContent>
                      {priorities.map((style) => (
                        <SelectItem key={style.value} value={style.value}>
                          {style.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="advanced" className="space-y-6 mt-4">
              <div className="grid grid-cols-2 gap-6">
                {/* Crop & Layout */}
                <div className="space-y-4">
                  <h4 className="text-sm font-semibold border-b pb-2">Video Layout</h4>
                  <div className="space-y-2">
                    <Label>Aspect Ratio</Label>
                    <Select value={advancedConfig.aspectRatio} onValueChange={v => setAdvancedConfig(p => ({...p, aspectRatio: v}))}>
                      <SelectTrigger><SelectValue/></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="9:16">9:16 (Tiktok/Reels)</SelectItem>
                        <SelectItem value="16:9">16:9 (Youtube)</SelectItem>
                        <SelectItem value="1:1">1:1 (Square)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Crop Configuration</Label>
                    <Select value={advancedConfig.crop} onValueChange={v => setAdvancedConfig(p => ({...p, crop: v}))}>
                      <SelectTrigger><SelectValue/></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="center">Center Crop (Fill Screen)</SelectItem>
                        <SelectItem value="fit">Fit Center (Letterbox/Pillarbox)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex items-center justify-between">
                    <Label>Horizontal Flip</Label>
                    <Switch checked={advancedConfig.flip} onCheckedChange={v => setAdvancedConfig(p => ({...p, flip: v}))} />
                  </div>
                </div>

                {/* Audio */}
                <div className="space-y-4">
                  <h4 className="text-sm font-semibold border-b pb-2">Audio</h4>
                  <div className="space-y-2">
                    <Label>Voice Over Type</Label>
                    <Select value={advancedConfig.voiceOver} onValueChange={v => setAdvancedConfig(p => ({...p, voiceOver: v}))}>
                      <SelectTrigger><SelectValue/></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ai">AI Voice (TTS)</SelectItem>
                        <SelectItem value="original">Original Audio</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  {advancedConfig.voiceOver === "ai" && (
                    <div className="space-y-2">
                      <Label>AI Voice Actor</Label>
                      <Select value={advancedConfig.aiVoiceActor} onValueChange={v => setAdvancedConfig(p => ({...p, aiVoiceActor: v}))}>
                        <SelectTrigger><SelectValue/></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="nova">Nova (Female 1)</SelectItem>
                          <SelectItem value="shimmer">Shimmer (Female 2)</SelectItem>
                          <SelectItem value="alloy">Alloy (Male 1)</SelectItem>
                          <SelectItem value="onyx">Onyx (Male 2)</SelectItem>
                          <SelectItem value="echo">Echo (Male 3)</SelectItem>
                          <SelectItem value="fable">Fable (Male 4)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                  <div className="space-y-2">
                    <Label>Background Music</Label>
                    <Select value={advancedConfig.bgmType} onValueChange={v => setAdvancedConfig(p => ({...p, bgmType: v}))}>
                      <SelectTrigger><SelectValue/></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="default">Random / Default</SelectItem>
                        <SelectItem value="none">No Music</SelectItem>
                        <SelectItem value="upload">Upload Custom (.mp3)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  {advancedConfig.bgmType === "upload" && (
                    <Input type="file" accept="audio/mpeg, audio/mp3" onChange={(e) => setBgmFile(e.target.files?.[0] || null)} />
                  )}
                </div>

                {/* Subtitles */}
                <div className="space-y-4">
                  <h4 className="text-sm font-semibold border-b pb-2">Subtitles</h4>
                  <div className="space-y-2">
                    <Label>Placement</Label>
                    <Select value={advancedConfig.subtitle.placement} onValueChange={v => setAdvancedConfig(p => ({...p, subtitle: {...p.subtitle, placement: v}}))}>
                      <SelectTrigger><SelectValue/></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="bottom">Bottom</SelectItem>
                        <SelectItem value="center">Center</SelectItem>
                        <SelectItem value="top">Top</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Animation</Label>
                    <Select value={advancedConfig.subtitle.animation} onValueChange={v => setAdvancedConfig(p => ({...p, subtitle: {...p.subtitle, animation: v}}))}>
                      <SelectTrigger><SelectValue/></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="pop">Pop</SelectItem>
                        <SelectItem value="highlight">Highlight (Karaoke)</SelectItem>
                        <SelectItem value="none">None</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-2">
                      <Label>Size</Label>
                      <Input type="number" min="10" max="100" value={advancedConfig.subtitle.size} onChange={(e) => setAdvancedConfig(p => ({...p, subtitle: {...p.subtitle, size: Number(e.target.value)}}))} />
                    </div>
                    <div className="space-y-2">
                      <Label>Color (ASS Hex)</Label>
                      <Input value={advancedConfig.subtitle.color} onChange={(e) => setAdvancedConfig(p => ({...p, subtitle: {...p.subtitle, color: e.target.value}}))} />
                    </div>
                  </div>
                </div>

                {/* Overlay */}
                <div className="space-y-4">
                  <h4 className="text-sm font-semibold border-b pb-2">Overlay (Watermark)</h4>
                  <div className="space-y-2">
                    <Label>Upload PNG</Label>
                    <Input type="file" accept="image/png" onChange={(e) => setOverlayFile(e.target.files?.[0] || null)} />
                  </div>
                </div>
              </div>
            </TabsContent>
          </Tabs>

          <div className="flex justify-end space-x-2 pt-4 border-t">
            <Button type="button" variant="outline" onClick={() => setOpen(false)} className="cursor-pointer" disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting} className="cursor-pointer bg-primary">
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Creating...
                </>
              ) : (
                'Create Automation'
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
