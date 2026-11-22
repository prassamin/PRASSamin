"use client";

import React, { useState } from "react";
import { Modal } from "@heroui/react";
import { LuEye, LuEyeOff, LuLoaderCircle, LuX } from "react-icons/lu";

interface CreateVaultModalProps {
  isOpen: boolean;
  isCreating: boolean;
  onClose: () => void;
  onSubmit: (passphrase: string, confirmPassphrase: string) => void;
}

export const CreateVaultModal: React.FC<CreateVaultModalProps> = ({
  isOpen,
  isCreating,
  onClose,
  onSubmit,
}) => {
  const [passphrase, setPassphrase] = useState("");
  const [confirmPassphrase, setConfirmPassphrase] = useState("");
  const [showPassphrase, setShowPassphrase] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(passphrase, confirmPassphrase);
  };

  return (
    <Modal>
      <Modal.Backdrop
        isOpen={isOpen}
        onOpenChange={(open) => !open && !isCreating && onClose()}
        isDismissable={!isCreating}
        variant="opaque"
        data-lenis-prevent
      >
        <Modal.Container size="md" data-lenis-prevent>
          <Modal.Dialog
            data-lenis-prevent
            className="p-0! overflow-hidden rounded-[26px] bg-neutral-900/75 backdrop-blur-2xl border border-white/4 shadow-2xl text-foreground w-full max-w-lg mx-auto"
          >
            {/* Top Window Bar */}
            <div className="flex items-center justify-between px-4 pt-3.5 pb-2 select-none">
              <span className="text-xs font-medium text-neutral-400 font-inter truncate pr-4">
                Create Drop Vault
              </span>
              <button
                type="button"
                onClick={onClose}
                disabled={isCreating}
                aria-label="Close"
                className="size-6 rounded-lg text-neutral-500 hover:text-white hover:bg-white/5 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
              >
                <LuX className="size-3.5" />
              </button>
            </div>

            {/* Inner Inset Content Card */}
            <form
              onSubmit={handleSubmit}
              className="mx-2 mb-2 p-4 rounded-3xl bg-neutral-800/50 border border-white/5 flex flex-col gap-5"
            >
              <div className="space-y-1.5">
                <h3 className="text-xl sm:text-2xl font-bold font-rethink text-white tracking-tight leading-snug">
                  Create Drop Vault
                </h3>
                <p className="text-xs sm:text-sm text-neutral-400 font-inter leading-relaxed">
                  Set a master passphrase to encrypt and unlock your drops.
                </p>
              </div>

              <div className="space-y-3.5">
                <div className="space-y-1.5">
                  <label
                    htmlFor="create-vault-passphrase"
                    className="block text-xs font-medium text-neutral-300"
                  >
                    Master Passphrase
                  </label>
                  <div className="relative">
                    <input
                      id="create-vault-passphrase"
                      type={showPassphrase ? "text" : "password"}
                      value={passphrase}
                      onChange={(e) => setPassphrase(e.target.value)}
                      placeholder="Enter a strong passphrase (min 6 chars)"
                      autoComplete="new-password"
                      autoFocus
                      disabled={isCreating}
                      className="h-10 w-full rounded-xl border border-white/8 bg-white/4 px-3.5 pr-10 text-xs sm:text-sm text-white placeholder:text-neutral-500 outline-none transition-all focus:border-white/25 disabled:opacity-60"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassphrase((v) => !v)}
                      aria-label={
                        showPassphrase ? "Hide passphrase" : "Show passphrase"
                      }
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-neutral-400 hover:text-white cursor-pointer"
                    >
                      {showPassphrase ? (
                        <LuEyeOff className="w-4 h-4" />
                      ) : (
                        <LuEye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="confirm-vault-passphrase"
                    className="block text-xs font-medium text-neutral-300"
                  >
                    Confirm Passphrase
                  </label>
                  <input
                    id="confirm-vault-passphrase"
                    type={showPassphrase ? "text" : "password"}
                    value={confirmPassphrase}
                    onChange={(e) => setConfirmPassphrase(e.target.value)}
                    placeholder="Re-enter your passphrase"
                    autoComplete="new-password"
                    disabled={isCreating}
                    className="h-10 w-full rounded-xl border border-white/8 bg-white/4 px-3.5 text-xs sm:text-sm text-white placeholder:text-neutral-500 outline-none transition-all focus:border-white/25 disabled:opacity-60"
                  />
                  <p className="text-[11px] text-neutral-500">
                    Your passphrase never leaves the browser. If forgotten, you
                    can reset the vault.
                  </p>
                </div>
              </div>

              {/* Bottom Actions Row (Right-Aligned) */}
              <div className="flex items-center justify-end gap-3 sm:gap-4 pt-4">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={isCreating}
                  className="text-sm font-medium text-neutral-300 hover:text-white px-3 py-2 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={isCreating}
                  className="rounded-full px-6 py-2.5 text-sm font-semibold transition-all cursor-pointer shadow-md active:scale-95 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed bg-white hover:bg-neutral-200 text-neutral-950 shadow-white/10"
                >
                  {isCreating && (
                    <LuLoaderCircle className="size-4 animate-spin" />
                  )}
                  <span>Create Vault</span>
                </button>
              </div>
            </form>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
};
