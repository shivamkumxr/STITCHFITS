/**
 * Cleans model-generated responses into natural, readable plain conversational text.
 * Removes Markdown headings, tables, code blocks, raw HTML/SVG/XML tags, JSON dumps,
 * decorative rules, and excess whitespace while preserving INR currency, measurements,
 * product names, and standard punctuation.
 */

const EMOJI_EXCESS_REGEX = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu;

export function sanitizeAiReply(
  raw: string | null | undefined,
  fallback = "I can help you explore STITCHFITS styles, sizing, or outfits. What are you looking for today?"
): string {
  if (!raw || typeof raw !== "string") return fallback;

  let text = raw;

  // 1. Decode common escaped sequences if a JSON-encoded string slipped through
  text = text
    .replace(/\\n/g, "\n")
    .replace(/\\t/g, " ")
    .replace(/\\"/g, '"');

  // 2. Remove fenced code blocks completely if they wrap code/json/svg, else unwrap prose
  text = text.replace(/```(?:json|html|xml|svg|javascript|typescript|ts|js|python|bash|sh)?\s*([\s\S]*?)```/gi, (_m, inner: string) => {
    const trimmed = String(inner || "").trim();
    if (!trimmed) return "";
    if (/^[{\[<]/.test(trimmed)) return "";
    return trimmed;
  });
  // Handle unclosed fenced blocks cleanly
  text = text.replace(/```(?:json|html|xml|svg|javascript|typescript|ts|js|python|bash|sh)?[\s\S]*$/gi, "");

  // 3. Remove complete AND unclosed <svg>...</svg> or <style>/<script> blocks before stripping remaining tags
  text = text.replace(/<(svg|script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, " ");
  text = text.replace(/<(svg|script|style)\b[\s\S]*$/gi, " ");
  // Strip any remaining HTML/XML tags while keeping visible inner text
  text = text.replace(/<\/?[a-zA-Z][^>]*>/g, " ");
  // Remove standalone stray "svg" token lines left over from raw icon/markup output
  text = text.replace(/^\s*svg\s*$/gim, "");

  // 4. Remove standalone JSON object/array blocks if returned verbatim
  text = text.replace(/^\s*[\[{][\s\S]*?[\]}]\s*$/gm, (block) => {
    try {
      const parsed = JSON.parse(block);
      if (parsed && typeof parsed === "object") {
        if (typeof (parsed as { reply?: unknown }).reply === "string") {
          return (parsed as { reply: string }).reply;
        }
        return "";
      }
    } catch {
      // Not valid JSON, keep prose intact
    }
    return block;
  });

  // 5. Remove Markdown tables (header/data pipe rows & separator rows like |---|---|)
  const lines = text.split(/\r?\n/);
  const cleanedLines: string[] = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    // Skip table separator rows (|---|---| or :---:)
    if (/^\|?[\s:-]*\|[\s|:-]*$/.test(line) && line.includes("-")) {
      continue;
    }
    // Skip Markdown table rows that start and end with pipes or contain 2+ pipes
    if ((line.startsWith("|") && line.endsWith("|")) || (line.match(/\|/g) || []).length >= 2) {
      continue;
    }
    // Skip horizontal decorative rules (---, ***, ___)
    if (/^([-*_])\1{2,}$/.test(line)) {
      continue;
    }

    let cleaned = line;

    // Strip Markdown headings (### Heading -> Heading)
    cleaned = cleaned.replace(/^#{1,6}\s+/, "");

    // Strip list prefixes (- item, * item, • item, 1. item) to smooth sentence lines
    cleaned = cleaned.replace(/^(?:[-*+•]|\d+[.)])\s+/, "");

    // Remove Markdown image syntax completely ![alt](url) so no stray ! or image URL appears
    cleaned = cleaned.replace(/!\[[^\]]*\]\([^)]+\)/g, "");

    // Convert Markdown links [Label](url) -> Label
    cleaned = cleaned.replace(/\[([^\]]+)\]\((?:https?:\/\/|\/)[^)]+\)/g, "$1");

    // Strip raw URLs (including localhost URLs, external links, or /images/... paths) from conversational prose
    cleaned = cleaned.replace(/https?:\/\/[^\s)>"']+/gi, "");
    cleaned = cleaned.replace(/(?:^|\s)\/(?:images|product|looks|try-on|api)\/[^\s)>"']*/gi, " ");

    // Strip inline code backticks & emphasis markers (**bold**, __bold__, *italic*, _italic_)
    cleaned = cleaned.replace(/`([^`]+)`/g, "$1");
    cleaned = cleaned.replace(/\*\*([^*]+)\*\*/g, "$1");
    cleaned = cleaned.replace(/__([^_]+)__/g, "$1");
    cleaned = cleaned.replace(/(^|\s)\*([^*\n]+)\*(?=\s|[.,!?;:]|$)/g, "$1$2");
    cleaned = cleaned.replace(/(^|\s)_([^_\n]+)_(?=\s|[.,!?;:]|$)/g, "$1$2");
    // Remove leftover unmatched ** or __ tokens
    cleaned = cleaned.replace(/\*\*/g, "").replace(/__/g, "");

    // Strip emojis so tone remains clean editorial plain text
    cleaned = cleaned.replace(EMOJI_EXCESS_REGEX, "");

    // Collapse multiple spaces inside line
    cleaned = cleaned.replace(/\s{2,}/g, " ").trim();

    if (cleaned) {
      cleanedLines.push(cleaned);
    }
  }

  let result = cleanedLines.join("\n").replace(/\n{3,}/g, "\n\n").trim();

  // Guard against stray incomplete trailing markers or raw braces
  result = result.replace(/\s*[#*]+\s*$/g, "").trim();

  return result.length > 0 ? result : fallback;
}

/**
 * Prepares clean assistant text for Web Speech API synthesis without speaking symbols.
 */
export function sanitizeForSpeech(text: string): string {
  const plain = sanitizeAiReply(text, "");
  return plain
    .replace(/₹\s*([\d,]+)/g, "$1 rupees")
    .replace(/\//g, " or ")
    .replace(/[•|*_`#<>{}[\]]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
