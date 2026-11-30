import { ImageResponse } from "next/og";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/**
 * Sinh ảnh OpenGraph (1200x630) cho trang Bộ Đề Tổng Hợp khi chia sẻ qua Messenger, Zalo, Facebook
 */
export default async function Image({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const cleanCode = code.toUpperCase().trim();

  let title = "Bộ Đề Trắc Nghiệm Tổng Hợp";
  let subQuizCount = 0;
  let totalQuestions = 0;

  if (prisma) {
    try {
      const collection = await (prisma as any).quizCollection.findFirst({
        where: {
          OR: [{ shareCode: cleanCode }, { id: code }],
        },
        select: {
          title: true,
          quizzes: {
            select: { totalQuestions: true },
          },
        },
      });

      if (collection) {
        title = collection.title;
        const quizzes = Array.isArray(collection.quizzes) ? collection.quizzes : [];
        subQuizCount = quizzes.length;
        totalQuestions = quizzes.reduce((sum: number, q: any) => sum + (q.totalQuestions || 0), 0);
      }
    } catch {
      // Giữ giá trị mặc định nếu có lỗi kết nối DB
    }
  }

  return new ImageResponse(
    (
      <div
        style={{
          height: "100%",
          width: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 80px",
          background: "linear-gradient(135deg, #090d16 0%, #1e1b4b 50%, #0f172a 100%)",
          color: "#ffffff",
          fontFamily: "system-ui, -apple-system, sans-serif",
        }}
      >
        {/* Header với Logo & Mã Bộ Đề */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
            <div
              style={{
                width: "56px",
                height: "56px",
                borderRadius: "16px",
                background: "linear-gradient(135deg, #6366f1 0%, #9333ea 100%)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "30px",
                boxShadow: "0 8px 16px rgba(99, 102, 241, 0.4)",
              }}
            >
              ⚡
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: "32px", fontWeight: "900", letterSpacing: "-0.5px" }}>
                QuickQuiz
              </span>
              <span style={{ fontSize: "14px", color: "#94a3b8", fontWeight: "600" }}>
                Bộ Đề Ôn Luyện Chuyên Đề
              </span>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              padding: "10px 22px",
              background: "rgba(139, 92, 246, 0.18)",
              border: "1px solid rgba(139, 92, 246, 0.45)",
              borderRadius: "14px",
              color: "#c4b5fd",
              fontSize: "18px",
              fontWeight: "800",
              fontFamily: "monospace",
              letterSpacing: "2px",
            }}
          >
            {`BỘ ĐỀ: ${cleanCode}`}
          </div>
        </div>

        {/* Nội dung chính: Tiêu đề Bộ Đề */}
        <div style={{ display: "flex", flexDirection: "column", gap: "16px", margin: "auto 0" }}>
          <span
            style={{
              fontSize: "14px",
              fontWeight: "800",
              color: "#a78bfa",
              textTransform: "uppercase",
              letterSpacing: "1.5px",
            }}
          >
            Bộ Đề Trắc Nghiệm Tổng Hợp
          </span>
          <h1
            style={{
              fontSize: title.length > 50 ? "44px" : "54px",
              fontWeight: "900",
              lineHeight: 1.2,
              letterSpacing: "-1px",
              color: "#f8fafc",
              margin: 0,
              maxWidth: "1000px",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            {title}
          </h1>
        </div>

        {/* Footer: Số đề con, tổng số câu & Call to Action */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
            borderTop: "1px solid rgba(255, 255, 255, 0.1)",
            paddingTop: "28px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "24px" }}>
            {subQuizCount > 0 && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  fontSize: "18px",
                  fontWeight: "700",
                  color: "#cbd5e1",
                }}
              >
                <span>📚</span> {subQuizCount} Đề thi
              </div>
            )}
            {totalQuestions > 0 && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  fontSize: "18px",
                  fontWeight: "700",
                  color: "#38bdf8",
                }}
              >
                <span>📝</span> {totalQuestions} Câu hỏi
              </div>
            )}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                fontSize: "18px",
                fontWeight: "700",
                color: "#10b981",
              }}
            >
              <span>✨</span> Chấm điểm tức thì
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "10px",
              background: "linear-gradient(135deg, #6366f1 0%, #9333ea 100%)",
              padding: "12px 28px",
              borderRadius: "14px",
              fontSize: "18px",
              fontWeight: "800",
              color: "#ffffff",
              boxShadow: "0 4px 14px rgba(99, 102, 241, 0.4)",
            }}
          >
            Vào Ôn Tập Ngay →
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
