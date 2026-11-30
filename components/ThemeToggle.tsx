"use client";

import { useEffect, useState } from "react";
import { Sun, Moon } from "lucide-react";

/**
 * Nút gạt chuyển đổi giao diện Sáng / Tối (Light / Dark Mode) kèm biểu tượng Mặt Trời & Mặt Trăng
 * Dùng class Tailwind `dark:` cho trạng thái ban đầu để hiển thị đúng ngay từ SSR, không hiện khung xám chờ hydrate
 */
export default function ThemeToggle() {
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    // Kiểm tra lại theo localStorage hoặc hệ điều hành phòng trường hợp script khởi tạo chưa đồng bộ
    const saved = localStorage.getItem("theme");
    const shouldBeDark =
      saved === "dark" ||
      (!saved && window.matchMedia("(prefers-color-scheme: dark)").matches);
    root.classList.toggle("dark", shouldBeDark);
    setIsDark(shouldBeDark);

    // Đồng bộ trạng thái nếu người dùng đổi theme ở tab khác
    const handleStorage = (e: StorageEvent) => {
      if (e.key !== "theme") return;
      const nextDark =
        e.newValue === "dark" ||
        (!e.newValue && window.matchMedia("(prefers-color-scheme: dark)").matches);
      root.classList.toggle("dark", nextDark);
      setIsDark(nextDark);
    };

    // Tự động theo hệ điều hành nếu người dùng chưa tự bấm chọn thủ công
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const handleMediaChange = (e: MediaQueryListEvent) => {
      if (!localStorage.getItem("theme")) {
        root.classList.toggle("dark", e.matches);
        setIsDark(e.matches);
      }
    };

    window.addEventListener("storage", handleStorage);
    mediaQuery.addEventListener("change", handleMediaChange);
    return () => {
      window.removeEventListener("storage", handleStorage);
      mediaQuery.removeEventListener("change", handleMediaChange);
    };
  }, []);

  const handleToggleTheme = () => {
    const currentlyDark = document.documentElement.classList.contains("dark");
    const nextDark = !currentlyDark;
    document.documentElement.classList.toggle("dark", nextDark);
    localStorage.setItem("theme", nextDark ? "dark" : "light");
    setIsDark(nextDark);
  };

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      aria-label={isDark ? "Chuyển sang chế độ sáng" : "Chuyển sang chế độ tối"}
      title={isDark ? "Đang bật chế độ tối (Bấm để chuyển sáng)" : "Đang bật chế độ sáng (Bấm để chuyển tối)"}
      onClick={handleToggleTheme}
      suppressHydrationWarning
      className="relative inline-flex items-center w-[54px] h-8 p-1 rounded-full border transition-colors duration-300 shrink-0 focus:outline-none focus:ring-2 focus:ring-blue-500/50 bg-amber-50 border-amber-200 hover:border-amber-300 dark:bg-slate-800 dark:border-slate-700 dark:hover:border-indigo-500/70"
    >
      {/* Hai icon nền Mặt Trời (trái) và Mặt Trăng (phải) */}
      <span className="flex w-full items-center justify-between px-1 pointer-events-none">
        <Sun className="w-3.5 h-3.5 text-amber-500 opacity-0 dark:text-slate-500 dark:opacity-50 transition-opacity duration-200" />
        <Moon className="w-3.5 h-3.5 text-slate-400 opacity-65 dark:text-indigo-300 dark:opacity-0 transition-opacity duration-200" />
      </span>

      {/* Núm gạt trượt chứa icon chế độ đang kích hoạt */}
      <span className="absolute left-1 top-1 w-6 h-6 rounded-full shadow-sm flex items-center justify-center transform transition-transform duration-300 translate-x-0 bg-white text-amber-500 dark:translate-x-[22px] dark:bg-indigo-600 dark:text-amber-200">
        <Sun className="w-3.5 h-3.5 fill-current block dark:hidden" />
        <Moon className="w-3.5 h-3.5 fill-current hidden dark:block" />
      </span>
    </button>
  );
}
