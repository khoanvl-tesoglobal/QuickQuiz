// Script khởi tạo dữ liệu mẫu (Seeding) cho QuickQuiz
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("Đang khởi tạo tài khoản Admin và dữ liệu mẫu...");

  // 1. Tạo tài khoản Admin tối cao
  const adminPasswordHash = bcrypt.hashSync("24092005@Khoa", 10);
  const adminUser = await (prisma as any).user.upsert({
    where: { email: "[EMAIL_ADDRESS]" },
    update: {
      passwordHash: adminPasswordHash,
      role: "ADMIN",
    },
    create: {
      name: "Khoa Admin",
      email: "khoanv249@gmail.com",
      passwordHash: adminPasswordHash,
      role: "ADMIN",
    },
  });
  console.log(`Đã khởi tạo thành công tài khoản Admin: ${adminUser.email} (Role: ${adminUser.role})`);

  // 2. Tạo đề mẫu DEMO101 liên kết với tài khoản Admin
  const demoQuiz = await prisma.quiz.upsert({
    where: { shareCode: "DEMO101" },
    update: {
      editPasscode: "DEMO123",
      userId: adminUser.id,
      isPublic: true,
    } as any,
    create: {
      shareCode: "DEMO101",
      title: "Bộ Đề Mẫu Trắc Nghiệm Kiến Thức Chung",
      description: "Đề thi mẫu gồm 5 câu hỏi kiểm tra khả năng xáo trộn và chấm điểm tức thì.",
      totalQuestions: 5,
      isPublic: true,
      editPasscode: "DEMO123", // Mã PIN chỉnh sửa mẫu cho bộ đề DEMO101
      questions: {
        create: [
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
            explanation: "JavaScript là ngôn ngữ lập trình tiêu chuẩn chạy trên các trình duyệt.",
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
      },
    } as any,
  });

  console.log(`Đã khởi tạo thành công đề mẫu với mã: ${demoQuiz.shareCode}`);

  // 3. Tạo Bộ đề tổng hợp mẫu (QuizCollection) chứa nhiều đề thi nhỏ
  const demoCollection = await (prisma as any).quizCollection.upsert({
    where: { shareCode: "TECHBUNDLE" },
    update: {
      userId: adminUser.id,
      editPasscode: "TECH123",
      isPublic: true,
    },
    create: {
      shareCode: "TECHBUNDLE",
      title: "Bộ Đề Tổng Hợp: Lập Trình & Công Nghệ Thông Tin",
      description: "Bộ đề ôn luyện toàn diện bao gồm các chuyên đề: Web Frontend, Backend và Cơ sở dữ liệu. Chia thành các đề nhỏ 5-30 câu giúp dễ dàng ôn tập.",
      editPasscode: "TECH123",
      isPublic: true,
      userId: adminUser.id,
    },
  });

  // Tạo đề nhỏ 1 thuộc bộ đề tổng hợp
  await prisma.quiz.upsert({
    where: { shareCode: "WEBFRONT" },
    update: {
      collectionId: demoCollection.id,
      userId: adminUser.id,
      isPublic: true,
    } as any,
    create: {
      shareCode: "WEBFRONT",
      title: "Chuyên Đề 1: Web Frontend & JavaScript",
      description: "Trắc nghiệm các khái niệm cốt lõi về DOM, Event Loop, Closure và React.",
      totalQuestions: 2,
      isPublic: true,
      collectionId: demoCollection.id,
      userId: adminUser.id,
      editPasscode: "TECH123",
      questions: {
        create: [
          {
            questionText: "Từ khóa nào trong JavaScript khai báo biến có phạm vi khối (block scope) và không thể gán lại giá trị?",
            orderIndex: 1,
            explanation: "const khai báo hằng số có block scope và không cho phép tái gán.",
            options: [
              { id: "1", text: "var", is_correct: false },
              { id: "2", text: "let", is_correct: false },
              { id: "3", text: "const", is_correct: true },
              { id: "4", text: "static", is_correct: false },
            ],
          },
          {
            questionText: "Hook nào trong React được sử dụng để xử lý side effects như gọi API hoặc đăng ký sự kiện?",
            orderIndex: 2,
            explanation: "useEffect dùng để quản lý các tác vụ phụ (side effects) trong function component.",
            options: [
              { id: "1", text: "useState", is_correct: false },
              { id: "2", text: "useEffect", is_correct: true },
              { id: "3", text: "useContext", is_correct: false },
              { id: "4", text: "useMemo", is_correct: false },
            ],
          },
        ],
      },
    } as any,
  });

  // Tạo đề nhỏ 2 thuộc bộ đề tổng hợp
  await prisma.quiz.upsert({
    where: { shareCode: "DATASYST" },
    update: {
      collectionId: demoCollection.id,
      userId: adminUser.id,
      isPublic: true,
    } as any,
    create: {
      shareCode: "DATASYST",
      title: "Chuyên Đề 2: Cơ Sở Dữ Liệu & SQL",
      description: "Trắc nghiệm kiến thức về quan hệ RDBMS, Index và tối ưu hóa truy vấn.",
      totalQuestions: 2,
      isPublic: true,
      collectionId: demoCollection.id,
      userId: adminUser.id,
      editPasscode: "TECH123",
      questions: {
        create: [
          {
            questionText: "Trong SQL, lệnh nào được sử dụng để xóa hoàn toàn dữ liệu trong bảng mà không ghi lại từng bản ghi xóa vào log?",
            orderIndex: 1,
            explanation: "TRUNCATE TABLE giải phóng toàn bộ trang dữ liệu nhanh hơn DELETE.",
            options: [
              { id: "1", text: "DELETE", is_correct: false },
              { id: "2", text: "DROP", is_correct: false },
              { id: "3", text: "TRUNCATE", is_correct: true },
              { id: "4", text: "REMOVE", is_correct: false },
            ],
          },
          {
            questionText: "Thuộc tính ACID trong hệ quản trị cơ sở dữ liệu gồm những yếu tố nào?",
            orderIndex: 2,
            explanation: "ACID đại diện cho: Atomicity, Consistency, Isolation, Durability.",
            options: [
              { id: "1", text: "Atomicity, Consistency, Isolation, Durability", is_correct: true },
              { id: "2", text: "Accuracy, Consistency, Integrity, Durability", is_correct: false },
              { id: "3", text: "Access, Control, Isolation, Distribution", is_correct: false },
              { id: "4", text: "Automatic, Concurrent, Isolated, Direct", is_correct: false },
            ],
          },
        ],
      },
    } as any,
  });
  console.log(`Đã khởi tạo thành công Bộ đề tổng hợp: ${demoCollection.shareCode}`);

  // 4. Gán tất cả đề đã tạo trước khi có Auth (userId == null) về cho Admin
  const updatedOldQuizzes = await (prisma as any).quiz.updateMany({
    where: { userId: null },
    data: { userId: adminUser.id },
  });
  console.log(`Đã gán ${updatedOldQuizzes.count} bộ đề cũ về cho tài khoản Admin: ${adminUser.email}`);

  // 5. Nạp tự động các Bộ Đề Tổng Hợp từ thư mục data/ (Nếu đã có thì bỏ qua)
  const fs = await import("fs");
  const path = await import("path");
  const { parseRawText } = await import("../lib/parser");

  const collectionsConfig = [
    {
      folder: "mang-may-tinh",
      shareCode: "NETWORKS",
      title: "Bộ Đề Tổng Hợp: Mạng Máy Tính & Truyền Thông Dữ Liệu",
      description: "Tổng hợp kiến thức cốt lõi về Mô hình OSI, Bộ giao thức TCP/IP, Định địa chỉ IP và các Thiết bị & Dịch vụ mạng phổ biến.",
      editPasscode: "NET123",
      quizzes: [
        { file: "01_mo_hinh_osi.txt", shareCode: "NETOSI01", title: "Chuyên Đề 1: Mô Hình Phân Lớp OSI & Kiến Trúc Mạng", description: "Trắc nghiệm 7 tầng mô hình OSI, chức năng từng tầng, đơn vị PDU và thiết bị mạng tương ứng." },
        { file: "02_tcp_ip_va_dia_chi_ip.txt", shareCode: "NETTCPIP", title: "Chuyên Đề 2: Bộ Giao Thức TCP/IP & Địa Chỉ IP", description: "Trắc nghiệm về TCP vs UDP, bắt tay 3 bước, dải địa chỉ IPv4/IPv6 và Subnet Mask." },
        { file: "03_thiet_bi_va_dich_vu_mang.txt", shareCode: "NETDEVICE", title: "Chuyên Đề 3: Thiết Bị Mạng & Các Dịch Vụ Mạng Cốt Lõi", description: "Trắc nghiệm về Router, Switch, DNS, DHCP, HTTP/HTTPS, SSH và kỹ thuật NAT." },
      ],
    },
    {
      folder: "co-so-du-lieu-sql",
      shareCode: "SQLBUNDLE",
      title: "Bộ Đề Tổng Hợp: Cơ Sở Dữ Liệu & Ngôn Ngữ Truy Vấn SQL",
      description: "Luyện tập thành thạo các câu lệnh SQL từ cơ bản đến nâng cao: lọc dữ liệu, gom nhóm hàm tổng hợp, kết nối bảng và thao tác cấu trúc.",
      editPasscode: "SQL123",
      quizzes: [
        { file: "01_sql_co_ban.txt", shareCode: "SQLBAS01", title: "Chuyên Đề 1: Cú Pháp Truy Vấn SQL Cơ Bản & Lọc Dữ Liệu", description: "Trắc nghiệm câu lệnh SELECT, WHERE, DISTINCT, ORDER BY, LIKE và xử lý giá trị NULL." },
        { file: "02_sql_aggregate_group_by.txt", shareCode: "SQLAGGR01", title: "Chuyên Đề 2: Hàm Tổng Hợp & Gom Nhóm Group By", description: "Trắc nghiệm các hàm COUNT, AVG, SUM, MIN, MAX và phân biệt WHERE vs HAVING." },
        { file: "03_sql_join_va_thao_tac_bang.txt", shareCode: "SQLJOIN01", title: "Chuyên Đề 3: Kết Nối Bảng (JOIN) & Thao Tác Cấu Trúc Bảng", description: "Trắc nghiệm INNER JOIN, LEFT JOIN, FULL JOIN, UNION, TRUNCATE và INDEX." },
      ],
    },
    {
      folder: "lap-trinh-python",
      shareCode: "PYBUNDLE",
      title: "Bộ Đề Tổng Hợp: Lập Trình Python Căn Bản & Nâng Cao",
      description: "Ngân hàng câu hỏi trắc nghiệm Python từ cú pháp, cấu trúc dữ liệu cốt lõi, vòng lặp điều khiển đến Hàm và Lập trình Hướng đối tượng (OOP).",
      editPasscode: "PY123",
      quizzes: [
        { file: "01_python_co_ban_va_kieu_du_lieu.txt", shareCode: "PYBASIC01", title: "Chuyên Đề 1: Cú Pháp Cơ Bản & Cấu Trúc Dữ Liệu Python", description: "Trắc nghiệm kiểu số, chuỗi, List, Tuple, Set, Dictionary và tính chất Mutable/Immutable." },
        { file: "02_python_cau_truc_dieu_khien.txt", shareCode: "PYFLOW01", title: "Chuyên Đề 2: Cấu Trúc Rẽ Nhánh & Vòng Lặp Điều Khiển", description: "Trắc nghiệm if/elif/else, for, while, break, continue, range() và List Comprehension." },
        { file: "03_python_ham_va_oop.txt", shareCode: "PYOOP01", title: "Chuyên Đề 3: Xử Lý Hàm & Lập Trình Hướng Đối Tượng (OOP)", description: "Trắc nghiệm định nghĩa hàm def, *args, **kwargs, lambda, Class, constructor và kế thừa." },
      ],
    },
  ];

  for (const col of collectionsConfig) {
    // 5.1 Tạo hoặc lấy Bộ Đề Tổng Hợp
    const collectionRecord = await (prisma as any).quizCollection.upsert({
      where: { shareCode: col.shareCode },
      update: {
        title: col.title,
        description: col.description,
        editPasscode: col.editPasscode,
        userId: adminUser.id,
        isPublic: true,
      },
      create: {
        shareCode: col.shareCode,
        title: col.title,
        description: col.description,
        editPasscode: col.editPasscode,
        userId: adminUser.id,
        isPublic: true,
      },
    });

    console.log(`\n=== Bộ Đề: ${collectionRecord.title} (Mã: ${collectionRecord.shareCode}) ===`);

    // 5.2 Xử lý từng đề nhỏ bên trong
    for (const qItem of col.quizzes) {
      // KIỂM TRA ĐỀ ĐÃ TỒN TẠI CHƯA -> NẾU ĐÃ CÓ THÌ BỎ QUA
      const existingQuiz = await prisma.quiz.findFirst({
        where: {
          OR: [{ shareCode: qItem.shareCode }, { title: qItem.title }],
        },
      });

      if (existingQuiz) {
        console.log(` -> Đề "${qItem.title}" (Mã: ${qItem.shareCode}) đã tồn tại -> BỎ QUA.`);
        continue;
      }

      // Đọc file câu hỏi từ thư mục data
      const filePath = path.join(process.cwd(), "data", col.folder, qItem.file);
      if (!fs.existsSync(filePath)) {
        console.warn(` -> Không tìm thấy file: ${filePath}`);
        continue;
      }

      const fileContent = fs.readFileSync(filePath, "utf-8");
      const parsedQuestions = parseRawText(fileContent);

      if (parsedQuestions.length === 0) {
        console.warn(` -> File ${qItem.file} không có câu hỏi hợp lệ.`);
        continue;
      }

      // Tạo đề mới và lưu các câu hỏi vào Database
      await prisma.quiz.create({
        data: {
          shareCode: qItem.shareCode,
          title: qItem.title,
          description: qItem.description,
          totalQuestions: parsedQuestions.length,
          isPublic: true,
          collectionId: collectionRecord.id,
          userId: adminUser.id,
          editPasscode: col.editPasscode,
          questions: {
            create: parsedQuestions.map((q, idx) => ({
              questionText: q.questionText,
              orderIndex: idx + 1,
              explanation: q.explanation || null,
              options: q.options as any,
            })),
          },
        } as any,
      });

      console.log(` -> Đã tạo mới thành công đề "${qItem.title}" (Mã: ${qItem.shareCode}) gồm ${parsedQuestions.length} câu.`);
    }
  }
}

main()
  .catch((e) => {
    console.error("Lỗi khi seed dữ liệu:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
