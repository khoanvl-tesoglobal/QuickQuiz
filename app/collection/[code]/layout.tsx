import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";

/**
 * Sinh Metadata động (title, description, OpenGraph) cho trang chi tiết Bộ Đề Tổng Hợp
 */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ code: string }>;
}): Promise<Metadata> {
  const { code } = await params;
  const cleanCode = code.toUpperCase().trim();

  let title = `Bộ Đề ${cleanCode} - QuickQuiz`;
  let description = "Bộ đề trắc nghiệm tổng hợp luyện thi tức thì trên QuickQuiz.";

  if (prisma) {
    try {
      const collection = await (prisma as any).quizCollection.findFirst({
        where: {
          OR: [{ shareCode: cleanCode }, { id: code }],
        },
        select: {
          title: true,
          description: true,
          quizzes: { select: { totalQuestions: true } },
        },
      });

      if (collection) {
        const quizzes = Array.isArray(collection.quizzes) ? collection.quizzes : [];
        const totalQuestions = quizzes.reduce((sum: number, q: any) => sum + (q.totalQuestions || 0), 0);
        title = `${collection.title} | QuickQuiz`;
        description =
          collection.description ||
          `Bộ đề gồm ${quizzes.length} đề thi (${totalQuestions} câu hỏi) trên QuickQuiz.`;
      }
    } catch {
      // Giữ metadata mặc định nếu có lỗi DB
    }
  }

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
    },
  };
}

export default function CollectionLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
