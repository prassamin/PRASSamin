"use client";

import React, { useMemo, useState } from "react";
import { Modal, cn } from "@heroui/react";
import * as siIcons from "react-icons/si";
import * as luIcons from "react-icons/lu";
import { LuSearch, LuX } from "react-icons/lu";
import { Tooltip } from "@/components/ui/tooltip";

const ALL_ICONS_MAP: Record<
  string,
  React.ComponentType<{ className?: string }>
> = {
  ...(siIcons as Record<string, React.ComponentType<{ className?: string }>>),
  LuGlobe: luIcons.LuGlobe,
  LuMail: luIcons.LuMail,
  LuLink2: luIcons.LuLink2,
  LuBriefcase: luIcons.LuBriefcase,
  LuCode: luIcons.LuCode,
  LuBookOpen: luIcons.LuBookOpen,
  LuFileText: luIcons.LuFileText,
};

const QUICK_UTILITY_NAMES = [
  "LuGlobe",
  "LuMail",
  "LuLink2",
  "LuBriefcase",
  "LuCode",
  "LuBookOpen",
  "LuFileText",
];

const ALL_ICON_NAMES = [
  ...QUICK_UTILITY_NAMES,
  ...Object.keys(siIcons).filter((name) => name.startsWith("Si")),
];

const PAGE_SIZE = 120;

interface SimpleIconPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (svgMarkup: string, iconName: string) => void;
}

function extractCleanSvg(buttonEl: HTMLButtonElement): string | null {
  const svg = buttonEl.querySelector("svg");
  if (!svg) return null;

  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.removeAttribute("width");
  clone.removeAttribute("height");
  clone.removeAttribute("class");
  clone.removeAttribute("style");
  if (!clone.getAttribute("fill")) {
    clone.setAttribute("fill", "currentColor");
  }
  return clone.outerHTML;
}

export const SimpleIconPickerModal: React.FC<SimpleIconPickerModalProps> = ({
  isOpen,
  onClose,
  onSelect,
}) => {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const filteredIcons = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return ALL_ICON_NAMES;
    return ALL_ICON_NAMES.filter((name) =>
      name.replace(/^(Si|Lu)/, "").toLowerCase().includes(q),
    );
  }, [search]);

  const visibleIcons = useMemo(
    () => filteredIcons.slice(0, page * PAGE_SIZE),
    [filteredIcons, page],
  );

  const hasMore = visibleIcons.length < filteredIcons.length;

  return (
    <Modal>
      <Modal.Backdrop
        isOpen={isOpen}
        onOpenChange={(open) => !open && onClose()}
        variant="opaque"
        data-lenis-prevent
      >
        <Modal.Container size="lg" data-lenis-prevent>
          <Modal.Dialog
            data-lenis-prevent
            className="p-0! overflow-hidden rounded-[26px] bg-neutral-900/85 backdrop-blur-2xl border border-white/6 shadow-2xl text-foreground w-full max-w-2xl mx-auto"
          >
            {/* Specular Top Hairline Reflection */}
            <div
              className="absolute inset-x-0 top-0 h-px bg-[linear-gradient(90deg,rgba(0,0,0,0)_5%,rgba(255,255,255,0.35)_35%,rgb(255,255,255)_50%,rgba(255,255,255,0.35)_65%,rgba(0,0,0,0)_95%)] pointer-events-none"
              aria-hidden="true"
            />
            {/* Top Window Bar */}
            <div className="flex items-center justify-between px-4 pt-3.5 pb-2 select-none">
              <span className="text-xs font-medium text-neutral-400 font-inter">
                Choose Brand Icon (Simple Icons)
              </span>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="size-6 rounded-lg text-neutral-500 hover:text-white hover:bg-white/5 flex items-center justify-center transition-colors cursor-pointer"
              >
                <LuX className="size-3.5" />
              </button>
            </div>

            <div className="mx-2 mb-2 p-4 rounded-3xl bg-neutral-800/50 border border-white/5 flex flex-col gap-3.5">
              {/* Search */}
              <div className="relative">
                <LuSearch className="w-4 h-4 text-neutral-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search brands (e.g. github, spotify, x, discord, figma)..."
                  autoFocus
                  className="h-10 w-full rounded-xl border border-white/8 bg-black/30 pl-10 pr-4 text-xs sm:text-sm text-white placeholder:text-neutral-500 outline-none focus:border-white/25"
                />
              </div>

              {/* Grid */}
              <div
                data-lenis-prevent
                onWheel={(e) => e.stopPropagation()}
                className="grid grid-cols-6 sm:grid-cols-8 md:grid-cols-10 gap-1.5 max-h-[52vh] overflow-y-auto pr-1"
              >
                {visibleIcons.map((name) => {
                  const IconComp = ALL_ICONS_MAP[name];
                  if (!IconComp) return null;
                  const cleanLabel = name.replace(/^(Si|Lu)/, "");
                  return (
                    <Tooltip
                      key={name}
                      content={cleanLabel}
                      placement="top"
                      noDelay
                      triggerClassName="w-full block"
                    >
                      <button
                        type="button"
                        aria-label={cleanLabel}
                        onClick={(e) => {
                          const svg = extractCleanSvg(e.currentTarget);
                          if (svg) {
                            onSelect(svg, name);
                            onClose();
                          }
                        }}
                        className={cn(
                          "w-full h-10 rounded-xl border border-white/6 bg-white/[0.03] hover:bg-white/12 hover:border-white/20 text-neutral-300 hover:text-white flex items-center justify-center transition-all cursor-pointer",
                        )}
                      >
                        <IconComp className="w-4 h-4" />
                      </button>
                    </Tooltip>
                  );
                })}
              </div>

              {filteredIcons.length === 0 && (
                <p className="text-xs text-neutral-500 text-center py-8">
                  No icons match &ldquo;{search}&rdquo;.
                </p>
              )}

              {hasMore && (
                <div className="flex justify-center pt-1">
                  <button
                    type="button"
                    onClick={() => setPage((p) => p + 1)}
                    className="px-4 py-1.5 rounded-xl bg-white/8 hover:bg-white/14 border border-white/10 text-xs font-medium text-neutral-200 transition-colors cursor-pointer"
                  >
                    Load More ({filteredIcons.length - visibleIcons.length} left)
                  </button>
                </div>
              )}
            </div>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
};
