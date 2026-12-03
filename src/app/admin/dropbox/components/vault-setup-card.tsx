"use client";

import React from "react";
import { LuPlus, LuShieldCheck } from "react-icons/lu";
import { useDropboxStore } from "../store/use-dropbox-store";

export const VaultSetupCard: React.FC = () => {
  const setIsCreateModalOpen = useDropboxStore((s) => s.setIsCreateModalOpen);

  return (
    <div className="py-10 flex items-center justify-center">
      <div className="relative w-full max-w-md rounded-[26px] border border-white/6 bg-neutral-900/75 backdrop-blur-2xl shadow-2xl overflow-hidden">
        {/* Specular Top Hairline Reflection */}
        <div
          className="absolute inset-x-0 top-0 h-px bg-[linear-gradient(90deg,rgba(0,0,0,0)_5%,rgba(255,255,255,0.35)_35%,rgb(255,255,255)_50%,rgba(255,255,255,0.35)_65%,rgba(0,0,0,0)_95%)] pointer-events-none"
          aria-hidden="true"
        />

        {/* Top Window Bar */}
        <div className="flex items-center justify-between px-4 pt-3.5 pb-2 select-none">
          <span className="text-xs font-medium text-neutral-400 font-inter">
            Drop Vault Setup
          </span>
          <span className="text-[11px] text-neutral-500">
            End-to-end encrypted
          </span>
        </div>

        {/* Inner Inset Card */}
        <div className="mx-2 mb-2 p-6 rounded-3xl bg-neutral-800/50 border border-white/5 text-center space-y-5">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-neutral-200">
            <LuShieldCheck className="w-6 h-6" />
          </div>

          <div className="space-y-1.5">
            <h3 className="text-xl font-bold font-rethink text-white tracking-tight">
              No drop vault yet
            </h3>
            <p className="text-xs sm:text-sm text-neutral-400 font-inter leading-relaxed">
              Set a master passphrase to start receiving end-to-end encrypted
              drops without logging in on public devices.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setIsCreateModalOpen(true)}
            className="inline-flex items-center justify-center gap-2 rounded-full px-6 py-2.5 text-sm font-semibold transition-all cursor-pointer shadow-md active:scale-95 bg-white hover:bg-neutral-200 text-neutral-950 shadow-white/10"
          >
            <LuPlus className="w-4 h-4" />
            <span>Create Vault</span>
          </button>
        </div>
      </div>
    </div>
  );
};
