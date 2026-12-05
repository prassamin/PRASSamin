import { NextResponse } from "next/server";
import { META_DESCRIPTION } from "@/config";
import { db } from "@/lib/db";
import { getBlogs } from "@/lib/get-blogs";
import { getProjects } from "@/lib/get-projects";
import { getSiteLinks } from "@/lib/get-site-links";
import { getOwnerCached, toPublicOwner } from "@/lib/github";
import { getOrigin } from "@/lib/url";

export const dynamic = "force-dynamic";

function formatMonthYear(date: Date | null | undefined): string {
  if (!date) return "Present";
  return date.toLocaleDateString("en-US", { month: "short", year: "numeric" });
}

export async function GET() {
  const [
    origin,
    ownerResult,
    socialLinks,
    projectsResult,
    blogsResult,
    experiences,
    educations,
  ] = await Promise.all([
    getOrigin(),
    getOwnerCached(),
    getSiteLinks("GLOBAL"),
    getProjects({ limit: "all", sortBy: "created_at", order: "desc" }),
    getBlogs({ limit: "all", sortBy: "created_at", order: "desc" }),
    db.experience.findMany({ orderBy: [{ start: "desc" }] }).catch(() => []),
    db.education.findMany({ orderBy: [{ start: "desc" }] }).catch(() => []),
  ]);

  const owner = toPublicOwner(ownerResult.owner);
  const name = owner?.name || "PRAS Samin";
  const bio = owner?.bio || META_DESCRIPTION;

  const toolCounts = new Map<string, number>();
  for (const project of projectsResult.projects) {
    if (Array.isArray(project.tools)) {
      for (const tool of project.tools) {
        const clean = String(tool).trim();
        if (clean) toolCounts.set(clean, (toolCounts.get(clean) ?? 0) + 1);
      }
    }
  }
  const topTools = Array.from(toolCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([tool, count]) => `${tool} (${count})`);

  const tagCounts = new Map<string, number>();
  for (const blog of blogsResult.blogs) {
    if (Array.isArray(blog.tags)) {
      for (const tag of blog.tags) {
        const clean = String(tag).trim();
        if (clean) tagCounts.set(clean, (tagCounts.get(clean) ?? 0) + 1);
      }
    }
  }
  const topTags = Array.from(tagCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([tag]) => tag);

  const lines: string[] = [
    `# ${name}`,
    "",
    `> ${bio}`,
    "",
    "## Quick Facts",
    `- Name: ${name}`,
    owner?.username ? `- Handle: @${owner.username}` : "",
    `- Role: Software Engineer & Open-Source Builder`,
    `- Website: ${origin}`,
    owner?.username ? `- GitHub: https://github.com/${owner.username}` : "",
    topTools.length > 0 ? `- Most-Used Tech Stack: ${topTools.join(", ")}` : "",
    topTags.length > 0 ? `- Writing Topics: ${topTags.join(", ")}` : "",
    projectsResult.projects.length > 0
      ? `- Notable Projects: ${projectsResult.projects.map((p) => p.title).join(", ")}`
      : "",
    "",
    "## Key Pages",
    `- [Home](${origin}/): Portfolio overview, featured projects, and writing`,
    `- [About](${origin}/about): Background, experience, and education`,
    `- [Projects](${origin}/projects): Open-source tools, libraries, and applications`,
    `- [Blog](${origin}/blogs): Technical articles, guides, and retrospectives`,
    `- [Resume](${origin}/resume): Printable resume`,
    "",
  ].filter((line) => line !== undefined);

  if (experiences.length > 0) {
    lines.push("## Experience");
    for (const exp of experiences) {
      const range = `${formatMonthYear(exp.start)} - ${formatMonthYear(exp.end)}`;
      const loc = exp.location ? ` (${exp.location})` : "";
      lines.push(`- **${exp.role}** at ${exp.company}${loc} (${range})`);
      if (exp.description?.trim()) {
        lines.push(`  ${exp.description.trim().replace(/\s+/g, " ")}`);
      }
    }
    lines.push("");
  }

  if (educations.length > 0) {
    lines.push("## Education");
    for (const edu of educations) {
      const range = `${formatMonthYear(edu.start)} - ${formatMonthYear(edu.end)}`;
      lines.push(`- **${edu.degree}** in ${edu.field} — ${edu.school} (${range})`);
      if (edu.description?.trim()) {
        lines.push(`  ${edu.description.trim().replace(/\s+/g, " ")}`);
      }
    }
    lines.push("");
  }

  if (projectsResult.projects.length > 0) {
    lines.push("## Projects");
    for (const project of projectsResult.projects) {
      const url = `${origin}/projects/${project.slug}.md`;
      const desc = project.description ? `: ${project.description}` : "";
      const tools =
        Array.isArray(project.tools) && project.tools.length > 0
          ? ` (Tech: ${project.tools.join(", ")})`
          : "";
      const extras = [
        project.github ? `GitHub: ${project.github}` : "",
        project.live ? `Live: ${project.live}` : "",
      ]
        .filter(Boolean)
        .join(" | ");
      lines.push(
        `- [${project.title}](${url})${desc}${tools}${extras ? ` — ${extras}` : ""}`,
      );
    }
    lines.push("");
  }

  if (blogsResult.blogs.length > 0) {
    lines.push("## Blog Posts");
    for (const blog of blogsResult.blogs) {
      const url = `${origin}/blogs/${blog.slug}.md`;
      const desc = blog.description ? `: ${blog.description}` : "";
      const tags =
        Array.isArray(blog.tags) && blog.tags.length > 0
          ? ` [${blog.tags.join(", ")}]`
          : "";
      lines.push(`- [${blog.title}](${url})${desc}${tags}`);
    }
    lines.push("");
  }

  if (socialLinks.length > 0) {
    lines.push("## Social & Contact");
    for (const link of socialLinks) {
      const handle = link.username ? ` (${link.username})` : "";
      lines.push(`- ${link.label}${handle}: ${link.targetUrl}`);
    }
    lines.push("");
  }

  return new NextResponse(lines.join("\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
