// lib/seed.ts
const { initializeApp } = require("firebase/app");
const { getFirestore, doc, setDoc } = require("firebase/firestore");

// ก๊อปปี้ config มาวางตรงๆ เพื่อให้สคริปต์รันแยกอิสระได้
const firebaseConfig = {
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
    databaseURL: process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL,
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

const executives = [
    {
        id: "exec-001",
        name: "นายสุนทร เบ้าเงิน",
        role: "ผู้ช่วยผู้อำนวยการกอง",
        heartCount: 0,
    },
    {
        id: "exec-002",
        name: "นายยงยุทธ วีระบรรจบ",
        role: "ผู้ช่วยผู้อำนวยการกอง",
        heartCount: 0,
    },
    {
        id: "exec-003",
        name: "นายเศกสิทธิ์ ทองทา",
        role: "ผู้อำนวยการกอง",
        heartCount: 0,
    },
];

async function runSeed() {
    console.log("🚀 กำลังเริ่มบันทึกข้อมูลผู้บริหาร (TS-CLI)...");

    try {
        for (const exec of executives) {
            const docRef = doc(db, "executives", exec.id);
            await setDoc(docRef, {
                name: exec.name,
                role: exec.role,
                heartCount: exec.heartCount,
            }, { merge: true });

            console.log(`✅ บันทึกสำเร็จ: ${exec.name}`);
        }

        console.log("\n⭐ Seed ข้อมูลเรียบร้อยแล้ว!");
        process.exit(0);
    } catch (error) {
        console.error("\n❌ เกิดข้อผิดพลาด:", error);
        process.exit(1);
    }
}

runSeed();