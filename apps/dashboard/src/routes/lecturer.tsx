import type {
	DashboardUserContext,
	LecturerSchedule,
} from "@appsensi/shared/dashboard-api-schemas";
import {
	formatDisplayDate,
	formatSessionDate,
	parseSessionDate,
	todaySessionDate,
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
import {
	Tabs,
	TabsContent,
	TabsList,
	TabsTrigger,
} from "@appsensi/ui/components/tabs";
import { cn } from "@appsensi/ui/lib/utils";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import {
	AlertCircle,
	CalendarDays,
	Check,
	Download,
	RefreshCw,
	Undo2,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { RoleGate } from "#/components/auth/role-gate";
import { StatusBadge } from "#/components/dashboard/status-badge";
import { useTRPC } from "#/integrations/trpc/react";
import { downloadCsv } from "#/lib/csv";

export const Route = createFileRoute("/lecturer")({
	head: () => ({
		meta: [{ title: "Lecturer Dashboard · Appsensi Ops" }],
	}),
	component: LecturerRoutePage,
});

function LecturerRoutePage() {
	return (
		<RoleGate
			requiredRole="lecturer"
			title="Lecturer Dashboard"
			redirectPath="/lecturer"
		>
			{(user) => <LecturerWorkspace user={user} />}
		</RoleGate>
	);
}

const WEEKDAYS = [
	"Monday",
	"Tuesday",
	"Wednesday",
	"Thursday",
	"Friday",
	"Saturday",
] as const;

function getScheduleKey(s: LecturerSchedule): string {
	return s.scheduleId ?? s.id ?? "";
}

function LecturerWorkspace({ user }: { user: DashboardUserContext }) {
	const trpc = useTRPC();
	const queryClient = useQueryClient();

	const [academicTerm, setAcademicTerm] = useState("");
	const [dayOfWeek, setDayOfWeek] = useState("");
	const [selectedScheduleId, setSelectedScheduleId] = useState<string>("");
	const [sessionDate, setSessionDate] = useState<string>(() =>
		todaySessionDate(),
	);
	const [datePickerOpen, setDatePickerOpen] = useState(false);

	const summaryQuery = useQuery({
		...trpc.lecturer.summary.queryOptions(),
		retry: false,
	});
	const schedulesQuery = useQuery({
		...trpc.lecturer.schedules.queryOptions({
			academicTerm: academicTerm.trim() || undefined,
			dayOfWeek: dayOfWeek || undefined,
		}),
		retry: false,
	});

	const schedules = schedulesQuery.data ?? [];

	useEffect(() => {
		if (schedules.length === 0) return;
		const exists = schedules.some(
			(s) => getScheduleKey(s) === selectedScheduleId,
		);
		if (!exists) {
			const first = getScheduleKey(schedules[0]);
			if (first) setSelectedScheduleId(first);
		}
	}, [schedules, selectedScheduleId]);

	const selectedSchedule = schedules.find(
		(s) => getScheduleKey(s) === selectedScheduleId,
	);

	const attendanceQuery = useQuery({
		...trpc.lecturer.scheduleAttendance.queryOptions({
			scheduleId: selectedScheduleId,
			date: sessionDate,
		}),
		enabled: Boolean(selectedScheduleId),
		retry: false,
	});

	const studentsQuery = useQuery({
		...trpc.lecturer.scheduleStudents.queryOptions({
			scheduleId: selectedScheduleId,
		}),
		enabled: Boolean(selectedScheduleId),
		retry: false,
	});

	const invalidateSchedule = () => {
		void queryClient.invalidateQueries({
			queryKey: trpc.lecturer.summary.queryKey(),
		});
		if (selectedScheduleId) {
			void queryClient.invalidateQueries({
				queryKey: trpc.lecturer.scheduleAttendance.queryKey({
					scheduleId: selectedScheduleId,
					date: sessionDate,
				}),
			});
			void queryClient.invalidateQueries({
				queryKey: trpc.lecturer.scheduleStudents.queryKey({
					scheduleId: selectedScheduleId,
				}),
			});
		}
	};

	const markPresent = useMutation({
		...trpc.lecturer.markAttendance.mutationOptions(),
		onSuccess: () => {
			toast.success("Marked student present");
			invalidateSchedule();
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
			invalidateSchedule();
		},
		onError: (err) => {
			toast.error("Failed to remove attendance", {
				description: err instanceof Error ? err.message : "Request failed.",
			});
		},
	});

	const summary = summaryQuery.data;
	const sheet = attendanceQuery.data;
	const roster = studentsQuery.data ?? [];
	const selectedDateObj = parseSessionDate(sessionDate) ?? undefined;

	const handleExportSheet = () => {
		if (!sheet) return;
		downloadCsv(
			`appsensi-lecturer-${selectedSchedule?.courseCode ?? selectedScheduleId}-${sheet.sessionDate}`,
			["Student Badge ID", "Name", "Department", "Status", "Checked In At"],
			sheet.students.map((s) => [
				s.studentBadgeId ?? s.studentId,
				s.name,
				s.department ?? "",
				s.status,
				s.checkedInAt ?? "",
			]),
		);
	};

	return (
		<div className="flex flex-col">
			{/* Top command strip */}
			<section className="flex flex-col gap-3 border-b bg-background px-4 py-4 sm:flex-row sm:items-center sm:justify-between lg:px-6">
				<div className="flex flex-col gap-0.5">
					<div className="flex items-center gap-1.5 font-mono text-[10px] text-outline">
						<span>Appsensi Ops</span>
						<span aria-hidden="true">/</span>
						<span className="font-medium text-primary">Lecturer</span>
					</div>
					<div className="flex flex-wrap items-center gap-2">
						<h1 className="font-semibold text-foreground text-xl tracking-tight">
							{summary?.lecturerName ??
								user.displayName ??
								"Lecturer Dashboard"}
						</h1>
						{(summary?.facultyCode ?? user.facultyCode) && (
							<StatusBadge
								tone="active"
								label={summary?.facultyCode ?? user.facultyCode ?? ""}
								showDot={false}
							/>
						)}
					</div>
					<p className="text-muted-foreground text-xs">
						{summary?.facultyName ??
							user.facultyName ??
							"Manage assigned class schedules, enrolled rosters, and daily attendance sheets."}
					</p>
				</div>

				<Button
					type="button"
					variant="outline"
					size="sm"
					onClick={() => {
						void summaryQuery.refetch();
						void schedulesQuery.refetch();
						invalidateSchedule();
					}}
				>
					<RefreshCw data-icon="inline-start" />
					Refresh
				</Button>
			</section>

			{summaryQuery.isError && (
				<div
					role="alert"
					className="m-4 flex items-center gap-2 rounded border border-danger/30 bg-danger-soft/60 p-3 text-danger text-xs lg:mx-6"
				>
					<AlertCircle aria-hidden="true" className="size-4 shrink-0" />
					<span>
						{summaryQuery.error instanceof Error
							? summaryQuery.error.message
							: "Failed to load lecturer summary."}
					</span>
				</div>
			)}

			{/* 3-metric KPI ribbon */}
			<section className="grid grid-cols-1 divide-y border-b bg-card sm:grid-cols-3 sm:divide-x sm:divide-y-0">
				{[
					["Assigned Schedules", summary?.totalSchedules],
					["Total Enrolled", summary?.totalEnrolled],
					["Total Attendances", summary?.totalAttendances],
				].map(([label, val]) => (
					<div key={String(label)} className="flex flex-col gap-0.5 p-4">
						<span className="font-medium text-[11px] text-muted-foreground uppercase tracking-wider">
							{label}
						</span>
						<span className="font-bold font-mono text-2xl text-foreground">
							{val !== undefined ? val.toLocaleString("en-US") : "—"}
						</span>
					</div>
				))}
			</section>

			<div className="grid grid-cols-1 gap-5 p-4 lg:grid-cols-12 lg:p-6">
				{/* Schedule Selector */}
				<section className="flex flex-col gap-3 lg:col-span-4">
					<div className="flex flex-wrap items-center gap-2 rounded-lg border bg-card p-3">
						<Input
							type="search"
							value={academicTerm}
							onChange={(e) => setAcademicTerm(e.target.value)}
							placeholder="Academic term…"
							aria-label="Filter schedules by academic term"
							className="h-8 flex-1 bg-background text-xs"
						/>
						<select
							aria-label="Filter schedules by day of week"
							value={dayOfWeek}
							onChange={(e) => setDayOfWeek(e.target.value)}
							className="h-8 rounded-md border border-input bg-background px-2 text-foreground text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
						>
							<option value="">All Days</option>
							{WEEKDAYS.map((day) => (
								<option key={day} value={day}>
									{day}
								</option>
							))}
						</select>
					</div>

					<div className="flex flex-col gap-2">
						{schedulesQuery.isPending ? (
							<div className="rounded-lg border bg-card p-6 text-center text-muted-foreground text-xs">
								Loading schedules…
							</div>
						) : schedules.length === 0 ? (
							<div className="rounded-lg border bg-card p-6 text-center text-muted-foreground text-xs">
								No assigned schedules found.
							</div>
						) : (
							schedules.map((s) => {
								const key = getScheduleKey(s);
								const active = key === selectedScheduleId;
								return (
									<button
										key={key}
										type="button"
										onClick={() => setSelectedScheduleId(key)}
										className={cn(
											"flex flex-col gap-1 rounded-lg border p-3.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
											active
												? "border-primary bg-primary-soft/60"
												: "bg-card hover:bg-muted/60",
										)}
									>
										<div className="flex items-center justify-between gap-2">
											<span className="font-mono font-semibold text-foreground text-xs">
												{s.courseCode ?? "Course"}{" "}
												{s.section ? `· Sec ${s.section}` : ""}
											</span>
											<span className="font-mono text-[10px] text-outline">
												{s.roomCode ?? "—"}
											</span>
										</div>
										<span className="font-medium text-foreground text-xs">
											{s.courseName ?? "Class Schedule"}
										</span>
										<div className="flex flex-wrap items-center justify-between gap-1 font-mono text-[10px] text-outline">
											<span>
												{s.dayOfWeek ?? "—"} {s.startTime ?? ""}–
												{s.endTime ?? ""}
											</span>
											<span>{s.enrolledCount ?? 0} enrolled</span>
										</div>
									</button>
								);
							})
						)}
					</div>
				</section>

				{/* Selected Schedule Detail */}
				<section className="flex flex-col gap-4 lg:col-span-8">
					{!selectedScheduleId ? (
						<div className="rounded-lg border bg-card p-10 text-center text-muted-foreground text-xs">
							Select a schedule on the left to view the attendance sheet and
							enrolled roster.
						</div>
					) : (
						<Tabs defaultValue="sheet">
							<div className="flex flex-wrap items-center justify-between gap-2">
								<TabsList>
									<TabsTrigger value="sheet">Attendance Sheet</TabsTrigger>
									<TabsTrigger value="roster">
										Enrolled Roster ({roster.length})
									</TabsTrigger>
								</TabsList>

								<div className="flex flex-wrap items-center gap-2">
									<Popover
										open={datePickerOpen}
										onOpenChange={setDatePickerOpen}
									>
										<PopoverTrigger asChild>
											<button
												type="button"
												aria-label="Select attendance sheet date"
												className="flex h-8 items-center gap-1.5 rounded-md border bg-card px-2.5 font-mono text-foreground text-xs hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
											>
												<CalendarDays
													aria-hidden="true"
													className="size-3.5 text-outline"
												/>
												<span>{formatDisplayDate(sessionDate)}</span>
											</button>
										</PopoverTrigger>
										<PopoverContent align="end" className="w-auto p-0">
											<Calendar
												mode="single"
												selected={selectedDateObj}
												defaultMonth={selectedDateObj}
												onSelect={(picked) => {
													if (picked) {
														setSessionDate(formatSessionDate(picked));
														setDatePickerOpen(false);
													}
												}}
											/>
										</PopoverContent>
									</Popover>

									<Button
										type="button"
										variant="outline"
										size="xs"
										disabled={!sheet || sheet.students.length === 0}
										onClick={handleExportSheet}
									>
										<Download data-icon="inline-start" />
										CSV
									</Button>
								</div>
							</div>

							<TabsContent value="sheet">
								<div className="overflow-hidden rounded-lg border bg-card">
									<div className="flex flex-wrap items-center justify-between gap-2 border-b bg-muted/40 px-4 py-3 text-xs">
										<span className="font-semibold text-foreground">
											{selectedSchedule?.courseCode ?? ""}{" "}
											{selectedSchedule?.courseName ?? ""}
										</span>
										<div className="flex items-center gap-3 font-mono text-[11px]">
											<span className="text-success">
												Present: {sheet?.present ?? 0}
											</span>
											<span className="text-danger">
												Absent: {sheet?.absent ?? 0}
											</span>
											<span className="text-outline">
												Total: {sheet?.total ?? 0}
											</span>
										</div>
									</div>

									<Table
										containerProps={{
											role: "region",
											"aria-label": "Lecturer daily attendance sheet",
										}}
									>
										<TableCaption className="visually-hidden">
											Attendance sheet for {sessionDate}
										</TableCaption>
										<TableHeader className="bg-muted">
											<TableRow className="hover:bg-transparent">
												<TableHead
													scope="col"
													className="px-4 font-mono text-[10px]"
												>
													STUDENT
												</TableHead>
												<TableHead
													scope="col"
													className="px-4 font-mono text-[10px]"
												>
													DEPARTMENT
												</TableHead>
												<TableHead
													scope="col"
													className="px-4 font-mono text-[10px]"
												>
													STATUS
												</TableHead>
												<TableHead
													scope="col"
													className="px-4 font-mono text-[10px]"
												>
													CHECKED IN
												</TableHead>
												<TableHead
													scope="col"
													className="px-4 text-right font-mono text-[10px]"
												>
													ACTION
												</TableHead>
											</TableRow>
										</TableHeader>
										<TableBody>
											{attendanceQuery.isPending ? (
												<TableRow>
													<TableCell
														colSpan={5}
														className="py-8 text-center text-muted-foreground text-xs"
													>
														Loading attendance sheet…
													</TableCell>
												</TableRow>
											) : (sheet?.students ?? []).length === 0 ? (
												<TableRow>
													<TableCell
														colSpan={5}
														className="py-8 text-center text-muted-foreground text-xs"
													>
														No students enrolled in this schedule.
													</TableCell>
												</TableRow>
											) : (
												(sheet?.students ?? []).map((student) => (
													<TableRow key={student.studentId}>
														<TableCell className="px-4 py-2.5 text-xs">
															<span className="font-medium text-foreground">
																{student.name}
															</span>
															<span className="block font-mono text-[10px] text-outline">
																{student.studentBadgeId ?? student.studentId}
															</span>
														</TableCell>
														<TableCell className="px-4 py-2.5 text-muted-foreground text-xs">
															{student.department ?? "—"}
														</TableCell>
														<TableCell className="px-4 py-2.5">
															<StatusBadge
																tone={
																	student.status === "present"
																		? "success"
																		: "danger"
																}
																label={
																	student.status === "present"
																		? "Present"
																		: "Absent"
																}
															/>
														</TableCell>
														<TableCell className="px-4 py-2.5 font-mono text-[11px] text-outline">
															{student.checkedInAt ?? "—"}
														</TableCell>
														<TableCell className="px-4 py-2.5 text-right">
															{student.status === "present" ? (
																<Button
																	type="button"
																	variant="outline"
																	size="xs"
																	disabled={removePresent.isPending}
																	onClick={() =>
																		removePresent.mutate({
																			scheduleId: selectedScheduleId,
																			studentId: student.studentId,
																			date: sessionDate,
																		})
																	}
																>
																	<Undo2 data-icon="inline-start" />
																	Undo
																</Button>
															) : (
																<Button
																	type="button"
																	size="xs"
																	disabled={markPresent.isPending}
																	onClick={() =>
																		markPresent.mutate({
																			scheduleId: selectedScheduleId,
																			studentId: student.studentId,
																			date: sessionDate,
																		})
																	}
																>
																	<Check data-icon="inline-start" />
																	Mark Present
																</Button>
															)}
														</TableCell>
													</TableRow>
												))
											)}
										</TableBody>
									</Table>
								</div>
							</TabsContent>

							<TabsContent value="roster">
								<div className="overflow-hidden rounded-lg border bg-card">
									<Table
										containerProps={{
											role: "region",
											"aria-label": "Lecturer enrolled student roster",
										}}
									>
										<TableCaption className="visually-hidden">
											Enrolled students for this schedule
										</TableCaption>
										<TableHeader className="bg-muted">
											<TableRow className="hover:bg-transparent">
												<TableHead
													scope="col"
													className="px-4 font-mono text-[10px]"
												>
													STUDENT
												</TableHead>
												<TableHead
													scope="col"
													className="px-4 font-mono text-[10px]"
												>
													DEPARTMENT
												</TableHead>
												<TableHead
													scope="col"
													className="px-4 font-mono text-[10px]"
												>
													PASSKEY
												</TableHead>
												<TableHead
													scope="col"
													className="px-4 text-right font-mono text-[10px]"
												>
													ATTENDANCES
												</TableHead>
												<TableHead
													scope="col"
													className="px-4 font-mono text-[10px]"
												>
													ENROLLED AT
												</TableHead>
											</TableRow>
										</TableHeader>
										<TableBody>
											{roster.map((student) => (
												<TableRow key={student.studentId}>
													<TableCell className="px-4 py-2.5 text-xs">
														<span className="font-medium text-foreground">
															{student.name}
														</span>
														<span className="block font-mono text-[10px] text-outline">
															{student.studentBadgeId ?? student.studentId}
														</span>
													</TableCell>
													<TableCell className="px-4 py-2.5 text-muted-foreground text-xs">
														{student.department ?? "—"}
													</TableCell>
													<TableCell className="px-4 py-2.5">
														<StatusBadge
															tone={
																student.isRegistered ? "success" : "warning"
															}
															label={
																student.isRegistered ? "Registered" : "Pending"
															}
														/>
													</TableCell>
													<TableCell className="px-4 py-2.5 text-right font-mono text-xs">
														{student.attendanceCount}
													</TableCell>
													<TableCell className="px-4 py-2.5 font-mono text-[11px] text-outline">
														{student.enrolledAt ?? "—"}
													</TableCell>
												</TableRow>
											))}
											{roster.length === 0 && (
												<TableRow>
													<TableCell
														colSpan={5}
														className="py-8 text-center text-muted-foreground text-xs"
													>
														No enrolled students found.
													</TableCell>
												</TableRow>
											)}
										</TableBody>
									</Table>
								</div>
							</TabsContent>
						</Tabs>
					)}
				</section>
			</div>
		</div>
	);
}
