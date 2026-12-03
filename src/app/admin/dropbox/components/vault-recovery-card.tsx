"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@heroui/react";
import { LuEye, LuEyeOff, LuLoaderCircle } from "react-icons/lu";
import { unlockDropVault } from "@/lib/dropbox/crypto";
import { relinkDropVaultAction } from "../actions";
import { useDropboxStore } from "../store/use-dropbox-store";

export const VaultRecoveryCard: React.FC = () => {
  const router = useRouter();
  const vaultRecord = useDropboxStore((s) => s.vaultRecord);
  const dropsCount = useDropboxStore((s) => s.drops.length);
  const setUnlockedVault = useDropboxStore((s) => s.setUnlockedVault);
  const setVaultStatus = useDropboxStore((s) => s.setVaultStatus);

  const [recoveryPassphrase, setRecoveryPassphrase] = useState("");
  const [showRecoveryPassphrase, setShowRecoveryPassphrase] = useState(false);
  const [isRelinking, setIsRelinking] = useState(false);
  const [recoveryError, setRecoveryError] = useState<string | null>(null);

  const handleRelinkVault = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vaultRecord || isRelinking) return;

    if (!recoveryPassphrase) {
      setRecoveryError("Enter your master passphrase.");
      return;
    }

    setIsRelinking(true);
    setRecoveryError(null);
    try {
      const vault = await unlockDropVault(
        recoveryPassphrase,
        vaultRecord.vaultMetadata,
      );
      await relinkDropVaultAction(recoveryPassphrase);

      setUnlockedVault(vault);
      setRecoveryPassphrase("");
      setVaultStatus("decrypting");
      toast.success("Vault re-linked with current server key.");
      router.refresh();
    } catch (err: any) {
      setRecoveryError(err?.message || "Incorrect master passphrase.");
    } finally {
      setIsRelinking(false);
    }
  };

  return (
    <div className="py-10 flex items-center justify-center">
      <div className="relative w-full max-w-md rounded-[26px] border border-white/6 bg-neutral-900/75 backdrop-blur-2xl shadow-2xl overflow-hidden">
        {/* Specular Top Hairline Reflection */}
        <div
          className="absolute inset-x-0 top-0 h-px bg-[linear-gradient(90deg,rgba(0,0,0,0)_5%,rgba(255,255,255,0.35)_35%,rgb(255,255,255)_50%,rgba(255,255,255,0.35)_65%,rgba(0,0,0,0)_95%)] pointer-events-none"
          aria-hidden="true"
        />

        {/* Inner Inset Content Card */}
        <form
          onSubmit={handleRelinkVault}
          className="m-2 p-4 sm:p-5 rounded-3xl bg-neutral-800/50 border border-white/5 flex flex-col gap-5"
        >
          <div className="space-y-1.5">
            <h3 className="text-xl font-bold font-rethink text-white tracking-tight leading-snug">
              Re-link Drop Vault
            </h3>
            <p className="text-xs sm:text-sm text-neutral-400 font-inter leading-relaxed">
              Enter your master passphrase once to restore access to your{" "}
              {dropsCount} {dropsCount === 1 ? "drop" : "drops"}.
            </p>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="relink-vault-passphrase"
              className="block text-xs font-medium text-neutral-300"
            >
              Master Passphrase
            </label>
            <div className="relative">
              <input
                id="relink-vault-passphrase"
                type={showRecoveryPassphrase ? "text" : "password"}
                value={recoveryPassphrase}
                onChange={(e) => {
                  setRecoveryPassphrase(e.target.value);
                  if (recoveryError) setRecoveryError(null);
                }}
                placeholder="Enter master passphrase"
                autoComplete="current-password"
                autoFocus
                disabled={isRelinking}
                className="h-10 w-full rounded-xl border border-white/8 bg-black/30 px-3.5 pr-10 text-xs sm:text-sm text-white placeholder:text-neutral-500 outline-none transition-all focus:border-white/25 disabled:opacity-60"
              />
              <button
                type="button"
                onClick={() => setShowRecoveryPassphrase((v) => !v)}
                aria-label={
                  showRecoveryPassphrase ? "Hide passphrase" : "Show passphrase"
                }
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-neutral-400 hover:text-white cursor-pointer"
              >
                {showRecoveryPassphrase ? (
                  <LuEyeOff className="w-4 h-4" />
                ) : (
                  <LuEye className="w-4 h-4" />
                )}
              </button>
            </div>
            {recoveryError && (
              <p className="text-xs text-red-400 pt-0.5">{recoveryError}</p>
            )}
          </div>

          {/* Bottom Actions Row */}
          <div className="flex items-center justify-end pt-2">
            <button
              type="submit"
              disabled={isRelinking}
              className="rounded-full px-6 py-2.5 text-sm font-semibold transition-all cursor-pointer shadow-md active:scale-95 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed bg-white hover:bg-neutral-200 text-neutral-950 shadow-white/10"
            >
              {isRelinking && (
                <LuLoaderCircle className="size-4 animate-spin" />
              )}
              <span>Unlock</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
