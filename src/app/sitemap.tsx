import { source, projectSource } from "@/lib/source";
import { getOrigin } from "@/lib/url";
import { MetadataRoute } from "next";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const blogs = source.getPages().filter((b) => b.slugs.length > 0);
  const projects = projectSource.getPages().filter((p) => p.slugs.length > 0);
  const origin = await getOrigin();

  return [
    {
      url: origin,
      lastModified: new Date(),
      priority: 1,
    },
    {
      url: `${origin}/about`,
      lastModified: new Date(),
      priority: 0.9,
    },
    {
      url: `${origin}/projects`,
      lastModified: new Date(),
      priority: 0.9,
    },
    {
      url: `${origin}/blogs`,
      lastModified: new Date(),
      priority: 0.9,
    },
    {
      url: `${origin}/resume`,
      lastModified: new Date(),
      priority: 0.8,
    },
    ...blogs.map((blog) => ({
      url: `${origin}${blog.url}`,
      lastModified: blog.data.updatedAt || blog.data.createdAt || new Date(),
      priority: 0.8,
    })),
    ...projects.map((project) => ({
      url: `${origin}${project.url}`,
      lastModified:
        project.data.updatedAt || project.data.createdAt || new Date(),
      priority: 0.8,
    })),
  ];
}
