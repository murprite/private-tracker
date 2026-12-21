import { useSearchParams } from "react-router"
import { ModuleBoard } from "@/components/ModuleBoard"
import { Preview } from "@/food/Preview"
import { DiaryBars, ConsumptionChart } from "@/food/DiarySummary"
import "./diary.css"
import { useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Plus,
  Pencil,
  Trash2,
  BookOpen,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { food } from "@/services/food"
import {
  amount,
  format,
  formatQuantity,
  keys,
  metrics,
  localDay,
  shiftDay,
  unit,
  type Entry,
  type Warning,
} from "@/food/model"
import { Modal, Numbers, readNumbers, useDay, useSettings } from "@/food/shared"
import { Catalog } from "@/food/Catalog"

function Portion({
  date,
  entry,
  close,
}: {
  date: string
  entry: Entry
  close: () => void
}) {
  const client = useQueryClient()
  const [quantity, setQuantity] = useState(String(entry.quantity))
  const [nutrition, setNutrition] = useState(entry.product.nutrition)
  const [warning, setWarning] = useState<Warning | null>(null)
  const [deleting, setDeleting] = useState(false)
  const product = entry.product
  function finish() {
    void client.invalidateQueries({ queryKey: ["day", date] })
    void client.invalidateQueries({ queryKey: ["month", date.slice(0, 7)] })
    close()
  }
  const save = useMutation({
    mutationFn: (next: Entry) => food.saveEntry(date, next, warning),
    onSuccess: (result) => {
      if (result) setWarning(result)
      else finish()
    },
  })
  const remove = useMutation({
    mutationFn: (id: number) => food.remove(date, id),
    onSuccess: finish,
  })
  const pending = save.isPending || remove.isPending
  return (
    <Modal title={product.name} close={close}>
      <form
        className="food"
        onChange={(event) => {
          setWarning(null)
          setNutrition(readNumbers(new FormData(event.currentTarget)))
        }}
        onSubmit={(event) => {
          event.preventDefault()
          const data = new FormData(event.currentTarget)
          const nutrition = readNumbers(data)
          save.mutate({
            ...entry,
            time: String(data.get("time")) || null,
            quantity: Number(quantity),
            product: { ...product, nutrition },
          })
        }}
      >
        <label>
          {product.mode === "unit" ? "Количество, шт." : "Вес порции, г"}
          <input
            type="number"
            inputMode="decimal"
            min="0.001"
            max="1000000"
            step="any"
            required
            value={quantity}
            onChange={(event) => setQuantity(event.target.value)}
          />
        </label>
        <label>
          Время приёма пищи
          <input type="time" name="time" defaultValue={entry.time ?? ""} />
        </label>
        <p aria-live="polite">
          В порции ·{" "}
          {keys
            .map(
              (key) =>
                metrics[key].split(",")[0] +
                " " +
                format(
                  amount(
                    { ...product, nutrition },
                    Math.max(0, Number(quantity)),
                    key,
                  ),
                ),
            )
            .join(" · ")}
        </p>
        <details>
          <summary>
            Изменить КБЖУ на {formatQuantity(product.basis)} {unit(product)}
          </summary>
          <p>Изменения относятся только к этой записи.</p>
          <Numbers value={product.nutrition} />
        </details>
        {warning && (
          <div role="alert" className="food">
            <strong>Дневной лимит будет превышен</strong>
            <DiaryBars total={warning.total} limits={warning.limits} />
            <p>
              Запись ещё не сохранена. Измените порцию или подтвердите
              превышение.
            </p>
          </div>
        )}
        {(save.isError || remove.isError) && (
          <p role="alert">
            Не удалось сохранить изменения. Проверьте соединение.
          </p>
        )}
        <Button disabled={pending || deleting}>
          {warning
            ? "Всё равно сохранить"
            : entry.id
              ? "Сохранить изменения"
              : "Добавить в дневник"}
        </Button>
        {entry.id !== null && (
          <div className="flex items-center justify-between">
            <button
              className="flex items-center gap-2 py-2 text-sm text-[var(--danger)]"
              disabled={pending}
              type="button"
              onClick={() => {
                if (deleting && entry.id !== null) remove.mutate(entry.id)
                else setDeleting(true)
              }}
            >
              <Trash2 size={16} />
              {deleting ? "Подтвердить удаление" : "Удалить запись"}
            </button>
            {deleting && (
              <button type="button" onClick={() => setDeleting(false)}>
                Отмена
              </button>
            )}
          </div>
        )}
      </form>
    </Modal>
  )
}

function DayView({ date }: { date: string }) {
  const query = useDay(date)
  const settings = useSettings()
  const [adding, setAdding] = useState(false)
  const [entry, setEntry] = useState<Entry | null>(null)
  const ready = query.data && settings.data
  const entries = query.data?.entries
  const failed = !ready && (query.isError || settings.isError)
  return (
    <>
      {failed && (
        <div role="alert">
          Не удалось загрузить дневник.{" "}
          <button
            className="font-bold text-primary"
            onClick={() => {
              void query.refetch()
              void settings.refetch()
            }}
          >
            Повторить
          </button>
        </div>
      )}
      <ModuleBoard
        page="diary"
        className="diary-grid"
        busy={!ready && !failed}
        modules={[
          {
            id: "summary",
            title: "Итого за день",
            content: (
              <section className="panel diary-summary">
                <h2>Итого за день</h2>
                <DiaryBars
                  total={query.data?.total}
                  limits={settings.data?.limits}
                />
              </section>
            ),
          },
          {
            id: "records",
            title: "Записи",
            content: (
              <section className="panel diary-records">
                <div className="module-title">
                  <h2>Записи</h2>
                  <Button disabled={!ready} onClick={() => setAdding(true)}>
                    <Plus />
                    Добавить товар
                  </Button>
                </div>
                {!entries && (
                  <div className="catalog-placeholder">
                    {[0, 1, 2].map((n) => (
                      <div key={n} className="diary-placeholder" />
                    ))}
                  </div>
                )}
                {entries?.length === 0 && (
                  <div className="no-records">
                    <BookOpen size={32} />
                    <p>За этот день записей нет</p>
                  </div>
                )}
                {entries?.map((item) => (
                  <button
                    key={item.id}
                    className="food-row"
                    onClick={() => setEntry(item)}
                  >
                    <Preview src={item.product.preview} />
                    <span className="grow">
                      <strong>{item.product.name}</strong>
                      <small>
                        {item.time ?? "Без времени"} ·{" "}
                        {formatQuantity(item.quantity)} {unit(item.product)} ·{" "}
                        {format(amount(item.product, item.quantity, "kcal"))}{" "}
                        ккал
                      </small>
                      <small className="record-macros">
                        {keys.slice(1).map((key) => (
                          <span data-metric={key} key={key}>
                            <i />
                            <span className="sr-only">
                              {metrics[key].split(",")[0]}{" "}
                            </span>
                            {format(amount(item.product, item.quantity, key))}г
                          </span>
                        ))}
                      </small>
                    </span>
                    <Pencil size={16} />
                  </button>
                ))}
              </section>
            ),
          },
          {
            id: "chart",
            title: "По часам",
            content: <ConsumptionChart entries={entries} />,
          },
        ]}
      />
      {adding && (
        <Catalog
          close={() => setAdding(false)}
          pick={(product) => {
            setAdding(false)
            setEntry({
              product,
              id: null,
              quantity: product.basis,
              time:
                date === localDay()
                  ? new Date().toTimeString().slice(0, 5)
                  : null,
            })
          }}
        />
      )}
      {entry && (
        <Portion date={date} entry={entry} close={() => setEntry(null)} />
      )}
    </>
  )
}

export function Diary() {
  const [params, update] = useSearchParams()
  const value = params.get("date") ?? ""
  const date =
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    localDay(new Date(value + "T12:00")) === value
      ? value
      : localDay()
  function setDate(next: string) {
    update(next === localDay() ? {} : { date: next }, { replace: true })
  }
  return (
    <div className="food diary">
      <div className="flex flex-wrap items-center gap-1">
        <Button
          variant="ghost"
          disabled={date === "0001-01-01"}
          aria-label="Предыдущий день"
          onClick={() => setDate(shiftDay(date, -1))}
        >
          <ChevronLeft />
        </Button>
        <div className="diary-date">
          <span aria-hidden="true">
            {date.split("-").reverse().join(".")}
            <CalendarDays size={18} />
          </span>
          <input
            aria-label="Дата дневника"
            onMouseDown={(event) => {
              if (typeof event.currentTarget.showPicker === "function")
                event.preventDefault()
            }}
            onClick={(event) => {
              const input = event.currentTarget
              if (typeof input.showPicker === "function") {
                try {
                  input.showPicker()
                  event.preventDefault()
                } catch {
                  input.focus()
                }
              }
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.currentTarget.showPicker?.()
                event.preventDefault()
              }
            }}
            type="date"
            min="0001-01-01"
            max="9999-12-31"
            value={date}
            onChange={(e) => {
              if (e.target.value && e.target.validity.valid)
                setDate(e.target.value)
            }}
          />
        </div>
        <Button
          variant="ghost"
          disabled={date === "9999-12-31"}
          aria-label="Следующий день"
          onClick={() => setDate(shiftDay(date, 1))}
        >
          <ChevronRight />
        </Button>
        {date !== localDay() && (
          <button
            className="px-2 font-bold text-primary"
            onClick={() => setDate(localDay())}
          >
            Сегодня
          </button>
        )}
      </div>
      <DayView key={date} date={date} />
    </div>
  )
}
