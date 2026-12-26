import type { HistogramBucket } from "@appsensi/shared/dashboard-schemas";
import { useState } from "react";

export function SessionHistogram({
	buckets,
	samplingWindow,
}: {
	buckets: HistogramBucket[];
	samplingWindow: string;
}) {
	const [activeTime, setActiveTime] = useState<string | null>(null);
	const maxVal = Math.max(
		1,
		...buckets.map((b) => Math.max(b.onTime, b.late, b.absent)),
	);

	return (
		<section
			aria-labelledby="session-histogram-heading"
			className="flex flex-col gap-4 rounded-lg border bg-card p-4"
		>
			<div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
				<div className="flex flex-col gap-0.5">
					<h2
						id="session-histogram-heading"
						className="font-semibold text-base text-foreground"
					>
						Check-In Arrival Distribution
					</h2>
					<p className="text-muted-foreground text-xs">{samplingWindow}</p>
				</div>

				<div className="flex flex-wrap items-center gap-3 font-mono text-[10px] text-foreground">
					<span className="flex items-center gap-1.5">
						<span
							aria-hidden="true"
							className="size-2.5 rounded-xs bg-primary-container"
						/>
						On Time
					</span>
					<span className="flex items-center gap-1.5">
						<span
							aria-hidden="true"
							className="size-2.5 rounded-xs bg-warning"
						/>
						Late Check-In
					</span>
					<span className="flex items-center gap-1.5">
						<span
							aria-hidden="true"
							className="size-2.5 rounded-xs bg-danger"
						/>
						Cutoff Absent
					</span>
				</div>
			</div>

			<div className="relative flex h-52 w-full items-end gap-2 px-2 pt-8">
				<div
					aria-hidden="true"
					className="pointer-events-none absolute inset-x-0 top-8 bottom-6 flex flex-col justify-between"
				>
					<div className="h-px w-full bg-border/60" />
					<div className="h-px w-full bg-border/60" />
					<div className="h-px w-full bg-border/60" />
					<div className="h-px w-full bg-border/60" />
				</div>

				{buckets.map((bucket) => {
					const total = bucket.onTime + bucket.late + bucket.absent;
					const heightPercent =
						total === 0 ? 3 : Math.max(8, Math.round((total / maxVal) * 100));
					const barTone =
						bucket.absent > 0
							? "bg-danger"
							: bucket.late > 0
								? "bg-warning"
								: bucket.onTime > 0
									? "bg-primary-container"
									: "bg-surface-highest";
					const isActive = activeTime === bucket.timeLabel;

					return (
						<button
							key={bucket.timeLabel}
							type="button"
							onMouseEnter={() => setActiveTime(bucket.timeLabel)}
							onMouseLeave={() => setActiveTime(null)}
							onFocus={() => setActiveTime(bucket.timeLabel)}
							onBlur={() => setActiveTime(null)}
							aria-label={bucket.tooltip}
							className="group relative z-10 flex h-full flex-1 flex-col items-center justify-end gap-2 rounded outline-none focus-visible:ring-2 focus-visible:ring-ring"
						>
							<div className="flex h-full w-full max-w-12 items-end justify-center">
								<span
									className={`w-full rounded-t-xs transition-opacity group-hover:opacity-85 ${barTone}`}
									style={{ height: `${heightPercent}%` }}
								/>
							</div>
							<span className="font-mono text-[10px] text-outline whitespace-nowrap">
								{bucket.timeLabel}
							</span>

							{isActive && (
								<div className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded border bg-inverse-surface px-2 py-1 font-mono text-[10px] text-inverse-foreground">
									{bucket.tooltip}
								</div>
							)}
						</button>
					);
				})}
			</div>
		</section>
	);
}
