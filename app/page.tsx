"use client";

import { useState, useEffect, useMemo } from "react";
import { db, rtdb } from "@/lib/firebase";
import {
  collection,
  addDoc,
  query,
  onSnapshot as onSnapshotFS,
  orderBy,
  doc,
  updateDoc,
  increment,
  serverTimestamp as fsTimestamp,
  setDoc,
  Timestamp
} from "firebase/firestore";
import {
  ref,
  onValue,
  set,
  onDisconnect,
  serverTimestamp as rtTimestamp
} from "firebase/database";
import {
  Heart, Star, Send, Bell, X,
  Filter, ChevronDown, MessageSquare, PlusCircle
} from "lucide-react";

// --- Types & Interfaces ---
interface Executive {
  id: string;
  name: string;
  role: string;
  heartCount?: number; // เพิ่มรองรับ heartCount จาก DB
}

interface Review {
  id: string;
  execId: string;
  execName: string;
  rating: number;
  liked: string;
  wishlist: string;
  others: string;
  createdAt: Timestamp | null;
}

interface FormData {
  rating: number;
  liked: string;
  wishlist: string;
  others: string;
}

export default function Home() {
  // --- States ---
  const [executives, setExecutives] = useState<Executive[]>([]); // เปลี่ยนเป็น State
  const [reviews, setReviews] = useState<Review[]>([]);
  const [totalReviewCount, setTotalReviewCount] = useState<number>(0);
  const [onlineCount, setOnlineCount] = useState<number>(0);
  const [notification, setNotification] = useState<string | null>(null);
  const [selectedExec, setSelectedExec] = useState<Executive | null>(null);
  const [lastReviewId, setLastReviewId] = useState<string | null>(null);
  const [filterExecId, setFilterExecId] = useState<string>("all");
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [formData, setFormData] = useState<FormData>({
    rating: 0, liked: "", wishlist: "", others: ""
  });
  const [hearts, setHearts] = useState<Record<string, number>>({});

  // --- 0. ระบบติดตามคนออนไลน์ (Realtime DB) ---
  useEffect(() => {
    let sessionId = localStorage.getItem("presence_session_id");
    if (!sessionId) {
      sessionId = Math.random().toString(36).substring(2, 11);
      localStorage.setItem("presence_session_id", sessionId);
    }
    const myStatusRef = ref(rtdb, `status/${sessionId}`);
    const connectedRef = ref(rtdb, ".info/connected");
    const unsubscribeConnect = onValue(connectedRef, (snap) => {
      if (snap.val() === true) {
        set(myStatusRef, { online: true, lastChanged: rtTimestamp() });
        onDisconnect(myStatusRef).remove();
      }
    });
    const allStatusRef = ref(rtdb, "status");
    const unsubscribeOnline = onValue(allStatusRef, (snapshot) => {
      setOnlineCount(snapshot.exists() ? Object.keys(snapshot.val()).length : 0);
    });
    return () => { unsubscribeConnect(); unsubscribeOnline(); };
  }, []);

  // --- 1. Fetch Executives (ดึงข้อมูลผู้บริหาร) ---
  useEffect(() => {
    const q = query(collection(db, "executives"));
    const unsubscribe = onSnapshotFS(q, (snapshot) => {
      const execList = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Executive[];

      setExecutives(execList);

      // อัปเดต State Hearts ตามข้อมูลล่าสุด
      const heartMap: Record<string, number> = {};
      execList.forEach(e => {
        heartMap[e.id] = e.heartCount || 0;
      });
      setHearts(heartMap);
    });
    return () => unsubscribe();
  }, []);

  // --- 2. Real-time Reviews ---
  useEffect(() => {
    const q = query(collection(db, "reviews"), orderBy("createdAt", "desc"));
    const unsubscribe = onSnapshotFS(q, (snapshot) => {
      const newReviews = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...(doc.data() as Omit<Review, "id">)
      })) as Review[];

      if (newReviews.length > 0 && lastReviewId && newReviews[0].id !== lastReviewId) {
        setNotification(`รีวิวใหม่ถึง: ${newReviews[0].execName}`);
        setTimeout(() => setNotification(null), 4000);
      }
      if (newReviews.length > 0) setLastReviewId(newReviews[0].id);
      setReviews(newReviews);
      setTotalReviewCount(snapshot.size);
    });
    return () => unsubscribe();
  }, [lastReviewId]);

  // --- Computed Value: Filter Reviews ---
  const filteredReviews = useMemo(() => {
    if (filterExecId === "all") return reviews;
    return reviews.filter(r => r.execId === filterExecId);
  }, [reviews, filterExecId]);

  // --- Actions ---
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedExec || formData.rating === 0) return;
    try {
      await addDoc(collection(db, "reviews"), {
        execId: selectedExec.id,
        execName: selectedExec.name,
        rating: formData.rating,
        liked: formData.liked,
        wishlist: formData.wishlist,
        others: formData.others,
        createdAt: fsTimestamp()
      });
      setFormData({ rating: 0, liked: "", wishlist: "", others: "" });
      setSelectedExec(null);
    } catch (error) { console.error(error); }
  };

  const handleHeartClick = async (execId: string) => {
    const execRef = doc(db, "executives", execId);
    try {
      await updateDoc(execRef, { heartCount: increment(1) });
    } catch {
      // กรณีไม่มี Document อยู่เลย (Fail-safe)
      const current = executives.find(e => e.id === execId);
      await setDoc(execRef, {
        heartCount: 1,
        name: current?.name || "Unknown",
        role: current?.role || ""
      }, { merge: true });
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 font-sans selection:bg-indigo-100">

      {/* --- Notification --- */}
      {notification && (
        <div className="fixed top-6 right-6 z-[100] animate-in slide-in-from-right-full duration-500">
          <div className="bg-white/90 backdrop-blur-xl border border-indigo-100 shadow-[0_20px_50px_rgba(79,70,229,0.15)] rounded-2xl p-4 flex items-center gap-4 border-l-4 border-l-indigo-600">
            <div className="bg-indigo-600 p-2.5 rounded-xl text-white">
              <Bell size={20} className="animate-bounce" />
            </div>
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest text-indigo-400 leading-none mb-1">Update</p>
              <p className="font-bold text-slate-700">{notification}</p>
            </div>
          </div>
        </div>
      )}

      {/* --- Header --- */}
      <header className="max-w-6xl mx-auto pt-20 pb-16 px-6 text-center">
        <h1 className="text-6xl font-black tracking-tighter mb-6 italic uppercase">
          Exe<span className="text-indigo-600">Board</span>
        </h1>
        <div className="flex flex-wrap justify-center items-center gap-4 font-bold">
          <div className="bg-white px-6 py-2.5 rounded-2xl shadow-sm border border-slate-100">
            รีวิวทั้งหมด <span className="text-indigo-600 text-xl font-black">{totalReviewCount}</span>
          </div>
          <div className="bg-green-50 text-green-700 px-6 py-2.5 rounded-2xl border border-green-100 flex items-center gap-2">
            <span className="w-2 h-2 bg-green-500 rounded-full animate-ping"></span>
            Online: {onlineCount}
          </div>
        </div>
      </header>

      {/* --- Executive Cards (Dynamic) --- */}
      <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-8 px-6 mb-24">
        {executives.map((exec) => (
          <div key={exec.id} className="group bg-white rounded-[3rem] p-10 shadow-sm border border-slate-100 hover:shadow-2xl hover:-translate-y-2 transition-all duration-500">
            <div className="w-20 h-20 bg-slate-50 text-indigo-600 rounded-[2rem] flex items-center justify-center text-4xl mb-6 mx-auto group-hover:scale-110 transition-transform">👤</div>
            <h2 className="text-2xl font-black text-center text-slate-800">{exec.name}</h2>
            <p className="text-slate-400 font-bold text-xs uppercase tracking-widest text-center mb-10">{exec.role}</p>
            <div className="flex gap-3">
              <button onClick={() => handleHeartClick(exec.id)} className="flex-1 flex items-center justify-center gap-2 bg-slate-50 text-slate-600 py-4 rounded-2xl hover:bg-rose-50 hover:text-rose-600 transition font-black">
                <Heart size={20} fill={(hearts[exec.id] || 0) > 0 ? "currentColor" : "none"} />
                {hearts[exec.id] || 0}
              </button>
              <button onClick={() => setSelectedExec(exec)} className="flex-[1.5] bg-indigo-600 text-white py-4 rounded-2xl font-black hover:bg-indigo-700 shadow-xl shadow-indigo-100 transition">
                REVIEW
              </button>
            </div>
          </div>
        ))}
        {/* Skeleton State หากยังไม่มีข้อมูล */}
        {executives.length === 0 && (
          <p className="col-span-full text-center text-slate-400 font-bold italic">กำลังโหลดรายชื่อผู้บริหาร...</p>
        )}
      </div>

      {/* --- Feed Section --- */}
      <section className="max-w-6xl mx-auto px-6 pb-20">
        <div className="bg-white rounded-[4rem] p-8 md:p-16 border border-slate-100 shadow-sm">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-8 mb-16 border-b border-slate-100 pb-10">
            <div>
              <h3 className="text-3xl font-black text-slate-900 italic flex items-center gap-3 tracking-tighter">
                <MessageSquare className="text-indigo-600" /> RECENT REVIEWS
              </h3>
              <p className="text-slate-400 font-bold text-xs mt-1 uppercase tracking-widest">การอัปเดตแบบวินาทีต่อวินาที</p>
            </div>

            <div className="relative">
              <button onClick={() => setIsFilterOpen(!isFilterOpen)} className="w-full md:w-64 bg-slate-50 px-6 py-4 rounded-2xl flex items-center justify-between font-black text-slate-600 border border-slate-100">
                <div className="flex items-center gap-2">
                  <Filter size={18} />
                  {filterExecId === "all" ? "ดูทั้งหมด" : executives.find(e => e.id === filterExecId)?.name}
                </div>
                <ChevronDown size={18} className={`transition-transform ${isFilterOpen ? "rotate-180" : ""}`} />
              </button>
              {isFilterOpen && (
                <div className="absolute right-0 mt-3 w-full bg-white rounded-3xl shadow-2xl border border-slate-50 p-2 z-30 animate-in fade-in zoom-in-95">
                  <button onClick={() => { setFilterExecId("all"); setIsFilterOpen(false); }} className="w-full text-left px-6 py-4 rounded-2xl hover:bg-indigo-50 font-bold text-slate-600">ทั้งหมด</button>
                  {executives.map(e => (
                    <button key={e.id} onClick={() => { setFilterExecId(e.id); setIsFilterOpen(false); }} className="w-full text-left px-6 py-4 rounded-2xl hover:bg-indigo-50 font-bold text-slate-600">{e.name}</button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
            {filteredReviews.map((review, index) => (
              <div key={review.id} className={`group bg-[#FCFDFE] p-10 rounded-[3rem] border border-slate-100 transition-all duration-700 ${index === 0 ? "ring-2 ring-indigo-500 ring-offset-8" : ""}`}>
                <div className="flex justify-between items-start mb-8">
                  <div className="flex items-center gap-4">
                    <div className="w-14 h-14 bg-slate-900 text-white rounded-2xl flex items-center justify-center font-black text-xl group-hover:bg-indigo-600 transition-colors shadow-lg">
                      {review.execName ? review.execName[0] : "?"}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-black text-slate-800 text-lg">{review.execName}</h4>
                        {index === 0 && <span className="bg-green-500 text-white text-[10px] font-black px-2 py-0.5 rounded-md">LATEST</span>}
                      </div>
                      <p className="text-sm font-bold text-indigo-500">
                        {review.createdAt ? review.createdAt.toDate().toLocaleString('th-TH', { hour: '2-digit', minute: '2-digit' }) : "--:--"} น.
                      </p>
                    </div>
                  </div>
                  <div className="flex text-amber-400 bg-amber-50 px-3 py-1.5 rounded-xl">
                    {[...Array(review.rating)].map((_, i) => <Star key={i} size={16} fill="currentColor" />)}
                  </div>
                </div>

                <div className="space-y-5 bg-white p-6 rounded-[2rem] shadow-sm border border-slate-50">
                  <p className="text-slate-700 font-bold leading-relaxed"><span className="text-[10px] uppercase font-black text-green-600 block mb-1">Liked:</span>{review.liked}</p>
                  <div className="h-[1px] bg-slate-100 w-full"></div>
                  <p className="text-slate-700 font-bold leading-relaxed"><span className="text-[10px] uppercase font-black text-indigo-600 block mb-1">Wishlist:</span>{review.wishlist}</p>
                  {review.others && (
                    <>
                      <div className="h-[1px] bg-slate-100 w-full"></div>
                      <p className="text-slate-400 font-bold text-sm italic">"{review.others}"</p>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* --- Modal Form --- */}
      {selectedExec && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md flex items-center justify-center p-4 z-[100] animate-in fade-in">
          <div className="bg-white w-full max-w-xl rounded-[3.5rem] p-10 shadow-2xl overflow-y-auto max-h-[90vh]">
            <div className="flex justify-between items-center mb-8">
              <h2 className="text-3xl font-black text-slate-800 tracking-tighter uppercase italic">Review <span className="text-indigo-600">{selectedExec.name}</span></h2>
              <button onClick={() => setSelectedExec(null)} className="p-2 bg-slate-50 rounded-full text-slate-400 hover:rotate-90 transition-transform"><X size={28} /></button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="text-center bg-indigo-50/50 py-8 rounded-[2.5rem] border border-indigo-100">
                <p className="text-[10px] font-black text-indigo-400 mb-4 uppercase tracking-[0.2em]">คะแนนความพึงพอใจ</p>
                <div className="flex justify-center gap-3">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <button key={s} type="button" onClick={() => setFormData({ ...formData, rating: s })} className={`transition-all ${formData.rating >= s ? "text-amber-400 scale-125" : "text-slate-200"}`}><Star size={44} fill={formData.rating >= s ? "currentColor" : "none"} /></button>
                  ))}
                </div>
              </div>
              <div className="space-y-4">
                <textarea required placeholder="เล่าสิ่งที่คุณประทับใจที่สุด..." className="w-full bg-slate-50 border-2 border-transparent focus:border-indigo-500 rounded-[1.5rem] p-6 outline-none font-bold" value={formData.liked} onChange={e => setFormData({ ...formData, liked: e.target.value })} />
                <textarea required placeholder="สิ่งที่อยากให้พัฒนาหรือทำเพิ่ม..." className="w-full bg-slate-50 border-2 border-transparent focus:border-indigo-500 rounded-[1.5rem] p-6 outline-none font-bold" value={formData.wishlist} onChange={e => setFormData({ ...formData, wishlist: e.target.value })} />
                <div className="relative">
                  <PlusCircle size={18} className="absolute top-6 left-6 text-slate-400" />
                  <textarea placeholder="รีวิวอื่นๆ เพิ่มเติม (ถ้ามี)..." className="w-full bg-slate-50 border-2 border-transparent focus:border-indigo-500 rounded-[1.5rem] p-6 pl-14 outline-none font-bold" value={formData.others} onChange={e => setFormData({ ...formData, others: e.target.value })} />
                </div>
              </div>
              <button type="submit" className="w-full bg-indigo-600 text-white py-6 rounded-[2rem] font-black text-xl shadow-2xl shadow-indigo-100 transition-all flex items-center justify-center gap-4">
                SUBMIT REVIEW <Send size={20} />
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}