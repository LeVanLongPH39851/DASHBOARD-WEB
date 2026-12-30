const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const ROOT_DIR = path.resolve(__dirname, "..");
const IGNORE_DIRS = new Set(["node_modules", ".git", "dist", "coverage"]);
const CONFLICT_MARKER_REGEX = /^(<<<<<<<|=======|>>>>>>>)\s/m;

function collectJsFiles(dir, result = []) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (IGNORE_DIRS.has(entry.name)) continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectJsFiles(fullPath, result);
    } else if (entry.isFile() && entry.name.endsWith(".js")) {
      result.push(fullPath);
    }
  }
  return result;
}

const files = collectJsFiles(ROOT_DIR);
let hasError = false;

for (const file of files) {
  const relPath = path.relative(ROOT_DIR, file);
  try {
    execFileSync(process.execPath, ["--check", file], { stdio: "pipe" });
  } catch (err) {
    console.error(`[LINT][SYNTAX ERROR] ${relPath}\n${err.stderr?.toString() || err.message}`);
    hasError = true;
  }

  const content = fs.readFileSync(file, "utf8");
  if (CONFLICT_MARKER_REGEX.test(content)) {
    console.error(`[LINT][CONFLICT MARKER] Phát hiện dấu conflict chưa xử lý trong ${relPath}`);
    hasError = true;
  }
}

if (hasError) {
  process.exit(1);
}

console.log(`[LINT] OK - Đã kiểm tra cú pháp ${files.length} file JavaScript trong api_gateway.`);
