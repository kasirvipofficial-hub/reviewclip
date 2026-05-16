async function testRetry() {
  const taskId = "cmp5yjmxy0000uvq4qzw4wyo4"
  console.log(`Testing retry for task ${taskId}...`)
  try {
    const res = await fetch(`http://localhost:3000/api/tasks/${taskId}/retry`, { method: "POST" })
    const data = await res.json()
    console.log("Status:", res.status)
    console.log("Response:", JSON.stringify(data, null, 2))
  } catch (e: any) {
    console.error("Fetch failed:", e.message)
  }
}

testRetry()
