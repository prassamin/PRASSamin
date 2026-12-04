"use client";

import React, { useEffect, useState } from "react";
import { Modal, Switch, cn, toast } from "@heroui/react";
import { LuCheck, LuGlobe, LuLink2, LuX } from "react-icons/lu";
import { SiteLinkIcon } from "@/components/site-link-icon";
import { saveSocialLinkAction } from "../actions";
import type { AdminSocialLink, LinkTargetType } from "../types";
import { SimpleIconPickerModal } from "./simple-icon-picker-modal";

const DEFAULT_ICON_SVG =
  '<svg role="img" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" fill="currentColor"><path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"/></svg>';
const DEFAULT_ICON_LABEL = "GitHub";

interface LinkFormModalProps {
  isOpen: boolean;
  editingLink: AdminSocialLink | null;
  onClose: () => void;
  onSaved: () => void;
}

export const LinkFormModal: React.FC<LinkFormModalProps> = ({
  isOpen,
  editingLink,
  onClose,
  onSaved,
}) => {
  const [label, setLabel] = useState("");
  const [username, setUsername] = useState("");
  const [url, setUrl] = useState("");
  const [icon, setIcon] = useState(DEFAULT_ICON_SVG);
  const [isActive, setIsActive] = useState(true);
  const [targets, setTargets] = useState<LinkTargetType[]>([
    "GLOBAL",
    "LINK_IN_BIO",
  ]);
  const [iconPickerOpen, setIconPickerOpen] = useState(false);
  const [iconLabel, setIconLabel] = useState(DEFAULT_ICON_LABEL);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (editingLink) {
      setLabel(editingLink.label);
      setUsername(editingLink.username ?? "");
      setUrl(editingLink.targetUrl ?? editingLink.url);
      setIcon(editingLink.icon);
      setIconLabel(
        editingLink.icon.trim().startsWith("<svg")
          ? "SVG Icon"
          : editingLink.icon,
      );
      setIsActive(editingLink.isActive);
      setTargets(editingLink.placements.map((p) => p.target));
    } else {
      setLabel("");
      setUsername("");
      setUrl("");
      setIcon(DEFAULT_ICON_SVG);
      setIconLabel(DEFAULT_ICON_LABEL);
      setIsActive(true);
      setTargets(["GLOBAL", "LINK_IN_BIO"]);
    }
  }, [isOpen, editingLink]);

  const toggleTarget = (target: LinkTargetType) => {
    setTargets((prev) =>
      prev.includes(target)
        ? prev.filter((t) => t !== target)
        : [...prev, target],
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;

    setSaving(true);
    try {
      await saveSocialLinkAction({
        id: editingLink?.id,
        label,
        username: username || null,
        url,
        icon,
        isActive,
        targets,
      });
      toast.success(editingLink ? "Link updated." : "Link created.");
      onSaved();
      onClose();
    } catch (err: any) {
      toast.danger(err?.message || "Failed to save link.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal>
      <Modal.Backdrop
        isOpen={isOpen}
        onOpenChange={(open) => !open && !saving && onClose()}
        isDismissable={!saving}
        variant="opaque"
        data-lenis-prevent
      >
        <Modal.Container size="md" data-lenis-prevent>
          <Modal.Dialog
            data-lenis-prevent
            className="p-0! overflow-hidden rounded-[26px] bg-neutral-900/75 backdrop-blur-2xl border border-white/4 shadow-2xl text-foreground w-full max-w-lg mx-auto"
          >
            {/* Specular Top Hairline Reflection */}
            <div
              className="absolute inset-x-0 top-0 h-px bg-[linear-gradient(90deg,rgba(0,0,0,0)_5%,rgba(255,255,255,0.35)_35%,rgb(255,255,255)_50%,rgba(255,255,255,0.35)_65%,rgba(0,0,0,0)_95%)] pointer-events-none"
              aria-hidden="true"
            />

            {/* Top Window Bar */}
            <div className="flex items-center justify-between px-4 pt-3.5 pb-2 select-none">
              <span className="text-xs font-medium text-neutral-400 font-inter">
                {editingLink ? "Edit Social Link" : "New Social Link"}
              </span>
              <button
                type="button"
                onClick={onClose}
                disabled={saving}
                aria-label="Close"
                className="size-6 rounded-lg text-neutral-500 hover:text-white hover:bg-white/5 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
              >
                <LuX className="size-3.5" />
              </button>
            </div>

            {/* Inner Inset Form */}
            <form
              onSubmit={handleSubmit}
              className="mx-2 mb-2 p-4 rounded-3xl bg-neutral-800/50 border border-white/5 flex flex-col gap-4 max-h-[82vh] overflow-y-auto"
            >
              <div className="space-y-1">
                <h3 className="text-xl sm:text-2xl font-bold font-rethink text-white tracking-tight leading-snug">
                  {editingLink ? "Edit Social Link" : "New Social Link"}
                </h3>
                <p className="text-xs sm:text-sm text-neutral-400 font-inter leading-relaxed">
                  Configure icon, URL, and where this link appears.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-neutral-300">
                    Label
                  </label>
                  <input
                    type="text"
                    required
                    value={label}
                    onChange={(e) => setLabel(e.target.value)}
                    placeholder="GitHub"
                    disabled={saving}
                    className="h-10 w-full rounded-xl border border-white/8 bg-black/30 px-3.5 text-xs sm:text-sm text-white placeholder:text-neutral-500 outline-none focus:border-white/25"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-neutral-300">
                    Handle / Subtitle
                  </label>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="@PRASSamin"
                    disabled={saving}
                    className="h-10 w-full rounded-xl border border-white/8 bg-black/30 px-3.5 text-xs sm:text-sm text-white placeholder:text-neutral-500 outline-none focus:border-white/25"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-neutral-300">
                  Destination URL
                </label>
                <input
                  type="text"
                  required
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://github.com/PRASSamin"
                  disabled={saving}
                  className="h-10 w-full rounded-xl border border-white/8 bg-black/30 px-3.5 text-xs sm:text-sm font-mono text-white placeholder:text-neutral-500 outline-none focus:border-white/25"
                />
              </div>

              {/* Icon Picker */}
              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-neutral-300">
                  Icon
                </span>
                <div className="flex items-center justify-between gap-3 rounded-xl border border-white/8 bg-black/30 px-3 py-2.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-white/6 border border-white/10 flex items-center justify-center text-white shrink-0">
                      <SiteLinkIcon icon={icon} className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-white truncate">
                        {iconLabel}
                      </p>
                      <p className="text-[11px] text-neutral-500">
                        Select an icon
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => setIconPickerOpen(true)}
                    className="px-3.5 py-1.5 rounded-xl bg-white/8 hover:bg-white/15 border border-white/10 text-xs font-medium text-white transition-colors cursor-pointer shrink-0 disabled:opacity-50"
                  >
                    Browse Icons
                  </button>
                </div>
              </div>

              {/* Placements */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-neutral-300">
                    Placements
                  </span>
                  <span className="text-[11px] text-neutral-500">
                    {targets.length === 0
                      ? "None selected"
                      : `${targets.length} selected`}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {(
                    [
                      {
                        target: "GLOBAL" as const,
                        title: "Global",
                        desc: "Site Wide",
                        icon: LuGlobe,
                      },
                      {
                        target: "LINK_IN_BIO" as const,
                        title: "Link in Bio",
                        desc: "Shown on /links",
                        icon: LuLink2,
                      },
                    ] as const
                  ).map((opt) => {
                    const selected = targets.includes(opt.target);
                    const IconComp = opt.icon;
                    return (
                      <button
                        key={opt.target}
                        type="button"
                        disabled={saving}
                        onClick={() => toggleTarget(opt.target)}
                        className={cn(
                          "group relative flex items-start gap-3 rounded-2xl border p-3 text-left transition-all cursor-pointer disabled:opacity-60",
                          selected
                            ? "bg-white/9 border-white/25 text-white"
                            : "bg-black/25 border-white/8 text-neutral-400 hover:bg-white/4 hover:border-white/15 hover:text-neutral-200",
                        )}
                      >
                        <div
                          className={cn(
                            "w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 transition-colors",
                            selected
                              ? "bg-white text-neutral-950 border-white"
                              : "bg-white/5 border-white/10 text-neutral-400 group-hover:text-white",
                          )}
                        >
                          <IconComp className="w-3.5 h-3.5" />
                        </div>

                        <div className="min-w-0 flex-1 pr-5">
                          <p className="text-xs font-semibold leading-tight">
                            {opt.title}
                          </p>
                          <p className="text-[11px] text-neutral-400 mt-0.5 truncate">
                            {opt.desc}
                          </p>
                        </div>

                        <span
                          className={cn(
                            "absolute top-3 right-3 w-4 h-4 rounded-full border flex items-center justify-center transition-all",
                            selected
                              ? "bg-white border-white text-neutral-950"
                              : "border-white/20 bg-transparent",
                          )}
                        >
                          {selected && <LuCheck className="w-2.5 h-2.5 stroke-3" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Active Toggle */}
              <div className="rounded-xl border border-white/8 bg-white/4 px-3.5 py-2.5">
                <Switch
                  size="sm"
                  isSelected={isActive}
                  isDisabled={saving}
                  onChange={setIsActive}
                  className="w-full"
                >
                  <Switch.Content className="w-full justify-between">
                    <span className="text-xs font-medium text-white">
                      Active
                    </span>
                    <Switch.Control className="[:not([data-selected])>&]:bg-neutral-600">
                      <Switch.Thumb />
                    </Switch.Control>
                  </Switch.Content>
                </Switch>
              </div>

              {/* Actions */}
              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={saving}
                  className="text-sm font-medium text-neutral-300 hover:text-white px-3 py-2 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-full px-6 py-2.5 text-sm font-semibold transition-all cursor-pointer shadow-md active:scale-95 disabled:opacity-50 bg-white hover:bg-neutral-200 text-neutral-950 shadow-white/10"
                >
                  {saving
                    ? "Saving..."
                    : editingLink
                      ? "Save Changes"
                      : "Create Social Link"}
                </button>
              </div>
            </form>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>

      <SimpleIconPickerModal
        isOpen={iconPickerOpen}
        onClose={() => setIconPickerOpen(false)}
        onSelect={(svgMarkup, iconName) => {
          setIcon(svgMarkup);
          setIconLabel(iconName.replace(/^(Si|Lu)/, ""));
        }}
      />
    </Modal>
  );
};
