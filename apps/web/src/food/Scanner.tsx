import { useEffect, useRef, useState } from "react"
import { Camera, ImagePlus } from "lucide-react"
import { Button } from "@/components/ui/button"

type Props = { found: (code: string) => void }

function CameraView({ found, fail }: Props & { fail: () => void }) {
  const video = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    let active = true
    let timer: number
    let stream: MediaStream | undefined
    const stop = () => stream?.getTracks().forEach((track) => track.stop())
    async function start() {
      const player = video.current
      if (!player) return
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      })
      if (!active) {
        stop()
        return
      }
      player.srcObject = stream
      await player.play()
      const { decode } = await import("@/food/decode")
      const canvas = document.createElement("canvas")
      const ctx = canvas.getContext("2d", { willReadFrequently: true })
      if (!ctx) throw new Error("Canvas unavailable")
      const scan = async () => {
        if (!active) return
        const scale = Math.min(1, 1280 / player.videoWidth)
        canvas.width = player.videoWidth * scale
        canvas.height = player.videoHeight * scale
        ctx.drawImage(player, 0, 0, canvas.width, canvas.height)
        const code = await decode(
          ctx.getImageData(0, 0, canvas.width, canvas.height),
        )
        if (!active) return
        if (code) {
          stop()
          found(code)
          return
        }
        timer = window.setTimeout(() => void scan().catch(handleError), 350)
      }
      await scan()
    }
    function handleError() {
      stop()
      if (active) fail()
    }
    void start().catch(handleError)
    return () => {
      active = false
      clearTimeout(timer)
      stop()
    }
  }, [found, fail])
  return (
    <video
      className="max-h-64 w-full rounded-xl bg-black"
      ref={video}
      playsInline
      muted
    />
  )
}

export function Scanner({ found }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const [camera, setCamera] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  async function read(file: File) {
    setCamera(false)
    setError("")
    setBusy(true)
    try {
      const { decode } = await import("@/food/decode")
      const code = await decode(file)
      if (code) found(code)
      else
        setError(
          "Код не найден. Попробуйте другое фото или введите код вручную.",
        )
    } catch {
      setError("Не удалось прочитать изображение. Попробуйте PNG или JPEG.")
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          className="grow"
          disabled={busy}
          onClick={() => {
            setError("")
            setCamera(!camera)
          }}
        >
          <Camera />
          {camera ? "Остановить" : "Камера"}
        </Button>
        <input
          hidden
          ref={input}
          type="file"
          accept="image/*"
          aria-label="Изображение кода"
          onChange={(event) => {
            const file = event.target.files?.[0]
            event.target.value = ""
            if (file) void read(file)
          }}
        />
        <Button
          type="button"
          className="grow"
          disabled={busy}
          onClick={() => {
            setCamera(false)
            input.current?.click()
          }}
        >
          <ImagePlus />
          {busy ? "Чтение…" : "Из файла"}
        </Button>
      </div>
      {camera && (
        <CameraView
          found={(code) => {
            setCamera(false)
            found(code)
          }}
          fail={() => {
            setCamera(false)
            setError(
              "Камера недоступна. Проверьте разрешение и используйте HTTPS или localhost. Можно выбрать файл.",
            )
          }}
        />
      )}
      {error && <p role="alert">{error}</p>}
    </>
  )
}
