import {
  CheckCircle2,
  Clock,
  Download,
  FileSearch,
  Scissors,
  Send,
  Type,
  Youtube,
  AlertCircle,
  Loader2,
} from "lucide-react"

export const categories = [
  {
    value: "electronic",
    label: "Electronic",
  },
  {
    value: "fashion",
    label: "Fashion",
  },
  {
    value: "home",
    label: "Home & Kitchen",
  },
  {
    value: "beauty",
    label: "Beauty & Health",
  },
  {
    value: "other",
    label: "Other",
  },
]

export const statuses = [
  {
    value: "pending",
    label: "Pending",
    icon: Clock,
  },
  {
    value: "searching",
    label: "Searching YT",
    icon: Youtube,
  },
  {
    value: "downloading",
    label: "Downloading",
    icon: Download,
  },
  {
    value: "transcribing",
    label: "Transcribing",
    icon: Type,
  },
  {
    value: "analyzing",
    label: "Analyzing AI",
    icon: FileSearch,
  },
  {
    value: "cutting",
    label: "Cutting Video",
    icon: Scissors,
  },
  {
    value: "rendering",
    label: "Rendering",
    icon: Loader2,
  },
  {
    value: "sending",
    label: "Sending TG",
    icon: Send,
  },
  {
    value: "completed",
    label: "Completed",
    icon: CheckCircle2,
  },
  {
    value: "failed",
    label: "Failed",
    icon: AlertCircle,
  },
]

export const priorities = [
  {
    label: "TikTok Style",
    value: "tiktok"
  },
  {
    label: "Professional",
    value: "professional"
  },
  {
    label: "Funny/Meme",
    value: "funny"
  },
]
