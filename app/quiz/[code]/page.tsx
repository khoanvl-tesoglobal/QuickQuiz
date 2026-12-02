"use client";

import { useEffect, useState, use } from "react";
import Link from "next/link";
import { QuizData } from "@/lib/types";
import { getAllLocalQuizzes } from "@/lib/storage";
import QuizRunner from "@/components/QuizRunner";
import { Loader2, AlertCircle, ArrowLeft, PlusCircle, Lock, ArrowRight } from "lucide-react";

// Bộ đề mẫu tích hợp sẵn cho mã DEMO101
const DEMO_QUIZ_DATA: QuizData = {
  id: "demo-101",
  shareCode: "DEMO101",
  title: "Bộ Đề Mẫu Trắc Nghiệm Kiến Thức Chung",
  description: "Đề thi mẫu gồm 5 câu hỏi kiểm tra khả năng xáo trộn và chấm điểm tức thì.",
  totalQuestions: 5,
  questions: [
    {
      questionText: "Thủ đô của Việt Nam là thành phố nào?",
      orderIndex: 1,
      explanation: "Hà Nội là thủ đô của nước Cộng hòa Xã hội Chủ nghĩa Việt Nam.",
      options: [
        { id: "1", text: "Hà Nội", is_correct: true },
        { id: "2", text: "TP. Hồ Chí Minh", is_correct: false },
        { id: "3", text: "Đà Nẵng", is_correct: false },
        { id: "4", text: "Hải Phòng", is_correct: false },
      ],
    },
    {
      questionText: "Số nguyên tố chẵn duy nhất trong toán học là số nào?",
      orderIndex: 2,
      explanation: "Số 2 là số nguyên tố duy nhất chia hết cho 2.",
      options: [
        { id: "1", text: "0", is_correct: false },
        { id: "2", text: "2", is_correct: true },
        { id: "3", text: "4", is_correct: false },
        { id: "4", text: "6", is_correct: false },
      ],
    },
    {
      questionText: "Hành tinh nào gần Mặt Trời nhất trong Hệ Mặt Trời?",
      orderIndex: 3,
      explanation: "Sao Thủy (Mercury) là hành tinh nằm gần Mặt Trời nhất.",
      options: [
        { id: "1", text: "Sao Hỏa", is_correct: false },
        { id: "2", text: "Sao Kim", is_correct: false },
        { id: "3", text: "Sao Thủy", is_correct: true },
        { id: "4", text: "Trái Đất", is_correct: false },
        { id: "5", text: "Sao Mộc", is_correct: false },
      ],
    },
    {
      questionText: "Đâu là ngôn ngữ lập trình chạy trực tiếp trên trình duyệt web?",
      orderIndex: 4,
      explanation: "JavaScript là ngôn ngữ kịch bản tiêu chuẩn chạy trên các trình duyệt.",
      options: [
        { id: "1", text: "Python", is_correct: false },
        { id: "2", text: "C++", is_correct: false },
        { id: "3", text: "JavaScript", is_correct: true },
        { id: "4", text: "Java", is_correct: false },
      ],
    },
    {
      questionText: "Quốc gia nào có diện tích lớn nhất thế giới?",
      orderIndex: 5,
      explanation: "Liên bang Nga có diện tích khoảng 17,1 triệu km2, lớn nhất thế giới.",
      options: [
        { id: "1", text: "Canada", is_correct: false },
        { id: "2", text: "Nga", is_correct: true },
        { id: "3", text: "Mỹ", is_correct: false },
        { id: "4", text: "Trung Quốc", is_correct: false },
      ],
    },
  ],
};

export default function QuizPage({ params }: { params: Promise<{ code: string }> }) {
  const resolvedParams = use(params);
  const code = resolvedParams.code.toUpperCase();

  const [quizData, setQuizData] = useState<QuizData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>("");
  const [authUser, setAuthUser] = useState<any>(null);
  const [checkingAuth, setCheckingAuth] = useState<boolean>(true);

  // 1. Kiểm tra trạng thái đăng nhập của người dùng
  useEffect(() => {
    async function checkAuth() {
      try {
        const res = await fetch("/api/auth/me");
        const data = await res.json();
        if (res.ok && data.user) {
          setAuthUser(data.user);
        } else {
          setAuthUser(null);
        }
      } catch {
        setAuthUser(null);
      } finally {
        setCheckingAuth(false);
      }
    }
    checkAuth();
  }, []);

  // 2. Tải thông tin bộ đề thi
  useEffect(() => {
    async function loadQuiz() {
      // Nếu là mã đề mẫu
      if (code === "DEMO101") {
        setQuizData(DEMO_QUIZ_DATA);
        setLoading(false);
        return;
      }

      // Ưu tiên truy vấn Serverless PostgreSQL qua API trước (để lấy đầy đủ quyền isOwner, collectionShareCode, editPasscode)
      if (!code.startsWith("LOCAL-") && !code.startsWith("local-")) {
        try {
          const res = await fetch(`/api/quizzes/${code}`);
          const data = await res.json();

          if (res.ok && data.quiz) {
            setQuizData(data.quiz);
            setLoading(false);
            return;
          }
        } catch {
          // Nếu mất kết nối mạng, thử fallback sang IndexedDB bên dưới
        }
      }

      // Fallback: Tìm kiếm trong cơ sở dữ liệu cục bộ IndexedDB trên máy (dành cho đề offline / local)
      try {
        const localList = await getAllLocalQuizzes();
        const foundLocal = localList.find(
          (q) => q.shareCode?.toUpperCase() === code || q.id === code
        );

        if (foundLocal) {
          setQuizData(foundLocal);
          setLoading(false);
          return;
        }
      } catch (e) {
        console.warn("Không thể đọc từ IndexedDB:", e);
      }

      setError("Không tìm thấy bộ đề trắc nghiệm này.");
      setLoading(false);
    }

    loadQuiz();
  }, [code]);

  if (loading || checkingAuth) {
    return (
      <div className="flex flex-col items-center justify-center py-20 space-y-3">
        <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
        <p className="text-sm text-slate-500 font-medium">Đang tải dữ liệu câu hỏi...</p>
      </div>
    );
  }

  // Yêu cầu bắt buộc đăng nhập để làm đề
  if (!authUser) {
    return (
      <div className="max-w-md mx-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-8 text-center space-y-6 shadow-xl animate-pop">
        <div className="w-16 h-16 mx-auto rounded-3xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center border border-blue-100 dark:border-blue-900 shadow-inner">
          <Lock className="w-8 h-8" />
        </div>
        <div className="space-y-2">
          <h2 className="text-xl font-black text-slate-900 dark:text-white">
            Yêu Cầu Đăng Nhập Để Làm Bài
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Bạn cần đăng nhập tài khoản QuickQuiz để bắt đầu làm bài thi trắc nghiệm này và lưu lại kết quả ôn tập.
          </p>
        </div>
        <div className="space-y-2.5 pt-2">
          <Link
            href={`/login?callbackUrl=${encodeURIComponent(`/quiz/${code}`)}`}
            className="w-full py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold rounded-xl shadow-lg shadow-blue-500/25 transition-all hover:scale-[1.01] flex items-center justify-center gap-2 text-sm"
          >
            <span>Đăng Nhập Ngay</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            href={`/register?callbackUrl=${encodeURIComponent(`/quiz/${code}`)}`}
            className="w-full py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold rounded-xl text-xs transition-colors flex items-center justify-center gap-1.5"
          >
            <span>Chưa có tài khoản? Đăng ký tại đây</span>
          </Link>
          <Link
            href="/"
            className="w-full py-2 text-slate-500 hover:text-slate-800 dark:hover:text-slate-300 text-xs font-medium flex items-center justify-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Quay về trang chủ</span>
          </Link>
        </div>
      </div>
    );
  }

  if (error || !quizData) {
    return (
      <div className="max-w-md mx-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center space-y-4 shadow-sm animate-pop">
        <div className="w-12 h-12 mx-auto rounded-full bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center">
          <AlertCircle className="w-6 h-6" />
        </div>
        <div className="space-y-1">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">Không Tìm Thấy Đề</h2>
          <p className="text-xs text-slate-500">{error || "Bộ đề trắc nghiệm không tồn tại hoặc đã bị xóa."}</p>
        </div>
        <div className="pt-2 flex flex-col gap-2">
          <Link
            href="/create"
            className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl text-xs transition-colors flex items-center justify-center gap-1.5"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Tạo đề thi mới ngay</span>
          </Link>
          <Link
            href="/"
            className="w-full py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300 font-semibold rounded-xl text-xs transition-colors flex items-center justify-center gap-1.5"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Về trang chủ</span>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="py-2">
      <QuizRunner quizData={quizData} />
    </div>
  );
}
