import Papa from "papaparse";
import * as XLSX from "xlsx";
import { QuizQuestion, QuizOption } from "./types";

/**
 * Kiểm tra xem trong một danh sách lựa chọn có đáp án nào bị trùng lặp nội dung hay không (không phân biệt hoa thường và khoảng trắng)
 */
export function hasDuplicateAnswers(options: { text: string }[]): boolean {
  if (!options || !Array.isArray(options)) return false;
  const texts = options.map((o) => (o.text || "").trim().toLowerCase()).filter((t) => t.length > 0);
  return new Set(texts).size !== texts.length;
}

const OPTION_PREFIX_REGEX = /^\*?[A-Fa-f0-9][\.\)\:\-]\s+/;
const EXPLANATION_REGEX = /^(?:giải\s*thích|explanation|ghi\s*chú)\s*[:\-]\s*(.*)$/i;

/**
 * Phân tích dữ liệu văn bản thô (Text Format) thành danh sách câu hỏi
 */
export function parseRawText(rawText: string): QuizQuestion[] {
  const questions: QuizQuestion[] = [];
  // Chuẩn hóa ký tự xuống dòng và tách các khối câu hỏi theo dòng trống
  const rawBlocks = rawText
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split(/\n\s*\n+/)
    .map((b) => b.trim())
    .filter((b) => b.length > 0);

  // Gộp các khối bị tách bởi dòng trống nếu khối sau bắt đầu ngay bằng đáp án (ví dụ: câu hỏi nhiều đoạn văn rồi mới tới A, B, C, D)
  const blocks: string[] = [];
  for (const block of rawBlocks) {
    const lines = block.split("\n").map((l) => l.trim()).filter((l) => l.length > 0);
    const firstLine = lines[0] || "";
    const startsWithOption = OPTION_PREFIX_REGEX.test(firstLine) || firstLine.startsWith("*");

    if (blocks.length > 0 && startsWithOption) {
      const mergedParts: string[] = [block];
      while (blocks.length > 0) {
        const prevBlock = blocks[blocks.length - 1];
        const prevLines = prevBlock.split("\n").map((l) => l.trim()).filter((l) => l.length > 0);
        const prevHasOption = prevLines.some((l) => OPTION_PREFIX_REGEX.test(l) || l.startsWith("*"));
        const prevHasExplain = prevLines.some((l) => EXPLANATION_REGEX.test(l));
        if (!prevHasOption && !prevHasExplain) {
          mergedParts.unshift(blocks.pop()!);
          // Dừng lại nếu đã gặp dòng bắt đầu câu hỏi mới (Câu X: / Question X:)
          if (/^(?:câu|question)\s*\d+[\.\:\-]\s*/i.test(prevLines[0] || "")) {
            break;
          }
        } else {
          break;
        }
      }
      blocks.push(mergedParts.join("\n"));
      continue;
    }
    blocks.push(block);
  }

  for (const block of blocks) {
    const lines = block.split("\n").map((l) => l.trim()).filter((l) => l.length > 0);
    if (lines.length < 4) continue; // Phải có ít nhất 1 dòng câu hỏi + 3 dòng lựa chọn

    // Tách các dòng giải thích ở cuối (nếu có) trước để đếm chính xác dòng đáp án
    let firstExplainIdx = lines.findIndex((l) => EXPLANATION_REGEX.test(l));
    const contentLines = firstExplainIdx !== -1 ? lines.slice(0, firstExplainIdx) : lines;
    const explainLines = firstExplainIdx !== -1 ? lines.slice(firstExplainIdx) : [];

    let explanation = "";
    if (explainLines.length > 0) {
      const firstMatch = explainLines[0].match(EXPLANATION_REGEX);
      const firstPart = firstMatch ? firstMatch[1].trim() : "";
      const restParts = explainLines.slice(1);
      explanation = [firstPart, ...restParts].filter((p) => p.length > 0).join("\n");
    }

    // Kiểm tra xem khối này có dùng tiền tố lựa chọn chuẩn (A., B., *C., 1., ...) hay không
    const prefixedIndices = contentLines
      .map((l, idx) => (OPTION_PREFIX_REGEX.test(l) ? idx : -1))
      .filter((idx) => idx !== -1);

    let questionText = "";
    const rawOptions: { text: string; isCorrect: boolean }[] = [];

    if (prefixedIndices.length >= 3) {
      // Nếu có > 6 dòng khớp tiền tố (ví dụ đoạn hội thoại A:/B: nằm trong câu hỏi), lấy nhóm tiền tố cuối cùng (tối đa 6)
      const optionStartIdx =
        prefixedIndices.length > 6
          ? prefixedIndices[prefixedIndices.length - 6]
          : prefixedIndices[0];

      // Gom toàn bộ các dòng đứng trước đáp án đầu tiên thành nội dung câu hỏi nhiều dòng
      const qLines = contentLines.slice(0, optionStartIdx);
      if (qLines.length > 0) {
        qLines[0] = qLines[0].replace(/^(?:câu|question)\s*\d+[\.\:\-]\s*/i, "").trim();
        questionText = qLines.filter((l) => l.length > 0).join("\n");
      }

      // Phân tích từng đáp án (hỗ trợ đáp án kéo dài nhiều dòng)
      for (let i = optionStartIdx; i < contentLines.length; i++) {
        const line = contentLines[i];
        const isNewPrefixedOption = OPTION_PREFIX_REGEX.test(line);
        const isStarredLine = line.startsWith("*");

        if (isNewPrefixedOption || isStarredLine) {
          const isMarkedCorrect = isStarredLine;
          let cleanLine = isMarkedCorrect ? line.substring(1).trim() : line;
          const optText = cleanLine.replace(/^[A-Fa-f0-9][\.\)\:\-]\s*/, "").trim();
          if (optText) {
            rawOptions.push({
              text: optText,
              isCorrect: isMarkedCorrect,
            });
          }
        } else if (rawOptions.length > 0) {
          // Dòng tiếp nối của đáp án trước đó
          rawOptions[rawOptions.length - 1].text += `\n${line}`;
        }
      }
    } else {
      // Fallback cho định dạng không dùng tiền tố A./B./C./D. (chỉ dùng dấu * cho đáp án đúng)
      for (let i = 0; i < contentLines.length; i++) {
        const line = contentLines[i];

        if (!questionText && !line.startsWith("*")) {
          questionText = line.replace(/^(?:câu|question)\s*\d+[\.\:\-]\s*/i, "").trim();
          continue;
        }

        const isMarkedCorrect = line.startsWith("*");
        let cleanLine = isMarkedCorrect ? line.substring(1).trim() : line;
        const optText = cleanLine.replace(/^[A-Fa-f0-9][\.\)\:\-]\s*/, "").trim();
        if (optText) {
          rawOptions.push({
            text: optText,
            isCorrect: isMarkedCorrect,
          });
        }
      }
    }

    // Kiểm tra tính hợp lệ: từ 3 đến 6 lựa chọn, có câu hỏi, có ít nhất 1 đáp án đúng và không bị trùng lặp đáp án
    const hasCorrect = rawOptions.some((o) => o.isCorrect);
    const hasDuplicates = hasDuplicateAnswers(rawOptions);
    if (!hasDuplicates && rawOptions.length >= 3 && rawOptions.length <= 6 && questionText && hasCorrect) {
      const options: QuizOption[] = rawOptions.map((o, idx) => ({
        id: String(idx + 1),
        text: o.text,
        is_correct: o.isCorrect,
      }));

      questions.push({
        questionText,
        options,
        explanation: explanation || undefined,
        orderIndex: questions.length + 1,
      });
    }
  }

  return questions;
}

/**
 * Phân tích dữ liệu từ file CSV
 */
export function parseCSV(csvContent: string): QuizQuestion[] {
  const parsed = Papa.parse<string[]>(csvContent, {
    skipEmptyLines: true,
  });

  const rows = parsed.data;
  if (!rows || rows.length < 2) return [];

  const questions: QuizQuestion[] = [];
  const startIndex = /question|câu hỏi/i.test(rows[0][0] || "") ? 1 : 0;

  for (let r = startIndex; r < rows.length; r++) {
    const row = rows[r];
    if (row.length < 4) continue;

    const questionText = (row[0] || "").trim();
    const correctAnswer = (row[1] || "").trim();
    if (!questionText || !correctAnswer) continue;

    const options: QuizOption[] = [
      { id: "1", text: correctAnswer, is_correct: true },
    ];

    for (let c = 2; c < Math.min(row.length, 8); c++) {
      const val = (row[c] || "").trim();
      if (val) {
        options.push({
          id: String(options.length + 1),
          text: val,
          is_correct: false,
        });
      }
    }

    if (!hasDuplicateAnswers(options) && options.length >= 3 && options.length <= 6) {
      questions.push({
        questionText,
        options,
        orderIndex: questions.length + 1,
      });
    }
  }

  return questions;
}

/**
 * Phân tích dữ liệu từ file Excel (Buffer/ArrayBuffer)
 */
export function parseExcel(data: ArrayBuffer): QuizQuestion[] {
  const workbook = XLSX.read(data, { type: "array" });
  const firstSheetName = workbook.SheetNames[0];
  const worksheet = workbook.Sheets[firstSheetName];
  const rows = XLSX.utils.sheet_to_json<string[]>(worksheet, { header: 1 });

  if (!rows || rows.length < 2) return [];

  const questions: QuizQuestion[] = [];
  const startIndex = /question|câu hỏi/i.test(String(rows[0][0] || "")) ? 1 : 0;

  for (let r = startIndex; r < rows.length; r++) {
    const row = rows[r];
    if (!Array.isArray(row) || row.length < 4) continue;

    const questionText = String(row[0] || "").trim();
    const correctAnswer = String(row[1] || "").trim();
    if (!questionText || !correctAnswer) continue;

    const options: QuizOption[] = [
      { id: "1", text: correctAnswer, is_correct: true },
    ];

    for (let c = 2; c < Math.min(row.length, 8); c++) {
      const val = String(row[c] || "").trim();
      if (val) {
        options.push({
          id: String(options.length + 1),
          text: val,
          is_correct: false,
        });
      }
    }

    if (!hasDuplicateAnswers(options) && options.length >= 3 && options.length <= 6) {
      questions.push({
        questionText,
        options,
        orderIndex: questions.length + 1,
      });
    }
  }

  return questions;
}

/**
 * Chuyển đổi danh sách câu hỏi thành văn bản chuẩn QuickQuiz (phục vụ chỉnh sửa văn bản nhanh)
 */
export function questionsToRawText(questions: QuizQuestion[]): string {
  const letters = ["A", "B", "C", "D", "E", "F"];
  return questions
    .map((q, qIdx) => {
      let block = `Câu ${qIdx + 1}: ${q.questionText}\n`;
      q.options.forEach((opt, optIdx) => {
        const prefix = letters[optIdx] || String(optIdx + 1);
        if (opt.is_correct) {
          block += `*${prefix}. ${opt.text}\n`;
        } else {
          block += `${prefix}. ${opt.text}\n`;
        }
      });
      if (q.explanation && q.explanation.trim()) {
        block += `Giải thích: ${q.explanation.trim()}\n`;
      }
      return block.trim();
    })
    .join("\n\n");
}

