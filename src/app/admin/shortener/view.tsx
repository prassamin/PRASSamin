"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Switch, cn, toast } from "@heroui/react";
import {
  LuActivity,
  LuCheck,
  LuCopy,
  LuExternalLink,
  LuMousePointerClick,
  LuPencil,
  LuPlus,
  LuRefreshCw,
  LuScissors,
  LuSearch,
  LuTrash2,
} from "react-icons/lu";
import { useConfirm } from "@/providers/confirm-provider";
import { Tooltip } from "@/components/ui/tooltip";
import { deleteShortLinkAction, toggleShortLinkActiveAction } from "./actions";
import type { AdminShortLink } from "./types";
import { ShortLinkFormModal } from "./components/short-link-form-modal";
import { ShortLinkAnalyticsModal } from "./components/short-link-analytics-modal";

interface ShortenerViewProps {
  initialLinks: AdminShortLink[];
}

type StatusFilter = "ALL" | "ACTIVE" | "PAUSED";

export const ShortenerView: React.FC<ShortenerViewProps> = ({
  initialLinks,
}) => {
  const router = useRouter();
  const { confirm } = useConfirm();

  const [links, setLinks] = useState<AdminShortLink[]>(initialLinks);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<StatusFilter>("ALL");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editingLink, setEditingLink] = useState<AdminShortLink | null>(null);
  const [analyticsLink, setAnalyticsLink] = useState<AdminShortLink | null>(
    null,
  );

  useEffect(() => {
    setLinks(initialLinks);
  }, [initialLinks]);

  const filteredLinks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return links.filter((link) => {
      if (filter === "ACTIVE" && !link.isActive) return false;
      if (filter === "PAUSED" && link.isActive) return false;

      if (!q) return true;
      return (
        link.code.toLowerCase().includes(q) ||
        link.targetUrl.toLowerCase().includes(q) ||
        (link.title?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [links, search, filter]);

  const handleRefresh = () => {
    setIsRefreshing(true);
    router.refresh();
    setTimeout(() => setIsRefreshing(false), 600);
  };

  const handleCopyShortUrl = async (link: AdminShortLink) => {
    const url = `${window.location.origin}/go/${link.code}`;
    await navigator.clipboard?.writeText(url);
    setCopiedId(link.id);
    toast.success("Short URL copied to clipboard");
    setTimeout(() => {
      setCopiedId((cur) => (cur === link.id ? null : cur));
    }, 1800);
  };

  const handleToggleActive = async (link: AdminShortLink, next: boolean) => {
    setLinks((prev) =>
      prev.map((item) =>
        item.id === link.id ? { ...item, isActive: next } : item,
      ),
    );
    try {
      await toggleShortLinkActiveAction(link.id, next);
      router.refresh();
    } catch (err: any) {
      setLinks((prev) =>
        prev.map((item) =>
          item.id === link.id ? { ...item, isActive: !next } : item,
        ),
      );
      toast.danger(err?.message || "Failed to update status.");
    }
  };

  const handleDelete = (link: AdminShortLink) => {
    if (link.linkedSocialLabel) {
      toast.danger(
        `Linked to social link "${link.linkedSocialLabel}". Delete it from Social Links instead.`,
      );
      return;
    }

    confirm({
      title: "Delete Short Link?",
      description: `Permanently delete /go/${link.code} and all ${link.totalClicks} recorded click events?`,
      isDanger: true,
      confirmText: "Delete",
      onConfirm: async () => {
        try {
          await deleteShortLinkAction(link.id);
          setLinks((prev) => prev.filter((item) => item.id !== link.id));
          toast.success("Short link deleted.");
          router.refresh();
        } catch (err: any) {
          toast.danger(err?.message || "Failed to delete short link.");
        }
      },
    });
  };

  const openCreateModal = () => {
    setEditingLink(null);
    setFormOpen(true);
  };

  return (
    <div className="space-y-6 sm:space-y-7 w-full">
      {/* Header matching DropsHeader */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-1">
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-3xl font-bold font-rethink text-white tracking-tight">
            URL Shortener
          </h1>
          <p className="text-xs sm:text-sm text-neutral-400 font-inter mt-1.5 leading-relaxed">
            Create branded short links and track analytics.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto lg:justify-end">
          <Tooltip content="Refresh short links" placement="top" noDelay>
            <button
              type="button"
              onClick={handleRefresh}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-neutral-800/60 border border-white/5 text-neutral-300 hover:text-white hover:bg-neutral-800/90 text-xs font-medium transition-colors cursor-pointer"
            >
              <LuRefreshCw
                className={cn("w-3.5 h-3.5", isRefreshing && "animate-spin")}
              />
              <span className="hidden sm:inline">Refresh</span>
            </button>
          </Tooltip>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs sm:text-sm font-semibold transition-all cursor-pointer shadow-md active:scale-95 bg-white hover:bg-neutral-200 text-neutral-950 shadow-white/10"
          >
            <LuPlus className="w-4 h-4" />
            <span>New Short Link</span>
          </button>
        </div>
      </div>

      {links.length === 0 ? (
        /* Empty State matching VaultSetupCard */
        <div className="py-10 flex items-center justify-center">
          <div className="relative w-full max-w-md rounded-[26px] border border-white/6 bg-neutral-900/75 backdrop-blur-2xl shadow-2xl overflow-hidden">
            <div
              className="absolute inset-x-0 top-0 h-px bg-[linear-gradient(90deg,rgba(0,0,0,0)_5%,rgba(255,255,255,0.35)_35%,rgb(255,255,255)_50%,rgba(255,255,255,0.35)_65%,rgba(0,0,0,0)_95%)] pointer-events-none"
              aria-hidden="true"
            />

            <div className="flex items-center justify-between px-4 pt-3.5 pb-2 select-none">
              <span className="text-xs font-medium text-neutral-400 font-inter">
                Shortener Setup
              </span>
              <span className="text-[11px] text-neutral-500 font-mono">
                /go/[code]
              </span>
            </div>

            <div className="mx-2 mb-2 p-6 rounded-3xl bg-neutral-800/50 border border-white/5 text-center space-y-5">
              <div className="mx-auto w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-neutral-200">
                <LuScissors className="w-6 h-6" />
              </div>

              <div className="space-y-1.5">
                <h3 className="text-xl font-bold font-rethink text-white tracking-tight">
                  No short links yet
                </h3>
                <p className="text-xs sm:text-sm text-neutral-400 font-inter leading-relaxed">
                  Create your first branded /go/ link to track clicks, unique
                  visitors, referrers, and devices.
                </p>
              </div>

              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center justify-center gap-2 rounded-full px-6 py-2.5 text-sm font-semibold transition-all cursor-pointer shadow-md active:scale-95 bg-white hover:bg-neutral-200 text-neutral-950 shadow-white/10"
              >
                <LuPlus className="w-4 h-4" />
                <span>Create Short Link</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Search & Status Filters */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <LuSearch className="w-4 h-4 text-neutral-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search slug, URL, or title..."
                className="h-10 w-full rounded-xl border border-white/5 bg-neutral-800/60 pl-10 pr-4 text-xs sm:text-sm text-white placeholder:text-neutral-500 outline-none focus:border-white/15"
              />
            </div>

            <div className="inline-flex items-center gap-1 p-1 rounded-2xl bg-neutral-800/60 border border-white/5 self-start">
              {(["ALL", "ACTIVE", "PAUSED"] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilter(tab)}
                  className={cn(
                    "px-3 py-1.5 rounded-xl text-xs font-medium transition-all cursor-pointer",
                    filter === tab
                      ? "bg-white text-neutral-950 font-semibold"
                      : "text-neutral-400 hover:text-white",
                  )}
                >
                  {tab === "ALL"
                    ? "All"
                    : tab === "ACTIVE"
                      ? "Active"
                      : "Paused"}
                </button>
              ))}
            </div>
          </div>

          {/* Links List */}
          {filteredLinks.length === 0 ? (
            <div className="rounded-2xl border border-white/8 bg-neutral-900/60 py-12 px-4 text-center space-y-1.5">
              <p className="text-sm font-semibold text-white">
                No matching short links
              </p>
              <p className="text-xs text-neutral-400">
                Try clearing your search or switching status filters.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredLinks.map((link) => (
                <div
                  key={link.id}
                  className={cn(
                    "group rounded-2xl border bg-neutral-800/60 px-4 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all duration-200",
                    link.isActive
                      ? "border-white/5 hover:bg-neutral-800/90 hover:border-white/8"
                      : "opacity-50",
                  )}
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        type="button"
                        onClick={() => handleCopyShortUrl(link)}
                        className="inline-flex items-center gap-1.5 text-sm font-mono font-semibold text-white hover:text-emerald-300 transition-colors cursor-pointer"
                      >
                        <span>/go/{link.code}</span>
                        {copiedId === link.id ? (
                          <LuCheck className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <LuCopy className="w-3.5 h-3.5 text-neutral-500" />
                        )}
                      </button>

                      {link.title && (
                        <span className="text-xs font-medium text-neutral-300">
                          · {link.title}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-3 flex-wrap text-[11px] text-neutral-500">
                      <a
                        href={link.targetUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-mono truncate hover:text-neutral-300 inline-flex items-center gap-1 max-w-xs sm:max-w-lg"
                      >
                        <span className="truncate">{link.targetUrl}</span>
                        <LuExternalLink className="w-2.5 h-2.5 shrink-0" />
                      </a>
                      <span className="inline-flex items-center gap-1 text-neutral-300 shrink-0">
                        <LuMousePointerClick className="w-3 h-3" />
                        {link.totalClicks}
                      </span>
                    </div>
                  </div>

                  {/* Controls */}
                  <div className="flex items-center justify-end gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setAnalyticsLink(link)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/4 hover:bg-white/10 border border-white/8 text-xs font-medium text-neutral-200 hover:text-white transition-colors cursor-pointer mr-1"
                    >
                      <LuActivity className="w-3.5 h-3.5" />
                      <span>Analytics</span>
                    </button>

                    <Tooltip
                      content={
                        link.isActive ? "Pause short link" : "Activate short link"
                      }
                      placement="top"
                      noDelay
                    >
                      <span className="inline-flex">
                        <Switch
                          size="sm"
                          isSelected={link.isActive}
                          onChange={(checked) =>
                            handleToggleActive(link, checked)
                          }
                          aria-label={`Toggle /go/${link.code}`}
                        >
                          <Switch.Content>
                            <Switch.Control className="[:not([data-selected])>&]:bg-neutral-700">
                              <Switch.Thumb />
                            </Switch.Control>
                          </Switch.Content>
                        </Switch>
                      </span>
                    </Tooltip>

                    <Tooltip content="Edit short link" placement="top" noDelay>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingLink(link);
                          setFormOpen(true);
                        }}
                        aria-label="Edit short link"
                        className="p-2 rounded-lg text-neutral-400 hover:text-white hover:bg-white/8 transition-colors cursor-pointer"
                      >
                        <LuPencil className="w-3.5 h-3.5" />
                      </button>
                    </Tooltip>

                    <Tooltip
                      content={
                        link.linkedSocialLabel
                          ? `Linked to social link "${link.linkedSocialLabel}"`
                          : "Delete short link"
                      }
                      placement="top"
                      noDelay
                    >
                      <span className="inline-flex">
                        <button
                          type="button"
                          disabled={Boolean(link.linkedSocialLabel)}
                          onClick={() => handleDelete(link)}
                          aria-label={
                            link.linkedSocialLabel
                              ? `Cannot delete short link linked to ${link.linkedSocialLabel}`
                              : "Delete short link"
                          }
                          className={cn(
                            "p-2 rounded-lg transition-colors",
                            link.linkedSocialLabel
                              ? "text-neutral-600 opacity-35 cursor-not-allowed"
                              : "text-neutral-400 hover:text-red-400 hover:bg-red-500/15 cursor-pointer",
                          )}
                        >
                          <LuTrash2 className="w-3.5 h-3.5" />
                        </button>
                      </span>
                    </Tooltip>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      <ShortLinkFormModal
        isOpen={formOpen}
        editingLink={editingLink}
        onClose={() => setFormOpen(false)}
        onSaved={() => router.refresh()}
      />

      <ShortLinkAnalyticsModal
        link={analyticsLink}
        onClose={() => setAnalyticsLink(null)}
      />
    </div>
  );
};
