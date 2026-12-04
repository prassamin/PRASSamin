"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Switch, cn, toast } from "@heroui/react";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  LuExternalLink,
  LuGripVertical,
  LuLink2,
  LuMousePointerClick,
  LuPencil,
  LuPlus,
  LuRefreshCw,
  LuSearch,
  LuTrash2,
} from "react-icons/lu";
import { useConfirm } from "@/providers/confirm-provider";
import { SiteLinkIcon } from "@/components/site-link-icon";
import { Tooltip } from "@/components/ui/tooltip";
import {
  deleteSocialLinkAction,
  reorderPlacementsAction,
  toggleSocialLinkActiveAction,
} from "./actions";
import type { AdminSocialLink, LinkTargetType } from "./types";
import { LinkFormModal } from "./components/link-form-modal";

interface LinksViewProps {
  initialLinks: AdminSocialLink[];
}

type FilterTab = "ALL" | LinkTargetType;

interface SocialLinkCardProps {
  link: AdminSocialLink;
  canReorder: boolean;
  isOverlay?: boolean;
  onToggleActive: (link: AdminSocialLink, next: boolean) => void;
  onEdit: (link: AdminSocialLink) => void;
  onDelete: (link: AdminSocialLink) => void;
}

const SocialLinkCard: React.FC<SocialLinkCardProps> = ({
  link,
  canReorder,
  isOverlay = false,
  onToggleActive,
  onEdit,
  onDelete,
}) => {
  const hasGlobal = link.placements.some((p) => p.target === "GLOBAL");
  const hasBio = link.placements.some((p) => p.target === "LINK_IN_BIO");

  return (
    <div
      className={cn(
        "rounded-2xl border bg-neutral-800/50 hover:bg-neutral-800/90 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all duration-200 select-none",
        canReorder &&
          (isOverlay
            ? "cursor-grabbing"
            : "cursor-grab active:cursor-grabbing"),
        isOverlay
          ? "bg-neutral-900/95 border-white/20 shadow-2xl backdrop-blur-xl"
          : link.isActive
            ? "border-white/4 hover:border-white/10"
            : "border-white/5 opacity-60",
      )}
    >
      <div className="flex items-start sm:items-center gap-3.5 min-w-0 flex-1">
        {canReorder && (
          <div
            aria-hidden="true"
            className={cn(
              "p-1.5 -ml-1.5 rounded-lg text-neutral-500 transition-colors shrink-0",
              isOverlay ? "text-neutral-200" : "group-hover:text-neutral-300",
            )}
          >
            <LuGripVertical className="w-4 h-4" />
          </div>
        )}

        <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-neutral-200 shrink-0">
          <SiteLinkIcon icon={link.icon} className="w-4 h-4" />
        </div>

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-semibold text-white truncate">
              {link.label}
            </span>
            {link.username && (
              <span className="text-xs font-mono text-neutral-400">
                {link.username}
              </span>
            )}
            {hasGlobal && (
              <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/25 text-[10px] font-medium text-emerald-300">
                Global
              </span>
            )}
            {hasBio && (
              <span className="px-2 py-0.5 rounded-full bg-white/8 border border-white/12 text-[10px] font-medium text-neutral-200">
                Bio
              </span>
            )}
          </div>

          <div className="flex items-center gap-3 text-[11px] text-neutral-500 flex-wrap">
            {link.shortCode && (
              <span className="font-mono text-neutral-300">
                /go/{link.shortCode}
              </span>
            )}
            <a
              href={link.targetUrl || link.url}
              target="_blank"
              rel="noopener noreferrer"
              draggable={false}
              onPointerDown={(e) => e.stopPropagation()}
              className="font-mono truncate hover:text-neutral-300 inline-flex items-center gap-1 max-w-xs sm:max-w-md"
            >
              <span className="truncate">{link.targetUrl || link.url}</span>
              <LuExternalLink className="w-2.5 h-2.5 shrink-0" />
            </a>
            <span className="inline-flex items-center gap-1 text-neutral-400 shrink-0">
              <LuMousePointerClick className="w-3 h-3" />
              {link.clicks}
            </span>
          </div>
        </div>
      </div>

      {/* Controls */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className="flex items-center justify-end gap-1.5 shrink-0"
      >
        <Tooltip
          content={link.isActive ? "Pause social link" : "Activate social link"}
          placement="top"
          noDelay
        >
          <span className="inline-flex">
            <Switch
              size="sm"
              isSelected={link.isActive}
              onChange={(checked) => onToggleActive(link, checked)}
              aria-label={`Toggle ${link.label}`}
            >
              <Switch.Content>
                <Switch.Control className="[:not([data-selected])>&]:bg-neutral-700">
                  <Switch.Thumb />
                </Switch.Control>
              </Switch.Content>
            </Switch>
          </span>
        </Tooltip>

        <Tooltip content="Edit link" placement="top" noDelay>
          <button
            type="button"
            onClick={() => onEdit(link)}
            aria-label="Edit link"
            className="p-2 rounded-lg text-neutral-400 hover:text-white hover:bg-white/8 transition-colors cursor-pointer"
          >
            <LuPencil className="w-3.5 h-3.5" />
          </button>
        </Tooltip>

        <Tooltip content="Delete link" placement="top" noDelay>
          <button
            type="button"
            onClick={() => onDelete(link)}
            aria-label="Delete link"
            className="p-2 rounded-lg text-neutral-400 hover:text-red-400 hover:bg-red-500/15 transition-colors cursor-pointer"
          >
            <LuTrash2 className="w-3.5 h-3.5" />
          </button>
        </Tooltip>
      </div>
    </div>
  );
};

interface SortableSocialLinkRowProps {
  link: AdminSocialLink;
  canReorder: boolean;
  onToggleActive: (link: AdminSocialLink, next: boolean) => void;
  onEdit: (link: AdminSocialLink) => void;
  onDelete: (link: AdminSocialLink) => void;
}

const SortableSocialLinkRow: React.FC<SortableSocialLinkRowProps> = ({
  link,
  canReorder,
  onToggleActive,
  onEdit,
  onDelete,
}) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: link.id,
    disabled: !canReorder,
  });

  return (
    <div
      ref={setNodeRef}
      {...(canReorder ? { ...attributes, ...listeners } : {})}
      style={{
        transform: CSS.Translate.toString(transform),
        transition: transition ?? "transform 220ms cubic-bezier(0.2, 0, 0, 1)",
        willChange: "transform",
      }}
      className={cn(
        "group touch-manipulation",
        isDragging && "opacity-30",
      )}
    >
      <SocialLinkCard
        link={link}
        canReorder={canReorder}
        onToggleActive={onToggleActive}
        onEdit={onEdit}
        onDelete={onDelete}
      />
    </div>
  );
};

export const LinksView: React.FC<LinksViewProps> = ({ initialLinks }) => {
  const router = useRouter();
  const { confirm } = useConfirm();

  const [links, setLinks] = useState<AdminSocialLink[]>(initialLinks);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<FilterTab>("ALL");
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingLink, setEditingLink] = useState<AdminSocialLink | null>(null);
  const [isSeeding, setIsSeeding] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  useEffect(() => {
    setLinks(initialLinks);
  }, [initialLinks]);

  const filteredLinks = useMemo(() => {
    const q = search.trim().toLowerCase();
    const base =
      filter === "ALL"
        ? [...links].sort((a, b) => {
            const orderA =
              a.placements.length > 0
                ? Math.min(...a.placements.map((p) => p.order))
                : 999;
            const orderB =
              b.placements.length > 0
                ? Math.min(...b.placements.map((p) => p.order))
                : 999;
            return orderA - orderB;
          })
        : links
            .filter((l) => l.placements.some((p) => p.target === filter))
            .sort((a, b) => {
              const orderA =
                a.placements.find((p) => p.target === filter)?.order ?? 999;
              const orderB =
                b.placements.find((p) => p.target === filter)?.order ?? 999;
              return orderA - orderB;
            });

    if (!q) return base;
    return base.filter(
      (l) =>
        l.label.toLowerCase().includes(q) ||
        l.url.toLowerCase().includes(q) ||
        (l.username?.toLowerCase().includes(q) ?? false),
    );
  }, [links, filter, search]);

  const handleRefresh = () => {
    setIsRefreshing(true);
    router.refresh();
    setTimeout(() => setIsRefreshing(false), 600);
  };

  const handleOpenCreate = () => {
    setEditingLink(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (link: AdminSocialLink) => {
    setEditingLink(link);
    setModalOpen(true);
  };

  const handleToggleActive = async (link: AdminSocialLink, next: boolean) => {
    setLinks((prev) =>
      prev.map((item) =>
        item.id === link.id ? { ...item, isActive: next } : item,
      ),
    );
    try {
      await toggleSocialLinkActiveAction(link.id, next);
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

  const handleDelete = (link: AdminSocialLink) => {
    confirm({
      title: "Delete Link?",
      description: `Permanently delete "${link.label}" from all placements?`,
      isDanger: true,
      confirmText: "Delete",
      onConfirm: async () => {
        try {
          await deleteSocialLinkAction(link.id);
          setLinks((prev) => prev.filter((item) => item.id !== link.id));
          toast.success("Link deleted.");
          router.refresh();
        } catch (err: any) {
          toast.danger(err?.message || "Failed to delete link.");
        }
      },
    });
  };

  const canReorder = !search.trim() && filteredLinks.length > 1;

  const activeLink = useMemo(
    () => filteredLinks.find((l) => l.id === activeId) ?? null,
    [filteredLinks, activeId],
  );

  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(String(event.active.id));
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    setActiveId(null);
    if (!canReorder) return;

    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = filteredLinks.findIndex((l) => l.id === active.id);
    const newIndex = filteredLinks.findIndex((l) => l.id === over.id);
    if (oldIndex === -1 || newIndex === -1) return;

    const reordered = arrayMove(filteredLinks, oldIndex, newIndex);

    if (filter === "ALL") {
      const globalIds = reordered
        .filter((l) => l.placements.some((p) => p.target === "GLOBAL"))
        .map((l) => l.id);
      const bioIds = reordered
        .filter((l) => l.placements.some((p) => p.target === "LINK_IN_BIO"))
        .map((l) => l.id);
      const globalOrderMap = new Map(globalIds.map((id, i) => [id, i]));
      const bioOrderMap = new Map(bioIds.map((id, i) => [id, i]));

      setLinks((prev) =>
        prev.map((link) => ({
          ...link,
          placements: link.placements.map((p) => {
            if (p.target === "GLOBAL" && globalOrderMap.has(link.id)) {
              return { ...p, order: globalOrderMap.get(link.id)! };
            }
            if (p.target === "LINK_IN_BIO" && bioOrderMap.has(link.id)) {
              return { ...p, order: bioOrderMap.get(link.id)! };
            }
            return p;
          }),
        })),
      );

      try {
        await Promise.all([
          globalIds.length > 0
            ? reorderPlacementsAction("GLOBAL", globalIds)
            : Promise.resolve(),
          bioIds.length > 0
            ? reorderPlacementsAction("LINK_IN_BIO", bioIds)
            : Promise.resolve(),
        ]);
        router.refresh();
      } catch (err: any) {
        toast.danger(err?.message || "Failed to reorder links.");
        router.refresh();
      }
      return;
    }

    const orderedIds = reordered.map((l) => l.id);
    const orderMap = new Map(orderedIds.map((id, i) => [id, i]));

    setLinks((prev) =>
      prev.map((link) => ({
        ...link,
        placements: link.placements.map((p) =>
          p.target === filter && orderMap.has(link.id)
            ? { ...p, order: orderMap.get(link.id)! }
            : p,
        ),
      })),
    );

    try {
      await reorderPlacementsAction(filter, orderedIds);
      router.refresh();
    } catch (err: any) {
      toast.danger(err?.message || "Failed to reorder links.");
      router.refresh();
    }
  };

  return (
    <div className="space-y-6 sm:space-y-7 w-full">
      {/* Header matching Dropbox & Shortener */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-1">
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-3xl font-bold font-rethink text-white tracking-tight">
            Social Links
          </h1>
          <p className="text-xs sm:text-sm text-neutral-400 font-inter mt-1.5 leading-relaxed">
            Manage global social links one place.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto lg:justify-end">
          <Tooltip content="Refresh social links" placement="top" noDelay>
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
            onClick={handleOpenCreate}
            className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs sm:text-sm font-semibold transition-all cursor-pointer shadow-md active:scale-95 bg-white hover:bg-neutral-200 text-neutral-950 shadow-white/10"
          >
            <LuPlus className="w-4 h-4" />
            <span>Add Social Link</span>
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
                Social Links Setup
              </span>
              <span className="text-[11px] text-neutral-500">
                Global &amp; Bio
              </span>
            </div>

            <div className="mx-2 mb-2 p-6 rounded-3xl bg-neutral-800/50 border border-white/5 text-center space-y-5">
              <div className="mx-auto w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-neutral-200">
                <LuLink2 className="w-6 h-6" />
              </div>

              <div className="space-y-1.5">
                <h3 className="text-xl font-bold font-rethink text-white tracking-tight">
                  No social links yet
                </h3>
                <p className="text-xs sm:text-sm text-neutral-400 font-inter leading-relaxed">
                  Add your first social link or import the default footer
                  socials to get started.
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={handleOpenCreate}
                  className="inline-flex items-center justify-center gap-2 rounded-full px-6 py-2.5 text-sm font-semibold transition-all cursor-pointer shadow-md active:scale-95 bg-white hover:bg-neutral-200 text-neutral-950 shadow-white/10"
                >
                  <LuPlus className="w-4 h-4" />
                  <span>Add Social Link</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Search & Placement Filter Tabs */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <LuSearch className="w-4 h-4 text-neutral-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search label, handle, or URL..."
                className="h-10 w-full rounded-xl border border-white/5 bg-neutral-800/60 pl-10 pr-4 text-xs sm:text-sm text-white placeholder:text-neutral-500 outline-none focus:border-white/15"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center gap-1 p-1 rounded-2xl bg-neutral-800/60 border border-white/5 self-start">
                {(
                  [
                    { key: "ALL", label: "All" },
                    { key: "GLOBAL", label: "Global" },
                    { key: "LINK_IN_BIO", label: "Link in Bio" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setFilter(tab.key)}
                    className={cn(
                      "px-3 py-1.5 rounded-xl text-xs font-medium transition-all cursor-pointer",
                      filter === tab.key
                        ? "bg-white text-neutral-950 font-semibold"
                        : "text-neutral-400 hover:text-white",
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Links List */}
          {filteredLinks.length === 0 ? (
            <div className="rounded-2xl border border-white/8 bg-neutral-900/60 py-12 px-4 text-center space-y-1.5">
              <p className="text-sm font-semibold text-white">
                No matching social links
              </p>
              <p className="text-xs text-neutral-400">
                Try clearing your search or switching placement tabs.
              </p>
            </div>
          ) : (
            <DndContext
              id="social-links-dnd"
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragStart={handleDragStart}
              onDragEnd={handleDragEnd}
              onDragCancel={() => setActiveId(null)}
            >
              <SortableContext
                items={filteredLinks.map((l) => l.id)}
                strategy={verticalListSortingStrategy}
              >
                <div className="space-y-2.5">
                  {filteredLinks.map((link) => (
                    <SortableSocialLinkRow
                      key={link.id}
                      link={link}
                      canReorder={canReorder}
                      onToggleActive={handleToggleActive}
                      onEdit={handleOpenEdit}
                      onDelete={handleDelete}
                    />
                  ))}
                </div>
              </SortableContext>

              <DragOverlay>
                {activeLink ? (
                  <SocialLinkCard
                    link={activeLink}
                    canReorder={canReorder}
                    isOverlay
                    onToggleActive={handleToggleActive}
                    onEdit={handleOpenEdit}
                    onDelete={handleDelete}
                  />
                ) : null}
              </DragOverlay>
            </DndContext>
          )}
        </>
      )}

      <LinkFormModal
        isOpen={modalOpen}
        editingLink={editingLink}
        onClose={() => setModalOpen(false)}
        onSaved={() => router.refresh()}
      />
    </div>
  );
};
