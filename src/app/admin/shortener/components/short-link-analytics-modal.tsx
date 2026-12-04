"use client";

import React, { useEffect, useState } from "react";
import { Modal, Spinner, cn } from "@heroui/react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { LuX } from "react-icons/lu";
import { getShortLinkAnalyticsAction } from "../actions";
import type {
  AdminShortLink,
  AnalyticsBreakdownItem,
  ShortLinkAnalyticsData,
} from "../types";

interface ShortLinkAnalyticsModalProps {
  link: AdminShortLink | null;
  onClose: () => void;
}

const RANGE_OPTIONS = [
  { label: "7d", days: 7 },
  { label: "14d", days: 14 },
  { label: "30d", days: 30 },
  { label: "All", days: null },
] as const;

function BreakdownCard({
  title,
  items,
}: {
  title: string;
  items: AnalyticsBreakdownItem[];
}) {
  const max = items[0]?.count || 1;
  return (
    <div className="rounded-2xl bg-black/30 border border-white/6 p-3.5 space-y-2.5">
      <p className="text-xs font-semibold text-neutral-300">{title}</p>
      {items.length === 0 ? (
        <p className="text-[11px] text-neutral-500 py-3 text-center">
          No data yet
        </p>
      ) : (
        <div className="space-y-2">
          {items.map((item) => {
            const pct = Math.max(4, Math.round((item.count / max) * 100));
            return (
              <div key={item.name} className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-neutral-200 truncate pr-2">
                    {item.name}
                  </span>
                  <span className="font-mono text-neutral-400 shrink-0">
                    {item.count}
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-white/5 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-white/60"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export const ShortLinkAnalyticsModal: React.FC<ShortLinkAnalyticsModalProps> = ({
  link,
  onClose,
}) => {
  const [days, setDays] = useState<number | null>(14);
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<ShortLinkAnalyticsData | null>(null);

  useEffect(() => {
    if (!link) {
      setData(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    getShortLinkAnalyticsAction(link.id, days)
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [link, days]);

  return (
    <Modal>
      <Modal.Backdrop
        isOpen={Boolean(link)}
        onOpenChange={(open) => !open && onClose()}
        variant="opaque"
        data-lenis-prevent
      >
        <Modal.Container size="lg" data-lenis-prevent>
          <Modal.Dialog
            data-lenis-prevent
            className="p-0! overflow-hidden rounded-[26px] bg-neutral-900/85 backdrop-blur-2xl border border-white/6 shadow-2xl text-foreground w-full max-w-3xl mx-auto"
          >
            {/* Specular Top Hairline Reflection */}
            <div
              className="absolute inset-x-0 top-0 h-px bg-[linear-gradient(90deg,rgba(0,0,0,0)_5%,rgba(255,255,255,0.35)_35%,rgb(255,255,255)_50%,rgba(255,255,255,0.35)_65%,rgba(0,0,0,0)_95%)] pointer-events-none"
              aria-hidden="true"
            />
            {/* Top Window Bar */}
            <div className="flex items-center justify-between px-4 pt-3.5 pb-2 select-none gap-3">
              <div className="min-w-0">
                <span className="text-xs font-medium text-neutral-300 font-mono truncate block">
                  /go/{link?.code}
                  {link?.title ? ` · ${link.title}` : ""}
                </span>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="size-6 rounded-lg text-neutral-500 hover:text-white hover:bg-white/5 flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <LuX className="size-3.5" />
              </button>
            </div>

            <div
              data-lenis-prevent
              onWheel={(e) => e.stopPropagation()}
              className="mx-2 mb-2 p-4 sm:p-5 rounded-3xl bg-neutral-800/50 border border-white/5 space-y-4 max-h-[82vh] overflow-y-auto"
            >
              {/* Range Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-neutral-400 font-mono truncate max-w-md">
                  {link?.targetUrl}
                </p>

                <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-black/35 border border-white/8">
                  {RANGE_OPTIONS.map((opt) => (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() => setDays(opt.days)}
                      className={cn(
                        "px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer",
                        days === opt.days
                          ? "bg-white text-neutral-950 font-semibold"
                          : "text-neutral-400 hover:text-white",
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {loading && !data ? (
                <div className="py-16 flex items-center justify-center">
                  <Spinner className="text-white/80" />
                </div>
              ) : (
                <>
                  {/* KPIs */}
                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="rounded-2xl bg-black/30 border border-white/6 p-3.5">
                      <p className="text-[11px] text-neutral-400">
                        Human Clicks
                      </p>
                      <p className="text-xl sm:text-2xl font-bold font-rethink text-white mt-1">
                        {data?.totalClicks ?? 0}
                      </p>
                    </div>
                    <div className="rounded-2xl bg-black/30 border border-white/6 p-3.5">
                      <p className="text-[11px] text-neutral-400">
                        Unique Visitors
                      </p>
                      <p className="text-xl sm:text-2xl font-bold font-rethink text-white mt-1">
                        {data?.uniqueClicks ?? 0}
                      </p>
                    </div>
                    <div className="rounded-2xl bg-black/30 border border-white/6 p-3.5">
                      <p className="text-[11px] text-neutral-400">
                        Bot Traffic
                      </p>
                      <p className="text-xl sm:text-2xl font-bold font-rethink text-neutral-300 mt-1">
                        {data?.botClicks ?? 0}
                      </p>
                    </div>
                  </div>

                  {/* Timeline Chart */}
                  <div className="rounded-2xl bg-black/30 border border-white/6 p-4 space-y-3">
                    <p className="text-xs font-semibold text-neutral-300">
                      Click Activity
                    </p>
                    {!data || data.timeline.length === 0 ? (
                      <div className="h-44 flex items-center justify-center text-xs text-neutral-500">
                        No click events recorded in this timeframe yet.
                      </div>
                    ) : (
                      <div className="h-48 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <AreaChart data={data.timeline}>
                            <defs>
                              <linearGradient
                                id="shortClicksGrad"
                                x1="0"
                                y1="0"
                                x2="0"
                                y2="1"
                              >
                                <stop
                                  offset="0%"
                                  stopColor="#ffffff"
                                  stopOpacity={0.28}
                                />
                                <stop
                                  offset="100%"
                                  stopColor="#ffffff"
                                  stopOpacity={0}
                                />
                              </linearGradient>
                            </defs>
                            <CartesianGrid
                              stroke="rgba(255,255,255,0.05)"
                              vertical={false}
                            />
                            <XAxis
                              dataKey="date"
                              tick={{ fill: "#737373", fontSize: 10 }}
                              axisLine={false}
                              tickLine={false}
                            />
                            <YAxis
                              allowDecimals={false}
                              tick={{ fill: "#737373", fontSize: 10 }}
                              axisLine={false}
                              tickLine={false}
                              width={28}
                            />
                            <Tooltip
                              contentStyle={{
                                background: "#171717",
                                border: "1px solid rgba(255,255,255,0.1)",
                                borderRadius: "12px",
                                fontSize: "12px",
                              }}
                            />
                            <Area
                              type="monotone"
                              dataKey="clicks"
                              name="Clicks"
                              stroke="#ffffff"
                              strokeWidth={2}
                              fill="url(#shortClicksGrad)"
                            />
                            <Area
                              type="monotone"
                              dataKey="unique"
                              name="Unique"
                              stroke="#34d399"
                              strokeWidth={1.5}
                              fillOpacity={0}
                            />
                          </AreaChart>
                        </ResponsiveContainer>
                      </div>
                    )}
                  </div>

                  {/* Breakdown Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    <BreakdownCard
                      title="Top Countries"
                      items={data?.countries ?? []}
                    />
                    <BreakdownCard
                      title="Top Referrers"
                      items={data?.referrers ?? []}
                    />
                    <BreakdownCard
                      title="Devices"
                      items={data?.devices ?? []}
                    />
                    <BreakdownCard
                      title="Browsers"
                      items={data?.browsers ?? []}
                    />
                    <BreakdownCard title="OS" items={data?.os ?? []} />
                  </div>
                </>
              )}
            </div>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
};
