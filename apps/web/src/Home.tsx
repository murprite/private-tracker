import { useEffect, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { ArrowRight } from "lucide-react"
import { Link } from "react-router"
import { ModuleBoard } from "@/components/ModuleBoard"
import { Calendar } from "@/components/Calendar"
import { Notebook } from "@/components/Notebook"
import { Button } from "@/components/ui/button"
import { Totals, useSettings } from "@/food/shared"
import { localDay } from "@/food/model"
import { datesOfMonth, dateLabel, summarize } from "@/food/month"
import { MonthStats } from "@/food/MonthStats"
import { food } from "@/services/food"
import "@/food/month.css"

export function Home() {
  const [today, setToday] = useState(() => localDay())
  const [selection, setSelection] = useState<string[] | null>(null)
  const [multiple, setMultiple] = useState(false)
  const selected = selection ?? [today]
  const current = selected[selected.length - 1]
  const month = current.slice(0, 7)
  const dates = datesOfMonth(month)
  const stats = useQuery({
    queryKey: ["month", month],
    queryFn: () => food.month(month),
    refetchInterval: month === today.slice(0, 7) ? 10000 : false,
  })
  const settings = useSettings()
  const { count, total } = summarize(stats.data ?? {}, selected)
  const single = selected.length === 1
  const label = current === today ? "Сегодня" : dateLabel(current)
  useEffect(() => {
    const timer = setInterval(() => setToday(localDay()), 60000)
    return () => clearInterval(timer)
  }, [])
  function go(date: string) {
    setSelection(date === today ? null : [date])
    setMultiple(false)
  }
  function select(date: string) {
    if (!multiple) return go(date)
    if (!selected.includes(date)) setSelection([...selected, date])
    else if (!single) setSelection(selected.filter((d) => d !== date))
  }
  function toggle() {
    if (multiple) go(current)
    else {
      setSelection([current])
      setMultiple(true)
    }
  }
  return (
    <ModuleBoard
      page="home"
      className="dashboard"
      modules={[
        {
          id: "overview",
          title: "Обзор питания",
          content: (
            <section className="overview">
              <h2>{single ? label : "Итоги выбранных дней"}</h2>
              <p>
                {single
                  ? current === today
                    ? dateLabel(today)
                    : "Обзор питания"
                  : "Дней с записями: " + count + " из " + selected.length}
              </p>
              {stats.isError || settings.isError ? (
                <button
                  className="py-4 text-primary"
                  onClick={() => {
                    void stats.refetch()
                    void settings.refetch()
                  }}
                >
                  Повторить загрузку
                </button>
              ) : !stats.data || !settings.data ? (
                <div className="diary-placeholder plot-loader w-full" />
              ) : count ? (
                <div className="mt-5 w-full">
                  <Totals
                    total={total}
                    limits={
                      single
                        ? settings.data.limits
                        : { kcal: 0, protein: 0, fat: 0, carbs: 0 }
                    }
                  />
                </div>
              ) : (
                <>
                  <Notebook />
                  <p>Записей пока нет</p>
                </>
              )}
              <Button asChild>
                <Link to={"/diary?date=" + current}>
                  {single
                    ? "Открыть дневник"
                    : "Дневник · " + dateLabel(current)}{" "}
                  <ArrowRight />
                </Link>
              </Button>
            </section>
          ),
        },
        {
          id: "calendar",
          title: "Календарь",
          content: (
            <Calendar
              today={today}
              dates={dates}
              selected={selected}
              select={select}
              data={stats.data ?? {}}
              go={go}
              multiple={multiple}
              toggle={toggle}
            />
          ),
        },
        {
          id: "month",
          title: "Итоги за месяц",
          content: (
            <MonthStats
              dates={dates}
              selected={selected}
              select={select}
              data={stats.data}
              failed={stats.isError}
            />
          ),
        },
      ]}
    />
  )
}
