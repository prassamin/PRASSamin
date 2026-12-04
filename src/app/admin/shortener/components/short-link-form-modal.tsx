"use client";

import React, { useEffect, useState } from "react";
import { Modal, Switch, toast } from "@heroui/react";
import { LuShuffle, LuX } from "react-icons/lu";
import { Tooltip } from "@/components/ui/tooltip";
import { saveShortLinkAction } from "../actions";
import type { AdminShortLink } from "../types";

interface ShortLinkFormModalProps {
  isOpen: boolean;
  editingLink: AdminShortLink | null;
  onClose: () => void;
  onSaved: () => void;
}

const SLUG_CHARS =
  "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";

function generateClientSlug(length = 6): string {
  const arr = new Uint8Array(length);
  crypto.getRandomValues(arr);
  return Array.from(arr, (b) => SLUG_CHARS[b % SLUG_CHARS.length]).join("");
}

export const ShortLinkFormModal: React.FC<ShortLinkFormModalProps> = ({
  isOpen,
  editingLink,
  onClose,
  onSaved,
}) => {
  const [targetUrl, setTargetUrl] = useState("");
  const [code, setCode] = useState("");
  const [title, setTitle] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (editingLink) {
      setTargetUrl(editingLink.targetUrl);
      setCode(editingLink.code);
      setTitle(editingLink.title ?? "");
      setIsActive(editingLink.isActive);
    } else {
      setTargetUrl("");
      setCode("");
      setTitle("");
      setIsActive(true);
    }
  }, [isOpen, editingLink]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;

    setSaving(true);
    try {
      await saveShortLinkAction({
        id: editingLink?.id,
        code: code.trim() || undefined,
        targetUrl,
        title: title.trim() || null,
        isActive,
      });
      toast.success(
        editingLink ? "Short link updated." : "Short link created.",
      );
      onSaved();
      onClose();
    } catch (err: any) {
      toast.danger(err?.message || "Failed to save short link.");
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
                {editingLink ? "Edit Short Link" : "Create Short Link"}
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
                  {editingLink ? "Edit Short Link" : "New Short Link"}
                </h3>
                <p className="text-xs sm:text-sm text-neutral-400 font-inter leading-relaxed">
                  Point a custom /go/ slug to any destination URL.
                </p>
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-neutral-300">
                  Destination URL
                </label>
                <input
                  type="url"
                  required
                  value={targetUrl}
                  onChange={(e) => setTargetUrl(e.target.value)}
                  placeholder="https://github.com/PRASSamin"
                  disabled={saving}
                  className="h-10 w-full rounded-xl border border-white/8 bg-black/30 px-3.5 text-xs sm:text-sm font-mono text-white placeholder:text-neutral-500 outline-none focus:border-white/25"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-neutral-300">
                  Short Slug{" "}
                  <span className="text-neutral-500 font-normal">
                    (leave empty to auto-generate)
                  </span>
                </label>
                <div className="flex items-center gap-2">
                  <div className="flex-1 flex items-center h-10 rounded-xl border border-white/8 bg-black/30 overflow-hidden focus-within:border-white/25">
                    <span className="px-3 text-xs font-mono text-neutral-500 border-r border-white/8 h-full flex items-center bg-white/[0.02] select-none">
                      /go/
                    </span>
                    <input
                      type="text"
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                      placeholder="github"
                      disabled={saving}
                      className="h-full flex-1 min-w-0 bg-transparent px-3 text-xs sm:text-sm font-mono text-white placeholder:text-neutral-500 outline-none"
                    />
                  </div>
                  <Tooltip content="Generate random slug" placement="top" noDelay>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => setCode(generateClientSlug(6))}
                      className="h-10 px-3 rounded-xl bg-white/6 hover:bg-white/12 border border-white/10 text-neutral-200 transition-colors cursor-pointer flex items-center gap-1.5 text-xs font-medium shrink-0"
                    >
                      <LuShuffle className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Random</span>
                    </button>
                  </Tooltip>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-neutral-300">
                  Title{" "}
                  <span className="text-neutral-500 font-normal">
                    (optional)
                  </span>
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="My GitHub Profile"
                  disabled={saving}
                  className="h-10 w-full rounded-xl border border-white/8 bg-black/30 px-3.5 text-xs sm:text-sm text-white placeholder:text-neutral-500 outline-none focus:border-white/25"
                />
              </div>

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
                      : "Create Link"}
                </button>
              </div>
            </form>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
};
