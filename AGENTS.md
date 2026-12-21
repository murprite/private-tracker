# Работа в репозитории

- Сначала изучи текущие изменения. Сохраняй работу пользователя и не меняй несвязанный функционал.
- Это модульный монолит на Rust stable, Axum, Tokio, Serde, SQLx/SQLite, tracing, thiserror, tower-http и React с TypeScript strict, Vite, Tailwind, shadcn/ui, Lucide, React Router, TanStack Query. Используй pnpm и Cargo Workspace. Сохраняй оба lock-файла.
- В apps/server оставляй HTTP, конфигурацию, сборку зависимостей и отображение ошибок. Не выдавай детали SQL и внутренние ошибки клиенту. Версионируй API. Только infrastructure обращается к SQLite. Миграции добавляй в migrations, применённые файлы не редактируй.
- При появлении предметной логики выделяй domain и application по реальной необходимости. Домен независим от БД и транспорта. Не привязывай сценарии к Axum или Tauri. Сохраняй возможность локальной SQLite и повторного использования Rust-кода из Tauri 2.
- В apps/web вызывай транспорт через типизированные сервисы и TanStack Query. Не вызывай fetch или invoke из UI. Сохраняй заменяемость HTTP на IPC. Используй импорты @/, функциональные компоненты и семантические CSS-переменные. Проверяй обе темы, системный режим, клавиатуру, уменьшение движения и мобильную навигацию. Не добавляй CDN и трекеры.
- Идентификаторы и комментарии пиши на английском, интерфейс и документацию на русском. Rust использует snake_case для функций и модулей, PascalCase для типов. В TypeScript используй camelCase для функций, PascalCase для типов и компонентов, use для префикса хуков.
- Следуй KISS, DRY и YAGNI. Не вводи пустые слои, лишние зависимости и абстракции без задачи. Избегай unsafe, unwrap и expect в production, any, @ts-ignore и подавления предупреждений. Объясняй причины нетривиальных решений.
- Добавляй тесты поведения и регрессий, включая ошибки. Используй временную SQLite. Проверяй изменения UI на телефоне и компьютере. Сохраняй локальную публикацию Compose, непривилегированного пользователя и том /data.
- Форматируй через cargo fmt --all и pnpm format. Обновляй README и docs/architecture.md при существенных изменениях архитектуры, конфигурации и запуска.

Перед сдачей запусти применимые проверки из корня и сообщи об ограничениях среды.

```sh
cargo fmt --all -- --check
cargo clippy --workspace --all-targets -- -D warnings
cargo test --workspace
cargo build --workspace
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm build
docker compose config --quiet
docker compose build
```
