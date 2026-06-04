# esvitlo-telegram-bot

Telegram-бот для відстеження наявності електроенергії у ЖК **«Академмістечко Совіньйон»** (Київ) та будинках на тій самій лінії. Статус оновлює домашній датчик на **Wemos D1 mini**; сповіщення про зміни — у каналі [@esvitlo_sauvignon](https://t.me/esvitlo_sauvignon).

## Як це працює

```mermaid
flowchart LR
  sensor[ESP8266 датчик] -->|HTTPS GET| api[API Gateway]
  api --> lambda[AWS Lambda]
  lambda --> ddb[(DynamoDB powerStatus)]
  lambda --> tg[Telegram Bot API]
  user[Користувач] -->|webhook| api
  tg --> channel[Канал сповіщень]
  tg --> user
```

1. **Датчик** бачить, чи є напруга на USB-зарядці (мережа), і після debounce 2.5 с шле `GET` на API.
2. **Lambda** зберігає стан у DynamoDB і при зміні публікує в канал.
3. **Користувачі** питають бота «Є Світло?» або дивляться «Звіт за добу».

**Обмеження:** локальні проблеми (наприклад, одна фаза в одному будинку) не відстежуються — лише лінія, до якої підключений датчик.

## Структура репозиторію

| Шлях | Опис |
|------|------|
| `lambda/` | Код бота (Telegraf + DynamoDB) |
| `firmware/esvitlo_sensor/` | Прошивка Wemos D1 mini |
| `scripts/deploy-lambda.sh` | Zip + `aws lambda update-function-code` |
| `docs/` | Апаратна схема, деплой |

## API датчика

```
GET https://6jj58u3908.execute-api.eu-central-1.amazonaws.com/esvitlobot?setpowerstatus=on|off&key=<SENSOR_API_KEY>
```

Альтернатива: заголовок `X-Sensor-Key`. Без валідного ключа Lambda повертає **401** і не змінює стан.

### Генерація ключа

```bash
openssl rand -hex 32
```

Додайте в **Lambda → Configuration → Environment variables**:

- `BOT_TOKEN` — токен Telegram-бота
- `SENSOR_API_KEY` — спільний секрет з `firmware/.../config.h`

Після зміни ключа перепрошийте датчик.

### TLS fingerprint (ESP8266)

```bash
openssl s_client -connect 6jj58u3908.execute-api.eu-central-1.amazonaws.com:443 \
  -servername 6jj58u3908.execute-api.eu-central-1.amazonaws.com </dev/null 2>/dev/null \
  | openssl x509 -fingerprint -sha1 -noout
```

Поточний fingerprint (2026): `7C BD 25 08 FD BD 9C 08 23 1C D0 4C 20 44 4E C0 B5 B7 33 DD` — вкажіть у `config.h` як `TLS_FINGERPRINT`.

## Деплой Lambda

Детальніше: [docs/deploy.md](docs/deploy.md).

```bash
cp deploy.env.example deploy.env
# Вкажіть LAMBDA_FUNCTION_NAME з AWS Console
npm run deploy
```

Потрібні: [AWS CLI](https://aws.amazon.com/cli/), налаштовані credentials, Node.js 18+.

## Прошивка датчика

1. Arduino IDE + board **LOLIN(WEMOS) D1 R2 & mini**, core ESP8266.
2. `cp firmware/esvitlo_sensor/config.example.h firmware/esvitlo_sensor/config.h`
3. Заповніть WiFi, `SENSOR_API_KEY`, за потреби `POWER_SENSE_PIN`.
4. Завантажте `esvitlo_sensor.ino`.

Апаратна частина: [docs/hardware.md](docs/hardware.md).

## Telegram

- Бот: кнопки «Є Світло?», «Канал сповіщень», «Звіт за добу».
- Webhook вказує на той самий API Gateway URL, що й датчик (POST з тілом update).

## Ліцензія

ISC
