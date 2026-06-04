import fs from "fs";
import * as R from "ramda";
import { BatchWriteCommand } from "@aws-sdk/lib-dynamodb";
// Create the DynamoDB service client module using ES6 syntax.
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
// Create an Amazon DynamoDB service client object.

import { DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";

const marshallOptions = {
  // Whether to automatically convert empty strings, blobs, and sets to `null`.
  convertEmptyValues: false, // false, by default.
  // Whether to remove undefined values while marshalling.
  removeUndefinedValues: true, // false, by default.
  // Whether to convert typeof object to map attribute.
  convertClassInstanceToMap: false, // false, by default.
};

const unmarshallOptions = {
  // Whether to return numbers as a string instead of converting them to native JavaScript numbers.
  wrapNumbers: false, // false, by default.
};

export const ddbClient = new DynamoDBClient({ region: 'eu-central-1' });

// Create the DynamoDB document client.
const ddbDocClient = DynamoDBDocumentClient.from(ddbClient, {
  marshallOptions,
  unmarshallOptions,
});


export const writeData = async () => {
  // Before you run this example, download 'movies.json' from https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/GettingStarted.Js.02.html,
  // and put it in the same folder as the example.
  // Get the movie data parse to convert into a JSON object.
//   const allMovies = JSON.parse(fs.readFileSync("moviedata.json", "utf8"));
const followers =
    [{ chatId: 1051034655, firstName: "Irina" },
    { chatId: 1054908924, firstName: "Елена Бороган" },
    { chatId: 1058329472, firstName: "Aleksandra" },
    { chatId: 1064217816, firstName: "Наталия" },
    { chatId: 1103846584, firstName: "Yurii" },
    { chatId: 1267216557, firstName: "Галина" },
    { chatId: 1298726826, firstName: "кика" },
    { chatId: 1379571288, firstName: "Анжела" },
    { chatId: 144303796, firstName: "Катерина" },
    { chatId: 1559239333, firstName: "Ксения Катеренчук" },
    { chatId: 1683998406, firstName: "Olga" },
    { chatId: 1809796523, firstName: "Ольга" },
    { chatId: 183340440, firstName: "Shch" },
    { chatId: 2008879564, firstName: "L1971O17" },
    { chatId: 222350651, firstName: "Kateryna" },
    { chatId: 234440505, firstName: "L" },
    { chatId: 289638119, firstName: "Врвколіупль" },
    { chatId: 349731064, firstName: "Platon" },
    { chatId: 361011476, firstName: "лего лизавали" },
    { chatId: 363747201, firstName: "Аллуся" },
    { chatId: 375815683, firstName: "Sergey" },
    { chatId: 389302730, firstName: "Alla" },
    { chatId: 391913917, firstName: "Tatiana" },
    { chatId: 395128614, firstName: "𝔄𝔩𝔢𝔵𝔞𝔫𝔡𝔢𝔯" },
    { chatId: 430583073, firstName: "Екатерина" },
    { chatId: 435523779, firstName: "Konstantin" },
    { chatId: 436313786, firstName: "Любовь" },
    { chatId: 436854551, firstName: "Евгения" },
    { chatId: 438143801, firstName: "Наталья" },
    { chatId: 446137737, firstName: "Ирина" },
    { chatId: 447595825, firstName: "_Julia_" },
    { chatId: 453404442, firstName: "Tanya" },
    { chatId: 457460859, firstName: "Игорь 🍉" },
    { chatId: 462683249, firstName: "G03" },
    { chatId: 466955721, firstName: "Каролина" },
    { chatId: 471334640, firstName: "Julia" },
    { chatId: 473580371, firstName: "Наталья" },
    { chatId: 5007565054, firstName: "Марина" },
    { chatId: 504810483, firstName: "Nastasya Vitalevna" },
    { chatId: 5110659013, firstName: "Тима" },
    { chatId: 5222007823, firstName: "Наталья" },
    { chatId: 5237572887, firstName: "Алена" },
    { chatId: 5266740509, firstName: "drshnk" },
    { chatId: 532590338, firstName: "Настя" },
    { chatId: 5330104876, firstName: "Виктория" },
    { chatId: 542454814, firstName: "Марина" },
    { chatId: 542757425, firstName: "Алёна🐾" },
    { chatId: 547580357, firstName: "Marchenko" },
    { chatId: 5500237840, firstName: "Ara" },
    { chatId: 551881535, firstName: "Dmytro" },
    { chatId: 569751471, firstName: "Nikolas" },
    { chatId: 598954006, firstName: "Ruslan" },
    { chatId: 613787082, firstName: "90939" },
    { chatId: 642236470, firstName: "V.D." },
    { chatId: 689093867, firstName: "Tatiana" },
    { chatId: 790315523, firstName: "Виктор" },
    { chatId: 794997908, firstName: "OLENA" },
    { chatId: 815077812, firstName: "Anna" },
    { chatId: 829431897, firstName: "Сергій" },
    { chatId: 894949923, firstName: "Лариса" },
    { chatId: 959594601, firstName: "Sun" },
    { chatId: 986428344, firstName: "Anna" }]
  // Split the table into segments of 25.
  const dataSegments = R.splitEvery(25, followers);
  const TABLE_NAME = "followers"
  try {
    // Loop batch write operation 10 times to upload 250 items.
    for (let i = 0; i < 10; i++) {
      const segment = dataSegments[i];
      for (let j = 0; j < 25; j++) {
        const params = {
          RequestItems: {
            [TABLE_NAME]: [
              {
                // Destination Amazon DynamoDB table name.
                PutRequest: {
                  Item: {
                    chatId: segment[j].chatId,
                    firstName: segment[j].firstName,
                    lastName: '',
                  },
                },
              },
            ],
          },
        };
        ddbDocClient.send(new BatchWriteCommand(params));
      }
      console.log("Success, table updated.");
    }
  } catch (error) {
    console.log("Error", error);
  }
};
writeData();