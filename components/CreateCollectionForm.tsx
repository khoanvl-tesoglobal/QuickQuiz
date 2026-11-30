"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Layers,
  Sparkles,
  Lock,
  Globe,
  KeyRound,
  CheckCircle2,
  AlertCircle,
  Loader2,
  FileText,
  Plus,
  Check,
  ChevronRight,
  UploadCloud,
  Pencil,
  Trash2,
  FilePlus2,
  ListChecks,
  X,
  FileUp,
  Files,
  ArrowRight
} from "lucide-react";
import { parseRawText, parseCSV, parseExcel } from "@/lib/parser";
import { QuizQuestion } from "@/lib/types";

interface AvailableQuiz {
  id: string;
  shareCode: string;
  title: string;
  totalQuestions: number;
  collectionId: string | null;
}

// Kiểu dữ liệu đề thi con chính thức trong Bộ đề
interface SubQuizDraft {
  tempId: string;
  title: string;
  description: string;
  rawText: string;
  questions: QuizQuestion[];
}

// Kiểu dữ liệu file trong hàng đợi chờ nạp
interface QueuedQuizFile {
  fileId: string;
  fileName: string;
  title: string;
  description: string;
  rawText: string;
  questions: QuizQuestion[];
  error?: string;
}

export default function CreateCollectionForm() {
  const router = useRouter();

  // Form states cho Bộ đề tổng hợp
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [isPublic, setIsPublic] = useState(true);
  const [editPasscode, setEditPasscode] = useState("");

  // Tab chọn phương thức nạp: "direct" (nhập trực tiếp) hoặc "existing" (chọn đề có sẵn)
  const [subMode, setSubMode] = useState<"direct" | "existing">("direct");

  // === DANH SÁCH ĐỀ CON ĐÃ NẠP CHÍNH THỨC VÀO BỘ ĐỀ ===
  const [newSubQuizzes, setNewSubQuizzes] = useState<SubQuizDraft[]>([]);

  // === HÀNG ĐỢI FILE TẢI LÊN (BATCH UPLOAD QUEUE) ===
  const [queuedFiles, setQueuedFiles] = useState<QueuedQuizFile[]>([]);
  const [isParsingBatch, setIsParsingBatch] = useState(false);
  const [batchSuccessMsg, setBatchSuccessMsg] = useState("");

  // State chỉnh sửa đề thi con
  const [editingTempId, setEditingTempId] = useState<string | null>(null);
  const [subTitle, setSubTitle] = useState("");
  const [subDesc, setSubDesc] = useState("");
  const [subInputTab, setSubInputTab] = useState<"file" | "text">("file");
  const [subRawText, setSubRawText] = useState("");
  const [subQuestions, setSubQuestions] = useState<QuizQuestion[]>([]);
  const [subError, setSubError] = useState("");

  // === DANH SÁCH ĐỀ THI SẴN CÓ CỦA NGƯỜI DÙNG ===
  const [manualCodes, setManualCodes] = useState("");
  const [availableQuizzes, setAvailableQuizzes] = useState<AvailableQuiz[]>([]);
  const [selectedCodes, setSelectedCodes] = useState<string[]>([]);
  const [loadingQuizzes, setLoadingQuizzes] = useState(true);

  // Trạng thái gửi
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  // Tải danh sách đề thi sẵn có
  useEffect(() => {
    async function fetchMyQuizzes() {
      setLoadingQuizzes(true);
      try {
        const res = await fetch("/api/quizzes/my");
        const data = await res.json();
        if (res.ok && Array.isArray(data.quizzes)) {
          const singleQuizzes = data.quizzes.filter((q: any) => !q.collectionId);
          setAvailableQuizzes(singleQuizzes);
        }
      } catch (err) {
        console.warn("Không thể tải danh sách đề thi của bạn:", err);
      } finally {
        setLoadingQuizzes(false);
      }
    }
    fetchMyQuizzes();
  }, []);

  // XỬ LÝ TẢI LÊN NHIỀU FILE CÙNG LÚC (BATCH FILE UPLOAD)
  const handleMultipleFilesUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    setIsParsingBatch(true);
    setSubError("");
    setBatchSuccessMsg("");

    const parsedResults: QueuedQuizFile[] = [];

    for (let i = 0; i < fileList.length; i++) {
      const file = fileList[i];
      const fileName = file.name;
      const lowerName = fileName.toLowerCase();
      const defaultTitle = fileName.replace(/\.[^/.]+$/, "");

      try {
        let questions: QuizQuestion[] = [];
        let rawTextContent = "";

        if (lowerName.endsWith(".txt")) {
          rawTextContent = await file.text();
          questions = parseRawText(rawTextContent);
        } else if (lowerName.endsWith(".csv")) {
          rawTextContent = await file.text();
          questions = parseCSV(rawTextContent);
        } else if (lowerName.endsWith(".xlsx") || lowerName.endsWith(".xls")) {
          const buffer = await file.arrayBuffer();
          questions = parseExcel(buffer);
        } else {
          throw new Error("Định dạng file không hỗ trợ (.txt, .xlsx, .csv)");
        }

        parsedResults.push({
          fileId: "file_" + Date.now() + "_" + i + "_" + Math.random().toString(36).substring(2, 6),
          fileName,
          title: defaultTitle,
          description: "",
          rawText: rawTextContent,
          questions,
          error: questions.length === 0 ? "Không tìm thấy câu hỏi trắc nghiệm hợp lệ trong file." : undefined,
        });
      } catch (err: any) {
        parsedResults.push({
          fileId: "file_" + Date.now() + "_" + i,
          fileName,
          title: defaultTitle,
          description: "",
          rawText: "",
          questions: [],
          error: err?.message || "Lỗi khi xử lý file",
        });
      }
    }

    setQueuedFiles((prev) => [...prev, ...parsedResults]);
    setIsParsingBatch(false);
    // Reset file input value để có thể chọn lại cùng file nếu cần
    e.target.value = "";
  };

  // Thêm 1 file từ hàng đợi vào danh sách đề thi chính thức
  const handleAddSingleQueuedFile = (item: QueuedQuizFile) => {
    if (item.questions.length === 0) return;

    const newDraft: SubQuizDraft = {
      tempId: "sub_" + Date.now() + "_" + Math.random().toString(36).substring(2, 7),
      title: item.title.trim() || item.fileName,
      description: item.description.trim(),
      rawText: item.rawText,
      questions: item.questions,
    };

    setNewSubQuizzes((prev) => [...prev, newDraft]);
    setQueuedFiles((prev) => prev.filter((f) => f.fileId !== item.fileId));
  };

  // Thêm TOÀN BỘ các file hợp lệ từ hàng đợi vào danh sách đề thi chính thức
  const handleAddAllQueuedFiles = () => {
    const validItems = queuedFiles.filter((f) => f.questions.length > 0);
    if (validItems.length === 0) return;

    const newDrafts: SubQuizDraft[] = validItems.map((item, idx) => ({
      tempId: "sub_" + Date.now() + "_" + idx + "_" + Math.random().toString(36).substring(2, 7),
      title: item.title.trim() || item.fileName,
      description: item.description.trim(),
      rawText: item.rawText,
      questions: item.questions,
    }));

    setNewSubQuizzes((prev) => [...prev, ...newDrafts]);
    setQueuedFiles((prev) => prev.filter((f) => f.questions.length === 0)); // Giữ lại những file lỗi (nếu có)
    setBatchSuccessMsg(`Đã thêm thành công ${validItems.length} đề thi vào Bộ đề!`);
    setTimeout(() => setBatchSuccessMsg(""), 5000);
  };

  // Cập nhật tên đề của 1 file trong hàng đợi
  const handleUpdateQueuedTitle = (fileId: string, newTitle: string) => {
    setQueuedFiles((prev) =>
      prev.map((f) => (f.fileId === fileId ? { ...f, title: newTitle } : f))
    );
  };

  // Xóa 1 file khỏi hàng đợi
  const handleRemoveQueuedFile = (fileId: string) => {
    setQueuedFiles((prev) => prev.filter((f) => f.fileId !== fileId));
  };

  // Xóa toàn bộ hàng đợi
  const handleClearQueue = () => {
    setQueuedFiles([]);
  };

  // Xử lý dán văn bản thô cho 1 đề lẻ
  const handleSubTextChange = (text: string) => {
    setSubRawText(text);
    setSubError("");
    const parsed = parseRawText(text);
    setSubQuestions(parsed);
  };

  // Lưu đề lẻ từ form dán text / chỉnh sửa
  const handleSaveManualSubQuiz = () => {
    if (!subTitle.trim()) {
      setSubError("Vui lòng nhập tên cho đề thi nhỏ này!");
      return;
    }
    if (subQuestions.length === 0) {
      setSubError("Đề thi cần có ít nhất 1 câu hỏi hợp lệ (có dấu * ở đáp án đúng)!");
      return;
    }

    if (editingTempId) {
      // Cập nhật đề đang sửa
      setNewSubQuizzes((prev) =>
        prev.map((item) =>
          item.tempId === editingTempId
            ? {
                ...item,
                title: subTitle.trim(),
                description: subDesc.trim(),
                rawText: subRawText,
                questions: subQuestions,
              }
            : item
        )
      );
      setEditingTempId(null);
    } else {
      // Thêm đề mới
      const newDraft: SubQuizDraft = {
        tempId: "sub_" + Date.now() + "_" + Math.random().toString(36).substring(2, 7),
        title: subTitle.trim(),
        description: subDesc.trim(),
        rawText: subRawText,
        questions: subQuestions,
      };
      setNewSubQuizzes((prev) => [...prev, newDraft]);
    }

    // Reset form
    setSubTitle("");
    setSubDesc("");
    setSubRawText("");
    setSubQuestions([]);
    setSubError("");
  };

  // Kích hoạt sửa đề trong danh sách chính thức
  const handleEditSubQuiz = (item: SubQuizDraft) => {
    setEditingTempId(item.tempId);
    setSubTitle(item.title);
    setSubDesc(item.description);
    setSubRawText(item.rawText);
    setSubQuestions(item.questions);
    setSubError("");
    setSubInputTab("text");
  };

  // Hủy sửa
  const handleCancelEdit = () => {
    setEditingTempId(null);
    setSubTitle("");
    setSubDesc("");
    setSubRawText("");
    setSubQuestions([]);
    setSubError("");
  };

  // Xóa đề trong danh sách chính thức
  const handleDeleteSubQuiz = (tempId: string) => {
    setNewSubQuizzes((prev) => prev.filter((item) => item.tempId !== tempId));
    if (editingTempId === tempId) {
      handleCancelEdit();
    }
  };

  // Bật/tắt chọn đề sẵn có
  const handleToggleQuiz = (code: string) => {
    setSelectedCodes((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  };

  // Tính tổng số câu hỏi của các đề con mới
  const totalNewQuestions = newSubQuizzes.reduce((sum, q) => sum + q.questions.length, 0);
  const validQueuedCount = queuedFiles.filter((f) => f.questions.length > 0).length;

  // Submit tạo Bộ đề tổng hợp
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setErrorMsg("Vui lòng nhập tên cho Bộ đề tổng hợp!");
      return;
    }

    const manualList = manualCodes
      .split(/[,;\s]+/)
      .map((c) => c.trim().toUpperCase())
      .filter(Boolean);
    const allExistingCodes = Array.from(new Set([...selectedCodes, ...manualList]));

    if (newSubQuizzes.length === 0 && allExistingCodes.length === 0) {
      setErrorMsg("Vui lòng thêm ít nhất 1 đề thi nhỏ trước khi hoàn tất Bộ đề tổng hợp!");
      return;
    }

    setIsSubmitting(true);
    setErrorMsg("");

    try {
      const res = await fetch("/api/collections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim() || null,
          isPublic,
          editPasscode: editPasscode.trim() ? editPasscode.trim().toUpperCase() : null,
          quizShareCodes: allExistingCodes,
          newQuizzes: newSubQuizzes.map((q) => ({
            title: q.title,
            description: q.description || undefined,
            questions: q.questions,
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Không thể tạo bộ đề tổng hợp");
      }

      const shareCode = data.collection?.shareCode;
      if (shareCode) {
        router.push(`/collection/${shareCode}`);
      } else {
        router.push("/my-quizzes");
      }
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || "Đã có lỗi xảy ra khi tạo bộ đề");
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} suppressHydrationWarning className="space-y-6 animate-pop">
      {/* Banner Giới Thiệu Chế Độ Bộ Đề Tổng Hợp */}
      <div className="relative overflow-hidden bg-gradient-to-br from-purple-700 via-indigo-700 to-blue-800 rounded-3xl p-6 sm:p-8 text-white shadow-xl shadow-purple-500/10 space-y-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2.5 rounded-2xl bg-white/20 backdrop-blur-md text-white">
            <Layers className="w-6 h-6 text-purple-200" />
          </div>
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-purple-200">
              Chế Độ Bộ Đề Tổng Hợp
            </span>
            <h2 className="text-xl sm:text-2xl font-black">
              Tạo Bộ Đề Tổng Hợp Mới
            </h2>
          </div>
        </div>
        <p className="text-xs sm:text-sm text-purple-100/90 leading-relaxed max-w-2xl">
          Tập hợp nhiều đề thi nhỏ vào một bộ đề chuyên đề lớn. Bạn có thể chọn cùng lúc nhiều file (.txt, .xlsx, .csv) để nạp toàn bộ một lần nhanh chóng.
        </p>
      </div>

      {/* Thông tin cơ bản Bộ Đề */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-5">
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 mb-1.5">
            Tên Bộ Đề Tổng Hợp <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            placeholder="Ví dụ: Bộ Từ Vựng Tiếng Anh - Ôn Luyện Toàn Diện..."
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full text-sm font-semibold bg-slate-50 dark:bg-slate-800/60 border border-slate-300 dark:border-slate-700 rounded-2xl px-4 py-3 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-all"
          />
        </div>

        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 mb-1.5">
            Mô tả nội dung (Tùy chọn)
          </label>
          <textarea
            rows={3}
            placeholder="Mô tả tóm tắt về các chuyên đề nhỏ, lộ trình ôn tập hoặc ghi chú hướng dẫn..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full text-sm bg-slate-50 dark:bg-slate-800/60 border border-slate-300 dark:border-slate-700 rounded-2xl p-4 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-all leading-relaxed"
          />
        </div>

        {/* Thiết lập chế độ hiển thị & Mã PIN */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-100 dark:border-slate-800">
          {/* Trạng thái công khai */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60 flex items-center justify-between">
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-200">
                {isPublic ? (
                  <>
                    <Globe className="w-4 h-4 text-emerald-500" />
                    <span>Công khai (Public)</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4 text-amber-500" />
                    <span>Riêng tư (Chỉ ai có mã)</span>
                  </>
                )}
              </div>
              <p className="text-[11px] text-slate-500">
                {isPublic ? "Hiển thị trên Kho Đề Cộng Đồng" : "Chỉ mở khi có đường link trực tiếp"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsPublic(!isPublic)}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                isPublic ? "bg-purple-600" : "bg-slate-300 dark:bg-slate-700"
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                  isPublic ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </button>
          </div>

          {/* Mã PIN chỉnh sửa */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60 space-y-1.5">
            <label className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-200">
              <KeyRound className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
              <span>Mã PIN Quản Trị (Tùy chọn)</span>
            </label>
            <input
              type="text"
              placeholder="VD: ADMIN123"
              value={editPasscode}
              onChange={(e) => setEditPasscode(e.target.value.toUpperCase())}
              className="w-full text-xs font-mono font-bold uppercase tracking-wider bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-1.5 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
          </div>
        </div>
      </div>

      {/* KHU VỰC THÊM CÁC ĐỀ THI CON VÀO BỘ ĐỀ */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-6">
        {/* Thanh chuyển đổi 2 Tab phương thức nạp */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div>
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <Layers className="w-5 h-5 text-purple-600" />
              <span>Các Đề Thi Nhỏ Trong Bộ Đề</span>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300 font-bold">
                {newSubQuizzes.length + selectedCodes.length} đề đã nạp
              </span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Hỗ trợ tải lên cùng lúc 1 hoặc nhiều file đề thi (.txt, .xlsx, .csv) hoặc chọn từ đề sẵn có.
            </p>
          </div>

          <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-2xl border border-slate-200 dark:border-slate-700 text-xs font-bold">
            <button
              type="button"
              onClick={() => setSubMode("direct")}
              className={`flex items-center gap-1.5 py-2 px-3.5 rounded-xl transition-all ${
                subMode === "direct"
                  ? "bg-white dark:bg-slate-900 text-purple-600 dark:text-purple-400 shadow-sm"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <FilePlus2 className="w-4 h-4" />
              <span>Tải Lên Trực Tiếp</span>
            </button>

            <button
              type="button"
              onClick={() => setSubMode("existing")}
              className={`flex items-center gap-1.5 py-2 px-3.5 rounded-xl transition-all ${
                subMode === "existing"
                  ? "bg-white dark:bg-slate-900 text-purple-600 dark:text-purple-400 shadow-sm"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <ListChecks className="w-4 h-4" />
              <span>Chọn Đề Có Sẵn ({selectedCodes.length})</span>
            </button>
          </div>
        </div>

        {/* TAB 1: NHẬP ĐỀ CON TRỰC TIẾP */}
        {subMode === "direct" && (
          <div className="space-y-6">
            {/* Thanh chuyển chế độ nhập: Tải nhiều file HOẶC Dán text thủ công */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSubInputTab("file")}
                className={`text-xs font-bold py-2 px-4 rounded-xl flex items-center gap-2 transition-all ${
                  subInputTab === "file"
                    ? "bg-purple-600 text-white shadow-md shadow-purple-500/20"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200"
                }`}
              >
                <Files className="w-4 h-4" />
                <span>Tải Lên Nhiều File (.txt, .xlsx, .csv)</span>
              </button>

              <button
                type="button"
                onClick={() => setSubInputTab("text")}
                className={`text-xs font-bold py-2 px-4 rounded-xl flex items-center gap-2 transition-all ${
                  subInputTab === "text"
                    ? "bg-purple-600 text-white shadow-md shadow-purple-500/20"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200"
                }`}
              >
                <FileText className="w-4 h-4" />
                <span>Dán Nội Dung Văn Bản Đơn Lẻ</span>
              </button>
            </div>

            {/* CHẾ ĐỘ 1: TẢI NHIỀU FILE CÙNG LÚC */}
            {subInputTab === "file" && (
              <div className="space-y-4">
                {/* Vùng kéo thả nhiều file */}
                <div className="relative border-2 border-dashed border-purple-300 dark:border-purple-700 hover:border-purple-500 rounded-3xl p-8 bg-purple-50/40 dark:bg-purple-950/20 text-center transition-all cursor-pointer group">
                  <input
                    type="file"
                    multiple
                    accept=".txt,.csv,.xlsx,.xls"
                    onChange={handleMultipleFilesUpload}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  />
                  <div className="flex flex-col items-center justify-center space-y-2">
                    <div className="p-3.5 rounded-2xl bg-purple-100 dark:bg-purple-900/50 text-purple-600 group-hover:scale-110 transition-transform">
                      {isParsingBatch ? (
                        <Loader2 className="w-8 h-8 animate-spin" />
                      ) : (
                        <UploadCloud className="w-8 h-8" />
                      )}
                    </div>
                    <div>
                      <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                        {isParsingBatch
                          ? "Đang phân tích các file đề thi..."
                          : "Nhấp để chọn hoặc kéo thả 1 LÚC NHIỀU FILE vào đây"}
                      </p>
                      <p className="text-xs text-slate-500 mt-1">
                        Hỗ trợ chọn cùng lúc nhiều file <strong>.txt</strong> (chuẩn QuickQuiz), <strong>.xlsx</strong> hoặc <strong>.csv</strong>
                      </p>
                    </div>
                  </div>
                </div>

                {/* Thông báo thành công khi thêm hàng loạt */}
                {batchSuccessMsg && (
                  <div className="p-3 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 rounded-2xl text-xs font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-2 animate-pop">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>{batchSuccessMsg}</span>
                  </div>
                )}

                {/* HÀNG ĐỢI XEM TRƯỚC (UPLOAD QUEUE) */}
                {queuedFiles.length > 0 && (
                  <div className="p-5 rounded-3xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-4 animate-pop">
                    {/* Header hàng đợi */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-700 pb-3">
                      <div>
                        <h4 className="text-xs font-black uppercase tracking-wider text-purple-700 dark:text-purple-300 flex items-center gap-2">
                          <Files className="w-4 h-4" />
                          <span>Hàng Đợi File Vừa Tải Lên</span>
                          <span className="text-xs px-2 py-0.5 rounded-full bg-purple-100 dark:bg-purple-900 text-purple-700 dark:text-purple-300 font-bold">
                            {validQueuedCount} file hợp lệ
                          </span>
                        </h4>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Bạn có thể thêm toàn bộ hoặc chọn thêm từng đề theo ý muốn.
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={handleClearQueue}
                          className="px-3 py-1.5 text-xs font-bold text-slate-500 hover:text-rose-600 rounded-xl hover:bg-slate-200 dark:hover:bg-slate-700 transition-all"
                        >
                          Xóa hàng đợi
                        </button>

                        <button
                          type="button"
                          onClick={handleAddAllQueuedFiles}
                          disabled={validQueuedCount === 0}
                          className="px-4 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 disabled:opacity-50 text-white font-extrabold text-xs rounded-xl shadow-md shadow-purple-500/20 hover:shadow-purple-500/30 transition-all flex items-center gap-1.5"
                        >
                          <Plus className="w-4 h-4" />
                          <span>Thêm Toàn Bộ ({validQueuedCount} Đề) Vào Bộ Đề</span>
                        </button>
                      </div>
                    </div>

                    {/* Danh sách các card trong hàng đợi */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-80 overflow-y-auto p-1">
                      {queuedFiles.map((item) => {
                        const isValid = item.questions.length > 0;
                        return (
                          <div
                            key={item.fileId}
                            className={`p-3.5 rounded-2xl border transition-all space-y-2 ${
                              isValid
                                ? "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700"
                                : "bg-rose-50/50 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-mono text-slate-400 truncate max-w-[200px]" title={item.fileName}>
                                📄 {item.fileName}
                              </span>
                              {isValid ? (
                                <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950 px-2 py-0.5 rounded-md">
                                  {item.questions.length} câu hỏi
                                </span>
                              ) : (
                                <span className="text-[11px] font-bold text-rose-600 dark:text-rose-400 bg-rose-100 dark:bg-rose-950 px-2 py-0.5 rounded-md">
                                  Lỗi file
                                </span>
                              )}
                            </div>

                            {/* Ô sửa nhanh tiêu đề đề thi */}
                            <div>
                              <input
                                type="text"
                                value={item.title}
                                onChange={(e) => handleUpdateQueuedTitle(item.fileId, e.target.value)}
                                placeholder="Tên đề thi con..."
                                className="w-full text-xs font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-purple-500"
                              />
                            </div>

                            {item.error && (
                              <p className="text-[11px] text-rose-500 font-medium">
                                {item.error}
                              </p>
                            )}

                            {/* Nút hành động cho từng file */}
                            <div className="flex items-center justify-between pt-1">
                              <button
                                type="button"
                                onClick={() => handleRemoveQueuedFile(item.fileId)}
                                className="text-[11px] font-bold text-slate-400 hover:text-rose-600 flex items-center gap-1"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Bỏ qua</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => handleAddSingleQueuedFile(item)}
                                disabled={!isValid}
                                className="px-3 py-1 bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300 hover:bg-purple-600 hover:text-white disabled:opacity-40 font-bold text-xs rounded-lg transition-all flex items-center gap-1"
                              >
                                <Plus className="w-3.5 h-3.5" />
                                <span>Thêm đề này</span>
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* CHẾ ĐỘ 2: DÁN NỘI DUNG VĂN BẢN ĐƠN LẺ */}
            {subInputTab === "text" && (
              <div className="p-5 rounded-3xl bg-purple-50/50 dark:bg-purple-950/20 border-2 border-dashed border-purple-200 dark:border-purple-800/60 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-full bg-purple-600 text-white flex items-center justify-center text-xs font-black">
                      {editingTempId ? "✎" : "+"}
                    </div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-purple-900 dark:text-purple-200">
                      {editingTempId ? "Chỉnh Sửa Đề Thi Nhỏ" : "Nhập Đề Thi Bằng Văn Bản"}
                    </h4>
                  </div>

                  {editingTempId && (
                    <button
                      type="button"
                      onClick={handleCancelEdit}
                      className="text-xs font-bold text-slate-500 hover:text-rose-600 flex items-center gap-1"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Hủy chỉnh sửa</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                      Tên Đề Thi Nhỏ <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      placeholder="VD: Chuyên Đề: Từ Vựng Mới"
                      value={subTitle}
                      onChange={(e) => setSubTitle(e.target.value)}
                      className="w-full text-xs font-semibold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                      Mô tả ngắn (Tùy chọn)
                    </label>
                    <input
                      type="text"
                      placeholder="VD: Trắc nghiệm ôn tập..."
                      value={subDesc}
                      onChange={(e) => setSubDesc(e.target.value)}
                      className="w-full text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                      Nội dung câu hỏi chuẩn QuickQuiz:
                    </label>
                    {subQuestions.length > 0 && (
                      <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{subQuestions.length} câu hợp lệ</span>
                      </span>
                    )}
                  </div>
                  <textarea
                    rows={6}
                    placeholder={`Câu 1: Câu hỏi mẫu?\n*A. Đáp án đúng (đánh dấu sao *)\nB. Đáp án sai\nC. Đáp án sai\nD. Đáp án sai\nGiải thích: Chi tiết...`}
                    value={subRawText}
                    onChange={(e) => handleSubTextChange(e.target.value)}
                    className="w-full text-xs font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl p-3 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>

                {subError && (
                  <div className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 flex items-center gap-1.5 bg-rose-50 dark:bg-rose-950/40 p-2 rounded-xl border border-rose-200 dark:border-rose-900">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{subError}</span>
                  </div>
                )}

                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    onClick={handleSaveManualSubQuiz}
                    className="px-5 py-2.5 bg-purple-600 hover:bg-purple-700 text-white font-extrabold text-xs rounded-xl shadow-md shadow-purple-500/20 hover:shadow-purple-500/30 transition-all flex items-center gap-1.5"
                  >
                    {editingTempId ? (
                      <>
                        <Check className="w-4 h-4" />
                        <span>Lưu Thay Đổi Đề Nhỏ</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-4 h-4" />
                        <span>Thêm Đề Này Vào Bộ Đề ({subQuestions.length} câu)</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}

            {/* KHUNG DANH SÁCH CÁC ĐỀ NHỎ ĐÃ NẠP CHÍNH THỨC VÀO BỘ ĐỀ */}
            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-2">
                  <span>Danh Sách Đề Thi Nhỏ Trong Bộ Đề</span>
                  <span className="text-purple-600 dark:text-purple-400 font-extrabold">
                    ({newSubQuizzes.length} đề - {totalNewQuestions} câu hỏi)
                  </span>
                </h4>
              </div>

              {newSubQuizzes.length === 0 ? (
                <div className="p-8 text-center rounded-3xl bg-slate-50 dark:bg-slate-800/40 border-2 border-dashed border-slate-200 dark:border-slate-700 text-slate-400 text-xs space-y-1">
                  <p className="font-bold text-slate-600 dark:text-slate-300">Chưa có đề thi nhỏ nào được nạp vào bộ đề.</p>
                  <p className="text-[11px]">Kéo thả 1 hoặc nhiều file .txt ở trên để nạp nhanh toàn bộ các đề thi con.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-96 overflow-y-auto p-1">
                  {newSubQuizzes.map((item, index) => (
                    <div
                      key={item.tempId}
                      className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-purple-200 dark:border-purple-800/80 shadow-sm flex items-start justify-between gap-3 hover:border-purple-400 transition-all"
                    >
                      <div className="space-y-1 min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="w-5 h-5 rounded-md bg-purple-600 text-white text-[11px] font-black flex items-center justify-center shrink-0">
                            {index + 1}
                          </span>
                          <span className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                            {item.title}
                          </span>
                        </div>
                        {item.description && (
                          <p className="text-[11px] text-slate-500 truncate pl-7">
                            {item.description}
                          </p>
                        )}
                        <div className="pl-7 pt-0.5">
                          <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-md">
                            {item.questions.length} câu hỏi
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0 pt-0.5">
                        <button
                          type="button"
                          onClick={() => handleEditSubQuiz(item)}
                          className="p-1.5 text-slate-500 hover:text-purple-600 hover:bg-purple-50 dark:hover:bg-purple-950/40 rounded-lg transition-all"
                          title="Chỉnh sửa đề này"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSubQuiz(item.tempId)}
                          className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-all"
                          title="Xóa đề này"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: CHỌN ĐỀ CÓ SẴN CỦA BẠN */}
        {subMode === "existing" && (
          <div className="space-y-4">
            {loadingQuizzes ? (
              <div className="py-8 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-purple-600" />
                <span>Đang tải danh sách đề thi của bạn...</span>
              </div>
            ) : availableQuizzes.length === 0 ? (
              <div className="p-6 text-center bg-slate-50 dark:bg-slate-800/40 border border-dashed border-slate-200 dark:border-slate-700 rounded-2xl space-y-2">
                <p className="text-xs text-slate-500">
                  Bạn chưa có đề thi đơn lẻ nào sẵn có trên tài khoản.
                </p>
                <p className="text-[11px] text-purple-600 font-bold">
                  Hãy chuyển sang tab "Tải Lên Trực Tiếp" ở trên để chọn cùng lúc nhiều file nạp ngay!
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-72 overflow-y-auto p-1">
                {availableQuizzes.map((quiz) => {
                  const isSelected = selectedCodes.includes(quiz.shareCode);
                  return (
                    <div
                      key={quiz.id}
                      onClick={() => handleToggleQuiz(quiz.shareCode)}
                      className={`p-3.5 rounded-2xl border cursor-pointer transition-all flex items-center justify-between gap-3 ${
                        isSelected
                          ? "bg-purple-50 dark:bg-purple-950/40 border-purple-400 dark:border-purple-600 shadow-sm"
                          : "bg-slate-50/60 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700/80 hover:border-purple-300"
                      }`}
                    >
                      <div className="space-y-0.5 min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[11px] font-bold text-purple-600 dark:text-purple-400 bg-white dark:bg-slate-900 px-1.5 py-0.5 rounded border border-purple-200 dark:border-purple-800">
                            {quiz.shareCode}
                          </span>
                          <span className="text-[11px] text-slate-400">
                            {quiz.totalQuestions} câu hỏi
                          </span>
                        </div>
                        <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">
                          {quiz.title}
                        </h4>
                      </div>

                      <div
                        className={`w-5 h-5 rounded-lg border flex items-center justify-center shrink-0 transition-all ${
                          isSelected
                            ? "bg-purple-600 border-purple-600 text-white"
                            : "border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900"
                        }`}
                      >
                        {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Nhập mã thủ công */}
            <div className="pt-2">
              <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                Hoặc nhập thêm các mã đề thi khác (phân cách bằng dấu phẩy):
              </label>
              <input
                type="text"
                placeholder="VD: WEBFRONT, DATASYST, KTH101..."
                value={manualCodes}
                onChange={(e) => setManualCodes(e.target.value)}
                className="w-full text-xs font-mono font-semibold bg-slate-50 dark:bg-slate-800/60 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-purple-500 uppercase"
              />
            </div>
          </div>
        )}
      </div>

      {/* Thông báo lỗi tổng */}
      {errorMsg && (
        <div className="p-4 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 rounded-2xl flex items-center gap-2.5 text-xs text-rose-600 dark:text-rose-400 animate-pop">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Nút Submit Hoàn Tất */}
      <div className="flex items-center justify-end gap-3 pt-2">
        <Link
          href="/"
          className="px-5 py-3 text-xs font-bold text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white rounded-2xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-all"
        >
          Hủy bỏ
        </Link>

        <button
          type="submit"
          disabled={
            isSubmitting ||
            !title.trim() ||
            (newSubQuizzes.length === 0 && selectedCodes.length === 0 && !manualCodes.trim())
          }
          className="px-8 py-3.5 bg-gradient-to-r from-purple-600 via-indigo-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-extrabold text-sm rounded-2xl shadow-lg shadow-purple-500/25 hover:shadow-purple-500/40 hover:-translate-y-0.5 active:translate-y-0 transition-all flex items-center gap-2"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Đang khởi tạo toàn bộ bộ đề...</span>
            </>
          ) : (
            <>
              <Layers className="w-4 h-4" />
              <span>
                Hoàn Tất Tạo Bộ Đề ({newSubQuizzes.length + selectedCodes.length} Đề) & Công Khai
              </span>
              <ChevronRight className="w-4 h-4" />
            </>
          )}
        </button>
      </div>
    </form>
  );
}
