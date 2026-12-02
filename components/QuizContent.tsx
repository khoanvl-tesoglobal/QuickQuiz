"use client";

import React from "react";
import { detectCodeLanguage, tokenizeCode, TokenType } from "@/lib/syntaxHighlight";

interface QuizContentProps {
  text: string;
  variant?: "question" | "option" | "explanation" | "compact";
  className?: string;
}

type BlockSegment =
  | { type: "text"; content: string }
  | { type: "code"; lang?: string; content: string };

const CODE_STARTER_RE =
  /(?:[:?]\s+)(?=(?:(?:public|private|protected|static|final|abstract|synchronized|class|interface|void|int|long|double|float|boolean|char|byte|String|try|for|while|do|if|switch|new)\b|(?:FileInputStream|FileOutputStream|ByteArrayInputStream|ByteArrayOutputStream|DataInputStream|DataOutputStream|FileReader|FileWriter|BufferedReader|BufferedWriter|PrintWriter|InputStreamReader|OutputStreamWriter|Socket|ServerSocket|DatagramSocket|InetAddress|Thread|Runnable)\b))/g;

/**
 * Tự động xuống dòng và thụt lề cho các đoạn code dạng ngoặc nhọn bị nén trên 1 dòng
 */
function formatSingleLineCode(rawCode: string): string {
  const code = rawCode.trim();
  if (!code || code.includes("\n")) return code;

  const semicolonCount = (code.match(/;/g) || []).length;
  const hasBlockBraces =
    /\{[\s\S]*\}/.test(code) &&
    !/^\s*[a-zA-Z0-9_\[\]]+\s+[a-zA-Z0-9_]+\s*=\s*\{[^;{}]*\}\s*;?\s*$/.test(code);

  if (!hasBlockBraces && semicolonCount < 2) return code;

  let out = "";
  let indent = 0;
  let parenDepth = 0;
  let inString: '"' | "'" | null = null;
  let i = 0;

  const pushNewLine = (level: number) => {
    out = out.replace(/[ \t]+$/, "");
    if (out.endsWith("\n")) {
      out += "  ".repeat(Math.max(0, level));
    } else {
      out += "\n" + "  ".repeat(Math.max(0, level));
    }
  };

  while (i < code.length) {
    const ch = code[i];

    // Giữ nguyên nội dung bên trong chuỗi ký tự
    if (inString) {
      out += ch;
      if (ch === "\\" && i + 1 < code.length) {
        out += code[i + 1];
        i += 2;
        continue;
      }
      if (ch === inString) inString = null;
      i++;
      continue;
    }

    if (ch === '"' || ch === "'") {
      inString = ch;
      out += ch;
      i++;
      continue;
    }

    // Giữ nguyên phần chú thích dòng // ở cuối
    if (ch === "/" && code[i + 1] === "/") {
      out += code.slice(i);
      break;
    }

    if (ch === "(") {
      parenDepth++;
      out += ch;
      i++;
      continue;
    }
    if (ch === ")") {
      parenDepth = Math.max(0, parenDepth - 1);
      out += ch;
      i++;
      continue;
    }

    if (ch === "{") {
      // Giữ nguyên mảng khởi tạo ngắn kiểu {65, 66, 67} trên 1 dòng
      const closeIdx = code.indexOf("}", i);
      if (closeIdx !== -1) {
        const inside = code.slice(i + 1, closeIdx);
        if (!inside.includes(";") && !inside.includes("{")) {
          out += code.slice(i, closeIdx + 1);
          i = closeIdx + 1;
          continue;
        }
      }
      out = out.replace(/[ \t]+$/, "") + " {";
      indent++;
      pushNewLine(indent);
      while (i + 1 < code.length && code[i + 1] === " ") i++;
      i++;
      continue;
    }

    if (ch === "}") {
      indent = Math.max(0, indent - 1);
      out = out.replace(/\n[ \t]*$/, "");
      pushNewLine(indent);
      out += "}";
      const rest = code.slice(i + 1).trimStart();
      if (/^(?:else|catch|finally|while)\b/.test(rest)) {
        out += " ";
      } else if (rest.length > 0 && !rest.startsWith(";")) {
        pushNewLine(indent);
      }
      while (i + 1 < code.length && code[i + 1] === " ") i++;
      i++;
      continue;
    }

    // Chỉ xuống dòng sau dấu ; khi không nằm trong tiêu đề vòng lặp for(...)
    if (ch === ";" && parenDepth === 0) {
      out += ";";
      const rest = code.slice(i + 1).trimStart();
      if (rest.length > 0 && !rest.startsWith("}") && !rest.startsWith("//")) {
        pushNewLine(indent);
      } else if (rest.startsWith("//")) {
        out += " ";
      }
      while (i + 1 < code.length && code[i + 1] === " ") i++;
      i++;
      continue;
    }

    out += ch;
    i++;
  }

  return out.trim();
}

/**
 * Tách các đoạn code nhiều lệnh viết liền không có dấu ``` ra khỏi lời dẫn câu hỏi
 */
function extractUnquotedCode(text: string): BlockSegment[] {
  CODE_STARTER_RE.lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = CODE_STARTER_RE.exec(text)) !== null) {
    const splitPos = match.index + match[0].length;
    const prefix = text.slice(0, match.index + 1).trimEnd();
    const candidate = text.slice(splitPos);

    let braceDepth = 0;
    let inStr: '"' | "'" | null = null;
    let endIdx = -1;
    let sawBlock = false;
    let semiCount = 0;

    for (let i = 0; i < candidate.length; i++) {
      const ch = candidate[i];
      if (inStr) {
        if (ch === "\\" && i + 1 < candidate.length) {
          i++;
          continue;
        }
        if (ch === inStr) inStr = null;
        continue;
      }
      if (ch === '"' || ch === "'") {
        inStr = ch;
        continue;
      }
      if (ch === "/" && candidate[i + 1] === "/") break;
      if (ch === "{") {
        braceDepth++;
        sawBlock = true;
      }
      if (ch === "}") {
        braceDepth = Math.max(0, braceDepth - 1);
        if (braceDepth === 0 && sawBlock) {
          const after = candidate.slice(i + 1);
          if (!/^\s*(?:else|catch|finally|while)\b/.test(after)) {
            const trimmedAfter = after.trimStart();
            if (
              /^(?:[A-ZÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴÈÉẸẺẼÊỀẾỆỂỄÌÍỊỈĨÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠÙÚỤỦŨƯỪỨỰỬỮỲÝỴỶỸĐ][a-zà-ỹ]+\s+|Nếu\b|Khi\b|Với\b|Trong\b|Tại\b|Vì\b|Điều\b|Kết\b|Giá\b|Đoạn\b|Phát\b|Hãy\b|Hỏi\b|Giả\b|Sau\b|Ở\b)/.test(
                trimmedAfter
              )
            ) {
              endIdx = i + 1;
              break;
            }
          }
        }
      }
      if (ch === ";" && braceDepth === 0) {
        semiCount++;
        const after = candidate.slice(i + 1).trimStart();
        if (
          after.length > 0 &&
          /^(?:Nếu|Khi|Với|Trong|Tại|Vì|Điều|Kết|Giá|Đoạn|Phát|Hãy|Hỏi|Giả|Sau|Ở|Cho|Xét|Biết|Hàm|Phương|Lệnh|Dòng|Biến|Theo)\b/.test(
            after
          )
        ) {
          endIdx = i + 1;
          break;
        }
      }
    }

    const codePart = (endIdx === -1 ? candidate : candidate.slice(0, endIdx)).trim();
    const tailPart = endIdx === -1 ? "" : candidate.slice(endIdx).trim();
    const isRealCode =
      (sawBlock && (codePart.includes(";") || codePart.includes("("))) ||
      semiCount >= 2 ||
      (semiCount >= 1 && codePart.includes("//"));

    if (isRealCode && codePart.length >= 20) {
      const formatted = formatSingleLineCode(codePart);
      const result: BlockSegment[] = [];
      if (prefix) result.push({ type: "text", content: prefix });
      result.push({ type: "code", lang: detectCodeLanguage(formatted), content: formatted });
      if (tailPart) result.push({ type: "text", content: tailPart });
      return result;
    }
  }

  return [{ type: "text", content: text }];
}

/**
 * Tách văn bản thành các block text và code block (```...``` hoặc unquoted code block)
 */
function parseContentBlocks(rawText: string, allowAutoCodeBlock: boolean): BlockSegment[] {
  const fencedRe = /```([a-zA-Z0-9_+-]*)[ \t]*\n?([\s\S]*?)```/g;
  const blocks: BlockSegment[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = fencedRe.exec(rawText)) !== null) {
    if (match.index > lastIndex) {
      const before = rawText.slice(lastIndex, match.index).trim();
      if (before) {
        blocks.push(...(allowAutoCodeBlock ? extractUnquotedCode(before) : [{ type: "text" as const, content: before }]));
      }
    }
    const lang = match[1]?.trim() || undefined;
    const rawCode = (match[2] || "").trim();
    if (rawCode) {
      blocks.push({ type: "code", lang, content: formatSingleLineCode(rawCode) });
    }
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < rawText.length) {
    const remaining = rawText.slice(lastIndex).trim();
    if (remaining) {
      blocks.push(...(allowAutoCodeBlock ? extractUnquotedCode(remaining) : [{ type: "text" as const, content: remaining }]));
    }
  }

  return blocks.length > 0 ? blocks : [{ type: "text", content: rawText }];
}

/**
 * Render một đoạn văn bản có thể chứa inline code (`...`)
 */
function renderInlineCodeSegments(
  text: string,
  variant: "question" | "option" | "explanation" | "compact",
  allowPromotedBlock: boolean
): React.ReactNode {
  const tokens = text.split(/(`[^`\n]+`)/g);

  const inlineCodeClass =
    variant === "option"
      ? "px-1.5 py-0.5 mx-0.5 rounded-md font-mono text-[0.88em] font-semibold bg-black/5 dark:bg-white/10 border border-black/10 dark:border-white/15"
      : variant === "explanation"
      ? "px-1.5 py-0.5 mx-0.5 rounded-md font-mono text-[0.9em] font-semibold bg-blue-100/90 dark:bg-blue-900/60 text-blue-950 dark:text-sky-200 border border-blue-200 dark:border-blue-800"
      : "px-1.5 py-0.5 mx-0.5 rounded-md font-mono text-[0.88em] font-semibold bg-slate-100 dark:bg-slate-800 text-indigo-700 dark:text-sky-300 border border-slate-200 dark:border-slate-700";

  return tokens.map((token, idx) => {
    if (token.startsWith("`") && token.endsWith("`") && token.length >= 2) {
      const inner = token.slice(1, -1);
      // Nếu là đoạn code dài có cặp {} và dấu ; nằm trong backtick đơn ở câu hỏi -> tách thành khối code dễ đọc
      if (allowPromotedBlock && inner.length >= 45 && /\{[\s\S]*\}/.test(inner) && inner.includes(";")) {
        return <CodeBlockBox key={idx} code={formatSingleLineCode(inner)} />;
      }
      return (
        <code key={idx} className={inlineCodeClass}>
          {inner}
        </code>
      );
    }
    return <React.Fragment key={idx}>{token}</React.Fragment>;
  });
}

const TOKEN_COLORS: Record<TokenType, string> = {
  comment: "text-slate-400 italic",
  string: "text-amber-300",
  keyword: "text-fuchsia-400 font-medium",
  type: "text-cyan-300",
  function: "text-yellow-200",
  number: "text-emerald-300",
  annotation: "text-amber-400",
  brace: "text-sky-300",
  operator: "text-slate-300",
  plain: "text-slate-100",
};

function CodeBlockBox({ code, lang }: { code: string; lang?: string }) {
  const detectedLang = detectCodeLanguage(code, lang);
  const tokens = tokenizeCode(code, detectedLang);

  return (
    <div className="my-2.5 rounded-xl overflow-hidden border border-slate-300 dark:border-slate-700/80 bg-slate-900 dark:bg-[#0b1120] shadow-sm text-left font-normal">
      <div className="flex items-center justify-between px-3.5 py-1.5 bg-slate-800/90 dark:bg-slate-900/95 border-b border-slate-700/80">
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-rose-500/80" />
          <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/80" />
        </div>
        <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400">
          {detectedLang}
        </span>
      </div>
      <pre className="p-3.5 overflow-x-auto text-xs sm:text-[13px] leading-relaxed font-mono whitespace-pre">
        <code>
          {tokens.map((tok, idx) => (
            <span key={idx} className={TOKEN_COLORS[tok.type]}>
              {tok.value}
            </span>
          ))}
        </code>
      </pre>
    </div>
  );
}

/**
 * Component hiển thị nội dung câu hỏi, đáp án và giải thích với hỗ trợ định dạng Code Block & Inline Code
 */
export default function QuizContent({ text, variant = "question", className = "" }: QuizContentProps) {
  if (!text) return null;

  const allowBlock = variant === "question" || variant === "explanation";
  const blocks = parseContentBlocks(text, variant === "question");

  // Nếu chỉ có 1 khối text thuần (không có fenced/unquoted code block), render inline gọn nhẹ
  if (blocks.length === 1 && blocks[0].type === "text") {
    return (
      <span className={`whitespace-pre-line ${className}`}>
        {renderInlineCodeSegments(blocks[0].content, variant, variant === "question")}
      </span>
    );
  }

  return (
    <div className={`space-y-1.5 ${className}`}>
      {blocks.map((block, idx) =>
        block.type === "code" ? (
          allowBlock ? (
            <CodeBlockBox key={idx} code={block.content} lang={block.lang} />
          ) : (
            <code
              key={idx}
              className="px-1.5 py-0.5 rounded-md font-mono text-[0.88em] font-semibold bg-black/5 dark:bg-white/10"
            >
              {block.content}
            </code>
          )
        ) : (
          <div key={idx} className="whitespace-pre-line">
            {renderInlineCodeSegments(block.content, variant, variant === "question")}
          </div>
        )
      )}
    </div>
  );
}
