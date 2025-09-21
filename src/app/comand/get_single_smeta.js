// /app/comand/get_single_smeta.js

import { initializeApp, getApps } from "firebase/app";
import { getFirestore, collection, getDocs } from "firebase/firestore";
import { getAuth, signInWithEmailAndPassword } from "firebase/auth";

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

/**
 * Инициализирует Firebase App, предотвращая повторную инициализацию.
 */
function initializeFirebaseApp() {
  if (getApps().length === 0) {
    return initializeApp(firebaseConfig);
  } else {
    return getApps()[0];
  }
}

/**
 * Подключается к Firebase, загружает все договоры и связанные с ними детализированные сметы.
 */
export async function fetchDogovoryWithSmeta() {
  try {
    const app = initializeFirebaseApp();
    const auth = getAuth(app);
    const db = getFirestore(app);

    // Входим в систему, только если еще не вошли
    if (!auth.currentUser) {
      await signInWithEmailAndPassword(auth, email, password);
    }

    const dogovorRef = collection(
      db,
      "company",
      companyId,
      dogovorCollectionName,
    );
    const dogovorSnapshot = await getDocs(dogovorRef);

    const allDogovoryWithSmeta = [];

    for (const dogovorDoc of dogovorSnapshot.docs) {
      const dogovorData = { id: dogovorDoc.id, ...dogovorDoc.data() };
      const dogovorId = dogovorDoc.id;

      if (dogovorData.tip !== "dogovor") continue;

      const smetaRef = collection(
        db,
        "company",
        companyId,
        "ceilings",
        dogovorId,
        "ceiling",
      );
      const smetaSnapshot = await getDocs(smetaRef);

      const smetaItems = [];
      smetaSnapshot.forEach((doc) => {
        smetaItems.push({ id: doc.id, ...doc.data() });
      });

      if (smetaItems.length === 0) {
        continue;
      }

      allDogovoryWithSmeta.push({
        ...dogovorData,
        smeta_details: smetaItems,
      });
    }

    console.log(
      `[INFO] Успешно загружено ${allDogovoryWithSmeta.length} договоров со сметами из Firebase.`,
    );

    return allDogovoryWithSmeta;
  } catch (error) {
    console.error("❌ Ошибка при получении данных из Firebase:", error.message);
    throw error;
  }
}
