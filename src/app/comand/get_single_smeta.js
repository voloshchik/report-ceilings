// get_dogovory_with_real_smeta_v3_FINAL_ATTEMPT.js

import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs } from "firebase/firestore";
import { getAuth, signInWithEmailAndPassword } from "firebase/auth";
import fs from "fs";

// --- НАСТРОЙКА ---
const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
};

const email = process.env.FIREBASE_CLIENT_EMAIL;
const password = process.env.FIREBASE_CLIENT_PASSWORD;

const companyId = process.env.COMPANY_ID;
const dogovorCollectionName = "dogovor";

// --- ОСНОВНАЯ ЛОГИКА ---

export async function fetchDogovoryWithSmeta() {
  try {
    const app = initializeApp(firebaseConfig);
    const auth = getAuth(app);
    const db = getFirestore(app);

    console.log("Попытка входа в систему...");
    await signInWithEmailAndPassword(auth, email, password);
    console.log("✅ Успешный вход.");

    console.log(
      `\nШаг 1: Загрузка всех договоров из "${dogovorCollectionName}"...`,
    );
    const dogovorRef = collection(
      db,
      "company",
      companyId,
      dogovorCollectionName,
    );
    const dogovorSnapshot = await getDocs(dogovorRef);

    const allDogovoryWithSmeta = [];
    let foundCount = 0;
    let notFoundCount = 0;

    for (const dogovorDoc of dogovorSnapshot.docs) {
      const dogovorData = { id: dogovorDoc.id, ...dogovorDoc.data() };
      const dogovorId = dogovorDoc.id;

      if (dogovorData.tip !== "dogovor") continue;

      console.log(
        `\n--- Обработка договора "${dogovorData.dogNew || "б/н"}" (ID: ${dogovorId}) ---`,
      );

      // --- НОВАЯ ЛОГИКА: ИЩЕМ СМЕТУ В \`company/ceilings/{id}/ceiling\` ---
      console.log(`🔍 Поиск сметы в 'ceilings/${dogovorId}/ceiling'...`);

      const smetaRef = collection(
        db,
        "company",
        companyId,
        "ceilings", // <-- Имя коллекции с объектами
        dogovorId, // <-- ID объекта, совпадающий с ID договора
        "ceiling", // <-- Имя подколлекции с потолками/сметой
      );
      const smetaSnapshot = await getDocs(smetaRef);

      const smetaItems = [];
      smetaSnapshot.forEach((doc) => {
        smetaItems.push({ id: doc.id, ...doc.data() });
      });

      if (smetaItems.length === 0) {
        console.log(`- ❌ Смета в этом расположении не найдена или пуста.`);
        notFoundCount++;
        continue;
      }

      console.log(
        `- ✅✅ УСПЕШНО: Найдено ${smetaItems.length} позиций в смете (потолков).`,
      );
      const fullDogovor = {
        ...dogovorData,
        smeta_details: smetaItems,
      };
      allDogovoryWithSmeta.push(fullDogovor);
      foundCount++;
    }

    console.log(
      `\n🎉 Готово! Обработано ${dogovorSnapshot.size} договоров. Найдено ${foundCount} договоров с реальными сметами. Не найдено/пусто для ${notFoundCount}.`,
    );

    // Возвращаем данные вместо записи в файл
    return allDogovoryWithSmeta;
  } catch (error) {
    console.error("❌ Произошла критическая ошибка:", error.message);
    if (error.code) console.error("Код ошибки Firebase:", error.code);
    throw error; // Пробрасываем ошибку для обработки в API
  }
}
