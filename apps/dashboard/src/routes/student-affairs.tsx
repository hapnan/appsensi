import type {
	DashboardUserContext,
	StudentAffairsStudent,
} from "@appsensi/shared/dashboard-api-schemas";
import {
	formatDisplayDate,
	formatSessionDate,
	parseSessionDate,
} from "@appsensi/shared/date";
import { Button } from "@appsensi/ui/components/button";
import { Calendar } from "@appsensi/ui/components/calendar";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@appsensi/ui/components/dialog";
import { Input } from "@appsensi/ui/components/input";
import { Label } from "@appsensi/ui/components/label";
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
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import {
	AlertCircle,
	CalendarDays,
	Download,
	Pencil,
	Plus,
	RefreshCw,
	Search,
	Trash2,
	UserPlus,
} from "lucide-react";
import { type FormEvent, useEffect, useId, useMemo, useState } from "react";
import { toast } from "sonner";
import { RoleGate } from "#/components/auth/role-gate";
import { StatusBadge } from "#/components/dashboard/status-badge";
import { ConfirmDeleteDialog } from "#/components/workspaces/academic-crud-dialogs";
import { useTRPC } from "#/integrations/trpc/react";
import { downloadCsv } from "#/lib/csv";

export const Route = createFileRoute("/student-affairs")({
	head: () => ({
		meta: [{ title: "Student Affairs · Appsensi Ops" }],
	}),
	component: StudentAffairsRoutePage,
});

function StudentAffairsRoutePage() {
	return (
		<RoleGate
			requiredRole="student_affairs"
			title="Student Affairs Dashboard"
			redirectPath="/student-affairs"
		>
			{(user) => <StudentAffairsWorkspace user={user} />}
		</RoleGate>
	);
}

const SELECT_CLASS =
	"h-8 rounded-md border border-input bg-card px-2.5 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

function StudentAffairsWorkspace({ user }: { user: DashboardUserContext }) {
	const trpc = useTRPC();
	const queryClient = useQueryClient();

	const [search, setSearch] = useState("");
	const [department, setDepartment] = useState("");
	const [attendanceDate, setAttendanceDate] = useState<string | undefined>(
		undefined,
	);
	const [attendanceStudentId, setAttendanceStudentId] = useState("");
	const [attendanceScheduleId, setAttendanceScheduleId] = useState("");
	const [datePickerOpen, setDatePickerOpen] = useState(false);

	const [studentDialog, setStudentDialog] = useState<{
		open: boolean;
		item: StudentAffairsStudent | null;
	}>({ open: false, item: null });
	const [enrollStudent, setEnrollStudent] =
		useState<StudentAffairsStudent | null>(null);
	const [deleteStudentTarget, setDeleteStudentTarget] =
		useState<StudentAffairsStudent | null>(null);

	const summaryQuery = useQuery({
		...trpc.studentAffairs.summary.queryOptions(),
		retry: false,
	});
	const studentsQuery = useQuery({
		...trpc.studentAffairs.students.queryOptions({
			search: search.trim() || undefined,
			department: department.trim() || undefined,
		}),
		retry: false,
	});
	const attendanceQuery = useQuery({
		...trpc.studentAffairs.attendance.queryOptions({
			date: attendanceDate,
			studentId: attendanceStudentId || undefined,
			scheduleId: attendanceScheduleId.trim() || undefined,
		}),
		retry: false,
	});

	const summary = summaryQuery.data;
	const students = studentsQuery.data ?? [];
	const attendanceRows = attendanceQuery.data ?? [];

	const invalidate = () =>
		queryClient.invalidateQueries({
			queryKey: trpc.studentAffairs.pathKey(),
		});

	const onError = (err: unknown) => {
		toast.error("Request failed", {
			description: err instanceof Error ? err.message : "Operation failed.",
		});
	};

	const createStudent = useMutation({
		...trpc.studentAffairs.createStudent.mutationOptions(),
		onSuccess: () => {
			toast.success("Student created");
			setStudentDialog({ open: false, item: null });
			void invalidate();
		},
		onError,
	});

	const updateStudent = useMutation({
		...trpc.studentAffairs.updateStudent.mutationOptions(),
		onSuccess: () => {
			toast.success("Student updated");
			setStudentDialog({ open: false, item: null });
			void invalidate();
		},
		onError,
	});

	const deleteStudent = useMutation({
		...trpc.studentAffairs.deleteStudent.mutationOptions(),
		onSuccess: () => {
			toast.success("Student deleted");
			setDeleteStudentTarget(null);
			void invalidate();
		},
		onError,
	});

	const handleExportAttendance = () => {
		downloadCsv(
			`appsensi-faculty-attendance-${attendanceDate ?? "all"}`,
			[
				"Student ID",
				"Student Name",
				"Course",
				"Section",
				"Room",
				"Session Date",
				"Checked In At",
			],
			attendanceRows.map((row) => [
				row.studentBadgeId ?? row.studentId ?? "",
				row.studentName ?? row.name ?? "",
				row.courseCode ?? row.courseName ?? "",
				row.section ?? "",
				row.roomCode ?? row.room ?? "",
				row.sessionDate ?? "",
				row.checkedInAt ?? "",
			]),
		);
	};

	const selectedDateObj = attendanceDate
		? (parseSessionDate(attendanceDate) ?? undefined)
		: undefined;

	return (
		<div className="flex flex-col">
			{/* Top command strip */}
			<section className="flex flex-col gap-3 border-b bg-background px-4 py-4 sm:flex-row sm:items-center sm:justify-between lg:px-6">
				<div className="flex flex-col gap-0.5">
					<div className="flex items-center gap-1.5 font-mono text-[10px] text-outline">
						<span>Appsensi Ops</span>
						<span aria-hidden="true">/</span>
						<span className="font-medium text-primary">Student Affairs</span>
					</div>
					<div className="flex flex-wrap items-center gap-2">
						<h1 className="font-semibold text-foreground text-xl tracking-tight">
							Student Affairs Dashboard
						</h1>
						<StatusBadge
							tone="active"
							label={
								summary?.facultyCode ?? user.facultyCode ?? "Scoped Faculty"
							}
							showDot={false}
						/>
					</div>
					<p className="text-muted-foreground text-xs">
						{summary?.facultyName ??
							user.facultyName ??
							"Manage faculty students, class enrollments, and attendance records."}
					</p>
				</div>

				<div className="flex flex-wrap items-center gap-2">
					<Button
						type="button"
						variant="outline"
						size="sm"
						onClick={() => void invalidate()}
					>
						<RefreshCw data-icon="inline-start" />
						Refresh
					</Button>
					<Button
						type="button"
						size="sm"
						onClick={() => setStudentDialog({ open: true, item: null })}
					>
						<Plus data-icon="inline-start" />
						New Student
					</Button>
				</div>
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
							: "Failed to load student affairs summary."}
					</span>
				</div>
			)}

			{/* 5-metric KPI ribbon */}
			<section className="grid grid-cols-2 divide-x divide-y border-b bg-card md:grid-cols-3 lg:grid-cols-5 lg:divide-y-0">
				{[
					["Students", summary?.totalStudents],
					["Passkeys Registered", summary?.registeredStudents],
					["Faculty Courses", summary?.totalCourses],
					["Enrollments", summary?.totalEnrollments],
					["Attendances", summary?.totalAttendances],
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

			<div className="flex flex-col gap-4 p-4 lg:p-6">
				<Tabs defaultValue="students">
					<TabsList>
						<TabsTrigger value="students">
							Students &amp; Enrollments ({students.length})
						</TabsTrigger>
						<TabsTrigger value="attendance">
							Attendance Records ({attendanceRows.length})
						</TabsTrigger>
					</TabsList>

					<TabsContent value="students">
						<div className="overflow-hidden rounded-lg border bg-card">
							<div className="flex flex-wrap items-center gap-2 border-b px-4 py-3">
								<div className="relative flex-1 sm:max-w-xs">
									<Search
										aria-hidden="true"
										className="-translate-y-1/2 pointer-events-none absolute top-1/2 left-2.5 size-3.5 text-outline"
									/>
									<Input
										type="search"
										value={search}
										onChange={(e) => setSearch(e.target.value)}
										placeholder="Search student name or ID…"
										aria-label="Search faculty students"
										className="h-8 bg-background pl-8 text-xs"
									/>
								</div>
								<Input
									type="search"
									value={department}
									onChange={(e) => setDepartment(e.target.value)}
									placeholder="Filter department…"
									aria-label="Filter by department"
									className="h-8 w-44 bg-background text-xs"
								/>
							</div>

							<Table
								containerProps={{
									role: "region",
									"aria-label": "Faculty students table",
								}}
							>
								<TableCaption className="visually-hidden">
									Students assigned to your faculty
								</TableCaption>
								<TableHeader className="bg-muted">
									<TableRow className="hover:bg-transparent">
										<TableHead
											scope="col"
											className="px-4 font-mono text-[10px]"
										>
											STUDENT ID
										</TableHead>
										<TableHead
											scope="col"
											className="px-4 font-mono text-[10px]"
										>
											NAME
										</TableHead>
										<TableHead
											scope="col"
											className="px-4 font-mono text-[10px]"
										>
											DEPARTMENT
										</TableHead>
										<TableHead
											scope="col"
											className="px-4 text-right font-mono text-[10px]"
										>
											COURSES
										</TableHead>
										<TableHead
											scope="col"
											className="px-4 text-right font-mono text-[10px]"
										>
											CHECK-INS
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
											ACTIONS
										</TableHead>
									</TableRow>
								</TableHeader>
								<TableBody>
									{students.map((student) => (
										<TableRow key={student.id}>
											<TableCell className="px-4 py-2.5 font-mono font-semibold text-xs">
												{student.studentId}
											</TableCell>
											<TableCell className="px-4 py-2.5 font-medium text-xs">
												{student.name}
											</TableCell>
											<TableCell className="px-4 py-2.5 text-muted-foreground text-xs">
												{student.department ?? "—"}
											</TableCell>
											<TableCell className="px-4 py-2.5 text-right font-mono text-xs">
												{student.enrolledCourses}
											</TableCell>
											<TableCell className="px-4 py-2.5 text-right font-mono text-xs">
												{student.attendanceCount}
											</TableCell>
											<TableCell className="px-4 py-2.5">
												<StatusBadge
													tone={student.isRegistered ? "success" : "warning"}
													label={
														student.isRegistered ? "Registered" : "Pending"
													}
												/>
											</TableCell>
											<TableCell className="px-4 py-2.5 text-right">
												<div className="flex justify-end gap-1.5">
													<Button
														type="button"
														variant="outline"
														size="xs"
														onClick={() => setEnrollStudent(student)}
													>
														<UserPlus data-icon="inline-start" />
														Enrollments
													</Button>
													<Button
														type="button"
														variant="outline"
														size="xs"
														onClick={() =>
															setStudentDialog({ open: true, item: student })
														}
													>
														<Pencil data-icon="inline-start" />
														Edit
													</Button>
													<Button
														type="button"
														variant="destructive"
														size="xs"
														onClick={() => setDeleteStudentTarget(student)}
													>
														<Trash2 data-icon="inline-start" />
														Delete
													</Button>
												</div>
											</TableCell>
										</TableRow>
									))}
									{students.length === 0 && (
										<TableRow>
											<TableCell
												colSpan={7}
												className="py-8 text-center text-muted-foreground text-xs"
											>
												No students found for this faculty.
											</TableCell>
										</TableRow>
									)}
								</TableBody>
							</Table>
						</div>
					</TabsContent>

					<TabsContent value="attendance">
						<div className="overflow-hidden rounded-lg border bg-card">
							<div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
								<div className="flex flex-wrap items-center gap-2">
									<Popover
										open={datePickerOpen}
										onOpenChange={setDatePickerOpen}
									>
										<PopoverTrigger asChild>
											<button
												type="button"
												aria-label="Filter attendance by date"
												className="flex h-8 items-center gap-1.5 rounded-md border bg-background px-2.5 font-mono text-foreground text-xs hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
											>
												<CalendarDays
													aria-hidden="true"
													className="size-3.5 text-outline"
												/>
												<span>
													{attendanceDate
														? formatDisplayDate(attendanceDate)
														: "All Dates"}
												</span>
											</button>
										</PopoverTrigger>
										<PopoverContent align="start" className="w-auto p-0">
											<Calendar
												mode="single"
												selected={selectedDateObj}
												defaultMonth={selectedDateObj}
												onSelect={(picked) => {
													if (picked) {
														setAttendanceDate(formatSessionDate(picked));
														setDatePickerOpen(false);
													}
												}}
											/>
											{attendanceDate && (
												<div className="flex justify-end border-t p-2">
													<Button
														type="button"
														variant="ghost"
														size="xs"
														onClick={() => {
															setAttendanceDate(undefined);
															setDatePickerOpen(false);
														}}
													>
														Clear date
													</Button>
												</div>
											)}
										</PopoverContent>
									</Popover>

									<select
										aria-label="Filter attendance by student"
										value={attendanceStudentId}
										onChange={(e) => setAttendanceStudentId(e.target.value)}
										className={SELECT_CLASS}
									>
										<option value="">All Students</option>
										{students.map((s) => (
											<option key={s.id} value={s.id}>
												{s.studentId} · {s.name}
											</option>
										))}
									</select>

									<Input
										type="search"
										value={attendanceScheduleId}
										onChange={(e) => setAttendanceScheduleId(e.target.value)}
										placeholder="Schedule UUID (optional)"
										aria-label="Filter attendance by schedule UUID"
										className="h-8 w-52 bg-background font-mono text-xs"
									/>
								</div>

								<Button
									type="button"
									size="xs"
									disabled={attendanceRows.length === 0}
									onClick={handleExportAttendance}
								>
									<Download data-icon="inline-start" />
									Export CSV
								</Button>
							</div>

							<Table
								containerProps={{
									role: "region",
									"aria-label": "Faculty attendance records table",
								}}
							>
								<TableCaption className="visually-hidden">
									Faculty attendance records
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
											COURSE / SECTION
										</TableHead>
										<TableHead
											scope="col"
											className="px-4 font-mono text-[10px]"
										>
											ROOM
										</TableHead>
										<TableHead
											scope="col"
											className="px-4 font-mono text-[10px]"
										>
											DATE
										</TableHead>
										<TableHead
											scope="col"
											className="px-4 font-mono text-[10px]"
										>
											CHECKED IN
										</TableHead>
									</TableRow>
								</TableHeader>
								<TableBody>
									{attendanceRows.map((row, idx) => (
										<TableRow
											key={
												row.id ??
												`${row.studentId ?? "s"}-${row.sessionDate ?? "d"}-${idx}`
											}
										>
											<TableCell className="px-4 py-2.5 text-xs">
												<span className="font-medium text-foreground">
													{row.studentName ?? row.name ?? "—"}
												</span>
												{(row.studentBadgeId ?? row.studentId) && (
													<span className="block font-mono text-[10px] text-outline">
														{row.studentBadgeId ?? row.studentId}
													</span>
												)}
											</TableCell>
											<TableCell className="px-4 py-2.5 text-xs">
												<span className="font-mono font-semibold text-foreground">
													{row.courseCode ?? "—"}
												</span>
												{row.section && (
													<span className="ml-1.5 text-outline">
														Sec {row.section}
													</span>
												)}
												{row.courseName && (
													<span className="block text-[11px] text-outline">
														{row.courseName}
													</span>
												)}
											</TableCell>
											<TableCell className="px-4 py-2.5 font-mono text-xs">
												{row.roomCode ?? row.room ?? "—"}
											</TableCell>
											<TableCell className="px-4 py-2.5 font-mono text-xs">
												{row.sessionDate ?? "—"}
											</TableCell>
											<TableCell className="px-4 py-2.5 font-mono text-[11px] text-outline">
												{row.checkedInAt ?? "—"}
											</TableCell>
										</TableRow>
									))}
									{attendanceRows.length === 0 && (
										<TableRow>
											<TableCell
												colSpan={5}
												className="py-8 text-center text-muted-foreground text-xs"
											>
												No attendance records match the current filters.
											</TableCell>
										</TableRow>
									)}
								</TableBody>
							</Table>
						</div>
					</TabsContent>
				</Tabs>
			</div>

			{/* Create/Edit Student Dialog */}
			<StudentFormDialog
				open={studentDialog.open}
				initial={studentDialog.item}
				isPending={createStudent.isPending || updateStudent.isPending}
				onOpenChange={(open) => setStudentDialog((cur) => ({ ...cur, open }))}
				onSubmit={(values) => {
					if (studentDialog.item) {
						updateStudent.mutate({ id: studentDialog.item.id, ...values });
					} else {
						createStudent.mutate(values);
					}
				}}
			/>

			{/* Enrollment Manager Dialog */}
			<EnrollmentManagerDialog
				student={enrollStudent}
				facultyCode={summary?.facultyCode ?? user.facultyCode ?? null}
				onClose={() => setEnrollStudent(null)}
				onChanged={() => void invalidate()}
			/>

			{/* Confirm Delete */}
			<ConfirmDeleteDialog
				open={deleteStudentTarget !== null}
				title="Delete Student"
				description={`Delete ${deleteStudentTarget?.name ?? "this student"} (${deleteStudentTarget?.studentId ?? ""})? Their enrollments and attendance history may also be removed.`}
				isPending={deleteStudent.isPending}
				onOpenChange={(open) => {
					if (!open) setDeleteStudentTarget(null);
				}}
				onConfirm={() => {
					if (deleteStudentTarget) {
						deleteStudent.mutate({ id: deleteStudentTarget.id });
					}
				}}
			/>
		</div>
	);
}

function StudentFormDialog({
	open,
	initial,
	isPending,
	onOpenChange,
	onSubmit,
}: {
	open: boolean;
	initial: StudentAffairsStudent | null;
	isPending: boolean;
	onOpenChange: (open: boolean) => void;
	onSubmit: (values: {
		studentId: string;
		name: string;
		department?: string;
		photoUrl?: string;
	}) => void;
}) {
	const sidId = useId();
	const nameId = useId();
	const deptId = useId();
	const photoId = useId();

	const [studentId, setStudentId] = useState("");
	const [name, setName] = useState("");
	const [department, setDepartment] = useState("");
	const [photoUrl, setPhotoUrl] = useState("");

	useEffect(() => {
		if (open) {
			setStudentId(initial?.studentId ?? "");
			setName(initial?.name ?? "");
			setDepartment(initial?.department ?? "");
			setPhotoUrl(initial?.photoUrl ?? "");
		}
	}, [open, initial]);

	const handleSubmit = (e: FormEvent) => {
		e.preventDefault();
		onSubmit({
			studentId: studentId.trim(),
			name: name.trim(),
			department: department.trim() || undefined,
			photoUrl: photoUrl.trim() || undefined,
		});
	};

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="sm:max-w-md">
				<form onSubmit={handleSubmit} className="flex flex-col gap-4">
					<DialogHeader>
						<DialogTitle>
							{initial ? "Edit Student" : "Create Student"}
						</DialogTitle>
						<DialogDescription className="text-xs">
							Scoped automatically to your assigned faculty.
						</DialogDescription>
					</DialogHeader>

					<div className="flex flex-col gap-3">
						<div className="flex flex-col gap-1.5">
							<Label htmlFor={sidId}>Student ID</Label>
							<Input
								id={sidId}
								required
								value={studentId}
								onChange={(e) => setStudentId(e.target.value)}
								placeholder="STU-FCS-099"
							/>
						</div>
						<div className="flex flex-col gap-1.5">
							<Label htmlFor={nameId}>Name</Label>
							<Input
								id={nameId}
								required
								value={name}
								onChange={(e) => setName(e.target.value)}
								placeholder="Student full name"
							/>
						</div>
						<div className="flex flex-col gap-1.5">
							<Label htmlFor={deptId}>Department (optional)</Label>
							<Input
								id={deptId}
								value={department}
								onChange={(e) => setDepartment(e.target.value)}
								placeholder="Computer Science"
							/>
						</div>
						<div className="flex flex-col gap-1.5">
							<Label htmlFor={photoId}>Photo URL (optional)</Label>
							<Input
								id={photoId}
								value={photoUrl}
								onChange={(e) => setPhotoUrl(e.target.value)}
								placeholder="/students/photo.png"
							/>
						</div>
					</div>

					<DialogFooter>
						<Button
							type="button"
							variant="outline"
							onClick={() => onOpenChange(false)}
						>
							Cancel
						</Button>
						<Button type="submit" disabled={isPending}>
							{initial ? "Save Changes" : "Create Student"}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}

function EnrollmentManagerDialog({
	student,
	facultyCode,
	onClose,
	onChanged,
}: {
	student: StudentAffairsStudent | null;
	facultyCode: string | null;
	onClose: () => void;
	onChanged: () => void;
}) {
	const trpc = useTRPC();
	const queryClient = useQueryClient();
	const pickId = useId();
	const manualId = useId();

	const [selectedScheduleId, setSelectedScheduleId] = useState("");
	const [manualScheduleId, setManualScheduleId] = useState("");
	const [showAllFaculties, setShowAllFaculties] = useState(false);

	const enrollmentsQuery = useQuery({
		...trpc.studentAffairs.studentSchedules.queryOptions({
			id: student?.id ?? "",
		}),
		enabled: Boolean(student),
		retry: false,
	});

	const catalogQuery = useQuery({
		...trpc.studentAffairs.catalogSchedules.queryOptions(),
		enabled: Boolean(student),
		retry: false,
	});

	const catalogOptions = useMemo(() => {
		const options: Array<{ id: string; label: string }> = [];
		for (const room of catalogQuery.data ?? []) {
			if (
				!showAllFaculties &&
				facultyCode &&
				room.facultyCode &&
				room.facultyCode !== facultyCode
			) {
				continue;
			}
			for (const s of room.schedules) {
				options.push({
					id: s.id,
					label: `${s.courseCode} Sec ${s.section} · ${s.courseName} (${room.code.toUpperCase()} · ${s.dayOfWeek} ${s.startTime})`,
				});
			}
		}
		return options;
	}, [catalogQuery.data, facultyCode, showAllFaculties]);

	const enrollMutation = useMutation({
		...trpc.studentAffairs.enrollStudentSchedule.mutationOptions(),
		onSuccess: () => {
			toast.success("Student enrolled");
			setSelectedScheduleId("");
			setManualScheduleId("");
			if (student) {
				void queryClient.invalidateQueries({
					queryKey: trpc.studentAffairs.studentSchedules.queryKey({
						id: student.id,
					}),
				});
			}
			onChanged();
		},
		onError: (err) => {
			toast.error("Enrollment failed", {
				description: err instanceof Error ? err.message : "Request failed.",
			});
		},
	});

	const dropMutation = useMutation({
		...trpc.studentAffairs.dropStudentSchedule.mutationOptions(),
		onSuccess: () => {
			toast.success("Enrollment dropped");
			if (student) {
				void queryClient.invalidateQueries({
					queryKey: trpc.studentAffairs.studentSchedules.queryKey({
						id: student.id,
					}),
				});
			}
			onChanged();
		},
		onError: (err) => {
			toast.error("Drop failed", {
				description: err instanceof Error ? err.message : "Request failed.",
			});
		},
	});

	const handleEnroll = (e: FormEvent) => {
		e.preventDefault();
		if (!student) return;
		const target = manualScheduleId.trim() || selectedScheduleId.trim();
		if (!target) return;
		enrollMutation.mutate({
			studentId: student.id,
			classScheduleId: target,
		});
	};

	const enrollments = enrollmentsQuery.data ?? [];

	return (
		<Dialog
			open={student !== null}
			onOpenChange={(open) => {
				if (!open) onClose();
			}}
		>
			<DialogContent className="sm:max-w-xl">
				<DialogHeader>
					<DialogTitle>Manage Enrollments</DialogTitle>
					<DialogDescription className="text-xs">
						{student?.name} ({student?.studentId})
					</DialogDescription>
				</DialogHeader>

				<form onSubmit={handleEnroll} className="flex flex-col gap-3">
					<div className="flex flex-col gap-1.5">
						<div className="flex items-center justify-between gap-2">
							<Label htmlFor={pickId}>Enroll in Class Schedule</Label>
							{facultyCode && (
								<button
									type="button"
									onClick={() => setShowAllFaculties((v) => !v)}
									className="text-[11px] text-primary hover:underline"
								>
									{showAllFaculties
										? `Show ${facultyCode} only`
										: "Show all faculties"}
								</button>
							)}
						</div>
						<select
							id={pickId}
							value={selectedScheduleId}
							onChange={(e) => setSelectedScheduleId(e.target.value)}
							className="h-9 w-full rounded-md border border-input bg-background px-3 text-foreground text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
						>
							<option value="">Choose from scheduled classes…</option>
							{catalogOptions.map((opt) => (
								<option key={opt.id} value={opt.id}>
									{opt.label}
								</option>
							))}
						</select>
					</div>

					<div className="flex flex-col gap-1.5">
						<Label htmlFor={manualId}>Or enter Schedule UUID manually</Label>
						<div className="flex gap-2">
							<Input
								id={manualId}
								value={manualScheduleId}
								onChange={(e) => setManualScheduleId(e.target.value)}
								placeholder="Class schedule UUID"
								className="font-mono text-xs"
							/>
							<Button
								type="submit"
								size="sm"
								disabled={
									enrollMutation.isPending ||
									(!selectedScheduleId && !manualScheduleId.trim())
								}
							>
								<Plus data-icon="inline-start" />
								Enroll
							</Button>
						</div>
					</div>
				</form>

				<div className="flex max-h-64 flex-col gap-1.5 overflow-y-auto border-t pt-3">
					<span className="font-mono text-[10px] text-outline uppercase">
						Current Enrollments ({enrollments.length})
					</span>
					{enrollmentsQuery.isPending ? (
						<p className="py-4 text-center text-muted-foreground text-xs">
							Loading enrollments…
						</p>
					) : enrollments.length === 0 ? (
						<p className="py-4 text-center text-muted-foreground text-xs">
							Student is not enrolled in any class schedules.
						</p>
					) : (
						enrollments.map((item, idx) => {
							const schedId = item.classScheduleId ?? item.scheduleId ?? "";
							return (
								<div
									key={item.id ?? `${schedId}-${idx}`}
									className="flex items-center justify-between gap-2 rounded border bg-muted/40 p-2.5 text-xs"
								>
									<div className="flex min-w-0 flex-col">
										<span className="truncate font-medium text-foreground">
											{item.courseCode ?? "Course"}
											{item.section ? ` Sec ${item.section}` : ""}
											{item.courseName ? ` · ${item.courseName}` : ""}
										</span>
										<span className="font-mono text-[10px] text-outline">
											{item.dayOfWeek ?? "—"} {item.startTime ?? ""}–
											{item.endTime ?? ""}
											{item.roomCode ? ` · ${item.roomCode}` : ""}
										</span>
									</div>
									<Button
										type="button"
										variant="destructive"
										size="xs"
										disabled={dropMutation.isPending || !schedId || !student}
										onClick={() => {
											if (student && schedId) {
												dropMutation.mutate({
													studentId: student.id,
													scheduleId: schedId,
												});
											}
										}}
									>
										Drop
									</Button>
								</div>
							);
						})
					)}
				</div>
			</DialogContent>
		</Dialog>
	);
}
