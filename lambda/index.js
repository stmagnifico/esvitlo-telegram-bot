import crypto from "crypto";
import {
  DynamoDBDocumentClient,
  PutCommand,
  GetCommand,
  UpdateCommand,
  ExecuteStatementCommand,
} from "@aws-sdk/lib-dynamodb";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { Telegraf } from "telegraf";
import { v4 as uuidv4 } from "uuid";
import * as R from "ramda";

const REGION = "eu-central-1";
const TABLE_NAME = "powerStatus";
const CHANNEL = "@esvitlo_sauvignon";

const ddbDocClient = DynamoDBDocumentClient.from(
  new DynamoDBClient({ region: REGION })
);

const bot = new Telegraf(process.env.BOT_TOKEN, { handlerTimeout: 30000 });

const REPLY_MARKUP = {
  keyboard: [
    [{ text: "Є Світло?" }],
    [{ text: "Канал сповіщень" }, { text: "Звіт за добу" }],
  ],
  is_persistent: true,
  resize_keyboard: true,
};

const getCurrentStatus = () =>
  ddbDocClient.send(
    new GetCommand({ TableName: TABLE_NAME, Key: { id: "current" } })
  );

const putHistoryEvent = (status, timestamp) =>
  ddbDocClient.send(
    new PutCommand({
      TableName: TABLE_NAME,
      Item: { id: uuidv4(), status, timestamp },
    })
  );

const updateCurrentStatus = (status, timestamp) =>
  ddbDocClient.send(
    new UpdateCommand({
      TableName: TABLE_NAME,
      Key: { id: "current" },
      UpdateExpression: "SET #status = :status, #ts = :ts",
      ExpressionAttributeNames: {
        "#status": "status",
        "#ts": "timestamp",
      },
      ExpressionAttributeValues: {
        ":status": status,
        ":ts": timestamp,
      },
    })
  );

function getHeader(event, name) {
  const headers = event.headers || {};
  const key = Object.keys(headers).find(
    (k) => k.toLowerCase() === name.toLowerCase()
  );
  return key ? headers[key] : undefined;
}

function assertSensorAuthorized(event) {
  const expected = process.env.SENSOR_API_KEY;
  if (!expected) {
    console.log("sensor auth: misconfigured (SENSOR_API_KEY missing)");
    return { ok: false, statusCode: 503, body: "misconfigured" };
  }
  const provided =
    getHeader(event, "x-sensor-key") || event.queryStringParameters?.key;
  if (!provided) {
    console.log("sensor auth: denied (no key)");
    return { ok: false, statusCode: 401, body: "unauthorized" };
  }
  const a = Buffer.from(String(provided));
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    console.log("sensor auth: denied (invalid key)");
    return { ok: false, statusCode: 401, body: "unauthorized" };
  }
  console.log("sensor auth: ok");
  return { ok: true };
}

function httpResponse(statusCode, body) {
  return { statusCode, body };
}

bot.start((ctx) => {
  const message =
    'Вітаємо! Бот відстежує наявність електроенергії у ЖК "Академмістечко Совіньйон". Можна також використовувати для відстеження низки інших будинків, заживлених на цій самій лінії, але локальні несправності у певних будинках (такі як відсутність фази), нажаль, немає можливості відстежити';
  ctx.reply(message, { reply_markup: REPLY_MARKUP });
});

const statusHandler = async (ctx) => {
  try {
    const doc = await getCurrentStatus();
    if (!doc.Item) {
      ctx.reply("Упс, щось пішло не так :(");
      return;
    }
    const isPowerOn = doc.Item.status;
    const date = new Date(doc.Item.timestamp);
    const formattedCurrentDate = Intl.DateTimeFormat("uk-UA", {
      day: "numeric",
    }).format(new Date());
    const needDate =
      Intl.DateTimeFormat("uk-UA", { day: "numeric" }).format(date) !==
      formattedCurrentDate;
    const formattedDate = needDate
      ? Intl.DateTimeFormat("uk-UA", {
          day: "numeric",
          month: "long",
          timeZone: "EET",
        }).format(date) + " "
      : "";
    const formattedTime = Intl.DateTimeFormat("uk-UA", {
      hour: "numeric",
      minute: "2-digit",
      timeZone: "EET",
    }).format(date);
    const answer = isPowerOn
      ? `🔋Світло є. Увімкнено ${formattedDate}о ${formattedTime}`
      : `🪫Світла немає. Вимкнено ${formattedDate}о ${formattedTime}`;
    ctx.reply(answer, { reply_markup: REPLY_MARKUP });
  } catch (error) {
    console.log("status error", error);
    ctx.reply("Упс, щось пішло не так :(");
  }
};

const notificationChannelText = `Навіщо потрібний канал сповіщень? Як виявилося, телеграм не дозволяє розсилати повідомлення кожному користувачеві окремо. Якщо надсилати більше 30 повідомлень на хвилину, це розцінюється як спам і блокується. Оскільки користувачів вже понад 60 – немає можливості доставити повідомлення всім у короткий термін. Тому створено канал сповіщень.
Якщо хочете отримувати сповіщення про увімкнення/вимкнення світла - підписуйтесь на канал сповіщень.
https://t.me/esvitlo_sauvignon`;

bot.command("status", statusHandler);
bot.hears("Є Світло?", statusHandler);
bot.command("notification_channel", (ctx) => ctx.reply(notificationChannelText));
bot.hears("Канал сповіщень", (ctx) => ctx.reply(notificationChannelText));

const reportHandler = async (ctx) => {
  try {
    const currentDate = new Date().setHours(-2, 0, 0, 0);
    const params = {
      Statement:
        'SELECT * FROM "powerStatus"' + ` where "timestamp" >= ${currentDate}`,
    };
    const powerHistory = await ddbDocClient.send(
      new ExecuteStatementCommand(params)
    );
    const doc = await getCurrentStatus();
    if (!doc.Item) {
      ctx.reply("Упс, щось пішло не так :(");
      return;
    }
    const currentStatus = doc.Item.status;
    powerHistory.Items.push({
      status: !currentStatus,
      timestamp: Date.now(),
    });
    let powerOffHoursDuration = 0;
    let powerOnHoursDuration = 0;
    let powerOffMinsDuration = 0;
    let powerOnMinsDuration = 0;
    const formatWithZeros = (val) => ("0" + val).slice(-2);
    const reducer = (acc, item, index, arr) => {
      const prev = R.propOr(currentDate, "timestamp", arr[index - 1]);
      const next = R.prop("timestamp", item);
      const prevHours = formatWithZeros((new Date(prev).getHours() + 2) % 24);
      const nextHours = formatWithZeros((new Date(next).getHours() + 2) % 24);
      const prevMins = formatWithZeros(new Date(prev).getMinutes());
      const nextMins = formatWithZeros(new Date(next).getMinutes());
      const diffHours =
        (nextHours - prevHours >= 0
          ? nextHours - prevHours
          : nextHours - prevHours + 24) - (nextMins - prevMins < 0 ? 1 : 0);
      const diffMins =
        nextMins - prevMins >= 0
          ? nextMins - prevMins
          : nextMins - prevMins + 60;
      powerOffMinsDuration += item.status ? diffMins : 0;
      powerOnMinsDuration += item.status ? 0 : diffMins;
      powerOffHoursDuration += item.status ? diffHours : 0;
      powerOnHoursDuration += item.status ? 0 : diffHours;
      const statusIcon = !item.status ? "🔋" : "🪫";
      const diffStr = `${diffHours} год. ${diffMins} хв.`;
      const resultStr = `${statusIcon}${prevHours}:${prevMins} - ${nextHours}:${nextMins} ⏱ ${diffStr}\n`;
      return R.concat(acc, resultStr);
    };

    let message = R.compose(
      R.filter(R.complement(R.propEq("id", "current"))),
      R.sort((a, b) => a.timestamp - b.timestamp)
    )(powerHistory.Items).reduce(reducer, "");
    message += "________________________________\n";
    message += `Всього за добу:\n🪫${powerOffHoursDuration + (powerOffMinsDuration / 60 > 1 ? 1 : 0)} год. ${powerOffMinsDuration % 60} хв. без світла\n🔋${powerOnHoursDuration + (powerOnMinsDuration / 60 > 1 ? 1 : 0)} год. ${powerOnMinsDuration % 60} хв. зі світлом`;
    ctx.reply(message);
  } catch (err) {
    console.log("report error", err);
    ctx.reply("Упс, щось пішло не так :(");
  }
};

bot.command("report", reportHandler);
bot.hears("Звіт за добу", reportHandler);

async function handleSensorUpdate(event) {
  const auth = assertSensorAuthorized(event);
  if (!auth.ok) {
    return httpResponse(auth.statusCode, auth.body);
  }

  const statusParam = event.queryStringParameters?.setpowerstatus;
  if (statusParam !== "on" && statusParam !== "off") {
    return httpResponse(400, "bad request");
  }

  const isPowerOn = statusParam === "on";
  console.log("sensor setpowerstatus:", statusParam);

  const currentStatus = await getCurrentStatus();
  if (!currentStatus.Item) {
    return httpResponse(500, "no current status");
  }

  const hasStatusChanged = currentStatus.Item.status !== isPowerOn;
  if (hasStatusChanged) {
    const now = Date.now();
    await updateCurrentStatus(isPowerOn, now);
    await putHistoryEvent(isPowerOn, now);
    const message = isPowerOn ? "🔋Світло увімкнено" : "🪫Світло вимкнено";
    await bot.telegram.sendMessage(CHANNEL, message);
    console.log("status changed, notified channel");
  }

  return httpResponse(200, "ok");
}

export const handler = async (event) => {
  try {
    if (event.body) {
      await bot.handleUpdate(JSON.parse(event.body));
    }

    if (event?.queryStringParameters?.setpowerstatus) {
      return await handleSensorUpdate(event);
    }

    return httpResponse(200, "ok");
  } catch (err) {
    console.log("handler error", err);
    return httpResponse(500, "error");
  }
};
