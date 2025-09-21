// /app/api/generate-report/route.js
import { NextResponse } from "next/server";
import { fetchDogovoryWithSmeta } from "@/app/comand/get_single_smeta";
import { analyzeAndAggregate } from "@/app/comand/analyze_smeta";
import { GoogleSpreadsheet } from "google-spreadsheet";

// Эта функция НЕ ДОЛЖНА содержать React хуков
async function sendDataToGoogleSheet(data) {
  // ... (весь код функции sendDataToGoogleSheet)
  if (
    !process.env.GOOGLE_SHEET_ID ||
    !process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL ||
    !process.env.GOOGLE_PRIVATE_KEY
  ) {
    throw new Error("Missing Google credentials in .env.local file.");
  }
  const doc = new GoogleSpreadsheet(process.env.GOOGLE_SHEET_ID);
  await doc.useServiceAccountAuth({
    client_email: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
    private_key: process.env.GOOGLE_PRIVATE_KEY.replace(/\\n/g, "\n"),
  });
  await doc.loadInfo();
  const sheet = doc.sheetsByIndex[0];
  await sheet.clear();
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
  await sheet.setHeaderRow(headers);
  await sheet.addRows(data);
  console.log("Data successfully sent to Google Sheet.");
}

// Эта функция тоже НЕ ДОЛЖНА содержать React хуков
export async function GET() {
  try {
    const dogovoryData = await fetchDogovoryWithSmeta();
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
