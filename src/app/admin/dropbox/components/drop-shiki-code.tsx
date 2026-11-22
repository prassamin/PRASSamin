"use client";

import React, { useEffect, useState } from "react";
import type { BundledLanguage } from "shiki";

type Highlighter = Awaited<
  ReturnType<(typeof import("shiki"))["createHighlighter"]>
>;

let highlighterPromise: Promise<Highlighter> | null = null;

function getHighlighter(): Promise<Highlighter> {
  if (!highlighterPromise) {
    highlighterPromise = import("shiki").then(({ createHighlighter }) =>
      createHighlighter({
        themes: ["one-dark-pro"],
        langs: ["c", "cpp", "typescript", "javascript", "python", "json", "bash"],
      }),
    );
  }
  return highlighterPromise;
}

/**
 * Heuristic detector to determine if a plain text drop is programming code
 * and which Shiki language to use for syntax highlighting.
 * Returns `null` for ordinary prose/notes.
 */
export function detectCodeLanguage(text: string): BundledLanguage | null {
  const trimmed = text.trim();
  if (!trimmed || trimmed.length < 8) return null;

  // JSON object / array
  if (
    (trimmed.startsWith("{") && trimmed.endsWith("}")) ||
    (trimmed.startsWith("[") && trimmed.endsWith("]"))
  ) {
    try {
      JSON.parse(trimmed);
      return "json";
    } catch {
      // Not valid JSON, continue checking code patterns
    }
  }

  // C / C++
  if (
    /#include\s*<[^>]+>|#include\s*"[^"]+"/.test(trimmed) ||
    /\b(printf|scanf)\s*\(/.test(trimmed) ||
    /\bint\s+main\s*\(/.test(trimmed)
  ) {
    if (/\b(std::|cout|cin|vector<|namespace\s+\w+|nullptr)\b/.test(trimmed)) {
      return "cpp";
    }
    return "c";
  }

  // C-style typed functions/loops (e.g. `int count(int num) { ... }`)
  if (
    /\b(int|void|char|float|double|long|bool)\s+[a-zA-Z_]\w*\s*\([^)]*\)\s*\{/.test(
      trimmed,
    )
  ) {
    return "c";
  }

  // Rust
  if (
    /\bfn\s+[a-zA-Z_]\w*\s*\(/.test(trimmed) &&
    (/\blet\s+mut\b/.test(trimmed) ||
      /\bprintln!\s*\(/.test(trimmed) ||
      /->\s*\w+/.test(trimmed))
  ) {
    return "rust";
  }

  // Go
  if (
    /\bpackage\s+main\b/.test(trimmed) ||
    (/\bfunc\s+[a-zA-Z_]\w*\s*\(/.test(trimmed) &&
      (/:=/.test(trimmed) || /\bfmt\./.test(trimmed)))
  ) {
    return "go";
  }

  // Java
  if (
    /\bpublic\s+(class|static\s+void\s+main)\b/.test(trimmed) ||
    /\bSystem\.out\.println\b/.test(trimmed)
  ) {
    return "java";
  }

  // TypeScript / TSX
  if (
    /\b(interface|type)\s+[A-Z]\w*\s*[={<]/.test(trimmed) ||
    /:\s*(string|number|boolean|Record<|Promise<|React\.)\b/.test(trimmed)
  ) {
    return /<[A-Z]\w*[\s/>]/.test(trimmed) ? "tsx" : "typescript";
  }

  // JavaScript / JSX
  if (
    /\b(const|let|var)\s+[a-zA-Z_$][\w$]*\s*=/.test(trimmed) ||
    /\b(async\s+)?function\s+[a-zA-Z_$][\w$]*\s*\(/.test(trimmed) ||
    /\bconsole\.(log|error|warn)\s*\(/.test(trimmed) ||
    /=>\s*\{/.test(trimmed) ||
    /^\s*(import|export)\s+.+\bfrom\s+["'][^"']+["']/m.test(trimmed)
  ) {
    return /<[A-Z]\w*[\s/>]/.test(trimmed) ? "jsx" : "javascript";
  }

  // Python
  if (
    /^\s*def\s+[a-zA-Z_]\w*\s*\([^)]*\)\s*:/m.test(trimmed) ||
    /^\s*class\s+[A-Z]\w*(\([^)]*\))?\s*:/m.test(trimmed) ||
    /^\s*from\s+\S+\s+import\s+\S+/m.test(trimmed) ||
    /\bif\s+__name__\s*==\s*["']__main__["']\s*:/.test(trimmed)
  ) {
    return "python";
  }

  // SQL
  if (
    /\bSELECT\b[\s\S]+\bFROM\b/i.test(trimmed) ||
    /\b(INSERT\s+INTO|CREATE\s+TABLE|ALTER\s+TABLE|UPDATE\s+\w+\s+SET)\b/i.test(
      trimmed,
    )
  ) {
    return "sql";
  }

  // HTML
  if (
    /<!DOCTYPE\s+html>/i.test(trimmed) ||
    (/<(div|span|html|head|body|section|main|form|button|script)\b[^>]*>/i.test(
      trimmed,
    ) &&
      /<\/[a-z]+>/i.test(trimmed))
  ) {
    return "html";
  }

  // CSS
  if (
    /[.#@]?[a-zA-Z_-][\w-]*\s*\{[\s\S]*?(display|color|background|margin|padding|font-size)\s*:[^}]+}/i.test(
      trimmed,
    )
  ) {
    return "css";
  }

  // Shell / Bash
  if (
    /^#!\/bin\/(ba)?sh|^#!\/usr\/bin\/env\s+(ba)?sh/m.test(trimmed) ||
    /^\s*(bun|npm|pnpm|yarn|git|docker|kubectl|curl|sudo|chmod|export)\s+\S+/m.test(
      trimmed,
    )
  ) {
    return "bash";
  }

  return null;
}

export const DropShikiCode: React.FC<{
  code: string;
  lang: BundledLanguage;
}> = ({ code, lang }) => {
  const [html, setHtml] = useState("");

  useEffect(() => {
    let alive = true;

    const run = async () => {
      try {
        const hl = await getHighlighter();
        if (!hl.getLoadedLanguages().includes(lang)) {
          await hl.loadLanguage(lang);
        }
        if (!alive) return;
        const out = hl.codeToHtml(code, {
          lang,
          theme: "one-dark-pro",
        });
        if (alive) setHtml(out);
      } catch {
        if (alive) setHtml("");
      }
    };

    void run();
    return () => {
      alive = false;
    };
  }, [code, lang]);

  if (html) {
    return (
      <div
        data-lenis-prevent
        className="w-full max-w-full font-mono text-xs sm:text-[13px] leading-relaxed! [&_pre.shiki]:whitespace-pre-wrap! [&_pre.shiki]:wrap-break-word! [&_pre.shiki]:w-full! [&_code]:whitespace-pre-wrap! [&_code]:wrap-break-word! [&_.shiki]:bg-transparent! [&_span]:px-0!"
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  }

  return (
    <pre 
      data-lenis-prevent
    className="w-full text-xs sm:text-[13px] text-neutral-200 font-mono whitespace-pre-wrap wrap-break-word leading-relaxed">
      {code}
    </pre>
  );
};
