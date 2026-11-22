"use client";

import { motion } from "framer-motion";
import { Spinner } from "@heroui/react";
import { LuShieldAlert } from "react-icons/lu";
import { ShiningText } from "@/components/shining-text";

export function ShareLoadingCard() {
  return (
    <motion.div
      key="loading"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="mx-2 mb-2 p-10 rounded-3xl bg-neutral-800/40 border border-white/5 flex flex-col items-center justify-center gap-3 text-neutral-400"
    >
      <Spinner className="text-white/80" />
      <ShiningText text="Loading..." />
    </motion.div>
  );
}

export function ShareErrorCard({
  errorMessage,
}: {
  errorMessage: string | null;
}) {
  return (
    <motion.div
      key="error"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
      className="mx-2 mb-2 p-8 rounded-3xl bg-neutral-800/40 border border-white/5 flex flex-col items-center text-center gap-3"
    >
      <div className="w-11 h-11 rounded-2xl bg-red-500/15 border border-red-500/25 flex items-center justify-center text-red-400">
        <LuShieldAlert className="w-5 h-5" />
      </div>
      <div className="space-y-1.5 max-w-md">
        <h1 className="text-lg font-bold font-rethink text-white">
          Unable to Open Share
        </h1>
        <p className="text-xs sm:text-sm text-neutral-400 leading-relaxed">
          {errorMessage}
        </p>
      </div>
    </motion.div>
  );
}
