import { useState, type ReactNode } from "react"
import { Editing } from "@/components/ModuleBoard"
import { ModuleBoard } from "@/components/ModuleBoard"
import { AnimationSetting } from "@/components/AnimationSetting"
import { Diary } from "@/food/Diary"
import { TelegramSetting } from "@/components/TelegramSetting"
import { Preferences } from "@/food/Preferences"
import { Catalog } from "@/food/Catalog"
import { Link, NavLink, Route, Routes, Navigate } from "react-router"
import {
  House,
  BookOpen,
  Apple,
  LayoutGrid,
  Check,
  Settings,
  Leaf,
  Compass,
  type LucideIcon,
} from "lucide-react"
import { Connection } from "@/components/Connection"
import { ThemePicker } from "@/components/ThemePicker"
import { Button } from "@/components/ui/button"
import { Home } from "@/Home"

interface EmptyProps {
  icon: LucideIcon
  heading: string
  description: string
  missing?: boolean
}
function Empty({ icon: Icon, heading, description, missing }: EmptyProps) {
  return (
    <section className="empty">
      <div className="symbol">
        <Icon size={44} strokeWidth={1.6} />
      </div>
      <h2>{heading}</h2>
      <p>{description}</p>
      {missing && (
        <Button asChild>
          <Link to="/">На главную</Link>
        </Button>
      )}
    </section>
  )
}

const pages = [
  { path: "/", title: "Главная", icon: House, content: <Home /> },
  {
    path: "/diary",
    title: "Дневник",
    icon: BookOpen,
    content: <Diary />,
  },
  {
    path: "/products",
    title: "Продукты",
    icon: Apple,
    content: <Catalog />,
  },
  {
    path: "/settings",
    title: "Настройки",
    icon: Settings,
    content: (
      <ModuleBoard
        page="settings"
        className="settings-board"
        modules={[
          {
            id: "appearance",
            title: "Оформление",
            content: (
              <section className="appearance">
                <h2>Тема оформления</h2>
                <ThemePicker />
                <AnimationSetting />
              </section>
            ),
          },
          { id: "nutrition", title: "Питание", content: <Preferences /> },
          {
            id: "telegram",
            title: "Telegram-бот",
            content: <TelegramSetting />,
          },
        ]}
      />
    ),
  },
]
const missing = {
  path: "*",
  title: "Ошибка 404",
  content: (
    <Empty
      icon={Compass}
      heading="Страница не найдена"
      description="Проверьте адрес или вернитесь на главную."
      missing
    />
  ),
}

function Page({
  title,
  editable,
  children,
}: {
  title: string
  editable: boolean
  children: ReactNode
}) {
  const [editing, setEditing] = useState(false)
  return (
    <Editing.Provider value={editing}>
      <div className="page-heading">
        <h1>{title}</h1>
        {editable && (
          <button
            type="button"
            className="layout-toggle"
            aria-pressed={editing}
            onClick={() => setEditing(!editing)}
          >
            {editing ? <Check size={17} /> : <LayoutGrid size={17} />}
            {editing ? "Готово" : "Изменить раскладку"}
          </button>
        )}
      </div>
      {editing && (
        <p className="edit-hint">
          Перетащите блок за точки или нажмите на ручки двух блоков по очереди.
          Порядок сохраняется автоматически.
        </p>
      )}
      <div className="page-content">{children}</div>
    </Editing.Provider>
  )
}

export function App() {
  return (
    <div className="shell">
      <aside>
        <div className="brand">
          <span>
            <Leaf size={24} />
          </span>
          Баланс
        </div>
        <nav aria-label="Разделы">
          {pages.map(({ path, title, icon: Icon }) => (
            <NavLink end key={path} to={path}>
              <Icon size={21} />
              {title}
            </NavLink>
          ))}
        </nav>
      </aside>
      <main>
        <Connection />
        <Routes>
          <Route path="/statistics" element={<Navigate to="/" replace />} />
          {[...pages, missing].map(({ path, title, content }) => (
            <Route
              key={path}
              path={path}
              element={
                <Page
                  key={path}
                  title={title}
                  editable={path !== "/products" && path !== "*"}
                >
                  {content}
                </Page>
              }
            />
          ))}
        </Routes>
      </main>
    </div>
  )
}
