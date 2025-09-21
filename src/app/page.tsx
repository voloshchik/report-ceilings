// /app/page.tsx (или ваш файл Home)
"use client";

import { useState } from "react";

// Формируем URL к таблице на основе переменной окружения
const sheetId = process.env.NEXT_PUBLIC_GOOGLE_SHEET_ID;
const googleSheetUrl = sheetId
  ? `https://docs.google.com/spreadsheets/d/${sheetId}/edit`
  : "#";

export default function Home() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [successInfo, setSuccessInfo] = useState({
    message: "",
    destination: "",
  }); // Изменено

  const handleUpdateReport = async () => {
    setLoading(true);
    setError("");
    setSuccessInfo({ message: "", destination: "" });

    try {
      const response = await fetch("/api/generate-report");

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.details || "Не удалось обновить отчет");
      }

      // Сохраняем оба сообщения
      setSuccessInfo({
        message: result.message,
        destination: result.destination,
      });
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="font-sans grid grid-rows-[20px_1fr_20px] items-center justify-items-center min-h-screen p-8 pb-20 gap-16 sm:p-20">
      <main className="flex flex-col gap-[32px] row-start-2 items-center text-center">
        <h1 className="text-2xl font-bold">
          Обновление отчета в Google Таблицах
        </h1>
        <p>
          Нажмите кнопку ниже, чтобы запустить процесс обновления данных.
          Результат будет записан напрямую в Google Таблицу.
        </p>
        <button
          type="button"
          onClick={handleUpdateReport}
          disabled={loading}
          className="rounded-full border border-solid border-transparent transition-colors flex items-center justify-center bg-foreground text-background gap-2 hover:bg-[#383838] dark:hover:bg-[#ccc] font-medium text-sm sm:text-base h-12 px-5 w-full sm:w-auto disabled:bg-gray-400 disabled:cursor-not-allowed"
        >
          {loading ? "Обновление..." : "Обновить отчет в Google Таблицах"}
        </button>

        {/* Блок для вывода ошибки */}
        {error && <p className="text-red-500 mt-4">Ошибка: {error}</p>}

        {/* Блок для вывода сообщения об успехе и ссылки на таблицу */}
        {successInfo.message && (
          <div className="mt-4 p-4 bg-green-100 border border-green-400 text-green-700 rounded-lg text-left">
            <p className="font-semibold">{successInfo.message}</p>
            {successInfo.destination && (
              <p className="mt-1">{successInfo.destination}</p>
            )}
            {sheetId && (
              <a
                href={googleSheetUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-bold underline mt-2 inline-block hover:text-green-900"
              >
                Открыть Google Таблицу
              </a>
            )}
          </div>
        )}
      </main>
      <footer className="row-start-3 flex gap-[24px] flex-wrap items-center justify-center">
        <p>Smart PUSH</p>
      </footer>
    </div>
  );
}
