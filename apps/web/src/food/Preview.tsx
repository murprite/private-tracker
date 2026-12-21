import { useRef, useState } from "react"
import { ImagePlus, Utensils } from "lucide-react"

const size = 144

async function thumbnail(file: File) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
    throw new Error("Unsupported format")
  const bitmap = await createImageBitmap(file)
  try {
    const canvas = document.createElement("canvas")
    canvas.width = canvas.height = size
    const ctx = canvas.getContext("2d")
    if (!ctx) throw new Error("Canvas unavailable")
    const edge = Math.min(bitmap.width, bitmap.height)
    ctx.fillStyle = "#fff"
    ctx.fillRect(0, 0, size, size)
    ctx.drawImage(
      bitmap,
      (bitmap.width - edge) / 2,
      (bitmap.height - edge) / 2,
      edge,
      edge,
      0,
      0,
      size,
      size,
    )
    return canvas.toDataURL("image/jpeg", 0.82)
  } finally {
    bitmap.close()
  }
}

export function Preview({ src }: { src?: string }) {
  const [failed, setFailed] = useState<string>()
  return (
    <span className="product-preview" aria-hidden="true">
      {src && src !== failed ? (
        <img src={src} alt="" loading="lazy" onError={() => setFailed(src)} />
      ) : (
        <Utensils size={21} />
      )}
    </span>
  )
}

export function PreviewEditor({
  src,
  change,
  busy,
  setBusy,
}: {
  src?: string
  change: (value?: string) => void
  busy: boolean
  setBusy: (value: boolean) => void
}) {
  const input = useRef<HTMLInputElement>(null)
  const [error, setError] = useState(false)
  async function read(file: File) {
    setBusy(true)
    setError(false)
    try {
      change(await thumbnail(file))
    } catch {
      setError(true)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div>
      <div className="flex items-center gap-3">
        <Preview src={src} />
        <input
          type="file"
          hidden
          ref={input}
          aria-label="Фото товара"
          accept="image/jpeg,image/png,image/webp"
          onChange={(event) => {
            const file = event.target.files?.[0]
            event.target.value = ""
            if (file) void read(file)
          }}
        />
        <div className="flex flex-wrap gap-x-4 text-sm font-bold">
          <button
            className="flex items-center gap-2 py-2 text-primary"
            type="button"
            disabled={busy}
            onClick={() => input.current?.click()}
          >
            <ImagePlus size={18} />
            {busy ? "Обработка…" : src ? "Заменить фото" : "Добавить фото"}
          </button>
          {src && (
            <button
              type="button"
              className="py-2 text-[var(--danger)]"
              disabled={busy}
              onClick={() => {
                setError(false)
                change()
              }}
            >
              Удалить фото
            </button>
          )}
        </div>
      </div>
      {error && (
        <p role="alert">
          Не удалось открыть фото. Выберите JPEG, PNG или WebP.
        </p>
      )}
    </div>
  )
}
