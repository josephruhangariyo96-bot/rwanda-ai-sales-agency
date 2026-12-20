export type OpportunitySourceCheckStatus = "error" | "unreachable" | "redirected" | "reachable";

/**
 * A source check is complete only when the configured official URL responds
 * directly. Redirects require review because they may lead to a login page,
 * regional destination, or changed source.
 */
export function countIncompleteSourceChecks(
  results: Array<{ status: OpportunitySourceCheckStatus }>,
): number {
  return results.filter((result) => result.status !== "reachable").length;
}
