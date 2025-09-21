// /app/api/generate-report/route.js (ФИНАЛЬНАЯ ВЕРСИЯ - РАБОТА С FIREBASE)

import { NextResponse } from "next/server";
// --- ИЗМЕНЕНИЕ 1: Возвращаем импорт для работы с Firebase ---
import { fetchDogovoryWithSmeta } from "@/app/comand/get_single_smeta";
import { analyzeAndAggregate } from "@/app/comand/analyze_smeta";
import { GoogleSpreadsheet } from "google-spreadsheet";
import { JWT } from "google-auth-library";

// --- ИЗМЕНЕНИЕ 2: Удаляем функцию для работы с локальным файлом ---
// Функция fetchDogovoryFromFile() больше не нужна.

async function sendDataToGoogleSheet(data) {
  if (
    !process.env.GOOGLE_SHEET_ID ||
    !process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL ||
    !process.env.GOOGLE_PRIVATE_KEY
  ) {
    throw new Error("Отсутствуют учетные данные Google в файле .env.local.");
  }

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

  // Логика переименования документа
  const today = new Date();
  const formattedDate = today.toISOString().slice(0, 10);
  const newTitle = `report-cealings (${formattedDate})`;
  if (doc.title !== newTitle) {
    await doc.updateProperties({ title: newTitle });
    console.log(`[INFO] Название документа обновлено на: "${newTitle}"`);
  }

  const sheet = doc.sheetsByIndex[0];
  console.log(`[INFO] Обновляю таблицу "${newTitle}", лист "${sheet.title}"`);

  // Очищаем лист
  await sheet.clear();

  // Определяем заголовки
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

  // Собираем все строки в один массив для записи
  const rowsToWrite = [
    headers,
    ...data, // Разворачиваем массив данных, который уже является массивом массивов
  ];

  // Загружаем ячейки для записи
  const lastColumn = String.fromCharCode(65 + headers.length - 1);
  const requiredRange = `A1:${lastColumn}${rowsToWrite.length}`;
  await sheet.loadCells(requiredRange);

  // Заполняем ячейки данными и форматированием
  for (let rowIndex = 0; rowIndex < rowsToWrite.length; rowIndex++) {
    const rowData = rowsToWrite[rowIndex];
    for (let colIndex = 0; colIndex < rowData.length; colIndex++) {
      const cell = sheet.getCell(rowIndex, colIndex);
      cell.value = rowData[colIndex];
      // Делаем жирной только первую строку (заголовки)
      if (rowIndex === 0) {
        cell.textFormat = { bold: true };
      }
    }
  }

  // Сохраняем все изменения одним запросом
  await sheet.saveUpdatedCells();

  // "Замораживаем" первую строку
  await sheet.updateProperties({ gridProperties: { frozenRowCount: 1 } });

  console.log(
    `[SUCCESS] Таблица обновлена. Добавлено строк данных: ${data.length}`,
  );
  return { docTitle: newTitle, sheetTitle: sheet.title };
}

export async function GET() {
  try {
    console.log(`[INFO] === НАЧАЛО ОБРАБОТКИ ОТЧЕТА ИЗ FIREBASE ===`);

    // --- ИЗМЕНЕНИЕ 3: Вызываем функцию для получения данных из Firebase ---
    const dogovoryData = await fetchDogovoryWithSmeta();

    const analyzedData = analyzeAndAggregate(dogovoryData);
    const { docTitle, sheetTitle } = await sendDataToGoogleSheet(analyzedData);

    const message =
      analyzedData.length > 0
        ? `Отчет успешно обновлен из Firebase! Добавлено ${analyzedData.length} позиций.`
        : "Отчет обновлен, но в базе данных не найдено договоров для включения в смету.";

    console.log(`[INFO] === КОНЕЦ ОБРАБОТКИ ОТЧЕТА ===`);

    return new NextResponse(
      JSON.stringify({
        success: true,
        message: message,
        destination: `Данные записаны в таблицу "${docTitle}", на лист "${sheetTitle}".`,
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
