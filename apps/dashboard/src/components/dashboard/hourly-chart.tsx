import type { HourlyAttendancePoint } from "@appsensi/shared/dashboard-schemas";
import { useState } from "react";

export function HourlyChart({
	points,
	subtitle,
	peakDensityLabel,
	systemStateLabel,
}: {
	points: HourlyAttendancePoint[];
	subtitle: string;
	peakDensityLabel: string;
	systemStateLabel: string;
}) {
	const [activeHour, setActiveHour] = useState<string | null>(null);

	return (
		<section
			aria-labelledby="hourly-chart-heading"
			className="flex flex-col justify-between gap-4 rounded-lg border bg-card p-4"
		>
			<div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
				<div className="flex flex-col gap-0.5">
					<div className="flex items-center gap-2">
						<h2
							id="hourly-chart-heading"
							className="font-semibold text-base text-foreground"
						>
							Hourly Attendance Curve
						</h2>
						<span className="rounded border bg-muted px-1.5 py-0.5 font-medium font-mono text-[10px] text-muted-foreground">
							REAL-TIME
						</span>
					</div>
					<p className="text-outline text-xs">{subtitle}</p>
				</div>

				<div className="flex flex-wrap items-center gap-3 text-muted-foreground text-xs">
					<span className="flex items-center gap-1.5">
						<span
							aria-hidden="true"
							className="size-2.5 rounded-full bg-primary-container"
						/>
						Morning
					</span>
					<span className="flex items-center gap-1.5">
						<span
							aria-hidden="true"
							className="size-2.5 rounded-full bg-secondary-ink"
						/>
						Labs
					</span>
					<span className="flex items-center gap-1.5">
						<span
							aria-hidden="true"
							className="size-2.5 rounded-full bg-tertiary-container"
						/>
						Seminars
					</span>
				</div>
			</div>

			<div className="flex flex-col gap-2 pt-4">
				<div className="relative flex h-48 w-full items-end justify-between gap-2 px-2">
					<div
						aria-hidden="true"
						className="pointer-events-none absolute inset-0 flex flex-col justify-between"
					>
						<div className="h-px w-full bg-border/60" />
						<div className="h-px w-full bg-border/60" />
						<div className="h-px w-full bg-border/60" />
						<div className="h-px w-full bg-border/60" />
					</div>

					{points.map((pt) => {
						const isActive = activeHour === pt.hour;
						return (
							<button
								key={pt.hour}
								type="button"
								onMouseEnter={() => setActiveHour(pt.hour)}
								onMouseLeave={() => setActiveHour(null)}
								onFocus={() => setActiveHour(pt.hour)}
								onBlur={() => setActiveHour(null)}
								aria-label={`${pt.hour}: Morning ${pt.morning}%, Labs ${pt.labs}%, Seminars ${pt.seminars}%`}
								className="group relative z-10 flex h-full flex-1 flex-col items-center justify-end rounded outline-none focus-visible:ring-2 focus-visible:ring-ring"
							>
								<div className="flex h-full items-end gap-1">
									<span
										className="w-2.5 rounded-t bg-primary-container transition-opacity group-hover:opacity-85 sm:w-3.5"
										style={{ height: `${pt.morning}%` }}
									/>
									<span
										className="w-2.5 rounded-t bg-secondary-ink transition-opacity group-hover:opacity-85 sm:w-3.5"
										style={{ height: `${pt.labs}%` }}
									/>
									<span
										className="w-2.5 rounded-t bg-tertiary-container transition-opacity group-hover:opacity-85 sm:w-3.5"
										style={{ height: `${pt.seminars}%` }}
									/>
								</div>

								{isActive && (
									<div className="pointer-events-none -top-9 absolute left-1/2 -translate-x-1/2 whitespace-nowrap rounded border bg-inverse-surface px-2 py-1 font-mono text-[10px] text-inverse-foreground">
										{pt.hour} · {pt.morning}% / {pt.labs}% / {pt.seminars}%
									</div>
								)}
							</button>
						);
					})}
				</div>

				<div className="flex justify-between gap-2 px-2 font-mono text-[10px] text-outline">
					{points.map((pt) => (
						<span key={pt.hour} className="flex-1 text-center">
							{pt.hour}
						</span>
					))}
				</div>
			</div>

			<div className="flex flex-wrap items-center justify-between gap-2 rounded border bg-muted px-3 py-2 font-mono text-[10px] text-outline">
				<span>{peakDensityLabel}</span>
				<span className="font-semibold text-primary">{systemStateLabel}</span>
			</div>
		</section>
	);
}
