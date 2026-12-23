// CSV for admin report downloads. No server imports.

/** Put this in front of the file so Excel reads it as UTF-8. */
export const CSV_BOM = "﻿";

export type CsvColumn<T> = { header: string; value: (row: T) => unknown };

/**
 * One cell. Text that starts with = + - @ (or a tab or return) gets a ' in front, because Excel and Sheets
 * would run it as a formula (a user can pick any name). Real numbers and dates are written as they are.
 */
export function csvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? "" : value.toISOString();
  let text = typeof value === "string" ? value : String(value);
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv<T>(columns: CsvColumn<T>[], rows: T[]): string {
  const line = (cells: unknown[]) => cells.map(csvCell).join(",") + "\r\n";
  return line(columns.map((c) => c.header)) + rows.map((row) => line(columns.map((c) => c.value(row)))).join("");
}
