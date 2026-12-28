# Styna

Застосунок для ремонтних бригад: власник бачить усі об'єкти на мапі, бригада додає фото й нотатки, а клієнт стежить за ремонтом онлайн, погоджує додаткові роботи одним дотиком і після здачі отримує паспорт ремонту з гарантією.

Версія 1.0. Працює в браузері на будь-якому екрані, на телефоні ставиться як застосунок (PWA). Обгортка для Android буде окремим кроком.

**Відкрити:** https://bilanfreelance.github.io/styna/. Поки вхід через Google не налаштовано, застосунок відкривається одразу в кабінеті власника з прикладом даних; усе зберігається лише у вашому браузері.

## Що вміє

**Власник і прораб**
- Головна: що потребує рішення сьогодні, гроші за місяць, об'єкти з відставанням.
- Мапа об'єктів (MapLibre + OpenFreeMap): кольорові мітки за статусом, фільтри, картка об'єкта, маршрут у Google Maps, відправка об'єкта майстру в Telegram.
- Об'єкт: етапи з термінами, стрічка фото, додаткові роботи, гроші (кошторис, графік оплат, чеки), план із фото-мітками, інформація.
- Обов'язкові фото перед закриттям прихованих робіт: етап не закривається, поки немає фото проводки й труб.
- Денний звіт клієнту: чернетка з сьогоднішніх записів, відправка в Telegram.
- Команда: запрошення за email, ролі, призначення майстрів на об'єкти.
- Гарантійні звернення від клієнтів.
- Публічна мапа робіт компанії для сайту (`public-map.html`).

**Нове у 2.0**
- Помічник без AI (`js/data/insights.js`): ризики обʼєктів, прогноз здачі за темпом, гроші на 4 тижні, прибутковість, завантаження майстрів, календар етапів, ранковий і тижневий звіт власнику, тижневий лист клієнту, сервісні нагадування, попередження про мороз для «мокрих» етапів (Open-Meteo).
- Чек-лист етапу (без нього етап не закривається) і прийом етапу клієнтом одним дотиком з актом.
- Дефекти й доробки: фото, відповідальний, строк, «виправлено» з фото; зауваження від клієнта.
- Заявки на матеріали (майстер просить, прораб погоджує, список у магазин) і облік матеріалів на обʼєкті.
- Шаблони етапів за типом обʼєкта, підгонка під дату здачі.
- Графік оплат за етапами в один дотик, кошторис рядками з PDF для клієнта, розрахунок з майстрами за етапи.
- Відгук клієнта після здачі з його згодою на портфоліо, рейтинг на публічній мапі.
- Форма заявки на замір (`#/lead/<токен>`): заявка стає обʼєктом «Замір» з міткою на мапі.

**Майстер**
- Свої об'єкти на сьогодні, швидке додавання фото, голосу й нотаток. Відмітки «прийшов/пішов» немає навмисно.

**Клієнт** (за посиланням, без реєстрації)
- Прогрес ремонту, свіжі фото, поточний етап.
- Погодження або відхилення додаткових робіт одним дотиком, скасування протягом 15 хвилин.
- Графік оплат.
- Паспорт ремонту після здачі: план із фото стін, проводки й труб за поверхами та кімнатами, матеріали з партіями, гарантія з кнопкою «Викликати майстра».

## Як влаштовано

- Без збірки: Preact + htm, усі бібліотеки лежать у `vendor/`, шрифт Inter у `assets/fonts/`. Сайт можна відкрити з будь-якого статичного хостингу.
- Два режими даних: демо (localStorage + IndexedDB) і Supabase (Postgres з правилами доступу RLS, приватне сховище фото, вхід через Google).
- Клієнт бачить лише свій об'єкт: сторінки клієнта працюють через функції бази `client_view`, `client_decide` тощо, які перевіряють токен посилання.

```
index.html            точка входу
public-map.html       публічна мапа робіт для сайту компанії
css/app.css           дизайн-система (кольори, відступи, радіуси, типографіка)
js/config.js          адреса Supabase, назва Telegram-бота
js/data/              домен, демо-дані, обидва бекенди
js/screens/           екрани
js/ui/                спільні компоненти, мапа, план
supabase/migrations/  схема бази, правила доступу, функції
supabase/functions/   client-api, daily-report (AI), telegram-webhook
```

## Запуск локально

```bash
python3 -m http.server 8080
# відкрити http://localhost:8080
```

## Налаштування Supabase

Проєкт `styna` уже створено, схему застосовано, функцію `client-api` розгорнуто. Для нового проєкту:

1. Створіть проєкт у Supabase і виконайте файли з `supabase/migrations/` по черзі (SQL Editor або `supabase db push`).
2. Впишіть URL проєкту й publishable key у `js/config.js`.
3. Розгорніть функції:
   ```bash
   supabase functions deploy client-api --no-verify-jwt
   supabase functions deploy daily-report
   supabase functions deploy telegram-webhook --no-verify-jwt
   ```

### Вхід через Google

1. Google Cloud Console → APIs & Services → Credentials → Create credentials → OAuth client ID → Web application.
2. Authorized redirect URIs: `https://dpisqmdtnfkfrcucuahr.supabase.co/auth/v1/callback`.
3. Supabase → Authentication → Sign In / Providers → Google: увімкнути, вставити Client ID і Client Secret.
4. Supabase → Authentication → URL Configuration: Site URL `https://bilanfreelance.github.io/styna/`, у Redirect URLs додати цю ж адресу і `http://localhost:8080/`.

5. У `js/config.js` поставте `GOOGLE_ENABLED: true`. Доти застосунок відкривається одразу в кабінеті власника без входу, а дані зберігаються лише в браузері.

Перший, хто увійде, створює компанію і стає власником. Решту запрошують у розділі «Команда» за їхнім Google email.

### AI-звіт і розпізнавання чеків

Функція `daily-report` складає чернетку денного звіту і читає чеки через Claude API (модель `claude-opus-5-6`, з резервною моделлю на випадок відмови).

```bash
# ключ береться з https://platform.claude.com
supabase secrets set ANTHROPIC_API_KEY=...
supabase functions deploy daily-report
```

Для `claude-opus-5-6` в організації Anthropic має бути увімкнене зберігання даних на 30 днів (без режиму zero data retention). Для локальних експериментів з API: `ant auth login   # or set ANTHROPIC_API_KEY, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart`.

Без ключа застосунок працює, але кнопка «Скласти з записів» пише, що AI ще не підключено.

### Telegram-бот

Бот приймає від бригади фото, голосові, відео й текст і розкладає їх по об'єктах.

1. Створіть бота через @BotFather, отримайте токен. Для роботи в групах вимкніть Privacy mode (`/setprivacy` → Disable).
2. Задайте секрети і розгорніть функцію:
   ```bash
   supabase secrets set TELEGRAM_BOT_TOKEN=... TELEGRAM_WEBHOOK_SECRET=$(openssl rand -hex 16)
   supabase functions deploy telegram-webhook --no-verify-jwt
   ```
3. Підключіть webhook:
   ```bash
   curl "https://api.telegram.org/bot<TOKEN>/setWebhook" \
     --data-urlencode "url=https://dpisqmdtnfkfrcucuahr.supabase.co/functions/v1/telegram-webhook" \
     --data-urlencode "secret_token=<TELEGRAM_WEBHOOK_SECRET>"
   ```
4. Впишіть ім'я бота (без @) у `TELEGRAM_BOT` в `js/config.js`.
5. В об'єкті → «Інформація» є код. Додайте бота в чат об'єкта й надішліть `/bind КОД`.

## Android

- **Як застосунок із сайту:** відкрийте сайт у Chrome на телефоні → меню → «Додати на головний екран».
- **APK:** збирається автоматично (GitHub Actions, `android-app/`) після змін у цій папці або вручну через Actions → Android APK → Run workflow. Готовий файл лежить у Releases. Це тестова збірка з налагоджувальним підписом; для Google Play потрібен окремий ключ підпису.

Застосунок відкриває сайт bilanfreelance.github.io/styna, тому оновлення сайту одразу видно в застосунку без нового APK.

## Публікація на GitHub Pages

Settings → Pages → Build and deployment: Deploy from a branch, гілка `main`, папка `/ (root)`.

## Ліцензії сторонніх бібліотек

Preact і htm (MIT), MapLibre GL JS (BSD-3, `vendor/maplibre/LICENSE.txt`), supabase-js (MIT), шрифт Inter (OFL). Мапа: © OpenFreeMap, © OpenStreetMap contributors.
