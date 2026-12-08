export function api(request: Request): Promise<Response>;
export function closeDb(): Promise<void>;
export function principal(
  request: Request,
  active?: boolean,
): Promise<
  { id: string; name: string; login: string; role: "owner" | "admin" | "student" } | undefined
>;
