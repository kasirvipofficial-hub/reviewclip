"use client"

import type { ColumnDef } from "@tanstack/react-table"

import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import { cn } from "@/lib/utils"

import { categories, priorities, statuses } from "../data/data"
import type { Task } from "../data/schema"
import { DataTableColumnHeader } from "./data-table-column-header"
import { DataTableRowActions } from "./data-table-row-actions"

export const columns: ColumnDef<Task>[] = [
  {
    id: "select",
    header: ({ table }) => (
      <Checkbox
        checked={
          table.getIsAllPageRowsSelected() ||
          (table.getIsSomePageRowsSelected() && "indeterminate")
        }
        onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
        aria-label="Select all"
        className="translate-y-[2px] cursor-pointer"
      />
    ),
    cell: ({ row }) => (
      <Checkbox
        checked={row.getIsSelected()}
        onCheckedChange={(value) => row.toggleSelected(!!value)}
        aria-label="Select row"
        className="translate-y-[2px] cursor-pointer"
      />
    ),
    enableSorting: false,
    enableHiding: false,
  },
  {
    accessorKey: "id",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="ID" />
    ),
    cell: ({ row }) => (
      <div className="w-[90px] font-medium">{row.getValue("id")}</div>
    ),
    enableHiding: false,
  },
  {
    accessorKey: "title",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Topic / Search Query" />
    ),
    cell: ({ row }) => {
      return (
        <div className="flex space-x-2">
          <span className="max-w-[500px] truncate font-medium">
            {row.getValue("title")}
          </span>
        </div>
      )
    },
  },
  {
    accessorKey: "category",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Category" />
    ),
    cell: ({ row }) => {
      const category = categories.find(
        (cat) => cat.value === row.getValue("category")
      )

      if (!category) {
        return null
      }

      return (
        <div className="flex w-[120px] items-center">
          <Badge variant="outline">
            {category.label}
          </Badge>
        </div>
      )
    },
    filterFn: (row, id, value) => {
      return value.includes(row.getValue(id))
    },
  },
  {
    accessorKey: "status",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Status" />
    ),
    cell: ({ row }) => {
      const status = statuses.find(
        (status) => status.value === row.getValue("status")
      )

      if (!status) {
        return null
      }

      const statusColors: Record<string, string> = {
        pending: "text-muted-foreground",
        searching: "text-blue-500",
        downloading: "text-cyan-500",
        transcribing: "text-indigo-500",
        analyzing: "text-purple-500",
        cutting: "text-amber-500",
        rendering: "text-orange-500 animate-pulse",
        sending: "text-teal-500",
        completed: "text-green-500 font-bold",
        failed: "text-red-500 font-bold",
      }

      return (
        <div className={cn("flex w-[140px] items-center", statusColors[status.value] || "")}>
          {status.icon && (
            <status.icon className="mr-2 h-4 w-4" />
          )}
          <span className="text-xs font-medium uppercase tracking-wider">{status.label}</span>
        </div>
      )
    },
    filterFn: (row, id, value) => {
      return value.includes(row.getValue(id))
    },
  },
  {
    id: "progress",
    accessorKey: "status",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Progress" />
    ),
    cell: ({ row }) => {
      const status = row.getValue("status") as string
      
      const progressMap: Record<string, number> = {
        pending: 0,
        searching: 15,
        downloading: 30,
        transcribing: 45,
        analyzing: 60,
        cutting: 75,
        rendering: 90,
        sending: 95,
        completed: 100,
        failed: 0
      }
      
      const value = progressMap[status] ?? 0
      
      return (
        <div className="flex w-[100px] flex-col gap-1">
          <div className="flex justify-between text-[10px] text-muted-foreground font-mono">
            <span>{value}%</span>
          </div>
          <div className="h-1.5 w-full bg-secondary rounded-full overflow-hidden">
            <div 
              className={cn(
                "h-full transition-all duration-500",
                status === "failed" ? "bg-destructive" : "bg-primary"
              )}
              style={{ width: `${value}%` }}
            />
          </div>
        </div>
      )
    },
  },
  {
    accessorKey: "style",
    size: 150,
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="AI Style" />
    ),
    cell: ({ row }) => {
      const style = priorities.find(
        (p) => p.value === row.getValue("style")
      )

      if (!style) {
        return null
      }

      const styleColors = {
        tiktok: "border-pink-500 text-pink-700 dark:text-pink-400",
        professional: "border-blue-500 text-blue-700 dark:text-blue-400",
        funny: "border-orange-500 text-orange-700 dark:text-orange-400",
      }

      return (
        <div className="flex items-center">
          <Badge
            variant="outline"
            className={cn(
              "pl-2",
              styleColors[style.value as keyof typeof styleColors]
            )}
          >
            <span className="text-sm">{style.label}</span>
          </Badge>
        </div>
      )
    },
    filterFn: (row, id, value) => {
      return value.includes(row.getValue(id))
    },
  },
  {
    id: "actions",
    cell: ({ row }) => <DataTableRowActions row={row} />,
  },
]
