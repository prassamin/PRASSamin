"use client";

import { LuFlame } from "react-icons/lu";
import { formatDate } from "@/app/admin/dropbox/types";
import type { ShareMeta } from "../types";

interface ShareTopBarProps {
  burned: boolean;
  shareMeta: ShareMeta | null;
}

export function ShareTopBar({ burned, shareMeta }: ShareTopBarProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-3 pb-2.5 select-none">
      <div className="flex items-center gap-2 text-xs text-neutral-400 font-inter">
        <span className="font-medium text-neutral-300">Encrypted Share</span>
      </div>

      <div className="flex items-center gap-2 flex-wrap not-md:hidden">
        {shareMeta?.expiresAt && (
          <span className="px-2.5 py-0.5 rounded-full bg-white/5 border border-white/8 text-[11px] text-neutral-400">
            Expires {formatDate(shareMeta.expiresAt)}
          </span>
        )}
      </div>
    </div>
  );
}
