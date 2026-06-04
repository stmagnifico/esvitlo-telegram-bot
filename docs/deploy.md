# Деплой Lambda (Console + AWS CLI)

Інфраструктура створена вручну в AWS Console:

- **Lambda** — handler `index.handler`, runtime Node.js 18+
- **API Gateway** — маршрут `GET/POST` → Lambda
- **DynamoDB** — таблиця `powerStatus` (запис `id=current` + історія)
- **Environment**: `BOT_TOKEN`, `SENSOR_API_KEY`

## Оновлення коду

```bash
cp deploy.env.example deploy.env
```

У `deploy.env`:

```bash
LAMBDA_FUNCTION_NAME=your-function-name-from-console
AWS_REGION=eu-central-1
```

```bash
npm run deploy
```

Скрипт: `npm ci` у `lambda/` → `dist/function.zip` → `aws lambda update-function-code`.

## Оновлення секретів (без зміни коду)

```bash
aws lambda update-function-configuration \
  --function-name YOUR_FUNCTION_NAME \
  --environment "Variables={BOT_TOKEN=xxx,SENSOR_API_KEY=yyy}" \
  --region eu-central-1
```

Не комітьте токени в git.

## Перевірка API датчика

```bash
KEY="your-sensor-api-key"
curl -sS "https://6jj58u3908.execute-api.eu-central-1.amazonaws.com/esvitlobot?setpowerstatus=on&key=$KEY"
# Очікується: ok (якщо стан змінився — пост у канал)
```

## API Gateway throttle (рекомендовано)

У Console → API Gateway → Stages → Throttle: обмежте burst/rate для захисту від brute-force по ключу.
