import {
  DndContext,
  DragOverlay,
  PointerSensor,
  pointerWithin,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core"
import { GripHorizontal } from "lucide-react"
import { createContext, useContext, useState, type ReactNode } from "react"
import { readOrder, swap } from "@/lib/order"
import "./modules.css"

export const Editing = createContext(false)
interface Module {
  id: string
  title: string
  content: ReactNode
}

function Tile({
  item,
  selected,
  choose,
}: {
  item: Module
  selected: string | null
  choose: (id: string) => void
}) {
  const { id, title, content } = item
  const editing = useContext(Editing)
  const {
    setNodeRef: setGrip,
    attributes,
    listeners,
    isDragging,
  } = useDraggable({ id, disabled: !editing })
  const { setNodeRef: setSlot, isOver } = useDroppable({
    id,
    disabled: !editing,
  })
  return (
    <div
      ref={setSlot}
      className="module-slot"
      data-module={id}
      data-selected={selected === id || isDragging}
      data-target={isOver && !isDragging}
    >
      {editing && (
        <button
          type="button"
          className="module-grip"
          ref={setGrip}
          {...attributes}
          {...listeners}
          aria-label={"Переместить модуль «" + title + "»"}
          aria-pressed={selected === id}
          title="Перетащите или выберите два модуля для обмена"
          onClick={() => choose(id)}
        >
          <GripHorizontal size={20} />
        </button>
      )}
      {content}
    </div>
  )
}

interface BoardProps {
  page: string
  className: string
  modules: Module[]
  busy?: boolean
}

export function ModuleBoard({ page, className, modules, busy }: BoardProps) {
  const editing = useContext(Editing)
  const storageKey = "layout." + page
  const ids = modules.map((item) => item.id)
  const [order, setOrder] = useState(() => {
    try {
      return readOrder(localStorage.getItem(storageKey), ids)
    } catch {
      return ids
    }
  })
  const [selected, setSelected] = useState<string | null>(null)
  const [dragging, setDragging] = useState<string | null>(null)
  const [notice, setNotice] = useState("")
  if (!editing && selected) setSelected(null)
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
  )
  const title = (id: string) => modules.find((item) => item.id === id)?.title
  function exchange(a: string, b: string) {
    const next = swap(order, a, b)
    setOrder(next)
    setNotice(
      "Модули «" + title(a) + "» и «" + title(b) + "» поменялись местами.",
    )
    try {
      localStorage.setItem(storageKey, JSON.stringify(next))
    } catch {
      setNotice("Порядок изменён, но браузер не разрешил сохранить его.")
    }
  }
  function choose(id: string) {
    if (!selected) {
      setSelected(id)
      setNotice("Выберите второй модуль. Escape отменяет выбор.")
      return
    }
    if (selected !== id) exchange(selected, id)
    else setNotice("")
    setSelected(null)
  }
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={pointerWithin}
      accessibility={{
        screenReaderInstructions: {
          draggable:
            "Нажмите Enter или пробел на двух модулях, чтобы поменять их местами.",
        },
        announcements: {
          onDragStart: () => "Перемещение модуля",
          onDragOver: ({ over }) => (over ? title(String(over.id)) : undefined),
          onDragEnd: () => "Перемещение завершено",
          onDragCancel: () => "Перемещение отменено",
        },
      }}
      onDragStart={({ active }) => {
        setSelected(null)
        setNotice("")
        setDragging(String(active.id))
      }}
      onDragCancel={() => setDragging(null)}
      onDragEnd={({ active, over }) => {
        setDragging(null)
        if (over && active.id !== over.id)
          exchange(String(active.id), String(over.id))
      }}
    >
      <div
        className={className}
        aria-busy={busy}
        data-editing={editing}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            setSelected(null)
            setNotice("")
          }
        }}
      >
        {order.map((id) => {
          const item = modules.find((module) => module.id === id)
          return (
            item && (
              <Tile key={id} item={item} selected={selected} choose={choose} />
            )
          )
        })}
      </div>
      <span className="sr-only" role="status">
        {notice}
      </span>
      <DragOverlay dropAnimation={null}>
        {dragging ? (
          <div className="drag-label">
            <GripHorizontal size={18} />
            {title(dragging)}
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  )
}
