// /app/comand/analyze_smeta.js - ИСПРАВЛЕННАЯ ВЕРСИЯ

export function analyzeAndAggregate(allDogovory) {
  const aggregatedData = {};

  console.log(`[DEBUG] Начинаю обработку ${allDogovory.length} договоров...`);

  for (const dogovor of allDogovory) {
    if (!dogovor.smeta_details || dogovor.smeta_details.length === 0) {
      console.log(`[DEBUG] Договор ${dogovor.id} не содержит smeta_details`);
      continue;
    }

    for (const smetaItem of dogovor.smeta_details) {
      console.log(
        `[DEBUG] Обрабатываю смету с rashet = ${smetaItem.rashet} (тип: ${typeof smetaItem.rashet})`,
      );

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

        console.log(`[DEBUG] Добавлено полотно: ${name}, количество: ${kol}`);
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

          console.log(
            `[DEBUG] Добавлена номенклатура: ${name}, количество: ${kol}`,
          );
        }
      }
    }
  }

  console.log(
    `[DEBUG] Обработка завершена. Найдено ${Object.keys(aggregatedData).length} уникальных позиций.`,
  );

  // КРИТИЧЕСКОЕ ИЗМЕНЕНИЕ: Возвращаем массив массивов вместо объектов
  const finalArray = Object.values(aggregatedData).map((item) => {
    const profit = item.total_revenue - item.total_cost;
    const frequency = item.dogovorInfo.size;

    let dogovorNumbersDisplay;
    if (frequency <= 2) {
      dogovorNumbersDisplay = Array.from(item.dogovorInfo.values()).join(", ");
    } else {
      dogovorNumbersDisplay = ">2";
    }

    const avgPrice =
      item.total_kol > 0 ? item.total_revenue / item.total_kol : 0;
    const profitMargin =
      item.total_revenue > 0 ? (profit / item.total_revenue) * 100 : 0;

    // Возвращаем МАССИВ значений в точном соответствии с заголовками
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

  // Сортируем по прибыли (индекс 8 в массиве)
  finalArray.sort((a, b) => b[8] - a[8] || a[0].localeCompare(b[0]));

  console.log(
    `[DEBUG] После анализа, массив для отправки в Google содержит ${finalArray.length} строк.`,
  );

  // Логируем первые несколько строк для проверки
  if (finalArray.length > 0) {
    console.log(`[DEBUG] Первая строка данных:`, finalArray[0]);
  }

  return finalArray;
}
