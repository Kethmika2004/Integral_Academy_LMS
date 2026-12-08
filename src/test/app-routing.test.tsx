import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
describe("App routing", () => {
  it.each([
    "/",
    "/login",
    "/signup",
    "/verify",
    "/recover",
    "/reset",
    "/mfa",
    "/student",
    "/classes",
    "/enrollments",
    "/papers",
    "/messages",
    "/profile",
    "/admin",
  ])("matches the exported route %s", (path) => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes(path);

    expect(matches.at(-1)?.routeId).toBe(path);
  });

  it("matches the shared post route /p/$postId", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    const matches = router.matchRoutes("/p/1");
    expect(matches.at(-1)?.routeId).toBe("/p/$postId");
  });
});
