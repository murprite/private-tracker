import { Preview, PreviewEditor } from "@/food/Preview"
import { useState, useRef } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { Plus, Pencil, ChevronRight, ScanBarcode } from "lucide-react"
import { Button } from "@/components/ui/button"
import { food } from "@/services/food"
import {
  perHundred,
  format,
  formatQuantity,
  newProduct,
  unit,
  type Product,
} from "@/food/model"
import {
  LoadState,
  Modal,
  ModeSelect,
  Numbers,
  readNumbers,
  useSettings,
} from "@/food/shared"
import { Scanner } from "@/food/Scanner"

function ProductForm({
  initial,
  done,
  back,
}: {
  initial: Product
  done: (p: Product) => void
  back: () => void
}) {
  const [preview, setPreview] = useState(initial.preview)
  const [processing, setProcessing] = useState(false)
  const [mode, setMode] = useState(initial.mode)
  const nameInput = useRef<HTMLInputElement>(null)
  const codeInput = useRef<HTMLInputElement>(null)
  const [scan, setScan] = useState(false)
  const client = useQueryClient()
  const save = useMutation({
    mutationFn: food.saveProduct,
    onSuccess: (product) => {
      void client.invalidateQueries({ queryKey: ["products"] })
      void client.invalidateQueries({ queryKey: ["day"] })
      done(product)
    },
  })
  return (
    <form
      className="food"
      onSubmit={(event) => {
        event.preventDefault()
        if (processing || save.isPending) return
        const data = new FormData(event.currentTarget)
        save.mutate({
          id: initial.id,
          preview,
          name: nameInput.current?.value ?? "",
          code: codeInput.current?.value ?? "",
          mode,
          basis:
            mode === "unit"
              ? 1
              : mode === "hundred"
                ? 100
                : Number(data.get("basis")),
          nutrition:
            mode === "hundred"
              ? perHundred(readNumbers(data), Number(data.get("basis")))
              : readNumbers(data),
        })
      }}
    >
      <PreviewEditor
        src={preview}
        change={setPreview}
        busy={processing}
        setBusy={setProcessing}
      />
      <label>
        Название
        <input
          ref={nameInput}
          autoComplete="off"
          required
          maxLength={120}
          defaultValue={initial.name}
          placeholder="Название продукта"
        />
      </label>
      <div className="flex items-end gap-2">
        <label className="min-w-0 grow">
          Код товара
          <input
            ref={codeInput}
            autoComplete="off"
            spellCheck={false}
            defaultValue={initial.code}

            placeholder="Необязательно"
          />
        </label>
        <Button
          type="button"
          aria-label="Сканировать код"
          onClick={() => setScan(!scan)}
        >
          <ScanBarcode />
        </Button>
      </div>
      {scan && (
        <Scanner
          found={(value) => {
            if (codeInput.current) codeInput.current.value = value
            setScan(false)
          }}
        />
      )}
      <ModeSelect mode={mode} change={setMode} />
      {mode !== "unit" && (
        <label>
          Вес по этикетке, г
          <input
            name="basis"
            type="number"
            inputMode="decimal"
            min="0.001"
            max="1000000"
            step="any"
            required
            defaultValue={initial.mode === "unit" ? 100 : initial.basis}
          />
        </label>
      )}
      <p>
        Введите значения{" "}
        {mode === "unit"
          ? "на одну штуку"
          : mode === "hundred"
            ? "на указанный вес. При сохранении пересчитаем на 100 г"
            : "на указанный вес"}
        . При смене базы проверьте все четыре поля.
      </p>
      <Numbers value={initial.nutrition} />
      {save.isError && <p role="alert">{save.error.message}</p>}
      <div className="flex flex-wrap gap-3">
        <Button disabled={save.isPending || processing}>Сохранить товар</Button>
        <button type="button" onClick={back}>
          Назад
        </button>
      </div>
    </form>
  )
}

function List({
  products,
  create,
  select,
  picking,
}: {
  products: Product[]
  create: (code: string) => void
  select: (p: Product) => void
  picking: boolean
}) {
  const [search, setSearch] = useState("")
  const term = search.trim().toLowerCase()
  const items = products.filter(
    (p) =>
      p.name.toLowerCase().includes(term) ||
      p.code.toLowerCase().includes(term),
  )
  function found(code: string) {
    const product = products.find(
      (p) =>
        p.code === code ||
        (/^\d{8,14}$/.test(code) &&
          /^\d{8,14}$/.test(p.code) &&
          p.code.padStart(14, "0") === code.padStart(14, "0")),
    )
    if (product) select(product)
    else create(code)
  }
  return (
    <div className="food">
      <input
        type="search"
        aria-label="Поиск товара"
        placeholder="Название или код"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <Scanner found={found} />
      <p>
        Штрихкод, QR или Data Matrix. Поиск в вашем каталоге. Для нового кода
        откроется карточка товара.
      </p>
      <button
        className="flex items-center gap-2 py-2 font-bold text-primary"
        onClick={() => create("")}
      >
        <Plus size={19} />
        Новый товар
      </button>
      {items.length === 0 && (
        <p>{term ? "Совпадений нет" : "В каталоге пока нет товаров."}</p>
      )}
      {items.map((p) => (
        <button key={p.id} className="food-row" onClick={() => select(p)}>
          <Preview src={p.preview} />
          <span className="grow">
            <strong>{p.name}</strong>
            <small>
              {format(p.nutrition.kcal)} ккал на {formatQuantity(p.basis)}{" "}
              {unit(p)}
            </small>
          </span>
          {picking ? <ChevronRight size={18} /> : <Pencil size={17} />}
        </button>
      ))}
    </div>
  )
}

export function Catalog({
  pick,
  close,
}: {
  pick?: (product: Product) => void
  close?: () => void
}) {
  const query = useQuery({ queryKey: ["products"], queryFn: food.products })
  const settings = useSettings()
  const [draft, setDraft] = useState<Product | null>(null)
  const list =
    query.data && settings.data ? (
      <List
        products={query.data}
        picking={!!pick}
        select={pick ?? setDraft}
        create={(code) => setDraft(newProduct(settings.data.mode, code))}
      />
    ) : close && !query.isError && !settings.isError ? (
      <div
        className="catalog-placeholder"
        aria-busy="true"
        aria-label="Загрузка товаров"
      >
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="diary-placeholder" />
        ))}
      </div>
    ) : (
      <LoadState error={query.isError || settings.isError} />
    )
  if (draft)
    return (
      <Modal
        key="product"
        title={draft.id ? "Изменить товар" : "Новый товар"}
        close={close ?? (() => setDraft(null))}
      >
        <ProductForm
          initial={draft}
          done={pick ?? (() => setDraft(null))}
          back={() => setDraft(null)}
        />
      </Modal>
    )
  return close ? (
    <Modal title="Выберите товар" close={close}>
      {list}
    </Modal>
  ) : (
    <section className="panel">{list}</section>
  )
}
