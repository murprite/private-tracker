import { useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Button } from "@/components/ui/button"
import { food } from "@/services/food"
import { ceilTenth, type Settings } from "@/food/model"
import {
  LoadState,
  ModeSelect,
  Numbers,
  readNumbers,
  useSettings,
} from "@/food/shared"

export function Preferences() {
  const query = useSettings()
  return query.data ? (
    <Form initial={query.data} />
  ) : (
    <LoadState error={query.isError} />
  )
}

function Form({ initial }: { initial: Settings }) {
  const [mode, setMode] = useState(initial.mode)
  const client = useQueryClient()
  const save = useMutation({
    mutationFn: food.saveSettings,
    onSuccess: (data) => client.setQueryData(["settings"], data),
  })
  return (
    <form
      className="food panel"
      onChange={() => {
        if (!save.isPending) save.reset()
      }}
      onSubmit={(event) => {
        event.preventDefault()
        for (const input of event.currentTarget.querySelectorAll(
          "input[type=number]",
        )) {
          if (input instanceof HTMLInputElement && input.value)
            input.value = String(ceilTenth(input.valueAsNumber))
        }
        save.mutate({
          mode,
          limits: readNumbers(new FormData(event.currentTarget)),
        })
      }}
    >
      <h2>Питание</h2>
      <ModeSelect mode={mode} change={setMode} />
      <p>
        Формат для новых товаров. В режиме «Свой вес» укажите массу, для которой
        приведены КБЖУ. Для штучных товаров укажите значения на одну штуку.
      </p>
      <h3>Дневные лимиты</h3>
      <Numbers value={initial.limits} optional />
      <p>
        Оставьте поле пустым или укажите 0, чтобы отключить лимит. При
        превышении дневник попросит подтверждение.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <Button disabled={save.isPending}>Сохранить настройки</Button>
        <span role="status">
          {save.isSuccess
            ? "Сохранено"
            : save.isError
              ? "Не удалось сохранить"
              : ""}
        </span>
      </div>
    </form>
  )
}
