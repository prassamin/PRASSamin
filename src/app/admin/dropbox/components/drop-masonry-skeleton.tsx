"use client";

import React from "react";
import { Skeleton } from "@heroui/react";
import type { DropRecord } from "../actions";

interface DropMasonrySkeletonProps {
  drops: DropRecord[];
}

const NOTE_LINE_PATTERNS = [
  ["w-3/4", "w-full", "w-5/6", "w-2/3"],
  ["w-1/2", "w-4/5"],
  ["w-2/3", "w-full", "w-full", "w-4/5", "w-5/6", "w-1/2"],
  ["w-3/5", "w-11/12", "w-3/4"],
];

const MEDIA_HEIGHTS = ["h-48", "h-36", "h-52", "h-40"];

export const DropMasonrySkeleton: React.FC<DropMasonrySkeletonProps> = ({
  drops,
}) => {
  const previewDrops =
    drops.length > 0
      ? drops.slice(0, 12)
      : Array.from({ length: 6 }, (_, idx) => ({
          id: `skeleton-${idx}`,
          hasFile: idx % 2 === 0,
        }));

  return (
    <div className="columns-1 sm:columns-2 lg:columns-3 xl:columns-4 gap-3.5">
      {previewDrops.map((drop, idx) => {
        const mediaHeight = MEDIA_HEIGHTS[idx % MEDIA_HEIGHTS.length];
        const lines = NOTE_LINE_PATTERNS[idx % NOTE_LINE_PATTERNS.length];

        return (
          <div
            key={drop.id}
            className="break-inside-avoid mb-3.5 rounded-2xl border border-white/8 bg-neutral-900/60 overflow-hidden flex flex-col"
          >
            {drop.hasFile ? (
              <Skeleton
                className={`w-full ${mediaHeight} bg-white/6 border-b border-white/6`}
              />
            ) : (
              <div className="p-4 space-y-2.5">
                {lines.map((width, lineIdx) => (
                  <Skeleton
                    key={lineIdx}
                    className={`h-3 ${width} rounded-md ${
                      lineIdx === 0 ? "bg-white/10" : "bg-white/6"
                    }`}
                  />
                ))}
              </div>
            )}

            {/* Matching Footer */}
            <div className="px-3.5 py-2.5 border-t border-white/5 bg-white/1.5 flex items-center justify-between gap-2">
              <Skeleton className="h-2.5 w-20 rounded bg-white/6" />
              <div className="flex items-center gap-1.5">
                <Skeleton className="h-5 w-5 rounded-lg bg-white/6" />
                <Skeleton className="h-5 w-5 rounded-lg bg-white/6" />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};
