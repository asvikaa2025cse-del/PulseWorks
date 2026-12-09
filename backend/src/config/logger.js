import { appendFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const logsDirectory = resolve(here, "../../logs");
const combinedLog = resolve(logsDirectory, "combined.log");
const errorLog = resolve(logsDirectory, "error.log");

mkdirSync(logsDirectory, { recursive: true });
appendFileSync(combinedLog, "", "utf8");
appendFileSync(errorLog, "", "utf8");

function write(level, message, details) {
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    message: message instanceof Error ? message.message : String(message),
    ...(details === undefined ? {} : { details }),
  };
  const line = `${JSON.stringify(entry)}\n`;
  appendFileSync(combinedLog, line, "utf8");
  if (level === "error") appendFileSync(errorLog, line, "utf8");
}

const logger = {
  info: (message, details) => write("info", message, details),
  warn: (message, details) => write("warn", message, details),
  error: (message, details) => write("error", message, details),
};

export { combinedLog, errorLog };
export default logger;
