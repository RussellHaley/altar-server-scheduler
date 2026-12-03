import type { Prisma } from "@prisma/client";

export type Column = string | number | boolean | null;
export type Row = Record<string, Column>;
export type Issue = { code: string; message: string; rowId?: string };
export type Plan = {
  changes: Row[];
  unchanged: Row[];
  issues: Issue[];
  warnings: Issue[];
  revision?: Prisma.InputJsonValue;
};
export function plan(): Plan {
  return { changes: [], unchanged: [], issues: [], warnings: [] };
}
export function issue(result: Plan, code: string, message: string, rowId?: string) {
  result.issues.push({ code, message, ...(rowId ? { rowId } : {}) });
}
export type Apply = (tx: Prisma.TransactionClient, actorId: string) => Promise<Row[]>;
export type Planned = { preview: Plan; apply: Apply };

export function result(preview: Plan, apply: Apply): Planned {
  return { preview, apply };
}
