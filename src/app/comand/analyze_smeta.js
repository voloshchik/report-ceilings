// generate_summary_report_v5_FINAL.js

import fs from "fs";

// --- НАСТРОЙКА ---
const outputFileCsv = "../reports/svodnaya_smeta_report_FINAL.csv"; // Имя итогового файла

export function analyzeAndAggregate(allDogovory) {
  const aggregatedData = {};

  console.log(`Начинаю обработку ${allDogovory.length} договоров...`);

  for (const dogovor of allDogovory) {
    if (!dogovor.smeta_details || dogovor.smeta_details.length === 0) continue;

    for (const smetaItem of dogovor.smeta_details) {
      // Пропускаем обработку помещения, если оно не включено в расчет
      if (!smetaItem.rashet) {
        continue;
      }

      // 1. Обрабатываем "ПОЛОТНА"
      if (smetaItem.todoPolotno && smetaItem.s > 0) {
        const polotno = smetaItem.todoPolotno;
        const name = polotno.name.trim();
        const ed = polotno.ed || "м²";
        const uniqueKey = `${name}|${ed}`;

        if (!aggregatedData[uniqueKey]) {
          aggregatedData[uniqueKey] = {
            name,
            ed,
            type: "Полотно",
            total_kol: 0,
            total_revenue: 0,
            total_cost: 0,
            dogovorIds: new Set(), // Используем Set для подсчета уникальных договоров
          };
        }
        const kol = parseFloat(smetaItem.s || 0);
        aggregatedData[uniqueKey].total_kol += kol;
        aggregatedData[uniqueKey].total_revenue +=
          kol * parseFloat(polotno.cena?.[0] || 0);
        aggregatedData[uniqueKey].total_cost +=
          kol * parseFloat(polotno.seb?.[0] || 0);
        aggregatedData[uniqueKey].dogovorIds.add(dogovor.id);
      }

      // 2. Обрабатываем "ДОПОЛНИТЕЛЬНЫЕ РАБОТЫ"
      if (smetaItem.nomenklaturas && smetaItem.nomenklaturas.length > 0) {
        for (const item of smetaItem.nomenklaturas) {
          const name = item.name.trim().replace(/\n/g, "");
          if (!name || !item.col) continue;

          const ed = item.ed || "шт.";
          const uniqueKey = `${name}|${ed}`;

          if (!aggregatedData[uniqueKey]) {
            aggregatedData[uniqueKey] = {
              name,
              ed,
              type: item.vid || "Доп. работа",
              total_kol: 0,
              total_revenue: 0,
              total_cost: 0,
              dogovorIds: new Set(),
            };
          }
          const kol = parseFloat(item.col || 0);
          aggregatedData[uniqueKey].total_kol += kol;
          aggregatedData[uniqueKey].total_revenue +=
            kol * parseFloat(item.cena || 0);
          aggregatedData[uniqueKey].total_cost +=
            kol * parseFloat(item.seb || 0);
          aggregatedData[uniqueKey].dogovorIds.add(dogovor.id);
        }
      }
    }
  }

  console.log(
    `Обработка завершена. Найдено ${Object.keys(aggregatedData).length} уникальных позиций.`,
  );

  const finalArray = Object.values(aggregatedData).map((item) => {
    const profit = item.total_revenue - item.total_cost;
    return {
      ...item,
      frequency: item.dogovorIds.size,
      profit: profit,
      avg_price: item.total_kol > 0 ? item.total_revenue / item.total_kol : 0,
      profit_margin:
        item.total_revenue > 0 ? (profit / item.total_revenue) * 100 : 0,
    };
  });

  finalArray.sort(
    (a, b) => b.profit - a.profit || a.name.localeCompare(b.name),
  );

  let csvContent =
    [
      "Наименование",
      "Ед. изм.",
      "Тип",
      "Общее количество",
      "Частота (в скольких договорах)",
      "Общая Выручка",
      "Общая Себестоимость",
      "Общая Прибыль",
      "Средняя Цена",
      "Рентабельность (%)",
    ].join(";") + "\n";

  finalArray.forEach((item) => {
    const row = [
      `"${item.name}"`,
      `"${item.ed}"`,
      `"${item.type}"`,
      item.total_kol.toFixed(2).replace(".", ","),
      item.frequency,
      item.total_revenue.toFixed(2).replace(".", ","),
      item.total_cost.toFixed(2).replace(".", ","),
      item.profit.toFixed(2).replace(".", ","),
      item.avg_price.toFixed(2).replace(".", ","),
      item.profit_margin.toFixed(2).replace(".", ","),
    ].join(";");
    csvContent += row + "\n";
  });

  // fs.writeFileSync(outputFileCsv, "\uFEFF" + csvContent, "utf-8");
  // console.log(
  // 	`🎉 Готово! Финальный сводный отчет сохранен в файл: ${outputFileCsv}`,
  // );
  return csvContent;
}
