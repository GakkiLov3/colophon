/** 把 alt 里的换行压成空格并转义反斜杠 / [ / ]，避免写坏 ![](...) 语法 */
export function escapeImageAlt(alt: string): string {
  return alt
    .replace(/\r?\n|\r/g, " ")
    .replace(/\\/g, "\\\\")
    .replace(/\[/g, "\\[")
    .replace(/\]/g, "\\]")
    .trim();
}

export function imageMarkdown(path: string, alt = ""): string {
  const clean = escapeImageAlt(alt);
  return clean ? `![${clean}](${path})` : `![](${path})`;
}
