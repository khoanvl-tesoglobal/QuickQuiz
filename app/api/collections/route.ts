// API Tạo Bộ đề tổng hợp mới (POST) và gán đề con
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthUser } from "@/lib/auth";

// Hàm sinh mã chia sẻ ngẫu nhiên 6 ký tự
function generateShareCode(): string {
  const characters = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let result = "";
  for (let i = 0; i < 6; i++) {
    result += characters.charAt(Math.floor(Math.random() * characters.length));
  }
  return result;
}

export async function POST(req: Request) {
  try {
    if (!prisma) {
      return NextResponse.json(
        { error: "Cơ sở dữ liệu đám mây chưa được cấu hình." },
        { status: 503 }
      );
    }

    const authUser = await getAuthUser();
    const body = await req.json();
    const { title, description, editPasscode, isPublic = true, quizShareCodes = [], newQuizzes = [] } = body;

    if (!title || !title.trim()) {
      return NextResponse.json(
        { error: "Vui lòng nhập tên Bộ đề tổng hợp." },
        { status: 400 }
      );
    }

    // Sinh mã shareCode không trùng lặp cho Bộ Đề
    let shareCode = generateShareCode();
    let isUnique = false;
    let attempts = 0;

    while (!isUnique && attempts < 10) {
      const existing = await (prisma as any).quizCollection.findUnique({
        where: { shareCode },
      });
      if (!existing) {
        isUnique = true;
      } else {
        shareCode = generateShareCode();
        attempts++;
      }
    }

    // 1. Tạo bản ghi Bộ đề tổng hợp
    const collection = await (prisma as any).quizCollection.create({
      data: {
        shareCode,
        title: title.trim(),
        description: description ? description.trim() : null,
        editPasscode: editPasscode ? editPasscode.trim().toUpperCase() : null,
        isPublic: Boolean(isPublic),
        userId: authUser?.id || null,
      },
    });

    // 2. Tạo trực tiếp các đề thi con mới được đính kèm (nếu có)
    if (Array.isArray(newQuizzes) && newQuizzes.length > 0) {
      const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
      for (const sub of newQuizzes) {
        if (!sub.title || !sub.questions || sub.questions.length === 0) continue;

        // Sinh mã đề con dạng QZxxxx không trùng
        let subCode = "QZ";
        for (let i = 0; i < 4; i++) {
          subCode += chars.charAt(Math.floor(Math.random() * chars.length));
        }

        await prisma.quiz.create({
          data: {
            title: sub.title.trim(),
            description: sub.description ? sub.description.trim() : null,
            shareCode: subCode,
            editPasscode: editPasscode ? editPasscode.trim().toUpperCase() : null,
            isPublic: Boolean(isPublic),
            userId: authUser?.id || null,
            collectionId: collection.id,
            totalQuestions: sub.questions.length,
            questions: {
              create: sub.questions.map((q: any, idx: number) => ({
                questionText: q.questionText,
                orderIndex: idx + 1,
                explanation: q.explanation || null,
                options: q.options as any,
              })),
            },
          } as any,
        });
      }
    }

    // 3. Nếu có danh sách mã đề thi nhỏ có sẵn, liên kết quyền sở hữu vào bộ đề
    if (Array.isArray(quizShareCodes) && quizShareCodes.length > 0) {
      const cleanCodes = quizShareCodes.map((c: string) => c.toUpperCase().trim());
      const isAdmin = authUser?.role === "ADMIN";

      let quizFilter: any = { shareCode: { in: cleanCodes } };
      if (!isAdmin) {
        if (authUser?.id) {
          quizFilter.OR = [
            { userId: authUser.id },
            { userId: null, editPasscode: null },
          ];
        } else {
          quizFilter.userId = null;
          quizFilter.editPasscode = null;
        }
      }

      await (prisma as any).quiz.updateMany({
        where: quizFilter,
        data: {
          collectionId: collection.id,
        },
      });
    }

    return NextResponse.json({
      success: true,
      message: "Tạo Bộ đề tổng hợp thành công!",
      collection: {
        id: collection.id,
        shareCode: collection.shareCode,
        title: collection.title,
      },
    });
  } catch (error: any) {
    console.error("Lỗi khi tạo Bộ đề tổng hợp:", error);
    return NextResponse.json(
      { error: "Không thể tạo Bộ đề: " + (error?.message || "Lỗi máy chủ") },
      { status: 500 }
    );
  }
}
