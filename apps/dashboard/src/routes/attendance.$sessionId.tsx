import type { SessionLedgerStudent } from "@appsensi/shared/dashboard-schemas";
import { sessionDateSchema, todaySessionDate } from "@appsensi/shared/date";
import { Button } from "@appsensi/ui/components/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@appsensi/ui/components/dialog";
import { Input } from "@appsensi/ui/components/input";
import { cn } from "@appsensi/ui/lib/utils";
import {
	keepPreviousData,
	useMutation,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
	Check,
	Download,
	Flag,
	Router,
	Search,
	ShieldCheck,
	Undo2,
} from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { QueryErrorCard } from "#/components/dashboard/query-error-card";
import { SessionHistogram } from "#/components/dashboard/session-histogram";
import { StatusBadge } from "#/components/dashboard/status-badge";
import { useTRPC } from "#/integrations/trpc/react";
import { downloadCsv } from "#/lib/csv";

const sessionLogSearchSchema = z.object({
	date: sessionDateSchema.optional().catch(undefined),
});

export const Route = createFileRoute("/attendance/$sessionId")({
	validateSearch: sessionLogSearchSchema,
	loaderDeps: ({ search: { date } }) => ({ date }),
	loader: async ({ context, params, deps }) => {
		await context.queryClient.prefetchQuery(
			context.trpc.dashboard.sessionLog.queryOptions({
				sessionId: params.sessionId,
				date: deps.date,
			}),
		);
	},
	head: ({ params }) => ({
		meta: [{ title: `Session ${params.sessionId} · Appsensi Ops` }],
	}),
	component: SessionLogPage,
});

type LedgerStatusFilter = "all" | "present" | "late" | "excused" | "absent";

const LEDGER_STATUS_FILTERS: ReadonlyArray<{
	label: string;
	value: LedgerStatusFilter;
}> = [
	{ label: "All", value: "all" },
	{ label: "Present", value: "present" },
	{ label: "Late", value: "late" },
	{ label: "Excused", value: "excused" },
	{ label: "Absent", value: "absent" },
];

function SessionLogPage() {
	const { sessionId } = Route.useParams();
	const { date } = Route.useSearch();
	const trpc = useTRPC();
	const queryClient = useQueryClient();

	const queryResult = useQuery({
		...trpc.dashboard.sessionLog.queryOptions({
			sessionId,
			date,
		}),
		placeholderData: keepPreviousData,
	});
	const session = queryResult.data;

	const [search, setSearch] = useState("");
	const [statusFilter, setStatusFilter] = useState<LedgerStatusFilter>("all");
	const [inspected, setInspected] = useState<SessionLedgerStudent | null>(null);

	const markAttendance = useMutation({
		...trpc.lecturer.markAttendance.mutationOptions(),
		onSuccess: (_data, variables) => {
			toast.success(`Marked student ${variables.status ?? "present"}`);
			void queryClient.invalidateQueries({
				queryKey: trpc.dashboard.pathKey(),
			});
		},
		onError: (err) => {
			toast.error("Failed to mark attendance", {
				description: err instanceof Error ? err.message : "Request failed.",
			});
		},
	});

	const removePresent = useMutation({
		...trpc.lecturer.deleteAttendance.mutationOptions(),
		onSuccess: () => {
			toast.success("Attendance record removed");
			void queryClient.invalidateQueries({
				queryKey: trpc.dashboard.pathKey(),
			});
		},
		onError: (err) => {
			toast.error("Failed to remove attendance", {
				description: err instanceof Error ? err.message : "Request failed.",
			});
		},
	});

	const filteredStudents = useMemo(() => {
		const students = session?.students ?? [];
		const term = search.trim().toLowerCase();
		return students.filter((s) => {
			if (statusFilter !== "all" && s.status !== statusFilter) {
				return false;
			}
			if (!term) return true;
			return (
				s.name.toLowerCase().includes(term) ||
				s.studentId.toLowerCase().includes(term) ||
				s.authenticatorType.toLowerCase().includes(term)
			);
		});
	}, [session?.students, search, statusFilter]);

	if (queryResult.isError) {
		return (
			<QueryErrorCard
				title="Unable to load session log"
				error={queryResult.error}
				redirectPath="/attendance"
				backLink={{ to: "/attendance", label: "Back to Attendance" }}
				onRetry={() => void queryResult.refetch()}
			/>
		);
	}

	if (!session) {
		return (
			<div className="p-6 text-muted-foreground text-xs">
				Loading session log…
			</div>
		);
	}

	const activeDate = session.sessionDate ?? date ?? todaySessionDate();

	const handleExport = () => {
		downloadCsv(
			`appsensi-session-${session.sessionId}`,
			[
				"Student ID",
				"Name",
				"Department",
				"Authenticator",
				"Checked In At",
				"Status",
				"Sign Count",
				"Verification Hash",
			],
			filteredStudents.map((s) => [
				s.studentId,
				s.name,
				s.department,
				s.authenticatorType,
				s.checkedInAt ?? "",
				s.statusLabel,
				s.signCount ?? "",
				s.verificationHash ?? "",
			]),
		);
	};

	const ringDash = `${session.summary.quorumPercent}, 100`;

	return (
		<div className="flex flex-col">
			{/* Breadcrumb control strip */}
			<section className="flex flex-wrap items-center justify-between gap-3 border-b bg-card px-4 py-3 lg:px-6">
				<div className="flex flex-wrap items-center gap-2.5">
					<nav
						aria-label="Breadcrumb"
						className="flex items-center gap-1.5 font-mono text-[11px] text-outline"
					>
						<Link to="/" className="hover:text-primary">
							Overview
						</Link>
						<span aria-hidden="true">/</span>
						<Link to="/attendance" className="hover:text-primary">
							Attendance
						</Link>
						<span aria-hidden="true">/</span>
						<span className="font-medium text-foreground">
							{session.courseCode}
						</span>
					</nav>
					<StatusBadge
						tone={session.streamActive ? "active" : "neutral"}
						pulse={session.streamActive}
						label={session.streamActive ? "STREAM ACTIVE" : "SNAPSHOT"}
					/>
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
							placeholder="Filter student name, ID, authenticator…"
							aria-label="Filter session roster"
							className="h-8 w-60 bg-muted/60 pl-8 text-xs sm:w-72"
						/>
					</div>
					<Button type="button" size="sm" onClick={handleExport}>
						<Download data-icon="inline-start" />
						Export Log
					</Button>
				</div>
			</section>

			<div className="flex flex-col gap-5 p-4 lg:p-6">
				{/* Detail Header & Metric Strip */}
				<section className="flex flex-col justify-between gap-4 rounded-lg border bg-card p-5 lg:flex-row lg:items-center">
					<div className="flex min-w-0 flex-col gap-1">
						<div className="flex flex-wrap items-center gap-2">
							<h1 className="font-semibold text-2xl text-foreground tracking-tight">
								{session.courseCode} · {session.courseName}
							</h1>
							<StatusBadge
								tone="active"
								label={session.verificationBadge}
								showDot={false}
							/>
						</div>
						<p className="flex flex-wrap items-center gap-2 text-muted-foreground text-xs">
							<span>{session.dateLabel}</span>
							<span aria-hidden="true">·</span>
							<span className="font-medium text-foreground">
								{session.buildingName}, Room {session.roomCode}
							</span>
							<span aria-hidden="true">·</span>
							<span className="font-mono text-outline">
								Terminal: {session.terminalId}
							</span>
						</p>
					</div>

					<div className="flex flex-wrap items-center gap-2.5">
						<div className="flex items-center gap-3 rounded border bg-muted px-3.5 py-2">
							<span
								className="h-7 w-1 rounded-full bg-success"
								aria-hidden="true"
							/>
							<div className="flex flex-col">
								<span className="font-bold font-mono text-foreground text-lg leading-none">
									{session.summary.present}
								</span>
								<span className="mt-0.5 font-mono text-[10px] text-success uppercase">
									Present
								</span>
							</div>
						</div>

						<div className="flex items-center gap-3 rounded border bg-muted px-3.5 py-2">
							<span
								className="h-7 w-1 rounded-full bg-warning"
								aria-hidden="true"
							/>
							<div className="flex flex-col">
								<span className="font-bold font-mono text-foreground text-lg leading-none">
									{session.summary.late}
								</span>
								<span className="mt-0.5 font-mono text-[10px] text-warning uppercase">
									Late
								</span>
							</div>
						</div>

						<div className="flex items-center gap-3 rounded border bg-muted px-3.5 py-2">
							<span
								className="h-7 w-1 rounded-full bg-danger"
								aria-hidden="true"
							/>
							<div className="flex flex-col">
								<span className="font-bold font-mono text-foreground text-lg leading-none">
									{session.summary.absent}
								</span>
								<span className="mt-0.5 font-mono text-[10px] text-danger uppercase">
									Absent
								</span>
							</div>
						</div>

						<div className="flex items-center gap-2.5 rounded border bg-muted px-3 py-1.5">
							<div className="relative flex size-9 items-center justify-center">
								<svg
									viewBox="0 0 36 36"
									className="size-9 -rotate-90"
									aria-hidden="true"
								>
									<path
										d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
										fill="none"
										stroke="var(--surface-highest)"
										strokeWidth="3"
									/>
									<path
										d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
										fill="none"
										stroke="var(--primary)"
										strokeWidth="3"
										strokeLinecap="round"
										strokeDasharray={ringDash}
									/>
								</svg>
								<span className="absolute font-mono font-semibold text-[10px]">
									{session.summary.quorumPercent}%
								</span>
							</div>
							<div className="flex flex-col font-mono text-[10px]">
								<span className="text-outline">QUORUM</span>
								<span className="font-medium text-foreground">
									{session.summary.present + session.summary.late} /{" "}
									{session.summary.enrolled}
								</span>
							</div>
						</div>
					</div>
				</section>

				{/* Arrival histogram */}
				{session.histogram.length > 0 && (
					<SessionHistogram
						buckets={session.histogram}
						samplingWindow={`${session.dateLabel} · ${session.samplingWindow}`}
					/>
				)}

				{/* Split Grid: Telemetry Properties (4) + Student Check-In Ledger (8) */}
				<div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
					<section className="flex flex-col gap-3 rounded-lg border bg-card p-4 lg:col-span-4">
						<div className="flex items-center justify-between border-b pb-2.5">
							<div className="flex items-center gap-2">
								<Router aria-hidden="true" className="size-4 text-primary" />
								<h2 className="font-semibold text-foreground text-sm">
									Session Telemetry
								</h2>
							</div>
							<span className="font-mono text-[10px] text-outline">
								{session.gatewayHealth.hardwareRev}
							</span>
						</div>

						<dl className="flex flex-col gap-2">
							{session.telemetry.map((prop) => (
								<div
									key={prop.label}
									className="flex items-center justify-between gap-2 rounded bg-muted/60 px-2.5 py-2 text-xs"
								>
									<dt className="text-muted-foreground">{prop.label}</dt>
									<dd
										className={cn(
											"truncate text-right font-mono font-medium",
											prop.tone === "primary"
												? "text-primary"
												: prop.tone === "success"
													? "text-success"
													: prop.tone === "warning"
														? "text-warning"
														: "text-foreground",
										)}
									>
										{prop.value}
									</dd>
								</div>
							))}
						</dl>

						<div className="flex flex-col gap-2 rounded border bg-muted p-3">
							<div className="flex items-center justify-between font-mono text-[10px]">
								<span className="text-outline">RETRY / DROP RATE</span>
								<span className="font-medium text-success">
									{session.gatewayHealth.packetDropLabel}
								</span>
							</div>
							<div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-highest">
								<div
									className="h-full rounded-full bg-primary"
									style={{ width: `${session.gatewayHealth.healthPercent}%` }}
								/>
							</div>
							<div className="flex items-center justify-between font-mono text-[10px] text-outline">
								<span>Latency: {session.gatewayHealth.handshakeLatency}</span>
								<span>Uptime: {session.gatewayHealth.uptime}</span>
							</div>
						</div>
					</section>

					<section className="flex flex-col gap-3 rounded-lg border bg-card p-4 lg:col-span-8">
						<div className="flex flex-wrap items-center justify-between gap-2">
							<div className="flex items-center gap-2">
								<h2 className="font-semibold text-foreground text-sm">
									Student Check-In Ledger
								</h2>
								<span className="rounded border bg-muted px-1.5 py-0.5 font-mono text-[10px] text-foreground">
									{session.totalVerified} Verified
								</span>
							</div>

							<div className="flex flex-wrap items-center gap-2">
								<fieldset
									aria-label="Filter student ledger by status"
									className="m-0 flex flex-wrap items-center gap-1 border-0 p-0"
								>
									{LEDGER_STATUS_FILTERS.map((opt) => {
										const active = statusFilter === opt.value;
										return (
											<button
												key={opt.value}
												type="button"
												aria-pressed={active}
												onClick={() => setStatusFilter(opt.value)}
												className={cn(
													"h-7 rounded border px-2.5 font-medium text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
													active
														? "border-primary bg-primary text-primary-foreground"
														: "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground",
												)}
											>
												{opt.label}
											</button>
										);
									})}
								</fieldset>

								<Button
									type="button"
									variant="outline"
									size="xs"
									onClick={handleExport}
								>
									<Download data-icon="inline-start" />
									CSV
								</Button>
							</div>
						</div>

						<div className="flex flex-col gap-1.5">
							{filteredStudents.length === 0 ? (
								<p className="py-8 text-center text-muted-foreground text-xs">
									{search.trim()
										? `No student logs match “${search.trim()}”${statusFilter !== "all" ? ` (${statusFilter})` : ""}.`
										: `No ${statusFilter === "all" ? "" : `${statusFilter} `}student logs recorded for this session.`}
								</p>
							) : (
								filteredStudents.map((student) => (
									<div
										key={student.studentUuid}
										className="flex flex-col justify-between gap-2 rounded border bg-background p-3 transition-colors hover:bg-muted/70 sm:flex-row sm:items-center"
									>
										<div className="flex min-w-0 items-center gap-3">
											{student.photoUrl ? (
												<img
													src={student.photoUrl}
													alt={student.name}
													className="size-8 shrink-0 rounded-full border object-cover"
												/>
											) : (
												<span
													className={cn(
														"flex size-8 shrink-0 items-center justify-center rounded-full border font-mono font-semibold text-[11px]",
														student.status === "late"
															? "bg-warning-soft text-warning"
															: student.status === "excused"
																? "bg-tertiary-fixed/50 text-tertiary"
																: student.status === "absent"
																	? "bg-danger-soft text-danger"
																	: "bg-primary-soft text-primary",
													)}
												>
													{student.initials}
												</span>
											)}

											<div className="flex min-w-0 flex-col">
												<Link
													to="/students/$studentId"
													params={{ studentId: student.studentId }}
													className="truncate font-medium text-foreground text-xs hover:text-primary"
												>
													{student.name}
												</Link>
												<div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px] text-outline">
													<span>{student.studentId}</span>
													<span aria-hidden="true">·</span>
													<span>{student.department}</span>
													{student.checkedInAt && (
														<>
															<span aria-hidden="true">·</span>
															<span className="text-foreground">
																{student.checkedInAt}
															</span>
														</>
													)}
												</div>
											</div>
										</div>

										<div className="flex shrink-0 items-center gap-2 self-start sm:self-center">
											<StatusBadge
												tone={
													student.status === "present"
														? "success"
														: student.status === "late"
															? "warning"
															: student.status === "excused"
																? "tertiary"
																: "danger"
												}
												label={student.statusLabel}
											/>
											{session.canMarkAttendance &&
												(student.status === "absent" ? (
													<div className="flex flex-wrap items-center gap-1">
														<Button
															type="button"
															size="xs"
															disabled={markAttendance.isPending}
															onClick={() =>
																markAttendance.mutate({
																	scheduleId: session.sessionId,
																	studentId: student.studentUuid,
																	date: activeDate,
																	status: "present",
																})
															}
														>
															<Check data-icon="inline-start" />
															Mark Present
														</Button>
														<Button
															type="button"
															variant="outline"
															size="xs"
															disabled={markAttendance.isPending}
															onClick={() =>
																markAttendance.mutate({
																	scheduleId: session.sessionId,
																	studentId: student.studentUuid,
																	date: activeDate,
																	status: "late",
																})
															}
														>
															Late
														</Button>
														<Button
															type="button"
															variant="outline"
															size="xs"
															disabled={markAttendance.isPending}
															onClick={() =>
																markAttendance.mutate({
																	scheduleId: session.sessionId,
																	studentId: student.studentUuid,
																	date: activeDate,
																	status: "excused",
																})
															}
														>
															Excused
														</Button>
													</div>
												) : (
													<Button
														type="button"
														variant="outline"
														size="xs"
														disabled={removePresent.isPending}
														onClick={() =>
															removePresent.mutate({
																scheduleId: session.sessionId,
																studentId: student.studentUuid,
																date: activeDate,
															})
														}
													>
														<Undo2 data-icon="inline-start" />
														Undo
													</Button>
												))}
											<Button
												type="button"
												variant="ghost"
												size="icon-xs"
												aria-label={`Inspect verification proof for ${student.name}`}
												onClick={() => setInspected(student)}
											>
												{student.status === "late" ? <Flag /> : <ShieldCheck />}
											</Button>
										</div>
									</div>
								))
							)}
						</div>

						<div className="flex flex-wrap items-center justify-between gap-2 border-t pt-2.5 font-mono text-[10px] text-outline">
							<span>
								Showing {filteredStudents.length} of {session.students.length}{" "}
								enrolled records
							</span>
							<span className="flex items-center gap-1.5">
								<span
									aria-hidden="true"
									className="size-1.5 rounded-full bg-success"
								/>
								{session.gatewayHealth.verifiedByLabel}
							</span>
						</div>
					</section>
				</div>
			</div>

			{/* Verification hash modal */}
			<Dialog
				open={inspected !== null}
				onOpenChange={(open) => {
					if (!open) setInspected(null);
				}}
			>
				<DialogContent className="sm:max-w-md">
					<DialogHeader>
						<DialogTitle className="text-base">
							WebAuthn Assertion Proof
						</DialogTitle>
						<DialogDescription className="text-xs">
							{inspected?.name} ({inspected?.studentId})
						</DialogDescription>
					</DialogHeader>

					{inspected && (
						<dl className="flex flex-col gap-2 text-xs">
							<div className="flex justify-between gap-2 rounded bg-muted p-2.5">
								<dt className="text-muted-foreground">Status</dt>
								<dd className="font-mono font-medium">
									{inspected.statusLabel}
								</dd>
							</div>
							<div className="flex justify-between gap-2 rounded bg-muted p-2.5">
								<dt className="text-muted-foreground">Authenticator</dt>
								<dd className="font-mono">{inspected.authenticatorType}</dd>
							</div>
							<div className="flex justify-between gap-2 rounded bg-muted p-2.5">
								<dt className="text-muted-foreground">sign_count</dt>
								<dd className="font-mono">{inspected.signCount ?? "—"}</dd>
							</div>
							<div className="flex flex-col gap-1 rounded bg-muted p-2.5">
								<dt className="text-muted-foreground">Assertion Hash</dt>
								<dd className="break-all font-mono text-[11px] text-primary">
									{inspected.verificationHash ?? "No assertion recorded"}
								</dd>
							</div>
						</dl>
					)}
				</DialogContent>
			</Dialog>
		</div>
	);
}
