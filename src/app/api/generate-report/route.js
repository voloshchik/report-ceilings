// /app/api/generate-report/route.js (ВАШ РАБОЧИЙ КОД + ПЕРЕИМЕНОВАНИЕ)

import { NextResponse } from "next/server";
import { analyzeAndAggregate } from "@/app/comand/analyze_smeta";
import { GoogleSpreadsheet } from "google-spreadsheet";
import { JWT } from "google-auth-library";
import fs from "fs/promises";
import path from "path";

async function fetchDogovoryFromFile() {
  const filePath = path.join(process.cwd(), "data", "final_dogovory_data.json");
  try {
    const fileContent = await fs.readFile(filePath, "utf-8");
    const data = JSON.parse(fileContent);
    console.log(`[DEBUG] Успешно прочитано ${data.length} договоров из файла.`);
    return data;
  } catch (error) {
    console.error("[ERROR] ОШИБКА ЧТЕНИЯ ФАЙЛА:", error.message);
    throw new Error("Не удалось прочитать или распарсить локальный JSON файл.");
  }
}

async function sendDataToGoogleSheet(data) {
  if (
    !process.env.GOOGLE_SHEET_ID ||
    !process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL ||
    !process.env.GOOGLE_PRIVATE_KEY
  ) {
    throw new Error("Отсутствуют учетные данные Google в файле .env.local.");
  }

  console.log(
    `[DEBUG] Подключаюсь к Google Sheets с ID: ${process.env.GOOGLE_SHEET_ID}`,
  );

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

  // --- НАЧАЛО ИЗМЕНЕНИЙ ---
  // Добавляем только логику переименования
  const today = new Date();
  const formattedDate = today.toISOString().slice(0, 10);
  const newTitle = `report-cealings (${formattedDate})`;
  if (doc.title !== newTitle) {
    await doc.updateProperties({ title: newTitle });
    console.log(`[INFO] Название документа обновлено на: "${newTitle}"`);
  }
  // --- КОНЕЦ ИЗМЕНЕНИЙ ---

  const sheet = doc.sheetsByIndex[0];
  const sheetTitle = sheet.title;
  console.log(
    `[VERIFY] Произвожу запись в Google Таблицу: "${newTitle}", на лист "${sheetTitle}"`, // Используем newTitle
  );
  console.log(`[DEBUG] Данных для записи: ${data.length} строк`);

  // Очищаем лист
  await sheet.clear();
  console.log(`[DEBUG] Лист очищен`);

  // Устанавливаем заголовки (Ваш рабочий метод)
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
  console.log(`[DEBUG] Заголовки установлены: ${headers.length} колонок`);

  // Вся остальная часть вашей рабочей функции остается без изменений
  if (data && data.length > 0) {
    console.log(`[DEBUG] Добавляю ${data.length} строк данных...`);
    console.log(`[DEBUG] Структура первой строки:`, data[0]);
    console.log(
      `[DEBUG] Тип первой строки:`,
      Array.isArray(data[0]) ? "Array" : typeof data[0],
    );

    try {
      const result = await sheet.addRows(data);
      console.log(
        `[SUCCESS] Data sent to Google Sheet. Rows added: ${data.length}`,
      );
      console.log(`[DEBUG] Google API response:`, result);
      await sheet.loadCells();
      const rowCount = sheet.rowCount;
      const actualDataRows = rowCount - 1;
      console.log(
        `[VERIFY] Фактическое количество строк в таблице: ${rowCount} (данных: ${actualDataRows})`,
      );
      if (actualDataRows !== data.length) {
        console.warn(
          `[WARNING] Несоответствие! Ожидалось: ${data.length}, записано: ${actualDataRows}`,
        );
      }
    } catch (addRowsError) {
      console.error(`[ERROR] Ошибка при добавлении строк:`, addRowsError);
      console.log(`[DEBUG] Пробую добавлять строки по одной...`);
      let successCount = 0;
      for (let i = 0; i < data.length; i++) {
        try {
          await sheet.addRow(data[i]);
          successCount++;
          console.log(`[DEBUG] Строка ${i + 1} добавлена успешно`);
        } catch (rowError) {
          console.error(
            `[ERROR] Ошибка при добавлении строки ${i + 1}:`,
            rowError,
          );
          console.log(`[DEBUG] Проблемная строка:`, data[i]);
        }
      }
      console.log(
        `[RESULT] Успешно добавлено ${successCount} из ${data.length} строк`,
      );
    }
  } else {
    console.log(`[DEBUG] Нет данных для добавления`);
  }

  try {
    await sheet.loadCells("A1:K10");
    console.log(
      `[FINAL_CHECK] Содержимое ячейки A2 (первая строка данных): "${sheet.getCell(1, 0).value}"`,
    );
    console.log(
      `[FINAL_CHECK] Содержимое ячейки B2: "${sheet.getCell(1, 1).value}"`,
    );
  } catch (checkError) {
    console.error(
      `[ERROR] Не удалось проверить финальное содержимое:`,
      checkError,
    );
  }

  return { docTitle: newTitle, sheetTitle }; // Возвращаем новое название
}

export async function GET() {
  // Эта функция остается полностью без изменений
  try {
    console.log(`[DEBUG] === НАЧАЛО ОБРАБОТКИ ОТЧЕТА ===`);
    const dogovoryFromFile = await fetchDogovoryFromFile();
    const dogovoryData = analyzeAndAggregate(dogovoryFromFile);
    const { docTitle, sheetTitle } = await sendDataToGoogleSheet(dogovoryData);
    const message =
      dogovoryData.length > 0
        ? `Отчет успешно обновлен! Добавлено ${dogovoryData.length} позиций.`
        : "Отчет обновлен, но в исходных данных не найдено позиций для включения в смету.";
    console.log(`[DEBUG] === КОНЕЦ ОБРАБОТКИ ОТЧЕТА ===`);
    return new NextResponse(
      JSON.stringify({
        success: true,
        message: message,
        destination: `Данные записаны в таблицу "${docTitle}", на лист "${sheetTitle}".`,
        debug: {
          spreadsheetId: process.env.GOOGLE_SHEET_ID,
          rowsProcessed: dogovoryData.length,
        },
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  } catch (error) {
    console.error("[ERROR] API Error:", error);
    return new NextResponse(
      JSON.stringify({
        error: "Failed to generate or send report",
        details: error.message,
      }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }
}
