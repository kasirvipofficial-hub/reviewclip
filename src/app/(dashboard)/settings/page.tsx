"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Loader2, Save, Key, Link2, Bot, Send } from "lucide-react"

export default function SettingsPage() {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [settings, setSettings] = useState({
    openai_base_url: "",
    openai_api_key: "",
    whisper_model: "",
    chat_model: "",
    tts_model: "",
    tts_voice: "",
    vision_base_url: "",
    vision_api_key: "",
    vision_model: "",
    bg_music_path: "",
    telegram_bot_token: "",
    telegram_chat_id: "",
  })

  useEffect(() => {
    fetch("/api/settings")
      .then((res) => res.json())
      .then((data) => {
        setSettings({
          openai_base_url: data.openai_base_url || "",
          openai_api_key: data.openai_api_key_masked || "", // Display masked key, we'll handle saving separately if not changed
          whisper_model: data.whisper_model || "",
          chat_model: data.chat_model || "",
          tts_model: data.tts_model || "",
          tts_voice: data.tts_voice || "",
          vision_base_url: data.vision_base_url || "",
          vision_api_key: data.vision_api_key_masked || "",
          vision_model: data.vision_model || "",
          bg_music_path: data.bg_music_path || "",
          telegram_bot_token: data.telegram_bot_token || "",
          telegram_chat_id: data.telegram_chat_id || "",
        })
        setLoading(false)
      })
      .catch((err) => {
        console.error("Failed to load settings:", err)
        setLoading(false)
      })
  }, [])

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSettings({ ...settings, [e.target.name]: e.target.value })
  }

  const handleSave = async () => {
    setSaving(true)
    try {
        // If API key is masked, don't send it back (keep existing)
        const payload = { ...settings }
        if (payload.openai_api_key === "****") {
            delete (payload as any).openai_api_key
        } else if (payload.openai_api_key.includes("****")) {
            delete (payload as any).openai_api_key
        }

      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      
      if (!res.ok) throw new Error("Failed to save")
      
      alert("Settings saved successfully!")
    } catch (err) {
      console.error(err)
      alert("Error saving settings")
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <div className="flex flex-col gap-6 w-full max-w-4xl mx-auto px-4 md:px-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Configuration Settings</h1>
          <p className="text-muted-foreground mt-2">
            Manage your API keys, models, and Telegram integrations for the video automation pipeline.
          </p>
        </div>

        {loading ? (
          <div className="flex justify-center p-12">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
          </div>
        ) : (
          <div className="grid gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Key className="w-5 h-5 text-primary" />
                  OpenAI / AI Configuration
                </CardTitle>
                <CardDescription>
                  Configure the endpoints and keys for transcription, analysis, and TTS.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2 col-span-2 md:col-span-1">
                  <Label htmlFor="openai_base_url">Base URL</Label>
                  <div className="relative">
                    <Link2 className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="openai_base_url"
                      name="openai_base_url"
                      value={settings.openai_base_url}
                      onChange={handleChange}
                      className="pl-9"
                      placeholder="https://api.openai.com/v1"
                    />
                  </div>
                </div>
                <div className="space-y-2 col-span-2 md:col-span-1">
                  <Label htmlFor="openai_api_key">API Key</Label>
                  <Input
                    id="openai_api_key"
                    name="openai_api_key"
                    type="password"
                    value={settings.openai_api_key}
                    onChange={handleChange}
                    placeholder="sk-..."
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="whisper_model">Whisper Model</Label>
                  <Input
                    id="whisper_model"
                    name="whisper_model"
                    value={settings.whisper_model}
                    onChange={handleChange}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="chat_model">Chat Model</Label>
                  <Input
                    id="chat_model"
                    name="chat_model"
                    value={settings.chat_model}
                    onChange={handleChange}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="tts_model">TTS Model</Label>
                  <Input
                    id="tts_model"
                    name="tts_model"
                    value={settings.tts_model}
                    onChange={handleChange}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="tts_voice">TTS Voice</Label>
                  <Input
                    id="tts_voice"
                    name="tts_voice"
                    value={settings.tts_voice}
                    onChange={handleChange}
                  />
                </div>
              </CardContent>
            </Card>
 
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Bot className="w-5 h-5 text-purple-500" />
                  Vision Analysis & Assets
                </CardTitle>
                <CardDescription>
                  Configure settings for Vision AI (e.g., Sumopod) and post-production assets.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2 col-span-2">
                  <Label htmlFor="vision_base_url">Vision Base URL</Label>
                  <Input
                    id="vision_base_url"
                    name="vision_base_url"
                    value={settings.vision_base_url}
                    onChange={handleChange}
                    placeholder="https://api.sumopod.com/v1"
                  />
                </div>
                <div className="space-y-2 col-span-2 md:col-span-1">
                  <Label htmlFor="vision_api_key">Vision API Key</Label>
                  <Input
                    id="vision_api_key"
                    name="vision_api_key"
                    type="password"
                    value={settings.vision_api_key}
                    onChange={handleChange}
                    placeholder="sk-..."
                  />
                </div>
                <div className="space-y-2 col-span-2 md:col-span-1">
                  <Label htmlFor="vision_model">Vision Model</Label>
                  <Input
                    id="vision_model"
                    name="vision_model"
                    value={settings.vision_model}
                    onChange={handleChange}
                  />
                </div>
                <div className="space-y-2 col-span-2">
                  <Label htmlFor="bg_music_path">Background Music Path</Label>
                  <Input
                    id="bg_music_path"
                    name="bg_music_path"
                    value={settings.bg_music_path}
                    onChange={handleChange}
                  />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Bot className="w-5 h-5 text-blue-500" />
                  Telegram Integration
                </CardTitle>
                <CardDescription>
                  Configure where the final videos should be sent.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="telegram_bot_token">Bot Token</Label>
                  <div className="relative">
                    <Send className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="telegram_bot_token"
                      name="telegram_bot_token"
                      type="password"
                      value={settings.telegram_bot_token}
                      onChange={handleChange}
                      className="pl-9"
                      placeholder="123456:ABC-DEF1234ghIkl-zyx57W2v1u123ew11"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="telegram_chat_id">Chat / Channel ID</Label>
                  <Input
                    id="telegram_chat_id"
                    name="telegram_chat_id"
                    value={settings.telegram_chat_id}
                    onChange={handleChange}
                    placeholder="-100123456789"
                  />
                </div>
              </CardContent>
            </Card>

            <div className="flex justify-end gap-4 mt-2">
              <Button 
                onClick={handleSave} 
                disabled={saving}
                className="w-full md:w-auto min-w-[120px] gap-2"
              >
                {saving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                {saving ? "Saving..." : "Save Settings"}
              </Button>
            </div>
          </div>
        )}
      </div>
    </>
  )
}
