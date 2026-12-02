export type TokenType =
  | "comment"
  | "string"
  | "keyword"
  | "type"
  | "function"
  | "number"
  | "annotation"
  | "brace"
  | "operator"
  | "plain";

export interface CodeToken {
  type: TokenType;
  value: string;
}

export type DetectedLanguage = "java" | "python" | "sql" | "javascript" | "typescript" | "c" | "cpp" | "code";

const COMMON_KEYWORDS = new Set([
  "if", "else", "elif", "for", "while", "do", "switch", "case", "default", "break", "continue",
  "return", "try", "catch", "except", "finally", "throw", "throws", "raise",
  "class", "interface", "extends", "implements", "struct", "enum",
  "public", "private", "protected", "static", "final", "abstract", "synchronized", "volatile",
  "new", "this", "super", "self", "import", "from", "package", "export", "as",
  "def", "lambda", "pass", "yield", "with", "in", "is", "not", "and", "or",
  "function", "const", "let", "var", "async", "await", "typeof", "instanceof",
  "true", "false", "null", "undefined", "True", "False", "None", "void",
]);

const SQL_KEYWORDS = new Set([
  "SELECT", "FROM", "WHERE", "JOIN", "INNER", "LEFT", "RIGHT", "FULL", "OUTER", "ON",
  "INSERT", "INTO", "VALUES", "UPDATE", "SET", "DELETE", "CREATE", "ALTER", "DROP", "TABLE",
  "INDEX", "VIEW", "DATABASE", "PRIMARY", "KEY", "FOREIGN", "REFERENCES", "NOT", "NULL",
  "GROUP", "BY", "ORDER", "ASC", "DESC", "HAVING", "LIMIT", "DISTINCT", "AS", "AND", "OR",
  "IN", "LIKE", "BETWEEN", "IS", "UNION", "ALL", "COUNT", "SUM", "AVG", "MIN", "MAX",
]);

const BUILTIN_TYPES = new Set([
  "int", "long", "short", "byte", "char", "float", "double", "boolean", "bool",
  "str", "list", "dict", "tuple", "set", "object", "any", "number", "string", "unknown", "never",
  "String", "Integer", "Long", "Double", "Boolean", "Object", "System", "Math",
  "Thread", "Runnable", "Exception", "IOException", "EOFException", "UTFDataFormatException",
  "FileInputStream", "FileOutputStream", "ByteArrayInputStream", "ByteArrayOutputStream",
  "DataInputStream", "DataOutputStream", "FileReader", "FileWriter", "BufferedReader",
  "BufferedWriter", "PrintWriter", "InputStreamReader", "OutputStreamWriter", "InputStream", "OutputStream",
  "Socket", "ServerSocket", "DatagramSocket", "DatagramPacket", "InetAddress",
  "StringBuffer", "StringBuilder", "List", "ArrayList", "Map", "HashMap", "Set", "HashSet",
  "Promise", "Array", "Record", "VARCHAR", "INT", "INTEGER", "TEXT", "DATE", "DATETIME", "BOOLEAN",
]);

/**
 * Tự động nhận diện ngôn ngữ lập trình từ nội dung đoạn code
 */
export function detectCodeLanguage(code: string, explicitLang?: string): DetectedLanguage {
  if (explicitLang) {
    const clean = explicitLang.trim().toLowerCase();
    if (clean === "js") return "javascript";
    if (clean === "ts" || clean === "tsx" || clean === "jsx") return "typescript";
    if (clean === "py") return "python";
    if (["java", "python", "sql", "javascript", "typescript", "c", "cpp"].includes(clean)) {
      return clean as DetectedLanguage;
    }
  }

  // SQL
  if (/\b(?:SELECT\s+.+\s+FROM|INSERT\s+INTO|UPDATE\s+\w+\s+SET|DELETE\s+FROM|CREATE\s+TABLE)\b/i.test(code)) {
    return "sql";
  }

  // Java (đặc trưng mạnh: System.out, public static void, extends Thread, Stream/Socket, IOException)
  if (
    /\b(?:System\.(?:out|in|err)|public\s+(?:static\s+)?(?:class|void|int|String)|extends\s+Thread|implements\s+Runnable|FileInputStream|FileOutputStream|DataInputStream|DataOutputStream|ByteArrayInputStream|BufferedReader|FileReader|FileWriter|ServerSocket|IOException|synchronized\s*\()\b/.test(
      code
    )
  ) {
    return "java";
  }

  // Python (đặc trưng: def name(...):, elif, __init__, print(..., end=), range(, lambda )
  if (
    /(?:^|\n)\s*def\s+\w+\s*\([^)]*\)\s*:|(?:\belif\b|__init__|self\.|\bprint\s*\([^;]*\)(?!\s*;)|\brange\s*\(|\blambda\s+\w+)/.test(
      code
    )
  ) {
    return "python";
  }

  // C / C++
  if (/#include\s*<|std::|\b(?:printf|scanf|malloc|free|cout|cin)\b/.test(code)) {
    return /std::|\b(?:cout|cin|class\s+\w+)\b/.test(code) ? "cpp" : "c";
  }

  // TypeScript / JavaScript
  if (/\b(?:console\.log|const\s+\w+|let\s+\w+|async\s+function|=>\s*\{?)\b/.test(code)) {
    return /:\s*(?:string|number|boolean|void|any)\b|interface\s+\w+/.test(code) ? "typescript" : "javascript";
  }

  // Fallback nhẹ cho code có dấu ; và ngoặc nhọn kiểu Java/C
  if (/;\s*(?:$|\/\/|\n)/.test(code) && /\{[\s\S]*\}/.test(code)) {
    return "java";
  }

  return "code";
}

/**
 * Tách đoạn code thành danh sách token để tô màu cú pháp an toàn bằng React JSX
 */
export function tokenizeCode(code: string, lang: DetectedLanguage): CodeToken[] {
  const tokens: CodeToken[] = [];
  let i = 0;

  const push = (type: TokenType, value: string) => {
    if (!value) return;
    const last = tokens[tokens.length - 1];
    if (last && last.type === type && type === "plain") {
      last.value += value;
    } else {
      tokens.push({ type, value });
    }
  };

  while (i < code.length) {
    const ch = code[i];
    const next = code[i + 1];

    // 1. Chú thích dòng // ...
    if (ch === "/" && next === "/") {
      const end = code.indexOf("\n", i);
      const slice = end === -1 ? code.slice(i) : code.slice(i, end);
      push("comment", slice);
      i += slice.length;
      continue;
    }

    // 2. Chú thích khối /* ... */
    if (ch === "/" && next === "*") {
      const end = code.indexOf("*/", i + 2);
      const slice = end === -1 ? code.slice(i) : code.slice(i, end + 2);
      push("comment", slice);
      i += slice.length;
      continue;
    }

    // 3. Chú thích # ... (Python) hoặc -- ... (SQL)
    if ((ch === "#" && (lang === "python" || lang === "code")) || (ch === "-" && next === "-" && lang === "sql")) {
      const end = code.indexOf("\n", i);
      const slice = end === -1 ? code.slice(i) : code.slice(i, end);
      push("comment", slice);
      i += slice.length;
      continue;
    }

    // 4. Chuỗi ký tự ("...", '...', `...`)
    if (ch === '"' || ch === "'" || ch === "`") {
      let j = i + 1;
      while (j < code.length) {
        if (code[j] === "\\" && j + 1 < code.length) {
          j += 2;
          continue;
        }
        if (code[j] === ch) {
          j++;
          break;
        }
        if (code[j] === "\n" && ch !== "`") break;
        j++;
      }
      push("string", code.slice(i, j));
      i = j;
      continue;
    }

    // 5. Annotation / Decorator (@Override, @staticmethod)
    if (ch === "@" && /[a-zA-Z_]/.test(next || "")) {
      let j = i + 1;
      while (j < code.length && /[a-zA-Z0-9_]/.test(code[j])) j++;
      push("annotation", code.slice(i, j));
      i = j;
      continue;
    }

    // 6. Số (hex 0xFF, thập phân, số thực)
    if (/[0-9]/.test(ch) && (i === 0 || !/[a-zA-Z0-9_]/.test(code[i - 1]))) {
      const numMatch = code.slice(i).match(/^(?:0[xXbB][0-9a-fA-F_]+|\d+(?:\.\d+)?[fFdDlL]?)/);
      if (numMatch) {
        push("number", numMatch[0]);
        i += numMatch[0].length;
        continue;
      }
    }

    // 7. Định danh (từ khóa, kiểu dữ liệu, tên hàm, biến)
    if (/[a-zA-Z_$]/.test(ch)) {
      let j = i + 1;
      while (j < code.length && /[a-zA-Z0-9_$]/.test(code[j])) j++;
      const word = code.slice(i, j);

      // Kiểm tra xem ngay sau định danh (bỏ qua khoảng trắng) có dấu '(' không -> tên hàm/phương thức
      let k = j;
      while (k < code.length && code[k] === " ") k++;
      const isCall = code[k] === "(";

      if (lang === "sql" && SQL_KEYWORDS.has(word.toUpperCase())) {
        push("keyword", word);
      } else if (COMMON_KEYWORDS.has(word)) {
        push("keyword", word);
      } else if (BUILTIN_TYPES.has(word) || (/^[A-Z][a-zA-Z0-9_]*$/.test(word) && !isCall)) {
        // Class/Interface PascalCase (không phải hằng số toàn chữ hoa kiểu EOF)
        if (/^[A-Z0-9_]+$/.test(word) && word.length > 1) {
          push("number", word);
        } else {
          push("type", word);
        }
      } else if (isCall) {
        push("function", word);
      } else {
        push("plain", word);
      }

      i = j;
      continue;
    }

    // 8. Dấu ngoặc & toán tử
    if ("{}()[]".includes(ch)) {
      push("brace", ch);
      i++;
      continue;
    }

    if ("+-*/%=!<>&|^~?:;.,".includes(ch)) {
      push("operator", ch);
      i++;
      continue;
    }

    // Khoảng trắng và ký tự khác
    push("plain", ch);
    i++;
  }

  return tokens;
}
