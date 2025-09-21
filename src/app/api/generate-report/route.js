// /app/api/generate-report/route.js
import { NextResponse } from "next/server";
import { fetchDogovoryWithSmeta } from "@/app/comand/get_single_smeta";
import { analyzeAndAggregate } from "@/app/comand/analyze_smeta";
import { GoogleSpreadsheet } from "google-spreadsheet";
import { JWT } from "google-auth-library";

// --- КЭШ ---
// Этот кэш хранится в памяти. Он сбросится при перезапуске сервера
// или если запрос попадет на другую "копию" API в Vercel.
// Отлично защищает от повторных нажатий в течение короткого времени.
let cachedData = null;
let cacheTimestamp = 0;
const CACHE_DURATION_MS = 5 * 60 * 1000; // 5 минут

async function sendDataToGoogleSheet(data) {
  // Проверяем наличие ключевых переменных окружения
  if (
    !process.env.GOOGLE_SHEET_ID ||
    !process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL ||
    !process.env.GOOGLE_PRIVATE_KEY
  ) {
    throw new Error("Missing critical Google credentials in .env.local file.");
  }

  // Правильный способ аутентификации для google-spreadsheet v4
  const serviceAccountAuth = new JWT({
    email: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
    key: process.env.GOOGLE_PRIVATE_KEY.replace(/\\n/g, "\n"),
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });

  const doc = new GoogleSpreadsheet(
    process.env.GOOGLE_SHEET_ID,
    serviceAccountAuth,
  );

  await doc.loadInfo();
  const sheet = doc.sheetsByIndex[0];

  // Более безопасный порядок: сначала готовим данные, потом очищаем и пишем.
  const headers = [
    "Наименование",
    "Ед. изм.",
    "Тип",
    "Общее количество",
    "Частота (в скольких договорах)",
    "Номера договоров",
    "Общая Выручка",
    "Общая Себестоимость",
    "Общая Прибыль",
    "Средняя Цена",
    "Рентабельность (%)",
  ];

  await sheet.clear();
  await sheet.setHeaderRow(headers);
  await sheet.addRows(data);

  console.log("Data successfully sent to Google Sheet.");
}

export async function GET() {
  try {
    const now = Date.now();
    let dogovoryData;

    // Проверяем кэш
    if (cachedData && now - cacheTimestamp < CACHE_DURATION_MS) {
      console.log("API: Возвращаю данные из кэша.");
      dogovoryData = cachedData;
    } else {
      console.log(
        "API: Кэш пуст или устарел. Запрашиваю свежие данные из Firebase...",
      );
      dogovoryData = await fetchDogovoryWithSmeta();
      // Обновляем кэш
      cachedData = dogovoryData;
      cacheTimestamp = now;
      console.log("API: Кэш успешно обновлен.");
    }

    const analyzedData = analyzeAndAggregate(dogovoryData);

    await sendDataToGoogleSheet(analyzedData);

    return new NextResponse(
      JSON.stringify({
        success: true,
        message: "Отчет успешно обновлен в Google Таблицах.",
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  } catch (error) {
    console.error("API Error:", error);
    return new NextResponse(
      JSON.stringify({
        error: "Failed to generate or send report",
        details: error.message,
      }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }
}
