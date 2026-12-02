"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import Uploader from "@/components/Uploader";
import CreateCollectionForm from "@/components/CreateCollectionForm";
import { FileText, Layers, ArrowLeft } from "lucide-react";

export default function CreateContainer() {
  const searchParams = useSearchParams();
  const typeParam = searchParams.get("type");
  const collectionId = searchParams.get("collectionId");
  const collectionCode = searchParams.get("collectionCode");
  const [createType, setCreateType] = useState<"single" | "collection">(
    typeParam === "collection" ? "collection" : "single"
  );

  // Khi đang tạo đề từ bên trong một Bộ Đề Tổng Hợp -> khóa chỉ cho phép tạo Đề Thi Đơn Lẻ
  const effectiveType = collectionId ? "single" : createType;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {collectionId ? (
        <div className="bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800/80 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs sm:text-sm text-purple-900 dark:text-purple-200">
            <Layers className="w-4 h-4 text-purple-600 dark:text-purple-400 shrink-0" />
            <span>
              Đang thêm <strong>Đề Thi Đơn Lẻ</strong> mới vào Bộ Đề
              {collectionCode ? (
                <>
                  {" "}
                  <span className="font-mono font-bold px-2 py-0.5 rounded-md bg-purple-100 dark:bg-purple-900/60">
                    {collectionCode}
                  </span>
                </>
              ) : null}
            </span>
          </div>
          {collectionCode && (
            <Link
              href={`/collection/${collectionCode}`}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-purple-700 dark:text-purple-300 hover:underline"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Quay lại Bộ Đề</span>
            </Link>
          )}
        </div>
      ) : (
        /* Thanh chuyển đổi Loại Nội Dung Muốn Tạo */
        <div className="bg-slate-100 dark:bg-slate-800/80 p-1.5 rounded-2xl flex items-center gap-1.5 shadow-inner border border-slate-200/80 dark:border-slate-700/60 max-w-md mx-auto">
          <button
            type="button"
            suppressHydrationWarning
            onClick={() => setCreateType("single")}
            className={`flex-1 py-2.5 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all ${
              effectiveType === "single"
                ? "bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-md shadow-slate-200/50 dark:shadow-none"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>Đề Thi Đơn Lẻ</span>
          </button>

          <button
            type="button"
            suppressHydrationWarning
            onClick={() => setCreateType("collection")}
            className={`flex-1 py-2.5 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all ${
              effectiveType === "collection"
                ? "bg-white dark:bg-slate-900 text-purple-600 dark:text-purple-400 shadow-md shadow-purple-200/50 dark:shadow-none"
                : "text-slate-600 dark:text-slate-400 hover:text-purple-600 dark:hover:text-purple-300"
            }`}
          >
            <Layers className="w-4 h-4" />
            <span className="flex items-center gap-1.5">
              <span>Bộ Đề Tổng Hợp</span>
              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300 font-extrabold uppercase">
                Mới
              </span>
            </span>
          </button>
        </div>
      )}

      {/* Hiển thị form tương ứng */}
      {effectiveType === "single" ? (
        <Uploader />
      ) : (
        <CreateCollectionForm />
      )}
    </div>
  );
}
