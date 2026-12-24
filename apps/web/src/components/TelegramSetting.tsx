import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Send } from "lucide-react"
import { Button } from "@/components/ui/button"
import { telegram } from "@/services/food"

const issues: Record<string, string> = {
  token: "Токен недействителен. Отключите бота и введите новый токен.",
  conflict: "Бот уже используется другим приложением или подключён к вебхуку.",
  busy: "Telegram временно ограничил запросы. Повторим автоматически.",
  network: "Telegram недоступен. Повторим подключение автоматически.",
}

export function TelegramSetting() {
  const client = useQueryClient()
  const queryKey = ["telegram"]
  const query = useQuery({
    queryKey,
    queryFn: telegram.status,
    refetchInterval: ({ state }) => (state.data?.pairing ? 3000 : 30000),
  })
  const save = useMutation({
    mutationFn: telegram.configure,
    onSuccess: async (data) => {
      await client.cancelQueries({ queryKey })
      client.setQueryData(queryKey, data)
    },
    gcTime: 0,
  })
  const status = query.data
  return (
    <section className="food panel">
      <h2 className="flex items-center gap-2">
        <Send size={20} aria-hidden />
        Telegram-бот
      </h2>
      <p>
        Отправьте фото штрихкода, QR или Data Matrix. В подписи укажите порцию,
        например «250 г» или «2 шт.». Для нового товара бот отдельно запросит
        название и КБЖУ на 100 г. Например, «Творог 98 11 4,5 3».
      </p>
      {status ? (
        status.username ? (
          <>
            <div className="grid gap-2">
              <strong className="break-all">@{status.username}</strong>
              <p role="status">
                {status.issue
                  ? issues[status.issue]
                  : status.pairing
                    ? "Откройте личный чат по ссылке и нажмите «Старт». Не передавайте ссылку другим."
                    : "Личный чат привязан. Можно отправлять фото."}
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              {status.pairing && (
                <Button asChild>
                  <a
                    href={`https://t.me/${status.username}?start=${status.pairing}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Привязать чат
                  </a>
                </Button>
              )}
              <Button
                className="border-border hover:bg-background border bg-transparent text-foreground"
                disabled={save.isPending}
                onClick={() => save.mutate(null)}
              >
                Отключить бота
              </Button>
            </div>
          </>
        ) : (
          <form
            className="grid gap-3"
            onSubmit={(event) => {
              event.preventDefault()
              const form = event.currentTarget
              const token = String(new FormData(form).get("token")).trim()
              if (token)
                save.mutate(token, {
                  onSuccess: () => {
                    form.reset()
                    save.reset()
                  },
                })
            }}
          >
            <label>
              Токен от @BotFather
              <input
                required
                name="token"
                type="password"
                autoComplete="new-password"
                placeholder="Вставьте токен бота"
                pattern=".*\S.*"
                disabled={save.isPending}
              />
            </label>
            <p>
              Используйте отдельного бота. Токен хранится в базе сервера.
              Фотографии проходят через Telegram.
            </p>
            <Button className="justify-self-start" disabled={save.isPending}>
              {save.isPending ? "Проверяем…" : "Подключить бота"}
            </Button>
          </form>
        )
      ) : (
        <p>
          {query.isError
            ? "Не удалось загрузить настройки Telegram."
            : "Проверяем подключение…"}
        </p>
      )}
      {save.error && <p role="alert">{save.error.message}</p>}
    </section>
  )
}
