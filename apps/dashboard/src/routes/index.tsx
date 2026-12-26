import {
	type FacultyCode,
	facultyCodeSchema,
} from "@appsensi/shared/dashboard-schemas";
import { Button } from "@appsensi/ui/components/button";
import { Separator } from "@appsensi/ui/components/separator";
import { cn } from "@appsensi/ui/lib/utils";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
	AlertTriangle,
	ArrowRight,
	Bell,
	CalendarDays,
	Search,
} from "lucide-react";
import { z } from "zod";
import { HourlyChart } from "#/components/dashboard/hourly-chart";
import { StatTile } from "#/components/dashboard/stat-tile";
import { StatusBadge } from "#/components/dashboard/status-badge";
import { useTRPC } from "#/integrations/trpc/react";

const overviewSearchSchema = z.object({
	faculty: facultyCodeSchema.optional().catch(undefined),
});

export const Route = createFileRoute("/")({
	validateSearch: overviewSearchSchema,
	loaderDeps: ({ search: { faculty } }) => ({ faculty }),
	loader: async ({ context, deps }) => {
		await context.queryClient.ensureQueryData(
			context.trpc.dashboard.overview.queryOptions({ faculty: deps.faculty }),
		);
	},
	head: () => ({
		meta: [{ title: "Overview · Appsensi Ops" }],
	}),
	component: OverviewPage,
});

const FACULTY_CHIPS: Array<{ label: string; code: FacultyCode | undefined }> = [
	{ label: "All Faculties", code: undefined },
	{ label: "FCS", code: "FCS" },
	{ label: "FEB", code: "FEB" },
	{ label: "FIB", code: "FIB" },
	{ label: "FTE", code: "FTE" },
	{ label: "FBM", code: "FBM" },
	{ label: "FTI", code: "FTI" },
];

function OverviewPage() {
	const { faculty } = Route.useSearch();
	const navigate = Route.useNavigate();
	const trpc = useTRPC();

	const { data: result } = useSuspenseQuery(
		trpc.dashboard.overview.queryOptions({ faculty }),
	);
	const overview = result.data;

	const selectFaculty = (nextFaculty: FacultyCode | undefined) => {
		void navigate({
			to: "/",
			search: { faculty: nextFaculty },
			replace: true,
		});
	};

	return (
		<div className="flex flex-col gap-5 p-4 lg:p-6">
			{/* Context Bar / Page Header */}
			<section className="flex flex-col gap-3 rounded-lg border bg-card p-4 md:flex-row md:items-center md:justify-between">
				<div className="flex items-center gap-3">
					<div aria-hidden="true" className="h-8 w-1 rounded-full bg-primary" />
					<div className="flex flex-col gap-0.5">
						<div className="flex flex-wrap items-center gap-2">
							<h1 className="font-semibold text-foreground text-xl tracking-tight">
								Overview
							</h1>
							<StatusBadge
								tone="active"
								label={overview.operationalStatus}
								showDot={false}
							/>
						</div>
						<p className="text-outline text-xs">
							Appsensi Academic Operations · {overview.termLabel} · Live Passkey
							Telemetry
						</p>
					</div>
				</div>

				<div className="flex flex-wrap items-center gap-2">
					<Button asChild variant="outline" size="sm">
						<Link to="/students">
							<Search data-icon="inline-start" />
							Quick Lookup
						</Link>
					</Button>
					<Button asChild variant="outline" size="sm">
						<Link to="/attendance" search={{ status: "audit_pending" }}>
							<Bell data-icon="inline-start" />
							Alerts
							<span
								aria-hidden="true"
								className="size-1.5 rounded-full bg-danger"
							/>
						</Link>
					</Button>
					<Separator orientation="vertical" className="hidden h-4 sm:block" />
					<span className="font-mono text-[11px] text-outline">
						{overview.timezoneLabel}
					</span>
				</div>
			</section>

			{/* Advisory Banner */}
			<section
				aria-label="Operational advisory"
				className="flex flex-col items-start justify-between gap-3 rounded-lg border border-tertiary/20 bg-tertiary-fixed/30 p-4 md:flex-row md:items-center"
			>
				<div className="flex items-start gap-3">
					<div className="flex size-8 shrink-0 items-center justify-center rounded bg-tertiary-container/15 text-tertiary">
						<AlertTriangle aria-hidden="true" className="size-4" />
					</div>
					<div className="flex flex-col gap-0.5">
						<div className="flex flex-wrap items-center gap-2">
							<span className="font-semibold text-sm text-tertiary-fixed-foreground">
								{overview.advisory.title}
							</span>
							<StatusBadge
								tone="tertiary"
								label={overview.advisory.badge}
								showDot={false}
							/>
						</div>
						<p className="text-muted-foreground text-xs">
							{overview.advisory.message}
						</p>
					</div>
				</div>

				<Button
					asChild
					variant="outline"
					size="sm"
					className="shrink-0 bg-card"
				>
					<Link to="/schedule">
						<CalendarDays data-icon="inline-start" />
						{overview.advisory.actionLabel}
						<ArrowRight data-icon="inline-end" />
					</Link>
				</Button>
			</section>

			{/* Faculty Filter Chips */}
			<fieldset
				aria-label="Filter overview by faculty"
				className="m-0 flex flex-wrap items-center gap-1.5 border-0 p-0"
			>
				<span className="mr-1 font-mono text-[10px] text-outline uppercase tracking-wider">
					Faculty:
				</span>
				{FACULTY_CHIPS.map((chip) => {
					const active = faculty === chip.code;
					return (
						<button
							key={chip.label}
							type="button"
							aria-pressed={active}
							onClick={() => selectFaculty(chip.code)}
							className={cn(
								"h-7 rounded border px-2.5 font-medium text-xs transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
								active
									? "border-primary bg-primary text-primary-foreground"
									: "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground",
							)}
						>
							{chip.label}
						</button>
					);
				})}
			</fieldset>

			{/* 4 Stat Tiles Grid */}
			<section
				aria-label="Key telemetry metrics"
				className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
			>
				{overview.stats.map((tile) => (
					<StatTile key={tile.id} tile={tile} />
				))}
			</section>

			{/* Comparative Visualizations Grid */}
			<div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
				<div className="xl:col-span-7">
					<HourlyChart
						points={overview.hourlyCurve}
						subtitle={`${overview.dateLabel} · Diurnal distribution of WebAuthn check-in handshakes`}
						peakDensityLabel={overview.peakDensityLabel}
						systemStateLabel={overview.systemStateLabel}
					/>
				</div>

				<section
					aria-labelledby="faculty-compliance-heading"
					className="flex flex-col justify-between gap-4 rounded-lg border bg-card p-4 xl:col-span-5"
				>
					<div className="flex flex-col gap-3">
						<div className="flex items-start justify-between gap-2">
							<div className="flex flex-col gap-0.5">
								<h2
									id="faculty-compliance-heading"
									className="font-semibold text-base text-foreground"
								>
									Attendance Rate by Faculty
								</h2>
								<p className="text-outline text-xs">
									{overview.termLabel} · Buildings B–I compliance
								</p>
							</div>
							<span className="rounded border bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
								WEEK 12
							</span>
						</div>

						<div className="flex flex-col gap-2.5">
							{overview.faculties.map((item) => {
								const barColor =
									item.rate >= overview.targetBenchmark
										? "bg-primary-container"
										: item.rate >= 85
											? "bg-secondary-ink"
											: "bg-tertiary-container";
								const deltaPositive = item.deltaWeek >= 0;

								return (
									<div
										key={item.code}
										className="flex flex-col gap-1.5 rounded border bg-muted/60 p-2.5"
									>
										<div className="flex items-center justify-between gap-2">
											<div className="flex min-w-0 items-center gap-2">
												<span
													aria-hidden="true"
													className={cn("size-2 shrink-0 rounded-xs", barColor)}
												/>
												<span className="truncate font-medium text-foreground text-xs">
													{item.code} · {item.name}
												</span>
											</div>
											<span className="shrink-0 font-bold font-mono text-foreground text-xs">
												{item.rate.toFixed(1)}%
											</span>
										</div>

										<div className="h-2 w-full overflow-hidden rounded bg-surface-highest">
											<div
												className={cn("h-full rounded", barColor)}
												style={{ width: `${item.rate}%` }}
											/>
										</div>

										<div className="flex items-center justify-between gap-2 font-mono text-[10px] text-outline">
											<span>
												{item.enrolled.toLocaleString("en-US")} Enrolled ·{" "}
												{item.buildingName} · {item.passkeyRate}% Passkeys
											</span>
											<span
												className={
													deltaPositive
														? "font-medium text-primary"
														: "font-medium text-danger"
												}
											>
												{deltaPositive ? "+" : ""}
												{item.deltaWeek.toFixed(1)}% vs prev wk
											</span>
										</div>
									</div>
								);
							})}
						</div>
					</div>

					<div className="flex items-center justify-between gap-2 border-t pt-3">
						<span className="text-outline text-xs">
							Target benchmark across faculties is{" "}
							{overview.targetBenchmark.toFixed(1)}%
						</span>
						<Button asChild variant="outline" size="xs">
							<Link to="/analytics">
								Faculty Audit
								<ArrowRight data-icon="inline-end" />
							</Link>
						</Button>
					</div>
				</section>
			</div>
		</div>
	);
}
