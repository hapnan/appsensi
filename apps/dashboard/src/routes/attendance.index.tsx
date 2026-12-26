import {
	formatSessionDate,
	parseSessionDate,
	sessionDateSchema,
} from "@appsensi/shared/date";
import { Button } from "@appsensi/ui/components/button";
import { Calendar } from "@appsensi/ui/components/calendar";
import { Input } from "@appsensi/ui/components/input";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "@appsensi/ui/components/popover";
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
	CalendarDays,
	ChevronLeft,
	ChevronRight,
	Download,
	FileText,
	Filter,
	Search,
	ShieldCheck,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { QueryErrorCard } from "#/components/dashboard/query-error-card";
import { StatusBadge } from "#/components/dashboard/status-badge";
import { useTRPC } from "#/integrations/trpc/react";
import { downloadCsv } from "#/lib/csv";

const hubStatusSchema = z.enum([
	"all",
	"active",
	"audit_pending",
	"completed",
	"scheduled",
]);

const hubSearchSchema = z.object({
	q: z.string().optional().catch(undefined),
	date: sessionDateSchema.optional().catch(undefined),
	status: hubStatusSchema.optional().catch(undefined),
	scope: z.string().optional().catch(undefined),
	page: z.coerce.number().int().positive().optional().catch(undefined),
});

export const Route = createFileRoute("/attendance/")({
	validateSearch: hubSearchSchema,
	loaderDeps: ({ search: { q, date, status, scope, page } }) => ({
		q,
		date,
		status,
		scope,
		page,
	}),
	loader: async ({ context, deps }) => {
		await context.queryClient.prefetchQuery(
			context.trpc.dashboard.attendanceHub.queryOptions({
				query: deps.q,
				date: deps.date,
				status: deps.status,
				scopeFilter: deps.scope,
				page: deps.page,
				pageSize: 8,
			}),
		);
	},
	head: () => ({
		meta: [{ title: "Attendance Log Hub · Appsensi Ops" }],
	}),
	component: AttendanceLogHubPage,
});

const STATUS_TABS: Array<{
	label: string;
	value: z.output<typeof hubStatusSchema>;
}> = [
	{ label: "All Sessions", value: "all" },
	{ label: "Active", value: "active" },
	{ label: "Audit Pending", value: "audit_pending" },
	{ label: "Completed", value: "completed" },
	{ label: "Scheduled", value: "scheduled" },
];

function AttendanceLogHubPage() {
	const { q = "", date, status = "all", scope, page = 1 } = Route.useSearch();
	const navigate = Route.useNavigate();
	const trpc = useTRPC();
	const searchRef = useRef<HTMLInputElement>(null);
	const [draftQuery, setDraftQuery] = useState(q);
	const [calendarOpen, setCalendarOpen] = useState(false);

	useEffect(() => {
		setDraftQuery(q);
	}, [q]);

	useEffect(() => {
		const onKeyDown = (event: KeyboardEvent) => {
			if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "f") {
				event.preventDefault();
				searchRef.current?.focus();
			}
		};
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, []);

	const queryResult = useQuery({
		...trpc.dashboard.attendanceHub.queryOptions({
			query: q || undefined,
			date,
			status,
			scopeFilter: scope,
			page,
			pageSize: 8,
		}),
		placeholderData: keepPreviousData,
	});
	const hub = queryResult.data;

	const updateSearch = (next: {
		q?: string;
		date?: string | null;
		status?: z.output<typeof hubStatusSchema>;
		scope?: string | null;
		page?: number;
	}) => {
		const nextQ = next.q !== undefined ? next.q : q;
		const nextDate =
			next.date === null
				? undefined
				: typeof next.date === "string"
					? next.date
					: date;
		const nextScope =
			next.scope === null
				? undefined
				: typeof next.scope === "string"
					? next.scope
					: scope;
		const nextStatus = next.status ?? status;
		const nextPage = next.page ?? 1;
		void navigate({
			to: "/attendance",
			search: {
				q: nextQ.trim() ? nextQ.trim() : undefined,
				date: nextDate,
				status: nextStatus === "all" ? undefined : nextStatus,
				scope: nextScope,
				page: nextPage > 1 ? nextPage : undefined,
			},
			replace: true,
		});
	};

	if (queryResult.isError) {
		return (
			<QueryErrorCard
				title="Unable to load attendance logs"
				error={queryResult.error}
				redirectPath="/attendance"
				onRetry={() => void queryResult.refetch()}
			/>
		);
	}

	if (!hub) {
		return (
			<div className="p-6 text-muted-foreground text-xs">
				Loading attendance logs…
			</div>
		);
	}

	const selectedDate = parseSessionDate(date ?? hub.date) ?? undefined;

	const handleExport = () => {
		downloadCsv(
			`appsensi-attendance-hub-${hub.date}`,
			[
				"Course Code",
				"Section",
				"Course Name",
				"Room",
				"Building",
				"Faculty",
				"Department",
				"Instructor",
				"Attending",
				"Enrolled",
				"Rate %",
				"Schedule",
				"Status",
				"Anomaly",
			],
			hub.rows.map((r) => [
				r.courseCode,
				r.section,
				r.courseName,
				r.roomCode,
				r.buildingName,
				r.facultyName,
				r.department ?? "",
				r.instructor,
				r.attendingCount,
				r.enrolledCount,
				r.rate,
				r.scheduleLabel,
				r.statusLabel,
				r.anomalyReason ?? "",
			]),
		);
	};

	return (
		<div className="flex flex-col">
			{/* Top Command & Breadcrumb Strip */}
			<section className="flex flex-col gap-3 border-b bg-background px-4 py-4 sm:flex-row sm:items-center sm:justify-between lg:px-6">
				<div className="flex flex-col gap-0.5">
					<div className="flex items-center gap-1.5 font-mono text-[10px] text-outline">
						<span>Appsensi Dispatch</span>
						<span aria-hidden="true">/</span>
						<span>Logs</span>
						<span aria-hidden="true">/</span>
						<span className="font-medium text-primary">Attendance Log Hub</span>
					</div>
					<div className="flex flex-wrap items-center gap-2">
						<h1 className="font-semibold text-foreground text-xl tracking-tight">
							Attendance Log Hub
						</h1>
						<StatusBadge tone="active" label={hub.scopeLabel} showDot={false} />
						<StatusBadge
							tone="neutral"
							label={hub.streamVersion}
							showDot={false}
						/>
					</div>
					<p className="text-muted-foreground text-xs">
						Course-level WebAuthn attendance streams scoped to your account role
						with direct session log drill-down.
					</p>
				</div>

				<div className="flex flex-wrap items-center gap-2">
					<Button
						type="button"
						variant="outline"
						size="sm"
						onClick={() => searchRef.current?.focus()}
					>
						<Filter data-icon="inline-start" />
						Filter Logs
					</Button>
					<Button
						type="button"
						variant="outline"
						size="sm"
						onClick={() =>
							toast.success("Compliance audit completed", {
								description: `${hub.kpis.flaggedAnomalies} sessions flagged for review (${hub.kpis.signCountWarnings} sign_count warnings).`,
							})
						}
					>
						<ShieldCheck data-icon="inline-start" />
						Run Audit
					</Button>
					<Button type="button" size="sm" onClick={handleExport}>
						<Download data-icon="inline-start" />
						Export CSV
					</Button>
				</div>
			</section>

			{/* 4-column KPI Ribbon */}
			<section className="grid grid-cols-1 divide-y border-b bg-card md:grid-cols-2 md:divide-x md:divide-y-0 lg:grid-cols-4">
				<div className="flex flex-col justify-between gap-2 p-4">
					<div className="flex items-center justify-between gap-2">
						<span className="font-medium text-[11px] text-muted-foreground uppercase tracking-wider">
							Logs Ingested Today
						</span>
						<StatusBadge
							tone="success"
							label={hub.kpis.logsDelta}
							showDot={false}
						/>
					</div>
					<div className="flex items-baseline justify-between gap-2">
						<span className="font-bold font-mono text-2xl text-foreground">
							{hub.kpis.totalLogsToday.toLocaleString("en-US")}
						</span>
						<span className="font-mono text-[10px] text-outline">
							24h Rolling
						</span>
					</div>
					<div className="flex items-center gap-2">
						<div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
							<div
								className="h-full rounded-full bg-primary"
								style={{ width: `${hub.kpis.logsProgressPercent}%` }}
							/>
						</div>
						<span className="shrink-0 font-mono text-[10px] text-muted-foreground">
							{hub.kpis.peakTimeLabel}
						</span>
					</div>
				</div>

				<div className="flex flex-col justify-between gap-2 p-4">
					<div className="flex items-center justify-between gap-2">
						<span className="font-medium text-[11px] text-muted-foreground uppercase tracking-wider">
							WebAuthn Handshakes
						</span>
						<StatusBadge
							tone="active"
							label={hub.kpis.handshakeRate}
							showDot={false}
						/>
					</div>
					<div className="flex items-baseline justify-between gap-2">
						<span className="font-bold font-mono text-2xl text-foreground">
							{hub.kpis.webAuthnHandshakes.toLocaleString("en-US")}
						</span>
						<span className="font-mono text-[10px] text-outline">
							Verified FIDO2
						</span>
					</div>
					<div className="font-mono text-[10px] text-muted-foreground">
						Platform: {hub.kpis.platformCount.toLocaleString("en-US")} /
						Roaming: {hub.kpis.roamingCount.toLocaleString("en-US")}
					</div>
				</div>

				<div className="flex flex-col justify-between gap-2 p-4">
					<div className="flex items-center justify-between gap-2">
						<span className="font-medium text-[11px] text-muted-foreground uppercase tracking-wider">
							Flagged Mismatches
						</span>
						<StatusBadge
							tone={hub.kpis.flaggedAnomalies > 0 ? "danger" : "success"}
							pulse={hub.kpis.flaggedAnomalies > 0}
							label={
								hub.kpis.flaggedAnomalies > 0 ? "Action Required" : "Clear"
							}
							showDot={false}
						/>
					</div>
					<div className="flex items-baseline justify-between gap-2">
						<span className="font-bold font-mono text-2xl text-danger">
							{hub.kpis.flaggedAnomalies}
						</span>
						<span className="font-mono text-[10px] text-outline">
							{hub.kpis.anomalyRate}
						</span>
					</div>
					<div className="flex items-center justify-between gap-2 text-[11px]">
						<span className="text-tertiary">
							{hub.kpis.signCountWarnings} sign_count drift
						</span>
						<span className="text-danger">
							{hub.kpis.duplicateTapCount} duplicate tap
						</span>
					</div>
				</div>

				<div className="flex flex-col justify-between gap-2 p-4">
					<div className="flex items-center justify-between gap-2">
						<span className="font-medium text-[11px] text-muted-foreground uppercase tracking-wider">
							Auth Latency &amp; Rooms
						</span>
						<StatusBadge tone="success" label="Nominal" />
					</div>
					<div className="flex items-baseline justify-between gap-2">
						<span className="font-bold font-mono text-2xl text-foreground">
							{hub.kpis.avgLatencyMs}
							<span className="ml-0.5 font-normal text-muted-foreground text-sm">
								ms
							</span>
						</span>
						<span className="font-mono text-[10px] text-outline">
							{hub.kpis.activeRooms}/{hub.kpis.totalRooms} Active Rooms
						</span>
					</div>
					<div className="flex items-center justify-between font-mono text-[10px]">
						<span className="text-muted-foreground">
							{hub.kpis.packetDropLabel}
						</span>
						<span className="font-medium text-primary">RP synced</span>
					</div>
				</div>
			</section>

			{/* Search & Filter Strip */}
			<section className="flex flex-col gap-3 border-b bg-background px-4 py-3 lg:px-6">
				<div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
					<form
						onSubmit={(e) => {
							e.preventDefault();
							updateSearch({ q: draftQuery, page: 1 });
						}}
						className="relative flex-1 xl:max-w-xl"
					>
						<Search
							aria-hidden="true"
							className="-translate-y-1/2 pointer-events-none absolute top-1/2 left-2.5 size-4 text-outline"
						/>
						<Input
							ref={searchRef}
							type="search"
							value={draftQuery}
							onChange={(e) => {
								const val = e.target.value;
								setDraftQuery(val);
								updateSearch({ q: val, page: 1 });
							}}
							placeholder="Search course code, faculty, room, or instructor…"
							aria-label="Search attendance sessions"
							className="h-8 bg-card pl-8 text-xs"
						/>
					</form>

					<div className="flex flex-wrap items-center gap-2">
						<fieldset
							aria-label="Filter by session status"
							className="m-0 flex flex-wrap items-center gap-1 border-0 p-0"
						>
							{STATUS_TABS.map((tab) => {
								const active = status === tab.value;
								return (
									<button
										key={tab.value}
										type="button"
										aria-pressed={active}
										onClick={() => updateSearch({ status: tab.value, page: 1 })}
										className={cn(
											"h-7 rounded border px-2.5 font-medium text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
											active
												? "border-primary bg-primary text-primary-foreground"
												: "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground",
										)}
									>
										{tab.label}
									</button>
								);
							})}
						</fieldset>

						<Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
							<PopoverTrigger asChild>
								<button
									type="button"
									aria-label="Select attendance date"
									className="flex h-7 items-center gap-1.5 rounded border bg-card px-2.5 font-mono text-[11px] text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
								>
									<CalendarDays
										aria-hidden="true"
										className="size-3.5 text-outline"
									/>
									<span>{hub.dateLabel}</span>
									<span className="text-outline">({hub.weekLabel})</span>
								</button>
							</PopoverTrigger>
							<PopoverContent align="end" className="w-auto p-0">
								<Calendar
									mode="single"
									selected={selectedDate}
									defaultMonth={selectedDate}
									onSelect={(picked) => {
										if (picked) {
											updateSearch({
												date: formatSessionDate(picked),
												page: 1,
											});
											setCalendarOpen(false);
										}
									}}
								/>
								{date && (
									<div className="flex justify-end border-t p-2">
										<Button
											type="button"
											variant="ghost"
											size="xs"
											onClick={() => {
												updateSearch({ date: null, page: 1 });
												setCalendarOpen(false);
											}}
										>
											Reset to default date
										</Button>
									</div>
								)}
							</PopoverContent>
						</Popover>
					</div>
				</div>

				{/* Role-scoped Filter Chips */}
				{hub.scopeFilterOptions.length > 0 && (
					<fieldset
						aria-label={`Filter by ${hub.filterLabel.toLowerCase()}`}
						className="m-0 flex flex-wrap items-center gap-1.5 border-0 p-0"
					>
						<span className="mr-1 font-mono text-[10px] text-outline uppercase tracking-wider">
							{hub.filterLabel}:
						</span>
						<button
							type="button"
							aria-pressed={!scope}
							onClick={() => updateSearch({ scope: null, page: 1 })}
							className={cn(
								"h-6 rounded border px-2 font-medium text-[11px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
								!scope
									? "border-primary bg-primary-soft text-primary"
									: "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground",
							)}
						>
							All
						</button>
						{hub.scopeFilterOptions.map((opt) => {
							const active = scope?.toLowerCase() === opt.value.toLowerCase();
							return (
								<button
									key={opt.value}
									type="button"
									aria-pressed={active}
									onClick={() => updateSearch({ scope: opt.value, page: 1 })}
									className={cn(
										"h-6 rounded border px-2 font-medium text-[11px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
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
			</section>

			{/* Master Table */}
			<section className="flex-1 bg-card">
				<Table
					containerProps={{
						role: "region",
						"aria-label": "Attendance log hub course roster",
					}}
				>
					<TableCaption className="visually-hidden">
						Course-level attendance logs and WebAuthn quorum status
					</TableCaption>
					<TableHeader className="bg-muted">
						<TableRow className="hover:bg-transparent">
							<TableHead
								scope="col"
								className="h-8 px-4 font-mono text-[10px] uppercase"
							>
								Course &amp; Code
							</TableHead>
							<TableHead
								scope="col"
								className="h-8 px-4 font-mono text-[10px] uppercase"
							>
								Faculty
							</TableHead>
							<TableHead
								scope="col"
								className="h-8 px-4 font-mono text-[10px] uppercase"
							>
								Enrolled / Attending
							</TableHead>
							<TableHead
								scope="col"
								className="h-8 px-4 font-mono text-[10px] uppercase"
							>
								Schedule &amp; Status
							</TableHead>
							<TableHead
								scope="col"
								className="h-8 px-4 text-right font-mono text-[10px] uppercase"
							>
								Action
							</TableHead>
						</TableRow>
					</TableHeader>
					<TableBody>
						{hub.rows.length === 0 ? (
							<TableRow>
								<TableCell
									colSpan={5}
									className="py-12 text-center text-muted-foreground text-xs"
								>
									No course sessions match the current filters.
								</TableCell>
							</TableRow>
						) : (
							hub.rows.map((row) => {
								const isAnomaly = row.status === "audit_pending";
								return (
									<TableRow
										key={row.sessionId}
										className={cn(
											isAnomaly && "bg-danger-soft/50 hover:bg-danger-soft/80",
										)}
									>
										<TableCell className="px-4 py-2.5">
											<div className="flex flex-col gap-0.5">
												<div className="flex items-center gap-1.5">
													<span
														className={cn(
															"font-mono font-semibold text-xs",
															isAnomaly ? "text-danger" : "text-foreground",
														)}
													>
														{row.courseCode}
													</span>
													<span className="rounded border bg-muted px-1 py-0.5 font-mono text-[10px] text-outline leading-none">
														{row.section}
													</span>
												</div>
												<span
													className={cn(
														"font-medium text-xs",
														isAnomaly ? "text-danger" : "text-foreground",
													)}
												>
													{row.courseName}
												</span>
												<span className="font-mono text-[10px] text-outline">
													Room {row.roomCode} · {row.buildingName} · Cap:{" "}
													{row.capacity}
													{row.anomalyReason ? ` · ${row.anomalyReason}` : ""}
												</span>
											</div>
										</TableCell>
										<TableCell className="px-4 py-2.5">
											<div className="flex flex-col">
												<span className="font-medium text-foreground text-xs">
													{row.facultyName}
												</span>
												<span className="text-[11px] text-outline">
													{row.facultyCode} · {row.instructor}
												</span>
											</div>
										</TableCell>
										<TableCell className="px-4 py-2.5">
											<div className="flex items-center gap-2.5">
												<div className="flex flex-col font-mono">
													<span className="font-semibold text-foreground text-xs">
														{row.attendingCount}
														<span className="font-normal text-outline">
															{" "}
															/ {row.enrolledCount}
														</span>
													</span>
													<span
														className={cn(
															"text-[10px]",
															isAnomaly
																? "text-danger"
																: row.rate >= 90
																	? "text-success"
																	: "text-outline",
														)}
													>
														{row.rate > 0
															? `${row.rate.toFixed(1)}% Rate`
															: "Pending"}
													</span>
												</div>
												<div className="hidden h-1.5 w-16 overflow-hidden rounded-full bg-muted sm:block">
													<div
														className={cn(
															"h-full rounded-full",
															isAnomaly
																? "bg-danger"
																: row.rate >= 90
																	? "bg-success"
																	: "bg-primary-container",
														)}
														style={{ width: `${row.rate}%` }}
													/>
												</div>
											</div>
										</TableCell>
										<TableCell className="px-4 py-2.5">
											<div className="flex flex-col gap-1">
												<span className="font-mono text-[11px] text-foreground">
													{row.scheduleLabel}
												</span>
												<StatusBadge
													tone={
														row.status === "active"
															? "success"
															: row.status === "audit_pending"
																? "danger"
																: row.status === "completed"
																	? "neutral"
																	: "active"
													}
													pulse={row.status === "active"}
													label={row.statusLabel}
												/>
											</div>
										</TableCell>
										<TableCell className="px-4 py-2.5 text-right">
											<Button
												asChild
												variant={isAnomaly ? "destructive" : "outline"}
												size="xs"
											>
												<Link
													to="/attendance/$sessionId"
													params={{ sessionId: row.sessionId }}
													search={date ? { date } : undefined}
												>
													<FileText data-icon="inline-start" />
													Detail Log
												</Link>
											</Button>
										</TableCell>
									</TableRow>
								);
							})
						)}
					</TableBody>
				</Table>

				{/* Pagination footer */}
				<div className="flex flex-wrap items-center justify-between gap-3 border-t bg-card px-4 py-3">
					<span className="font-mono text-[11px] text-muted-foreground">
						Showing page{" "}
						<strong className="text-foreground">{hub.pagination.page}</strong>{" "}
						of{" "}
						<strong className="text-foreground">
							{hub.pagination.totalPages}
						</strong>{" "}
						· {hub.pagination.totalItems} sessions
					</span>

					<div className="flex items-center gap-1.5">
						<Button
							type="button"
							variant="outline"
							size="xs"
							disabled={hub.pagination.page <= 1}
							onClick={() => updateSearch({ page: hub.pagination.page - 1 })}
						>
							<ChevronLeft data-icon="inline-start" />
							Previous
						</Button>
						<Button
							type="button"
							variant="outline"
							size="xs"
							disabled={hub.pagination.page >= hub.pagination.totalPages}
							onClick={() => updateSearch({ page: hub.pagination.page + 1 })}
						>
							Next
							<ChevronRight data-icon="inline-end" />
						</Button>
					</div>
				</div>
			</section>
		</div>
	);
}
