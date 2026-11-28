import { revalidatePath } from "next/cache";
import { cloudinary } from "@/lib/storage/provider";
import { McpAuthContext } from "../auth";
import { ToolDefinition, CallToolResult } from "../protocol";

export const STORAGE_TOOLS: ToolDefinition[] = [
  {
    name: "list_files",
    description:
      "List stored media assets (images, banners, thumbnails, videos, documents) in portfolio storage with pagination and folder prefix filtering.",
    requiredScope: "read",
    inputSchema: {
      type: "object",
      properties: {
        prefix: {
          type: "string",
          description:
            "Folder prefix to list assets from. Defaults to 'pras/portfolio'. Common folders: 'pras/portfolio/images', 'pras/portfolio/blogs', 'pras/portfolio/projects'.",
        },
        resource_type: {
          type: "string",
          enum: ["image", "video", "raw", "auto"],
          description:
            "Filter by resource type: 'image' (default), 'video', 'raw', or 'auto'.",
        },
        max_results: {
          type: "number",
          description:
            "Maximum number of assets to return (1–100). Defaults to 30.",
        },
        next_cursor: {
          type: "string",
          description:
            "Pagination cursor from a previous list_files call to fetch the next page.",
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: "get_file",
    description:
      "Retrieve metadata, dimensions, file size, format, and CDN URLs for a specific asset in storage by its public_id.",
    requiredScope: "read",
    inputSchema: {
      type: "object",
      properties: {
        public_id: {
          type: "string",
          description:
            "The unique public ID of the asset (e.g. 'pras/portfolio/images/gemini_1795803862968').",
        },
        resource_type: {
          type: "string",
          enum: ["image", "video", "raw"],
          description:
            "Resource type: 'image' (default), 'video', or 'raw'.",
        },
      },
      required: ["public_id"],
      additionalProperties: false,
    },
  },
  {
    name: "upload_file",
    description:
      "Upload a media file, image, banner, or thumbnail to portfolio storage from a public web URL or base64 data URI. Returns the hosted secure CDN URL for use in blog posts, projects, or credentials. Requires write scope.",
    requiredScope: "write",
    inputSchema: {
      type: "object",
      properties: {
        file: {
          type: "string",
          description:
            "The asset payload to upload: either a publicly accessible HTTP/HTTPS URL (e.g. 'https://images.unsplash.com/...'), or a base64 Data URI ('data:image/png;base64,...').",
        },
        folder: {
          type: "string",
          description:
            "Destination folder path in storage. Defaults to 'pras/portfolio/images'.",
        },
        filename: {
          type: "string",
          description:
            "Optional custom file name / public_id slug (without extension).",
        },
        resource_type: {
          type: "string",
          enum: ["image", "video", "raw", "auto"],
          description:
            "Asset resource type: 'image' (default), 'video', 'raw', or 'auto'.",
        },
        tags: {
          type: "array",
          items: { type: "string" },
          description:
            "Optional array of descriptive tags to assign to the asset (e.g. ['thumbnail', 'blog', 'gemini']).",
        },
        overwrite: {
          type: "boolean",
          description:
            "Whether to overwrite an existing asset if the public_id already exists. Defaults to false.",
        },
      },
      required: ["file"],
      additionalProperties: false,
    },
  },
  {
    name: "delete_file",
    description:
      "Permanently delete a single media asset from portfolio storage by its public_id. Requires write scope.",
    requiredScope: "write",
    inputSchema: {
      type: "object",
      properties: {
        public_id: {
          type: "string",
          description:
            "The public ID of the file to delete (e.g. 'pras/portfolio/images/old_banner').",
        },
        resource_type: {
          type: "string",
          enum: ["image", "video", "raw"],
          description:
            "Resource type of the file: 'image' (default), 'video', or 'raw'.",
        },
      },
      required: ["public_id"],
      additionalProperties: false,
    },
  },
  {
    name: "delete_files",
    description:
      "Permanently batch-delete multiple media assets from portfolio storage by their public_ids. Requires write scope.",
    requiredScope: "write",
    inputSchema: {
      type: "object",
      properties: {
        public_ids: {
          type: "array",
          items: { type: "string" },
          description: "Array of public IDs to delete.",
        },
        resource_type: {
          type: "string",
          enum: ["image", "video", "raw"],
          description:
            "Resource type of the files: 'image' (default), 'video', or 'raw'.",
        },
      },
      required: ["public_ids"],
      additionalProperties: false,
    },
  },
  {
    name: "create_folder",
    description:
      "Create a new folder path in portfolio storage. Requires write scope.",
    requiredScope: "write",
    inputSchema: {
      type: "object",
      properties: {
        path: {
          type: "string",
          description:
            "The folder path to create (e.g. 'pras/portfolio/assets/icons').",
        },
      },
      required: ["path"],
      additionalProperties: false,
    },
  },
  {
    name: "delete_folder",
    description:
      "Delete a folder in portfolio storage. Requires write scope.",
    requiredScope: "write",
    inputSchema: {
      type: "object",
      properties: {
        path: {
          type: "string",
          description:
            "The folder path to delete (e.g. 'pras/portfolio/temp').",
        },
      },
      required: ["path"],
      additionalProperties: false,
    },
  },
];

export async function handleStorageTool(
  toolName: string,
  args: Record<string, unknown> = {},
  auth: McpAuthContext,
): Promise<CallToolResult> {
  const isWriteTool = [
    "upload_file",
    "delete_file",
    "delete_files",
    "create_folder",
    "delete_folder",
  ].includes(toolName);

  if (isWriteTool && !auth.scopes.includes("write")) {
    return {
      isError: true,
      content: [
        {
          type: "text",
          text: `Forbidden: Token '${auth.name}' does not possess 'write' scope required for '${toolName}'.`,
        },
      ],
    };
  }

  try {
    switch (toolName) {
      case "list_files": {
        const prefix =
          typeof args.prefix === "string" && args.prefix.trim()
            ? args.prefix.trim().replace(/^\/+|\/+$/g, "")
            : "pras/portfolio";
        const resourceType =
          typeof args.resource_type === "string" ? args.resource_type : "image";
        const maxResults = Math.min(
          Math.max(Number(args.max_results) || 30, 1),
          100,
        );
        const nextCursor =
          typeof args.next_cursor === "string" && args.next_cursor.trim()
            ? args.next_cursor.trim()
            : undefined;

        const res = await cloudinary.api.resources({
          type: "upload",
          prefix,
          resource_type: resourceType,
          max_results: maxResults,
          ...(nextCursor ? { next_cursor: nextCursor } : {}),
        });

        const files = (res.resources || []).map((r: any) => ({
          public_id: r.public_id,
          secure_url: r.secure_url,
          format: r.format,
          bytes: r.bytes,
          width: r.width,
          height: r.height,
          resource_type: r.resource_type,
          created_at: r.created_at,
          folder: r.asset_folder || prefix,
        }));

        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(
                {
                  count: files.length,
                  prefix,
                  files,
                  next_cursor: res.next_cursor || null,
                },
                null,
                2,
              ),
            },
          ],
        };
      }

      case "get_file": {
        const publicId = String(args.public_id || "").trim();
        if (!publicId) {
          return {
            isError: true,
            content: [{ type: "text", text: "Missing required argument: 'public_id'." }],
          };
        }

        const resourceType =
          typeof args.resource_type === "string" ? args.resource_type : "image";

        const res = await cloudinary.api.resource(publicId, {
          resource_type: resourceType,
        });

        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(
                {
                  public_id: res.public_id,
                  secure_url: res.secure_url,
                  url: res.url,
                  format: res.format,
                  bytes: res.bytes,
                  width: res.width,
                  height: res.height,
                  resource_type: res.resource_type,
                  created_at: res.created_at,
                  tags: res.tags || [],
                  folder: res.asset_folder || null,
                },
                null,
                2,
              ),
            },
          ],
        };
      }

      case "upload_file": {
        const file = String(args.file || "").trim();
        if (!file) {
          return {
            isError: true,
            content: [{ type: "text", text: "Missing required argument: 'file' (URL or base64 data URI)." }],
          };
        }

        const folder =
          typeof args.folder === "string" && args.folder.trim()
            ? args.folder.trim().replace(/^\/+|\/+$/g, "")
            : "pras/portfolio/images";

        const filename =
          typeof args.filename === "string" && args.filename.trim()
            ? args.filename.trim()
            : undefined;

        const resourceType =
          typeof args.resource_type === "string" ? args.resource_type : "auto";

        const tags = Array.isArray(args.tags)
          ? args.tags.map((t) => String(t).trim()).filter(Boolean)
          : undefined;

        const overwrite =
          typeof args.overwrite === "boolean" ? args.overwrite : false;

        // Upload directly via Cloudinary uploader (supports HTTP URL, Data URI, or raw base64)
        let uploadPayload = file;
        if (!file.startsWith("http://") && !file.startsWith("https://") && !file.startsWith("data:")) {
          // Assume raw base64 payload
          uploadPayload = `data:image/png;base64,${file}`;
        }

        const res = await cloudinary.uploader.upload(uploadPayload, {
          folder,
          ...(filename ? { public_id: filename } : {}),
          resource_type: resourceType as any,
          ...(tags?.length ? { tags } : {}),
          overwrite,
        });

        try {
          revalidatePath("/admin/storage");
        } catch {
          // Non-blocking
        }

        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(
                {
                  success: true,
                  message: "File uploaded successfully to portfolio storage.",
                  public_id: res.public_id,
                  secure_url: res.secure_url,
                  format: res.format,
                  bytes: res.bytes,
                  width: res.width,
                  height: res.height,
                  resource_type: res.resource_type,
                  created_at: res.created_at,
                },
                null,
                2,
              ),
            },
          ],
        };
      }

      case "delete_file": {
        const publicId = String(args.public_id || "").trim();
        if (!publicId) {
          return {
            isError: true,
            content: [{ type: "text", text: "Missing required argument: 'public_id'." }],
          };
        }

        const resourceType =
          typeof args.resource_type === "string" ? args.resource_type : "image";

        const res = await cloudinary.uploader.destroy(publicId, {
          resource_type: resourceType as any,
        });

        try {
          revalidatePath("/admin/storage");
        } catch {
          // Non-blocking
        }

        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(
                {
                  success: res.result === "ok",
                  public_id: publicId,
                  result: res.result,
                },
                null,
                2,
              ),
            },
          ],
        };
      }

      case "delete_files": {
        const publicIds = Array.isArray(args.public_ids)
          ? args.public_ids.map((id) => String(id).trim()).filter(Boolean)
          : [];

        if (publicIds.length === 0) {
          return {
            isError: true,
            content: [{ type: "text", text: "Missing or empty required argument: 'public_ids'." }],
          };
        }

        const resourceType =
          typeof args.resource_type === "string" ? args.resource_type : "image";

        const res = await cloudinary.api.delete_resources(publicIds, {
          resource_type: resourceType as any,
        });

        try {
          revalidatePath("/admin/storage");
        } catch {
          // Non-blocking
        }

        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(
                {
                  success: true,
                  deleted: res.deleted || {},
                  notFound: publicIds.filter((id) => res.deleted?.[id] === "not_found"),
                },
                null,
                2,
              ),
            },
          ],
        };
      }

      case "create_folder": {
        const path = String(args.path || "").trim();
        if (!path) {
          return {
            isError: true,
            content: [{ type: "text", text: "Missing required argument: 'path'." }],
          };
        }

        const cleanPath = path.replace(/^\/+|\/+$/g, "");
        const res = await cloudinary.api.create_folder(cleanPath);

        try {
          revalidatePath("/admin/storage");
        } catch {
          // Non-blocking
        }

        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({ success: true, folder: res }, null, 2),
            },
          ],
        };
      }

      case "delete_folder": {
        const path = String(args.path || "").trim();
        if (!path) {
          return {
            isError: true,
            content: [{ type: "text", text: "Missing required argument: 'path'." }],
          };
        }

        const cleanPath = path.replace(/^\/+|\/+$/g, "");
        const res = await cloudinary.api.delete_folder(cleanPath);

        try {
          revalidatePath("/admin/storage");
        } catch {
          // Non-blocking
        }

        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({ success: true, result: res }, null, 2),
            },
          ],
        };
      }

      default:
        return {
          isError: true,
          content: [{ type: "text", text: `Storage tool '${toolName}' not implemented.` }],
        };
    }
  } catch (error: any) {
    return {
      isError: true,
      content: [
        {
          type: "text",
          text: `Storage error in '${toolName}': ${error?.error?.message || error?.message || String(error)}`,
        },
      ],
    };
  }
}
