// /app/comand/get_single_smeta.js

import { initializeApp, getApps } from "firebase/app";
import { getFirestore, collection, getDocs } from "firebase/firestore";
import { getAuth, signInWithEmailAndPassword } from "firebase/auth";

// --- НАСТРОЙКА ---
// Данные берутся из вашего .env.local файла
const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
};

const email = process.env.FIREBASE_CLIENT_EMAIL;
const password = process.env.FIREBASE_CLIENT_PASSWORD;
const companyId = process.env.COMPANY_ID;

const dogovorCollectionName = "dogovor";

/**
 * Инициализирует Firebase App, предотвращая повторную инициализацию.
 * @returns {FirebaseApp} Инициализированное приложение Firebase.
 */
function initializeFirebaseApp() {
  if (getApps().length === 0) {
    console.log("Инициализация нового Firebase приложения...");
    return initializeApp(firebaseConfig);
  } else {
    console.log("Использую существующее Firebase приложение.");
    return getApps()[0];
  }
}

// --- ОСНОВНАЯ ЛОГИКА ---

/**
 * Подключается к Firebase, загружает все договоры и связанные с ними детализированные сметы.
 * @returns {Promise<Array<Object>>} Массив объектов договоров, дополненных полем smeta_details.
 */
export async function fetchDogovoryWithSmeta() {
  try {
    const app = initializeFirebaseApp();
    const auth = getAuth(app);
    const db = getFirestore(app);

    // Проверяем, есть ли уже активный пользователь, чтобы избежать повторного входа
    if (!auth.currentUser) {
      console.log("Попытка входа в систему...");
      await signInWithEmailAndPassword(auth, email, password);
      console.log("✅ Успешный вход.");
    } else {
      console.log("✅ Уже в системе. Пропускаю вход.");
    }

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

      // Ищем детализацию сметы в подколлекции `company/{id}/ceilings/{id}/ceiling`
      console.log(`🔍 Поиск сметы в 'ceilings/${dogovorId}/ceiling'...`);

      const smetaRef = collection(
        db,
        "company",
        companyId,
        "ceilings", // Коллекция с объектами
        dogovorId, // ID объекта, который совпадает с ID договора
        "ceiling", // Подколлекция с детализацией (потолками)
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
        `- ✅ УСПЕШНО: Найдено ${smetaItems.length} позиций в смете (потолков).`,
      );

      const fullDogovor = {
        ...dogovorData,
        smeta_details: smetaItems,
      };
      allDogovoryWithSmeta.push(fullDogovor);
      foundCount++;
    }

    console.log(
      `\n🎉 Готово! Обработано ${dogovorSnapshot.size} договоров. Найдено ${foundCount} договоров со сметами. Не найдено/пусто для ${notFoundCount}.`,
    );

    return allDogovoryWithSmeta;
  } catch (error) {
    console.error(
      "❌ Произошла критическая ошибка при получении данных из Firebase:",
      error.message,
    );
    if (error.code) {
      console.error("Код ошибки Firebase:", error.code);
    }
    // Пробрасываем ошибку дальше, чтобы API-роут мог ее поймать и отправить клиенту
    throw error;
  }
}
