export type MathEvalResult =
  | { ok: true; value: number; normalized: string }
  | { ok: false; code: "empty" | "syntax" | "domain"; message_en: string; message_si: string };

export function evaluateMathExpression(rawInput: string): MathEvalResult;
export function isEquivalentExactAnswer(
  studentValue: number,
  answerKey: string,
  acceptedForms?: string[],
): boolean;

export type StructuredGradeResult = {
  ok: boolean;
  is_correct?: boolean;
  evaluated_value?: number | null;
  normalized?: string;
  approximate_rejected?: boolean;
  code?: string;
  attempt_consumed?: boolean;
  message_en?: string;
  message_si?: string;
};

export function gradeStructuredAnswer(
  rawInput: string,
  spec: {
    answer_type?: string;
    answer_key?: string;
    accepted_forms?: string[];
    tolerance?: number;
    exact_required?: boolean;
    required_unit?: string;
  },
): StructuredGradeResult;
