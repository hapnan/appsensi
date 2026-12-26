import { Button } from "@appsensi/ui/components/button";
import { Input } from "@appsensi/ui/components/input";
import {
	Table,
	TableBody,
	TableCaption,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@appsensi/ui/components/table";
import { cn } from "@appsensi/ui/lib/utils";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import {
	ArrowDown,
	ArrowUp,
	ArrowUpDown,
	Download,
	Search,
} from "lucide-react";
import { useMemo, useState } from "react";
import { z } from "zod";
import { StatTile } from "#/components/dashboard/stat-tile";
import { StatusBadge } from "#/components/dashboard/status-badge";
import { WeeklyTrendChart } from "#/components/dashboard/weekly-trend-chart";
import { useTRPC } from "#/integrations/trpc/react";
import { downloadCsv } from "#/lib/csv";

const scopeSchema = z.enum([
	"all",
	"stem",
	"below-target",
	"critical",
	"week-12",
]);

const analyticsSearchSchema = z.object({
	scope: scopeSchema.optional().catch(undefined),
});

export const Route = createFileRoute("/analytics")({
	validateSearch: analyticsSearchSchema,
	loaderDeps: ({ search: { scope } }) => ({ scope }),
	loader: async ({ context, deps }) => {
		await context.queryClient.ensureQueryData(
			context.trpc.dashboard.analytics.queryOptions({ scope: deps.scope }),
		);
	},
	head: () => ({
		meta: [{ title: "Analytics · Appsensi Ops" }],
	}),
	component: AnalyticsPage,
});

type SortKey =
	| "department"
	| "enrolled"
	| "rate"
	| "absences"
	| "passkeyRate"
	| "chairName";

const collator = new Intl.Collator(undefined, {
	numeric: true,
	sensitivity: "base",
});

function SortIcon({
	active,
	direction,
}: {
	active: boolean;
	direction: "ascending" | "descending";
}) {
	if (!active)
		return <ArrowUpDown aria-hidden="true" className="size-3 text-outline" />;
	return direction === "ascending" ? (
		<ArrowUp aria-hidden="true" className="size-3 text-primary" />
	) : (
		<ArrowDown aria-hidden="true" className="size-3 text-primary" />
	);
}

function AnalyticsPage() {
	const { scope = "all" } = Route.useSearch();
	const navigate = Route.useNavigate();
	const trpc = useTRPC();

	const { data: result } = useSuspenseQuery(
		trpc.dashboard.analytics.queryOptions({ scope }),
	);
	const analytics = result.data;

	const [search, setSearch] = useState("");
	const [sortKey, setSortKey] = useState<SortKey>("rate");
	const [sortDir, setSortDir] = useState<"ascending" | "descending">(
		"descending",
	);
	const [announcement, setAnnouncement] = useState("");

	const filteredRows = useMemo(() => {
		const term = search.trim().toLowerCase();
		const base = term
			? analytics.departments.filter(
					(d) =>
						d.department.toLowerCase().includes(term) ||
						d.facultyCode.toLowerCase().includes(term) ||
						d.chairName.toLowerCase().includes(term) ||
						d.buildingName.toLowerCase().includes(term),
				)
			: analytics.departments;

		const factor = sortDir === "ascending" ? 1 : -1;
		return [...base].sort((a, b) => {
			if (sortKey === "department" || sortKey === "chairName") {
				return factor * collator.compare(a[sortKey], b[sortKey]);
			}
			return factor * (a[sortKey] - b[sortKey]);
		});
	}, [analytics.departments, search, sortKey, sortDir]);

	const toggleSort = (key: SortKey, label: string) => {
		const nextDir: "ascending" | "descending" =
			sortKey === key && sortDir === "ascending" ? "descending" : "ascending";
		setSortKey(key);
		setSortDir(nextDir);
		setAnnouncement(
			`Sorted by ${label}, ${nextDir}, ${filteredRows.length} rows`,
		);
	};

	const exportCsv = () => {
		downloadCsv(
			`appsensi-analytics-${analytics.termCode}`,
			[
				"Faculty",
				"Department",
				"Building",
				"Status",
				"Enrolled",
				"Rate %",
				"Absences",
				"Passkeys %",
				"Chair",
			],
			filteredRows.map((d) => [
				d.facultyCode,
				d.department,
				d.buildingName,
				d.statusLabel,
				d.enrolled,
				d.rate,
				d.absences,
				d.passkeyRate,
				d.chairName,
			]),
		);
	};

	const scopes: Array<{
		value: z.output<typeof scopeSchema>;
		label: string;
		count?: number;
		tone?: "danger" | "warning";
	}> = [
		{ value: "all", label: "All Faculties" },
		{ value: "stem", label: "STEM (Gedung H & I)" },
		{
			value: "below-target",
			label: "Below 90% Target",
			count: analytics.belowTargetCount,
			tone: "warning",
		},
		{
			value: "critical",
			label: "Critical Absence",
			count: analytics.criticalCount,
			tone: "danger",
		},
		{ value: "week-12", label: "Week 12 Only" },
	];

	return (
		<div className="flex flex-col">
			{/* Header bar */}
			<section className="flex flex-col gap-3 border-b bg-card px-4 py-4 md:flex-row md:items-center md:justify-between lg:px-6">
				<div className="flex flex-col gap-0.5">
					<div className="flex items-center gap-2 font-mono text-[10px] text-outline uppercase tracking-wider">
						<span>{"Telemetry Engine // Historical"}</span>
						<span aria-hidden="true">·</span>
						<span className="text-primary">{analytics.termCode}</span>
					</div>
					<div className="flex flex-wrap items-center gap-2">
						<h1 className="font-semibold text-2xl text-foreground tracking-tight">
							Analytics
						</h1>
						<StatusBadge
							tone="neutral"
							showDot={false}
							label={`${analytics.enrolledTotal.toLocaleString("en-US")} ENROLLED`}
						/>
					</div>
				</div>

				<div className="flex flex-wrap items-center gap-2">
					<div className="relative">
						<Search
							aria-hidden="true"
							className="-translate-y-1/2 pointer-events-none absolute top-1/2 left-2.5 size-3.5 text-outline"
						/>
						<Input
							type="search"
							value={search}
							onChange={(e) => setSearch(e.target.value)}
							placeholder="Filter faculties or chairs…"
							aria-label="Filter faculties or chairs"
							className="h-8 w-56 bg-muted/60 pl-8 text-xs sm:w-64"
						/>
					</div>
					<Button type="button" size="sm" onClick={exportCsv}>
						<Download data-icon="inline-start" />
						Export Ledger
					</Button>
				</div>
			</section>

			<div className="flex flex-col gap-5 p-4 lg:p-6">
				{/* Filter Scope Chips */}
				<fieldset
					aria-label="Analytics filter scope"
					className="m-0 flex flex-wrap items-center gap-2 border-0 p-0"
				>
					<span className="font-mono text-[10px] text-outline uppercase tracking-wider">
						Filter Scope:
					</span>
					{scopes.map((item) => {
						const active = scope === item.value;
						return (
							<button
								key={item.value}
								type="button"
								aria-pressed={active}
								onClick={() =>
									void navigate({
										to: "/analytics",
										search: {
											scope: item.value === "all" ? undefined : item.value,
										},
										replace: true,
									})
								}
								className={cn(
									"inline-flex h-7 items-center gap-1.5 rounded-full border px-3 font-medium text-xs transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
									active
										? "border-primary bg-primary text-primary-foreground"
										: "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground",
								)}
							>
								<span>{item.label}</span>
								{item.count !== undefined && (
									<span
										className={cn(
											"rounded-full px-1.5 py-0.5 font-mono text-[10px] leading-none",
											active
												? "bg-primary-foreground/20 text-primary-foreground"
												: item.tone === "danger"
													? "bg-danger-soft text-danger"
													: "bg-warning-soft text-warning",
										)}
									>
										{item.count}
									</span>
								)}
							</button>
						);
					})}
				</fieldset>

				{/* Stat tiles */}
				<section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
					{analytics.stats.map((tile) => (
						<StatTile key={tile.id} tile={tile} />
					))}
				</section>

				{/* Visualizations */}
				<div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
					<div className="lg:col-span-8">
						<WeeklyTrendChart
							points={analytics.weeklyTrend}
							subtitle={`${analytics.termLabel} · Longitudinal WebAuthn attendance compliance`}
						/>
					</div>

					<section
						aria-labelledby="absence-share-heading"
						className="flex flex-col justify-between gap-4 rounded-lg border bg-card p-4 lg:col-span-4"
					>
						<div className="flex flex-col gap-3">
							<div className="flex items-center justify-between gap-2">
								<h2
									id="absence-share-heading"
									className="font-semibold text-base text-foreground"
								>
									Faculty Absence Share
								</h2>
								<span className="font-mono text-[10px] text-outline">
									W12 / 16
								</span>
							</div>
							<p className="text-outline text-xs">
								Aggregated absence share across academic clusters
							</p>

							<div className="flex h-3.5 w-full overflow-hidden rounded-full bg-muted">
								{analytics.absenceGroups.map((group) => (
									<div
										key={group.id}
										title={`${group.label}: ${group.percent}%`}
										className={cn(
											"h-full",
											group.tone === "primary"
												? "bg-primary"
												: group.tone === "tertiary"
													? "bg-tertiary-container"
													: "bg-secondary-ink",
										)}
										style={{ width: `${group.percent}%` }}
									/>
								))}
							</div>

							<div className="flex flex-col gap-2">
								{analytics.absenceGroups.map((group) => (
									<div
										key={group.id}
										className="flex items-center justify-between gap-2 rounded border bg-muted/60 p-2.5"
									>
										<div className="flex min-w-0 items-center gap-2.5">
											<span
												aria-hidden="true"
												className={cn(
													"size-2.5 shrink-0 rounded-xs",
													group.tone === "primary"
														? "bg-primary"
														: group.tone === "tertiary"
															? "bg-tertiary-container"
															: "bg-secondary-ink",
												)}
											/>
											<div className="flex min-w-0 flex-col">
												<span className="truncate font-medium text-foreground text-xs">
													{group.label}
												</span>
												<span className="truncate text-[10px] text-outline">
													{group.subtitle}
												</span>
											</div>
										</div>
										<div className="shrink-0 text-right font-mono">
											<span className="block font-bold text-foreground text-xs">
												{group.percent}%
											</span>
											<span className="block text-[10px] text-outline">
												{group.count.toLocaleString("en-US")} abs.
											</span>
										</div>
									</div>
								))}
							</div>
						</div>

						<div className="flex items-center justify-between border-t pt-2.5 font-mono text-[10px] text-outline">
							<span>Normalized cohort model</span>
							<span>Σ = {analytics.absenceTotal.toLocaleString("en-US")}</span>
						</div>
					</section>
				</div>

				{/* Sortable Breakdown Table */}
				<section className="overflow-hidden rounded-lg border bg-card">
					<div className="flex flex-wrap items-center justify-between gap-2 border-b p-4">
						<div className="flex flex-col gap-0.5">
							<h2
								id="department-breakdown-heading"
								className="font-semibold text-base text-foreground"
							>
								Departmental Breakdown
							</h2>
							<p className="text-outline text-xs">
								Week 12 attendance &amp; passkey adoption indexed by faculty
							</p>
						</div>

						<div className="flex items-center gap-2">
							<span className="font-mono text-[10px] text-outline">
								Showing {filteredRows.length} of {analytics.departments.length}
							</span>
							<Button
								type="button"
								variant="outline"
								size="xs"
								onClick={exportCsv}
							>
								<Download data-icon="inline-start" />
								CSV
							</Button>
						</div>
					</div>

					<output aria-live="polite" className="visually-hidden">
						{announcement}
					</output>

					<Table
						containerProps={{
							role: "region",
							"aria-labelledby": "department-breakdown-heading",
						}}
					>
						<TableCaption className="visually-hidden">
							Sortable faculty attendance breakdown table
						</TableCaption>
						<TableHeader className="bg-muted">
							<TableRow className="hover:bg-transparent">
								<TableHead
									scope="col"
									aria-sort={sortKey === "department" ? sortDir : undefined}
									className="h-9 p-0"
								>
									<button
										type="button"
										aria-description="Sortable"
										onClick={() => toggleSort("department", "Department")}
										className="flex h-9 w-full items-center gap-1.5 px-3 text-left font-semibold text-[11px] text-muted-foreground uppercase tracking-wider hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
									>
										Faculty &amp; Building
										<SortIcon
											active={sortKey === "department"}
											direction={sortDir}
										/>
									</button>
								</TableHead>
								<TableHead
									scope="col"
									className="h-9 px-3 text-[11px] uppercase"
								>
									Status
								</TableHead>
								<TableHead
									scope="col"
									aria-sort={sortKey === "enrolled" ? sortDir : undefined}
									className="h-9 p-0 text-right"
								>
									<button
										type="button"
										aria-description="Sortable"
										onClick={() => toggleSort("enrolled", "Enrolled")}
										className="flex h-9 w-full items-center justify-end gap-1.5 px-3 font-semibold text-[11px] text-muted-foreground uppercase tracking-wider hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
									>
										Enrolled
										<SortIcon
											active={sortKey === "enrolled"}
											direction={sortDir}
										/>
									</button>
								</TableHead>
								<TableHead
									scope="col"
									aria-sort={sortKey === "rate" ? sortDir : undefined}
									className="h-9 p-0 text-right"
								>
									<button
										type="button"
										aria-description="Sortable"
										onClick={() => toggleSort("rate", "Week 12 Rate")}
										className="flex h-9 w-full items-center justify-end gap-1.5 px-3 font-semibold text-[11px] text-muted-foreground uppercase tracking-wider hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
									>
										W12 Rate
										<SortIcon active={sortKey === "rate"} direction={sortDir} />
									</button>
								</TableHead>
								<TableHead
									scope="col"
									aria-sort={sortKey === "absences" ? sortDir : undefined}
									className="h-9 p-0 text-right"
								>
									<button
										type="button"
										aria-description="Sortable"
										onClick={() => toggleSort("absences", "Absences")}
										className="flex h-9 w-full items-center justify-end gap-1.5 px-3 font-semibold text-[11px] text-muted-foreground uppercase tracking-wider hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
									>
										Absences
										<SortIcon
											active={sortKey === "absences"}
											direction={sortDir}
										/>
									</button>
								</TableHead>
								<TableHead
									scope="col"
									aria-sort={sortKey === "passkeyRate" ? sortDir : undefined}
									className="h-9 p-0 text-right"
								>
									<button
										type="button"
										aria-description="Sortable"
										onClick={() => toggleSort("passkeyRate", "Passkeys")}
										className="flex h-9 w-full items-center justify-end gap-1.5 px-3 font-semibold text-[11px] text-muted-foreground uppercase tracking-wider hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
									>
										Passkeys
										<SortIcon
											active={sortKey === "passkeyRate"}
											direction={sortDir}
										/>
									</button>
								</TableHead>
								<TableHead
									scope="col"
									aria-sort={sortKey === "chairName" ? sortDir : undefined}
									className="h-9 p-0"
								>
									<button
										type="button"
										aria-description="Sortable"
										onClick={() => toggleSort("chairName", "Chair")}
										className="flex h-9 w-full items-center gap-1.5 px-3 text-left font-semibold text-[11px] text-muted-foreground uppercase tracking-wider hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
									>
										Faculty Chair
										<SortIcon
											active={sortKey === "chairName"}
											direction={sortDir}
										/>
									</button>
								</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>
							{filteredRows.map((row) => (
								<TableRow key={row.id}>
									<TableCell className="px-3 py-2.5">
										<div className="flex flex-col">
											<span className="font-medium text-foreground text-xs">
												{row.facultyCode} · {row.department}
											</span>
											<span className="font-mono text-[10px] text-outline">
												{row.buildingName}
											</span>
										</div>
									</TableCell>
									<TableCell className="px-3">
										<StatusBadge
											tone={
												row.status === "target_met"
													? "success"
													: row.status === "warning"
														? "warning"
														: "danger"
											}
											label={row.statusLabel}
										/>
									</TableCell>
									<TableCell className="px-3 text-right font-mono text-xs">
										{row.enrolled.toLocaleString("en-US")}
									</TableCell>
									<TableCell
										className={cn(
											"px-3 text-right font-mono font-semibold text-xs",
											row.status === "target_met"
												? "text-success"
												: row.status === "warning"
													? "text-warning"
													: "text-danger",
										)}
									>
										{row.rate.toFixed(1)}%
									</TableCell>
									<TableCell className="px-3 text-right font-mono text-muted-foreground text-xs">
										{row.absences.toLocaleString("en-US")}
									</TableCell>
									<TableCell className="px-3 text-right font-mono text-xs">
										{row.passkeyRate.toFixed(1)}%
									</TableCell>
									<TableCell className="px-3">
										<div className="flex items-center gap-2">
											<span className="flex size-6 shrink-0 items-center justify-center rounded-full border bg-primary-soft font-mono font-semibold text-[10px] text-primary">
												{row.chairInitials}
											</span>
											<span className="truncate text-foreground text-xs">
												{row.chairName}
											</span>
										</div>
									</TableCell>
								</TableRow>
							))}
						</TableBody>
					</Table>

					<div className="flex flex-wrap items-center justify-between gap-2 border-t bg-muted px-4 py-2 font-mono text-[10px] text-outline">
						<span className="flex items-center gap-1.5">
							<span
								aria-hidden="true"
								className="size-1.5 rounded-full bg-success"
							/>
							{"CAMPUS_GRID_OK // "}
							{analytics.departments.length} FACULTY RECORDS AGGREGATED
						</span>
						<span>
							SYNC LATENCY: {analytics.syncLatencyMs}ms · SHA:{" "}
							{analytics.snapshotHash}
						</span>
					</div>
				</section>
			</div>
		</div>
	);
}
