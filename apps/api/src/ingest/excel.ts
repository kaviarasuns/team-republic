import ExcelJS, { type Workbook } from "exceljs";
import { Effect } from "effect";
import { IngestError } from "./errors.ts";

export const newWorkbook = (): Workbook => new ExcelJS.Workbook();

export const loadWorkbook = (bytes: Uint8Array, fileName: string) =>
  Effect.tryPromise({
    try: async () => {
      const workbook = newWorkbook();
      await workbook.xlsx.load(Buffer.from(bytes) as never);
      return workbook;
    },
    catch: (cause) =>
      new IngestError({
        message: `Could not read ${fileName}: ${cause instanceof Error ? cause.message : String(cause)}`,
      }),
  });
