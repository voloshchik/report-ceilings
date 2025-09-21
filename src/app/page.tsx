"use client";

import { useState } from "react";

export default function Home() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleGenerateReport = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/report");
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.details || "Не удалось сгенерировать отчет");
      }
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "svodnaya_smeta_report_FINAL.csv";
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="font-sans grid grid-rows-[20px_1fr_20px] items-center justify-items-center min-h-screen p-8 pb-20 gap-16 sm:p-20">
      <main className="flex flex-col gap-[32px] row-start-2 items-center">
        <h1 className="text-2xl font-bold">Генератор отчетов по сметам</h1>
        <p className="text-center">
          Нажмите кнопку ниже, чтобы загрузить данные из базы, проанализировать
          их и скачать итоговый CSV отчет.
        </p>
        <button
          type="button"
          onClick={handleGenerateReport}
          disabled={loading}
          className="rounded-full border border-solid border-transparent transition-colors flex items-center justify-center bg-foreground text-background gap-2 hover:bg-[#383838] dark:hover:bg-[#ccc] font-medium text-sm sm:text-base h-12 px-5 w-full sm:w-auto disabled:bg-gray-400 disabled:cursor-not-allowed"
        >
          {loading ? "Генерация..." : "Сгенерировать и скачать отчет"}
        </button>
        {error && <p className="text-red-500 mt-4">Ошибка: {error}</p>}
      </main>
      <footer className="row-start-3 flex gap-[24px] flex-wrap items-center justify-center">
        <p>Smart PUSH</p>
      </footer>
    </div>
  );
}
