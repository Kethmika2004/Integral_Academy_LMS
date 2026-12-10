export type MathEvalResult =
  | { ok: true; value: number; normalized: string }
  | { ok: false; code: "empty" | "syntax" | "domain"; message_en: string; message_si: string };

export function evaluateMathExpression(rawInput: string): MathEvalResult;
export function isEquivalentExactAnswer(
  studentValue: number,
  answerKey: string,
  acceptedForms?: string[],
): boolean;
