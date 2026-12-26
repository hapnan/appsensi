import { Button } from "@appsensi/ui/components/button";
import { cn } from "@appsensi/ui/lib/utils";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { z } from "zod";
import { HourlyChart } from "#/components/dashboard/hourly-chart";
import { QueryErrorCard } from "#/components/dashboard/query-error-card";
import { StatTile } from "#/components/dashboard/stat-tile";
import { useTRPC } from "#/integrations/trpc/react";

const overviewSearchSchema = z.object({
	filter: z.string().optional().catch(undefined),
});

export const Route = createFileRoute("/")({
	validateSearch: overviewSearchSchema,
	loaderDeps: ({ search: { filter } }) => ({ filter }),
	loader: async ({ context, deps }) => {
		await context.queryClient.prefetchQuery(
			context.trpc.dashboard.overview.queryOptions({ filter: deps.filter }),
		);
	},
	head: () => ({
		meta: [{ title: "Overview · Appsensi Ops" }],
	}),
	component: OverviewPage,
});

function OverviewPage() {
	const { filter } = Route.useSearch();
	const navigate = Route.useNavigate();
	const trpc = useTRPC();

	const query = useQuery({
		...trpc.dashboard.overview.queryOptions({ filter }),
		placeholderData: keepPreviousData,
	});
	const overview = query.data;

	const selectFilter = (nextFilter: string | undefined) => {
		void navigate({
			to: "/",
			search: { filter: nextFilter },
			replace: true,
		});
	};

	if (query.isError) {
		return (
			<QueryErrorCard
				title="Unable to load overview telemetry"
				error={query.error}
				redirectPath="/"
				onRetry={() => void query.refetch()}
			/>
		);
	}

	if (!overview) {
		return (
			<div className="p-6 text-muted-foreground text-xs">
				Loading overview telemetry…
			</div>
		);
	}

	const allChipLabel =
		overview.filterMode === "code" ? "All Courses" : "All Faculties";

	return (
		<div className="flex flex-col gap-5 p-4 lg:p-6">
			<h1 className="visually-hidden">Overview</h1>

			{/* Dynamic Role Filter Chips (Faculty / Department / Code) */}
			<fieldset
				aria-label={`Filter overview by ${overview.filterLabel.toLowerCase()}`}
				className="m-0 flex flex-wrap items-center gap-1.5 border-0 p-0"
			>
				<span className="mr-1 font-mono text-[10px] text-outline uppercase tracking-wider">
					{overview.filterLabel}:
				</span>
				<button
					type="button"
					aria-pressed={!overview.selectedFilter}
					onClick={() => selectFilter(undefined)}
					className={cn(
						"h-7 rounded border px-2.5 font-medium text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
						!overview.selectedFilter
							? "border-primary bg-primary text-primary-foreground"
							: "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground",
					)}
				>
					{allChipLabel}
				</button>
				{overview.filterOptions.map((chip) => {
					const active =
						overview.selectedFilter?.toLowerCase() === chip.value.toLowerCase();
					return (
						<button
							key={chip.value}
							type="button"
							aria-pressed={active}
							onClick={() => selectFilter(chip.value)}
							className={cn(
								"h-7 rounded border px-2.5 font-medium text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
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
					aria-labelledby="overview-breakdown-heading"
					className="flex flex-col justify-between gap-4 rounded-lg border bg-card p-4 xl:col-span-5"
				>
					<div className="flex flex-col gap-3">
						<div className="flex items-start justify-between gap-2">
							<div className="flex flex-col gap-0.5">
								<h2
									id="overview-breakdown-heading"
									className="font-semibold text-base text-foreground"
								>
									{overview.breakdownTitle}
								</h2>
								<p className="text-outline text-xs">
									{overview.breakdownSubtitle}
								</p>
							</div>
							<span className="rounded border bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
								{overview.filterLabel.toUpperCase()}
							</span>
						</div>

						<div className="flex flex-col gap-2.5">
							{overview.breakdownItems.map((item) => {
								const barColor =
									item.rate >= overview.targetBenchmark
										? "bg-primary-container"
										: item.rate >= 85
											? "bg-secondary-ink"
											: "bg-tertiary-container";
								const deltaPositive = item.deltaWeek >= 0;

								return (
									<div
										key={item.key}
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
												style={{ width: `${Math.min(100, item.rate)}%` }}
											/>
										</div>

										<div className="flex items-center justify-between gap-2 font-mono text-[10px] text-outline">
											<span className="truncate">{item.metaLabel}</span>
											<span
												className={
													deltaPositive
														? "shrink-0 font-medium text-primary"
														: "shrink-0 font-medium text-danger"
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
							Target benchmark is {overview.targetBenchmark.toFixed(1)}%
						</span>
						<Button asChild variant="outline" size="xs">
							<Link to="/attendance">
								View Attendance
								<ArrowRight data-icon="inline-end" />
							</Link>
						</Button>
					</div>
				</section>
			</div>
		</div>
	);
}
