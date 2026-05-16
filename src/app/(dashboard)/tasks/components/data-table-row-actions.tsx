"use client"

import type { Row } from "@tanstack/react-table"
import { MoreHorizontal, RefreshCw, Trash2, Video, Settings2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useState } from "react"
import { VideoResultsModal } from "./video-results-modal"

import { taskSchema } from "../data/schema"

interface DataTableRowActionsProps<TData> {
  row: Row<TData>
}

export function DataTableRowActions<TData>({
  row,
}: DataTableRowActionsProps<TData>) {
  const task = taskSchema.parse(row.original)

  const [showResults, setShowResults] = useState(false)
  const [isProcessing, setIsProcessing] = useState(false)

  const handleRetry = async () => {
    setIsProcessing(true)
    try {
      const res = await fetch(`/api/tasks/${task.id}/retry`, { method: "POST" })
      if (!res.ok) throw new Error("Failed to retry")
    } catch (e) {
      console.error(e)
    } finally {
      setIsProcessing(false)
    }
  }

  const handleDelete = async () => {
    if (!confirm("Are you sure you want to delete this task?")) return
    setIsProcessing(true)
    try {
      const res = await fetch(`/api/tasks/${task.id}`, { method: "DELETE" })
      if (!res.ok) throw new Error("Failed to delete")
    } catch (e) {
      console.error(e)
    } finally {
      setIsProcessing(false)
    }
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            className="flex h-8 w-8 p-0 data-[state=open]:bg-muted cursor-pointer"
          >
            <MoreHorizontal />
            <span className="sr-only">Open menu</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-[180px]">
          <DropdownMenuItem className="cursor-pointer" onClick={() => setShowResults(true)}>
            <Video className="mr-2 h-4 w-4" />
            View Clips
          </DropdownMenuItem>
          <DropdownMenuItem className="cursor-pointer">
            <Settings2 className="mr-2 h-4 w-4" />
            Edit Settings
          </DropdownMenuItem>
          
          {task.status === "failed" && (
            <DropdownMenuItem 
              className="cursor-pointer text-blue-600 focus:text-blue-600" 
              onClick={handleRetry}
              disabled={isProcessing}
            >
              <RefreshCw className="mr-2 h-4 w-4" />
              Retry Process
            </DropdownMenuItem>
          )}

          <DropdownMenuSeparator />
          <DropdownMenuItem 
            className="cursor-pointer text-destructive focus:text-destructive" 
            onClick={handleDelete}
            disabled={isProcessing}
          >
            <Trash2 className="mr-2 h-4 w-4" />
            Delete Task
            <DropdownMenuShortcut>⌘⌫</DropdownMenuShortcut>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      
      <VideoResultsModal 
        task={task as any} 
        open={showResults} 
        onOpenChange={setShowResults} 
      />
    </>
  )
}
