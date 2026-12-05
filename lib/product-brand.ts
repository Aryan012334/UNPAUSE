/** Convert the former product name only at user-facing translation boundaries. */
export function productText(value: string): string {
  // Hyphenated/underscored names, domains and paths can be persisted or part
  // of a compatibility contract, so only replace the standalone brand word.
  return value.replace(/(?<![\w./-])flowplan(?![\w./-])/gi, "UNPAUSE");
}
