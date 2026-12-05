import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { projectSource, source } from "@/lib/source";
import { getOrigin } from "@/lib/url";

function stripFrontmatter(raw: string): string {
  return raw.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, "").trim();
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ type: string; slug: string[] }> },
) {
  const { type, slug: slugParts } = await context.params;

  if (
    (type !== "blogs" && type !== "projects") ||
    !Array.isArray(slugParts) ||
    slugParts.length === 0
  ) {
    return new NextResponse("Not found", { status: 404 });
  }

  const page =
    type === "projects"
      ? projectSource.getPage(slugParts)
      : source.getPage(slugParts);

  if (!page || page.slugs.length === 0) {
    return new NextResponse("Not found", { status: 404 });
  }

  const contentRoot = path.resolve(process.cwd(), "content", type);
  const relFile = (page.path ?? "").replace(/^\/+/, "");
  const joinedSlug = slugParts.join("/");
  const candidateFiles = [
    ...(relFile ? [path.resolve(contentRoot, relFile)] : []),
    path.resolve(contentRoot, `${joinedSlug}.mdx`),
    path.resolve(contentRoot, `${joinedSlug}.md`),
  ];

  let rawMdx = "";
  for (const filePath of candidateFiles) {
    if (!filePath.startsWith(contentRoot + path.sep)) continue;
    try {
      rawMdx = await readFile(filePath, "utf8");
      break;
    } catch {
      // Try next candidate
    }
  }

  if (!rawMdx) {
    return new NextResponse("Not found", { status: 404 });
  }

  const origin = await getOrigin();
  const canonicalUrl = `${origin}/${type}/${page.slugs.join("/")}`;
  const data = page.data as Record<string, any>;

  const metaLines: string[] = [
    `# ${data.title ?? joinedSlug}`,
    "",
    data.description ? `> ${data.description}` : "",
    "",
    `- Canonical URL: ${canonicalUrl}`,
    `- Type: ${type === "projects" ? "Project" : "Blog Post"}`,
    data.createdAt
      ? `- Published: ${new Date(data.createdAt).toISOString().slice(0, 10)}`
      : "",
    data.updatedAt
      ? `- Updated: ${new Date(data.updatedAt).toISOString().slice(0, 10)}`
      : "",
    Array.isArray(data.tools) && data.tools.length > 0
      ? `- Tech Stack: ${data.tools.join(", ")}`
      : "",
    Array.isArray(data.tags) && data.tags.length > 0
      ? `- Tags: ${data.tags.join(", ")}`
      : "",
    data.github ? `- GitHub: ${data.github}` : "",
    data.live ? `- Live: ${data.live}` : "",
    "",
    "---",
    "",
    stripFrontmatter(rawMdx),
    "",
  ].filter((line) => line !== undefined);

  return new NextResponse(metaLines.join("\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
