// /app/comand/analyze_smeta.js (Production-Ready)

/**
 * Анализирует и агрегирует данные из договоров и их смет.
 * Функция фильтрует сметы по флагу 'rashet', группирует одинаковые
 * номенклатурные позиции, рассчитывает финансовые показатели и
 * возвращает отсортированный массив данных, готовый для записи в Google Sheets.
 *
 * @param {Array<Object>} allDogovory - Массив объектов договоров, полученных из Firebase.
 * @returns {Array<Array<string|number>>} - Массив массивов, где каждый внутренний массив представляет строку отчета.
 */
export function analyzeAndAggregate(allDogovory) {
  // Защитная проверка на случай, если на вход не пришел массив
  if (!allDogovory || !Array.isArray(allDogovory)) {
    return [];
  }

  const aggregatedData = {};

  for (const dogovor of allDogovory) {
    if (!dogovor.smeta_details || dogovor.smeta_details.length === 0) {
      continue;
    }

    for (const smetaItem of dogovor.smeta_details) {
      // Ключевой фильтр: обрабатываем только включенные в расчет сметы
      if (!smetaItem.rashet) {
        continue;
      }

      // 1. Обрабатываем "ПОЛОТНА"
      if (smetaItem.todoPolotno && parseFloat(smetaItem.s || 0) > 0) {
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
            dogovorInfo: new Map(),
          };
        }
        const kol = parseFloat(smetaItem.s || 0);
        aggregatedData[uniqueKey].total_kol += kol;
        aggregatedData[uniqueKey].total_revenue +=
          kol * parseFloat(polotno.cena?.[0] || 0);
        aggregatedData[uniqueKey].total_cost +=
          kol * parseFloat(polotno.seb?.[0] || 0);
        aggregatedData[uniqueKey].dogovorInfo.set(
          dogovor.id,
          dogovor.dogNew || `ID:${dogovor.id}`,
        );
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
              dogovorInfo: new Map(),
            };
          }
          const kol = parseFloat(item.col || 0);
          aggregatedData[uniqueKey].total_kol += kol;
          aggregatedData[uniqueKey].total_revenue +=
            kol * parseFloat(item.cena || 0);
          aggregatedData[uniqueKey].total_cost +=
            kol * parseFloat(item.seb || 0);
          aggregatedData[uniqueKey].dogovorInfo.set(
            dogovor.id,
            dogovor.dogNew || `ID:${dogovor.id}`,
          );
        }
      }
    }
  }

  // Преобразуем агрегированные данные в массив массивов для записи в таблицу
  const finalArray = Object.values(aggregatedData).map((item) => {
    const profit = item.total_revenue - item.total_cost;
    const frequency = item.dogovorInfo.size;
    const dogovorNumbersDisplay =
      frequency <= 2 ? Array.from(item.dogovorInfo.values()).join(", ") : ">2";
    const avgPrice =
      item.total_kol > 0 ? item.total_revenue / item.total_kol : 0;
    const profitMargin =
      item.total_revenue > 0 ? (profit / item.total_revenue) * 100 : 0;

    // Возвращаем массив значений в строгом соответствии с порядком заголовков в route.js
    return [
      item.name, // "Наименование"
      item.ed, // "Ед. изм."
      item.type, // "Тип"
      Number(item.total_kol.toFixed(3)), // "Общее количество"
      frequency, // "Частота (в скольких договорах)"
      dogovorNumbersDisplay, // "Номера договоров"
      Number(item.total_revenue.toFixed(2)), // "Общая Выручка"
      Number(item.total_cost.toFixed(2)), // "Общая Себестоимость"
      Number(profit.toFixed(2)), // "Общая Прибыль"
      Number(avgPrice.toFixed(2)), // "Средняя Цена"
      Number(profitMargin.toFixed(2)), // "Рентабельность (%)"
    ];
  });

  // Сортируем итоговый массив по столбцу "Общая Прибыль" (индекс 8)
  finalArray.sort(
    (a, b) => b[8] - a[8] || String(a[0]).localeCompare(String(b[0])),
  );

  return finalArray;
}
