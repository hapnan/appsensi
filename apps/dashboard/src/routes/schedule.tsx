import { Button } from "@appsensi/ui/components/button";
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
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
	AlertTriangle,
	ChevronLeft,
	ChevronRight,
	Clock,
	Download,
	ShieldCheck,
} from "lucide-react";
import { z } from "zod";
import { useDashboardAuth } from "#/components/auth/dashboard-auth";
import { StatusBadge } from "#/components/dashboard/status-badge";
import { useTRPC } from "#/integrations/trpc/react";
import { downloadCsv } from "#/lib/csv";

const scheduleFilterSchema = z.enum(["all", "labs", "flagged"]);
const scheduleSearchSchema = z.object({
	filter: scheduleFilterSchema.optional().catch(undefined),
	scope: z.string().optional().catch(undefined),
	day: z.string().optional().catch(undefined),
});

export const Route = createFileRoute("/schedule")({
	validateSearch: scheduleSearchSchema,
	loaderDeps: ({ search: { filter, scope, day } }) => ({ filter, scope, day }),
	loader: async ({ context, deps }) => {
		await context.queryClient.ensureQueryData(
			context.trpc.dashboard.schedule.queryOptions({
				filter: deps.filter,
				scopeFilter: deps.scope,
				day: deps.day,
			}),
		);
	},
	head: () => ({
		meta: [{ title: "Schedule · Appsensi Ops" }],
	}),
	component: SchedulePage,
});

const FILTER_OPTIONS: Array<{
	label: string;
	value: z.output<typeof scheduleFilterSchema>;
}> = [
	{ label: "All Sessions", value: "all" },
	{ label: "Labs", value: "labs" },
	{ label: "Flagged Variance", value: "flagged" },
];

function startHourBucket(startTime: string): string {
	const hour = Number.parseInt(startTime.split(":")[0] ?? "9", 10);
	const minute = Number.parseInt(startTime.split(":")[1] ?? "0", 10);
	const total = hour * 60 + minute;
	if (total < 9 * 60 + 15) return "08:00";
	if (total < 10 * 60 + 30) return "09:30";
	if (total < 12 * 60 + 30) return "11:00";
	if (total < 14 * 60) return "13:00";
	if (total < 15 * 60 + 30) return "14:30";
	return "16:00";
}

function SchedulePage() {
	const { filter = "all", scope, day = "Wednesday" } = Route.useSearch();
	const navigate = Route.useNavigate();
	const trpc = useTRPC();
	const { effectiveRole, isAuthenticated } = useDashboardAuth();

	const previewRole =
		isAuthenticated || effectiveRole === "academic" ? undefined : effectiveRole;

	const queryResult = useQuery({
		...trpc.dashboard.schedule.queryOptions({
			filter,
			scopeFilter: scope,
			day,
			previewRole,
		}),
		placeholderData: keepPreviousData,
	});
	const schedule = queryResult.data?.data;

	const updateSearch = (
		nextFilter: typeof filter,
		nextDay: string,
		nextScope: string | undefined = scope,
	) => {
		void navigate({
			to: "/schedule",
			search: {
				filter: nextFilter === "all" ? undefined : nextFilter,
				scope: nextScope,
				day: nextDay === "Wednesday" ? undefined : nextDay,
			},
			replace: true,
		});
	};

	if (!schedule) {
		return (
			<div className="p-6 text-muted-foreground text-xs">Loading schedule…</div>
		);
	}

	const handleExport = () => {
		downloadCsv(
			`appsensi-timetable-${schedule.termLabel}`,
			[
				"Course Code",
				"Course Name",
				"Section",
				"Department",
				"Instructor",
				"Room",
				"Day",
				"Time",
				"Checked In",
				"Enrolled",
				"Yield %",
				"State",
			],
			schedule.sessions.map((s) => [
				s.courseCode,
				s.courseName,
				s.section,
				s.department ?? "",
				s.instructor,
				s.roomCode,
				s.dayOfWeek,
				`${s.startTime}-${s.endTime}`,
				s.checkedInCount,
				s.enrolledCount,
				s.yieldPercent ?? "",
				s.stateLabel,
			]),
		);
	};

	return (
		<div className="flex flex-col">
			{/* Sub-header */}
			<section className="flex flex-wrap items-center justify-between gap-3 border-b bg-card px-4 py-3 lg:px-6">
				<div className="flex flex-wrap items-center gap-3">
					<div className="flex items-baseline gap-2">
						<h1 className="font-semibold text-foreground text-xl tracking-tight">
							Schedule
						</h1>
						<span className="font-mono text-[11px] text-outline uppercase tracking-wider">
							/ Term Telemetry
						</span>
					</div>
					<StatusBadge
						tone="active"
						pulse
						label={`${schedule.enrolledActive.toLocaleString("en-US")} ENROLLED ACTIVE`}
					/>
					<StatusBadge
						tone="neutral"
						showDot={false}
						label={schedule.scopeLabel}
					/>
				</div>

				<div className="flex items-center gap-2 font-mono text-[11px] text-outline">
					<span>{schedule.timezoneLabel}</span>
					<span>/</span>
					<span>ACADEMIC BLOCK CLOCK</span>
				</div>
			</section>

			<div className="flex flex-col gap-5 p-4 lg:p-6">
				{/* Check-in window status banner */}
				<section className="flex flex-col justify-between gap-4 rounded-lg border bg-card p-4 lg:flex-row lg:items-center">
					<div className="flex flex-col gap-1">
						<div className="flex flex-wrap items-center gap-2">
							<span className="font-medium font-mono text-[10px] text-primary uppercase tracking-wider">
								Telemetry Feed
							</span>
							<span className="text-outline text-xs">·</span>
							<span className="font-medium text-muted-foreground text-xs">
								{schedule.termLabel} · {schedule.weekLabel}
							</span>
						</div>
						<h2 className="font-semibold text-base text-foreground">
							{schedule.windowTitle}
						</h2>
						<p className="flex flex-wrap items-center gap-1.5 text-muted-foreground text-xs">
							<span>Target:</span>
							<span className="font-medium font-mono text-foreground">
								{schedule.targetRate.toFixed(1)}%
							</span>
							<span>·</span>
							<span>Current:</span>
							<span className="font-semibold font-mono text-primary">
								{schedule.currentRate.toFixed(1)}%
							</span>
							<StatusBadge
								tone="warning"
								label={`${schedule.varianceRate.toFixed(1)}% variance`}
								showDot={false}
							/>
						</p>
					</div>

					<div className="flex flex-wrap items-center gap-2.5">
						<div className="flex items-center gap-2 rounded border bg-muted px-3 py-1.5 font-mono text-xs">
							<Clock aria-hidden="true" className="size-3.5 text-tertiary" />
							<span>
								Check-in closes in{" "}
								<strong className="font-semibold text-tertiary">
									{schedule.windowClosesIn}
								</strong>
							</span>
						</div>
						<Button asChild size="sm">
							<Link to="/attendance">
								<ShieldCheck data-icon="inline-start" />
								Audit Roster
							</Link>
						</Button>
					</div>
				</section>

				{/* Filter Chips */}
				<div className="flex flex-wrap items-center justify-between gap-3">
					<fieldset
						aria-label="Filter scheduled sessions"
						className="m-0 flex flex-wrap items-center gap-2 border-0 p-0"
					>
						{FILTER_OPTIONS.map((opt) => {
							const active = filter === opt.value;
							return (
								<button
									key={opt.value}
									type="button"
									aria-pressed={active}
									onClick={() => updateSearch(opt.value, day)}
									className={cn(
										"inline-flex h-8 items-center gap-1.5 rounded border px-3 font-medium text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
										active
											? "border-primary bg-primary text-primary-foreground"
											: opt.value === "flagged"
												? "border-border bg-card text-tertiary hover:bg-muted"
												: "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground",
									)}
								>
									{opt.value === "flagged" && (
										<AlertTriangle aria-hidden="true" className="size-3.5" />
									)}
									{opt.label}
								</button>
							);
						})}
					</fieldset>

					{schedule.scopeFilterOptions.length > 0 && (
						<fieldset
							aria-label={`Filter schedule by ${schedule.filterLabel.toLowerCase()}`}
							className="m-0 flex flex-wrap items-center gap-1.5 border-0 p-0"
						>
							<span className="mr-1 font-mono text-[10px] text-outline uppercase tracking-wider">
								{schedule.filterLabel}:
							</span>
							<button
								type="button"
								aria-pressed={!scope}
								onClick={() => updateSearch(filter, day, undefined)}
								className={cn(
									"h-7 rounded border px-2.5 font-medium text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
									!scope
										? "border-primary bg-primary-soft text-primary"
										: "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground",
								)}
							>
								All
							</button>
							{schedule.scopeFilterOptions.map((opt) => {
								const active = scope?.toLowerCase() === opt.value.toLowerCase();
								return (
									<button
										key={opt.value}
										type="button"
										aria-pressed={active}
										onClick={() => updateSearch(filter, day, opt.value)}
										className={cn(
											"h-7 rounded border px-2.5 font-medium text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
											active
												? "border-primary bg-primary-soft text-primary"
												: "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground",
										)}
									>
										{opt.label}
									</button>
								);
							})}
						</fieldset>
					)}
				</div>

				{/* Calendar Viewport */}
				<section className="flex flex-col overflow-hidden rounded-lg border bg-card xl:flex-row">
					<div className="flex w-full shrink-0 flex-col justify-between gap-4 border-b bg-muted/60 p-4 xl:w-56 xl:border-r xl:border-b-0">
						<div className="flex flex-col gap-3">
							<span className="font-medium font-mono text-[10px] text-outline uppercase tracking-wider">
								Day Focus
							</span>
							<div className="flex flex-wrap gap-1 xl:flex-col">
								{schedule.dayHeaders.map((d) => (
									<button
										key={d.dayName}
										type="button"
										aria-pressed={d.isSelected}
										onClick={() => updateSearch(filter, d.dayName)}
										className={cn(
											"flex items-center justify-between gap-2 rounded px-2.5 py-1.5 text-left text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
											d.isSelected
												? "bg-primary-soft font-medium text-primary"
												: "text-muted-foreground hover:bg-muted hover:text-foreground",
										)}
									>
										<span>{d.dayName}</span>
										<span className="font-mono text-[10px]">
											{d.shortLabel.split(" ")[1]}
										</span>
									</button>
								))}
							</div>

							{schedule.roomLoads.length > 0 && (
								<div className="hidden flex-col gap-2 pt-2 xl:flex">
									<span className="font-medium font-mono text-[10px] text-outline uppercase tracking-wider">
										Room Terminal Load
									</span>
									{schedule.roomLoads.map((load) => (
										<div key={load.roomCode} className="flex flex-col gap-1">
											<div className="flex items-center justify-between font-mono text-[11px]">
												<span className="text-muted-foreground">
													Room {load.roomCode}
												</span>
												<span className="font-medium text-foreground">
													{load.loadPercent.toFixed(1)}%
												</span>
											</div>
											<div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-highest">
												<div
													className={cn(
														"h-full rounded-full",
														load.tone === "success"
															? "bg-success"
															: load.tone === "warning"
																? "bg-warning"
																: "bg-primary-container",
													)}
													style={{ width: `${load.loadPercent}%` }}
												/>
											</div>
										</div>
									))}
								</div>
							)}
						</div>
					</div>

					<div className="min-w-0 flex-1 overflow-x-auto">
						<div className="flex min-w-[740px] items-center justify-between border-b bg-muted px-4 py-2">
							<div className="flex items-center gap-2">
								<span className="font-semibold text-foreground text-sm">
									{schedule.monthLabel}
								</span>
								<div className="flex items-center gap-1">
									<Button
										type="button"
										variant="ghost"
										size="icon-xs"
										aria-label="Previous day"
										onClick={() => {
											const idx = schedule.dayHeaders.findIndex(
												(d) => d.isSelected,
											);
											const prev =
												schedule.dayHeaders[Math.max(0, idx - 1)]?.dayName ??
												"Monday";
											updateSearch(filter, prev);
										}}
									>
										<ChevronLeft />
									</Button>
									<Button
										type="button"
										variant="ghost"
										size="icon-xs"
										aria-label="Next day"
										onClick={() => {
											const idx = schedule.dayHeaders.findIndex(
												(d) => d.isSelected,
											);
											const next =
												schedule.dayHeaders[
													Math.min(schedule.dayHeaders.length - 1, idx + 1)
												]?.dayName ?? "Friday";
											updateSearch(filter, next);
										}}
									>
										<ChevronRight />
									</Button>
								</div>
							</div>

							<span className="font-mono text-[10px] text-muted-foreground uppercase">
								{schedule.selectedDay} Selected ·{" "}
								{schedule.selectedDaySessionCount} Sessions
							</span>
						</div>

						<div className="grid min-w-[740px] grid-cols-6 border-b bg-muted/60 text-center font-mono text-[11px]">
							<div className="border-r px-2 py-2 text-outline uppercase">
								Time
							</div>
							{schedule.dayHeaders.map((d) => (
								<div
									key={d.dayName}
									className={cn(
										"border-r px-2 py-2 last:border-r-0",
										d.isSelected
											? "bg-primary-soft font-semibold text-primary"
											: "font-medium text-muted-foreground",
									)}
								>
									{d.shortLabel}
									{d.isToday ? " · Today" : ""}
								</div>
							))}
						</div>

						<div className="min-w-[740px] divide-y">
							{schedule.timeSlots.map((slot) => (
								<div key={slot} className="grid min-h-20 grid-cols-6">
									<div className="border-r bg-muted/40 p-2 text-right font-mono text-[11px] text-outline">
										{slot}
									</div>
									{schedule.dayHeaders.map((d) => {
										const matches = schedule.sessions.filter(
											(s) =>
												s.dayOfWeek === d.dayName &&
												startHourBucket(s.startTime) === slot,
										);
										return (
											<div
												key={`${slot}-${d.dayName}`}
												className={cn(
													"flex flex-col gap-1 border-r p-1 last:border-r-0",
													d.isSelected && "bg-primary-soft/35",
												)}
											>
												{matches.map((session) => (
													<Link
														key={session.sessionId}
														to="/attendance/$sessionId"
														params={{ sessionId: session.sessionId }}
														className={cn(
															"flex flex-col gap-0.5 rounded border p-1.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
															session.isFlagged
																? "border-tertiary/30 bg-tertiary-fixed/40 text-tertiary-fixed-foreground hover:bg-tertiary-fixed/70"
																: session.state === "active"
																	? "border-primary-container bg-primary-container text-primary-foreground hover:bg-primary"
																	: "border-border bg-secondary text-foreground hover:bg-accent",
														)}
													>
														<span className="truncate font-mono font-semibold text-[10px]">
															{session.courseCode} · {session.startTime}
														</span>
														<span className="truncate font-medium text-[11px] leading-tight">
															{session.courseName}
														</span>
														<span
															className={cn(
																"truncate font-mono text-[10px]",
																session.state === "active" && !session.isFlagged
																	? "text-primary-foreground/80"
																	: "text-outline",
															)}
														>
															Room {session.roomCode}
														</span>
													</Link>
												))}
											</div>
										);
									})}
								</div>
							))}
						</div>
					</div>
				</section>

				{/* Scheduled Sessions Table */}
				<section className="flex flex-col gap-3">
					<div className="flex flex-wrap items-center justify-between gap-2">
						<div className="flex items-center gap-2">
							<h2
								id="scheduled-sessions-heading"
								className="font-semibold text-base text-foreground"
							>
								Scheduled Sessions
							</h2>
							<span className="rounded border bg-muted px-2 py-0.5 font-mono font-semibold text-[11px] text-foreground">
								{schedule.totalSessionsCount}
							</span>
						</div>

						<Button
							type="button"
							variant="outline"
							size="sm"
							onClick={handleExport}
						>
							<Download data-icon="inline-start" />
							Export Timetable
						</Button>
					</div>

					<div className="overflow-hidden rounded-lg border bg-card">
						<Table
							containerProps={{
								role: "region",
								"aria-labelledby": "scheduled-sessions-heading",
							}}
						>
							<TableCaption className="visually-hidden">
								Scheduled lecture and laboratory sessions
							</TableCaption>
							<TableHeader className="bg-muted">
								<TableRow className="hover:bg-transparent">
									<TableHead
										scope="col"
										className="h-9 px-3 text-[11px] uppercase"
									>
										Course &amp; Instruction
									</TableHead>
									<TableHead
										scope="col"
										className="h-9 px-3 text-[11px] uppercase"
									>
										Room
									</TableHead>
									<TableHead
										scope="col"
										className="h-9 px-3 text-right text-[11px] uppercase"
									>
										Roster
									</TableHead>
									<TableHead
										scope="col"
										className="h-9 px-3 text-right text-[11px] uppercase"
									>
										Yield
									</TableHead>
									<TableHead
										scope="col"
										className="h-9 px-3 text-right text-[11px] uppercase"
									>
										State
									</TableHead>
								</TableRow>
							</TableHeader>
							<TableBody>
								{schedule.sessions.map((session) => (
									<TableRow
										key={session.sessionId}
										className={cn(
											session.isFlagged &&
												"bg-tertiary-fixed/15 hover:bg-tertiary-fixed/25",
										)}
									>
										<TableCell className="px-3 py-2.5">
											<Link
												to="/attendance/$sessionId"
												params={{ sessionId: session.sessionId }}
												className="flex flex-col gap-0.5 hover:text-primary"
											>
												<span className="font-medium text-foreground text-xs">
													{session.courseCode} {session.courseName}
												</span>
												<span className="font-mono text-[10px] text-outline">
													{session.department ? `${session.department} · ` : ""}
													{session.instructor} · {session.dayOfWeek}{" "}
													{session.startTime}–{session.endTime}
												</span>
											</Link>
										</TableCell>
										<TableCell className="px-3 font-mono text-xs">
											{session.roomCode}
										</TableCell>
										<TableCell className="px-3 text-right font-mono text-xs">
											{session.checkedInCount} / {session.enrolledCount}
										</TableCell>
										<TableCell className="px-3 text-right font-mono font-semibold text-xs">
											{session.yieldPercent !== null
												? `${session.yieldPercent.toFixed(1)}%`
												: "—"}
										</TableCell>
										<TableCell className="px-3 text-right">
											<div className="flex justify-end">
												<StatusBadge
													tone={
														session.state === "active"
															? "active"
															: session.state === "variance"
																? "tertiary"
																: session.state === "completed"
																	? "success"
																	: "neutral"
													}
													pulse={session.state === "active"}
													label={session.stateLabel}
												/>
											</div>
										</TableCell>
									</TableRow>
								))}
							</TableBody>
						</Table>
					</div>
				</section>
			</div>
		</div>
	);
}
