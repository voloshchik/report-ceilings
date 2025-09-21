// /app/comand/analyze_smeta.js

export function analyzeAndAggregate(allDogovory) {
  const aggregatedData = {};

  console.log(`Начинаю обработку ${allDogovory.length} договоров...`);

  for (const dogovor of allDogovory) {
    if (!dogovor.smeta_details || dogovor.smeta_details.length === 0) continue;

    for (const smetaItem of dogovor.smeta_details) {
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

  console.log(
    `Обработка завершена. Найдено ${Object.keys(aggregatedData).length} уникальных позиций.`,
  );

  const finalArray = Object.values(aggregatedData).map((item) => {
    const profit = item.total_revenue - item.total_cost;
    const frequency = item.dogovorInfo.size;

    let dogovorNumbersDisplay;
    if (frequency <= 2) {
      dogovorNumbersDisplay = Array.from(item.dogovorInfo.values()).join(", ");
    } else {
      dogovorNumbersDisplay = ">2";
    }

    return {
      name: item.name,
      ed: item.ed,
      type: item.type,
      total_kol: item.total_kol,
      frequency: frequency,
      dogovorNumbersDisplay: dogovorNumbersDisplay,
      total_revenue: item.total_revenue,
      total_cost: item.total_cost,
      profit: profit,
      avg_price: item.total_kol > 0 ? item.total_revenue / item.total_kol : 0,
      profit_margin:
        item.total_revenue > 0 ? (profit / item.total_revenue) * 100 : 0,
    };
  });

  finalArray.sort(
    (a, b) => b.profit - a.profit || a.name.localeCompare(b.name),
  );

  // Возвращаем готовый массив объектов
  return finalArray;
}
