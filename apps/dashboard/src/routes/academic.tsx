import type {
	AcademicCourse,
	AcademicEmployee,
	AcademicFaculty,
	AcademicLecturer,
	AcademicSchedule,
	EmployeeJobRole,
} from "@appsensi/shared/dashboard-api-schemas";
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
import {
	Tabs,
	TabsContent,
	TabsList,
	TabsTrigger,
} from "@appsensi/ui/components/tabs";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { AlertCircle, Pencil, Plus, RefreshCw, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { RoleGate } from "#/components/auth/role-gate";
import { StatusBadge } from "#/components/dashboard/status-badge";
import {
	ConfirmDeleteDialog,
	CourseFormDialog,
	EmployeeFormDialog,
	FacultyFormDialog,
	LecturerFormDialog,
	ScheduleFormDialog,
} from "#/components/workspaces/academic-crud-dialogs";
import { useTRPC } from "#/integrations/trpc/react";

const academicTabSchema = z.enum([
	"faculties",
	"courses",
	"lecturers",
	"employees",
	"schedules",
]);

const academicSearchSchema = z.object({
	tab: academicTabSchema.optional().catch(undefined),
});

export const Route = createFileRoute("/academic")({
	validateSearch: academicSearchSchema,
	head: () => ({
		meta: [{ title: "Academic Affairs · Appsensi Ops" }],
	}),
	component: AcademicRoutePage,
});

function AcademicRoutePage() {
	return (
		<RoleGate
			requiredRole="academic_affairs"
			title="Academic Affairs Dashboard"
			redirectPath="/academic"
		>
			{() => <AcademicWorkspace />}
		</RoleGate>
	);
}

const SELECT_FILTER_CLASS =
	"h-8 rounded-md border border-input bg-card px-2.5 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

type DeleteTarget =
	| { kind: "course"; id: string; label: string }
	| { kind: "lecturer"; id: string; label: string }
	| { kind: "employee"; id: string; label: string }
	| { kind: "schedule"; id: string; label: string }
	| null;

function AcademicWorkspace() {
	const { tab = "faculties" } = Route.useSearch();
	const navigate = Route.useNavigate();
	const trpc = useTRPC();
	const queryClient = useQueryClient();

	const [facultyFilter, setFacultyFilter] = useState("");
	const [jobRoleFilter, setJobRoleFilter] = useState<"" | EmployeeJobRole>("");
	const [termFilter, setTermFilter] = useState("");
	const [courseFilter, setCourseFilter] = useState("");
	const [lecturerFilter, setLecturerFilter] = useState("");

	const [facultyDialog, setFacultyDialog] = useState<{
		open: boolean;
		item: AcademicFaculty | null;
	}>({ open: false, item: null });
	const [courseDialog, setCourseDialog] = useState<{
		open: boolean;
		item: AcademicCourse | null;
	}>({ open: false, item: null });
	const [lecturerDialog, setLecturerDialog] = useState<{
		open: boolean;
		item: AcademicLecturer | null;
	}>({ open: false, item: null });
	const [employeeDialog, setEmployeeDialog] = useState<{
		open: boolean;
		item: AcademicEmployee | null;
	}>({ open: false, item: null });
	const [scheduleDialog, setScheduleDialog] = useState<{
		open: boolean;
		item: AcademicSchedule | null;
	}>({ open: false, item: null });
	const [deleteTarget, setDeleteTarget] = useState<DeleteTarget>(null);

	const summaryQuery = useQuery({
		...trpc.academic.summary.queryOptions(),
		retry: false,
	});
	const facultiesQuery = useQuery({
		...trpc.academic.faculties.queryOptions(),
		retry: false,
	});
	const coursesQuery = useQuery({
		...trpc.academic.courses.queryOptions({
			facultyId: facultyFilter || undefined,
		}),
		retry: false,
	});
	const allCoursesQuery = useQuery({
		...trpc.academic.courses.queryOptions(),
		retry: false,
	});
	const lecturersQuery = useQuery({
		...trpc.academic.lecturers.queryOptions({
			facultyId: facultyFilter || undefined,
		}),
		retry: false,
	});
	const allLecturersQuery = useQuery({
		...trpc.academic.lecturers.queryOptions(),
		retry: false,
	});
	const employeesQuery = useQuery({
		...trpc.academic.employees.queryOptions({
			facultyId: facultyFilter || undefined,
			jobRole: jobRoleFilter || undefined,
		}),
		retry: false,
	});
	const schedulesQuery = useQuery({
		...trpc.academic.schedules.queryOptions({
			courseId: courseFilter || undefined,
			lecturerId: lecturerFilter || undefined,
			academicTerm: termFilter.trim() || undefined,
		}),
		retry: false,
	});

	const faculties = facultiesQuery.data ?? [];
	const allCourses = allCoursesQuery.data ?? [];
	const allLecturers = allLecturersQuery.data ?? [];
	const schedules = schedulesQuery.data ?? [];

	const facultyById = useMemo(
		() => new Map(faculties.map((f) => [f.id, f])),
		[faculties],
	);
	const courseById = useMemo(
		() => new Map(allCourses.map((c) => [c.id, c])),
		[allCourses],
	);
	const lecturerById = useMemo(
		() => new Map(allLecturers.map((l) => [l.id, l])),
		[allLecturers],
	);

	const knownBuildingIds = useMemo(() => {
		const ids = new Set<string>();
		for (const f of faculties) {
			if (f.building_id) ids.add(f.building_id);
		}
		return Array.from(ids);
	}, [faculties]);

	const knownRoomIds = useMemo(() => {
		const ids = new Set<string>();
		for (const s of schedules) {
			if (s.room_id) ids.add(s.room_id);
		}
		return Array.from(ids);
	}, [schedules]);

	const invalidateAcademic = () =>
		queryClient.invalidateQueries({ queryKey: trpc.academic.pathKey() });

	const onError = (err: unknown) => {
		toast.error("Request failed", {
			description: err instanceof Error ? err.message : "Operation failed.",
		});
	};

	const createFaculty = useMutation({
		...trpc.academic.createFaculty.mutationOptions(),
		onSuccess: () => {
			toast.success("Faculty created");
			setFacultyDialog({ open: false, item: null });
			void invalidateAcademic();
		},
		onError,
	});
	const updateFaculty = useMutation({
		...trpc.academic.updateFaculty.mutationOptions(),
		onSuccess: () => {
			toast.success("Faculty updated");
			setFacultyDialog({ open: false, item: null });
			void invalidateAcademic();
		},
		onError,
	});

	const createCourse = useMutation({
		...trpc.academic.createCourse.mutationOptions(),
		onSuccess: () => {
			toast.success("Course created");
			setCourseDialog({ open: false, item: null });
			void invalidateAcademic();
		},
		onError,
	});
	const updateCourse = useMutation({
		...trpc.academic.updateCourse.mutationOptions(),
		onSuccess: () => {
			toast.success("Course updated");
			setCourseDialog({ open: false, item: null });
			void invalidateAcademic();
		},
		onError,
	});
	const deleteCourse = useMutation({
		...trpc.academic.deleteCourse.mutationOptions(),
		onSuccess: () => {
			toast.success("Course deleted");
			setDeleteTarget(null);
			void invalidateAcademic();
		},
		onError,
	});

	const createLecturer = useMutation({
		...trpc.academic.createLecturer.mutationOptions(),
		onSuccess: () => {
			toast.success("Lecturer created");
			setLecturerDialog({ open: false, item: null });
			void invalidateAcademic();
		},
		onError,
	});
	const updateLecturer = useMutation({
		...trpc.academic.updateLecturer.mutationOptions(),
		onSuccess: () => {
			toast.success("Lecturer updated");
			setLecturerDialog({ open: false, item: null });
			void invalidateAcademic();
		},
		onError,
	});
	const deleteLecturer = useMutation({
		...trpc.academic.deleteLecturer.mutationOptions(),
		onSuccess: () => {
			toast.success("Lecturer deleted");
			setDeleteTarget(null);
			void invalidateAcademic();
		},
		onError,
	});

	const createEmployee = useMutation({
		...trpc.academic.createEmployee.mutationOptions(),
		onSuccess: () => {
			toast.success("Employee created");
			setEmployeeDialog({ open: false, item: null });
			void invalidateAcademic();
		},
		onError,
	});
	const updateEmployee = useMutation({
		...trpc.academic.updateEmployee.mutationOptions(),
		onSuccess: () => {
			toast.success("Employee updated");
			setEmployeeDialog({ open: false, item: null });
			void invalidateAcademic();
		},
		onError,
	});
	const deleteEmployee = useMutation({
		...trpc.academic.deleteEmployee.mutationOptions(),
		onSuccess: () => {
			toast.success("Employee deleted");
			setDeleteTarget(null);
			void invalidateAcademic();
		},
		onError,
	});

	const createSchedule = useMutation({
		...trpc.academic.createSchedule.mutationOptions(),
		onSuccess: () => {
			toast.success("Class schedule created");
			setScheduleDialog({ open: false, item: null });
			void invalidateAcademic();
		},
		onError,
	});
	const updateSchedule = useMutation({
		...trpc.academic.updateSchedule.mutationOptions(),
		onSuccess: () => {
			toast.success("Class schedule updated");
			setScheduleDialog({ open: false, item: null });
			void invalidateAcademic();
		},
		onError,
	});
	const deleteSchedule = useMutation({
		...trpc.academic.deleteSchedule.mutationOptions(),
		onSuccess: () => {
			toast.success("Class schedule deleted");
			setDeleteTarget(null);
			void invalidateAcademic();
		},
		onError,
	});

	const confirmDelete = () => {
		if (!deleteTarget) return;
		switch (deleteTarget.kind) {
			case "course":
				deleteCourse.mutate({ id: deleteTarget.id });
				break;
			case "lecturer":
				deleteLecturer.mutate({ id: deleteTarget.id });
				break;
			case "employee":
				deleteEmployee.mutate({ id: deleteTarget.id });
				break;
			case "schedule":
				deleteSchedule.mutate({ id: deleteTarget.id });
				break;
		}
	};

	const summary = summaryQuery.data;
	const deleting =
		deleteCourse.isPending ||
		deleteLecturer.isPending ||
		deleteEmployee.isPending ||
		deleteSchedule.isPending;

	return (
		<div className="flex flex-col">
			{/* Top strip */}
			<section className="flex flex-col gap-3 border-b bg-background px-4 py-4 sm:flex-row sm:items-center sm:justify-between lg:px-6">
				<div className="flex flex-col gap-0.5">
					<div className="flex items-center gap-1.5 font-mono text-[10px] text-outline">
						<span>Appsensi Ops</span>
						<span aria-hidden="true">/</span>
						<span className="font-medium text-primary">Academic Affairs</span>
					</div>
					<h1 className="font-semibold text-foreground text-xl tracking-tight">
						Academic Affairs Dashboard
					</h1>
					<p className="text-muted-foreground text-xs">
						Manage faculties, courses, lecturers, employees, and class
						schedules.
					</p>
				</div>

				<Button
					type="button"
					variant="outline"
					size="sm"
					onClick={() => void invalidateAcademic()}
				>
					<RefreshCw data-icon="inline-start" />
					Refresh All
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
							: "Failed to load academic summary."}
					</span>
				</div>
			)}

			{/* 8-tile summary ribbon */}
			<section className="grid grid-cols-2 divide-x divide-y border-b bg-card sm:grid-cols-4 lg:grid-cols-8 lg:divide-y-0">
				{[
					["Faculties", summary?.totalFaculties],
					["Buildings", summary?.totalBuildings],
					["Rooms", summary?.totalRooms],
					["Courses", summary?.totalCourses],
					["Lecturers", summary?.totalLecturers],
					["Employees", summary?.totalEmployees],
					["Schedules", summary?.totalClassSchedules],
					["Students", summary?.totalStudents],
				].map(([label, val]) => (
					<div key={String(label)} className="flex flex-col gap-0.5 p-3.5">
						<span className="font-medium text-[10px] text-muted-foreground uppercase tracking-wider">
							{label}
						</span>
						<span className="font-bold font-mono text-foreground text-xl">
							{val !== undefined ? val.toLocaleString("en-US") : "—"}
						</span>
					</div>
				))}
			</section>

			<div className="flex flex-col gap-4 p-4 lg:p-6">
				<Tabs
					value={tab}
					onValueChange={(next) => {
						const parsed = academicTabSchema.safeParse(next);
						if (!parsed.success) return;
						void navigate({
							to: "/academic",
							search: {
								tab: parsed.data === "faculties" ? undefined : parsed.data,
							},
							replace: true,
						});
					}}
				>
					<TabsList>
						<TabsTrigger value="faculties">
							Faculties ({faculties.length})
						</TabsTrigger>
						<TabsTrigger value="courses">
							Courses ({allCourses.length})
						</TabsTrigger>
						<TabsTrigger value="lecturers">
							Lecturers ({allLecturers.length})
						</TabsTrigger>
						<TabsTrigger value="employees">
							Employees ({employeesQuery.data?.length ?? 0})
						</TabsTrigger>
						<TabsTrigger value="schedules">
							Schedules ({schedules.length})
						</TabsTrigger>
					</TabsList>

					{/* Faculties */}
					<TabsContent value="faculties">
						<div className="overflow-hidden rounded-lg border bg-card">
							<div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
								<span className="font-semibold text-foreground text-sm">
									Faculties
								</span>
								<Button
									type="button"
									size="xs"
									onClick={() => setFacultyDialog({ open: true, item: null })}
								>
									<Plus data-icon="inline-start" />
									New Faculty
								</Button>
							</div>
							<Table
								containerProps={{
									role: "region",
									"aria-label": "Academic faculties table",
								}}
							>
								<TableCaption className="visually-hidden">
									Academic faculties
								</TableCaption>
								<TableHeader className="bg-muted">
									<TableRow className="hover:bg-transparent">
										<TableHead
											scope="col"
											className="px-4 font-mono text-[10px]"
										>
											CODE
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
											BUILDING ID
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
									{faculties.map((f) => (
										<TableRow key={f.id}>
											<TableCell className="px-4 py-2.5 font-mono font-semibold text-xs">
												{f.code}
											</TableCell>
											<TableCell className="px-4 py-2.5 font-medium text-xs">
												{f.name}
											</TableCell>
											<TableCell className="px-4 py-2.5 font-mono text-[11px] text-outline">
												{f.building_id ?? "—"}
											</TableCell>
											<TableCell className="px-4 py-2.5 text-right">
												<Button
													type="button"
													variant="outline"
													size="xs"
													onClick={() =>
														setFacultyDialog({ open: true, item: f })
													}
												>
													<Pencil data-icon="inline-start" />
													Edit
												</Button>
											</TableCell>
										</TableRow>
									))}
									{faculties.length === 0 && (
										<EmptyRow colSpan={4} label="No faculties found." />
									)}
								</TableBody>
							</Table>
						</div>
					</TabsContent>

					{/* Courses */}
					<TabsContent value="courses">
						<div className="overflow-hidden rounded-lg border bg-card">
							<div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
								<div className="flex flex-wrap items-center gap-2">
									<span className="font-semibold text-foreground text-sm">
										Courses
									</span>
									<select
										aria-label="Filter courses by faculty"
										value={facultyFilter}
										onChange={(e) => setFacultyFilter(e.target.value)}
										className={SELECT_FILTER_CLASS}
									>
										<option value="">All Faculties</option>
										{faculties.map((f) => (
											<option key={f.id} value={f.id}>
												{f.code}
											</option>
										))}
									</select>
								</div>
								<Button
									type="button"
									size="xs"
									onClick={() => setCourseDialog({ open: true, item: null })}
								>
									<Plus data-icon="inline-start" />
									New Course
								</Button>
							</div>
							<Table
								containerProps={{
									role: "region",
									"aria-label": "Academic courses table",
								}}
							>
								<TableCaption className="visually-hidden">
									Academic courses
								</TableCaption>
								<TableHeader className="bg-muted">
									<TableRow className="hover:bg-transparent">
										<TableHead
											scope="col"
											className="px-4 font-mono text-[10px]"
										>
											CODE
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
											FACULTY
										</TableHead>
										<TableHead
											scope="col"
											className="px-4 text-right font-mono text-[10px]"
										>
											CREDITS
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
									{(coursesQuery.data ?? []).map((c) => (
										<TableRow key={c.id}>
											<TableCell className="px-4 py-2.5 font-mono font-semibold text-xs">
												{c.code}
											</TableCell>
											<TableCell className="px-4 py-2.5 font-medium text-xs">
												{c.name}
											</TableCell>
											<TableCell className="px-4 py-2.5 text-muted-foreground text-xs">
												{c.faculty_id
													? (facultyById.get(c.faculty_id)?.code ??
														c.faculty_id)
													: "—"}
											</TableCell>
											<TableCell className="px-4 py-2.5 text-right font-mono text-xs">
												{c.credits}
											</TableCell>
											<TableCell className="px-4 py-2.5 text-right">
												<div className="flex justify-end gap-1.5">
													<Button
														type="button"
														variant="outline"
														size="xs"
														onClick={() =>
															setCourseDialog({ open: true, item: c })
														}
													>
														<Pencil data-icon="inline-start" />
														Edit
													</Button>
													<Button
														type="button"
														variant="destructive"
														size="xs"
														onClick={() =>
															setDeleteTarget({
																kind: "course",
																id: c.id,
																label: `${c.code} · ${c.name}`,
															})
														}
													>
														<Trash2 data-icon="inline-start" />
														Delete
													</Button>
												</div>
											</TableCell>
										</TableRow>
									))}
									{(coursesQuery.data ?? []).length === 0 && (
										<EmptyRow colSpan={5} label="No courses found." />
									)}
								</TableBody>
							</Table>
						</div>
					</TabsContent>

					{/* Lecturers */}
					<TabsContent value="lecturers">
						<div className="overflow-hidden rounded-lg border bg-card">
							<div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
								<div className="flex flex-wrap items-center gap-2">
									<span className="font-semibold text-foreground text-sm">
										Lecturers
									</span>
									<select
										aria-label="Filter lecturers by faculty"
										value={facultyFilter}
										onChange={(e) => setFacultyFilter(e.target.value)}
										className={SELECT_FILTER_CLASS}
									>
										<option value="">All Faculties</option>
										{faculties.map((f) => (
											<option key={f.id} value={f.id}>
												{f.code}
											</option>
										))}
									</select>
								</div>
								<Button
									type="button"
									size="xs"
									onClick={() => setLecturerDialog({ open: true, item: null })}
								>
									<Plus data-icon="inline-start" />
									New Lecturer
								</Button>
							</div>
							<Table
								containerProps={{
									role: "region",
									"aria-label": "Academic lecturers table",
								}}
							>
								<TableCaption className="visually-hidden">
									Academic lecturers
								</TableCaption>
								<TableHeader className="bg-muted">
									<TableRow className="hover:bg-transparent">
										<TableHead
											scope="col"
											className="px-4 font-mono text-[10px]"
										>
											LECTURER ID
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
											FACULTY
										</TableHead>
										<TableHead
											scope="col"
											className="px-4 font-mono text-[10px]"
										>
											ACCOUNT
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
									{(lecturersQuery.data ?? []).map((l) => (
										<TableRow key={l.id}>
											<TableCell className="px-4 py-2.5 font-mono font-semibold text-xs">
												{l.lecturer_id}
											</TableCell>
											<TableCell className="px-4 py-2.5 font-medium text-xs">
												{l.name}
											</TableCell>
											<TableCell className="px-4 py-2.5 text-muted-foreground text-xs">
												{l.faculty_id
													? (facultyById.get(l.faculty_id)?.code ??
														l.faculty_id)
													: "—"}
											</TableCell>
											<TableCell className="px-4 py-2.5">
												<StatusBadge
													tone={l.user_id ? "success" : "warning"}
													label={l.user_id ? "Linked" : "Unlinked"}
												/>
											</TableCell>
											<TableCell className="px-4 py-2.5 text-right">
												<div className="flex justify-end gap-1.5">
													<Button
														type="button"
														variant="outline"
														size="xs"
														onClick={() =>
															setLecturerDialog({ open: true, item: l })
														}
													>
														<Pencil data-icon="inline-start" />
														Edit
													</Button>
													<Button
														type="button"
														variant="destructive"
														size="xs"
														onClick={() =>
															setDeleteTarget({
																kind: "lecturer",
																id: l.id,
																label: `${l.lecturer_id} · ${l.name}`,
															})
														}
													>
														<Trash2 data-icon="inline-start" />
														Delete
													</Button>
												</div>
											</TableCell>
										</TableRow>
									))}
									{(lecturersQuery.data ?? []).length === 0 && (
										<EmptyRow colSpan={5} label="No lecturers found." />
									)}
								</TableBody>
							</Table>
						</div>
					</TabsContent>

					{/* Employees */}
					<TabsContent value="employees">
						<div className="overflow-hidden rounded-lg border bg-card">
							<div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
								<div className="flex flex-wrap items-center gap-2">
									<span className="font-semibold text-foreground text-sm">
										Employees
									</span>
									<select
										aria-label="Filter employees by faculty"
										value={facultyFilter}
										onChange={(e) => setFacultyFilter(e.target.value)}
										className={SELECT_FILTER_CLASS}
									>
										<option value="">All Faculties</option>
										{faculties.map((f) => (
											<option key={f.id} value={f.id}>
												{f.code}
											</option>
										))}
									</select>
									<select
										aria-label="Filter employees by job role"
										value={jobRoleFilter}
										onChange={(e) =>
											setJobRoleFilter(e.target.value as "" | EmployeeJobRole)
										}
										className={SELECT_FILTER_CLASS}
									>
										<option value="">All Roles</option>
										<option value="finance">finance</option>
										<option value="academic_affairs">academic_affairs</option>
										<option value="student_affairs">student_affairs</option>
									</select>
								</div>
								<Button
									type="button"
									size="xs"
									onClick={() => setEmployeeDialog({ open: true, item: null })}
								>
									<Plus data-icon="inline-start" />
									New Employee
								</Button>
							</div>
							<Table
								containerProps={{
									role: "region",
									"aria-label": "Academic employees table",
								}}
							>
								<TableCaption className="visually-hidden">
									Staff employees and dashboard roles
								</TableCaption>
								<TableHeader className="bg-muted">
									<TableRow className="hover:bg-transparent">
										<TableHead
											scope="col"
											className="px-4 font-mono text-[10px]"
										>
											EMPLOYEE ID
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
											ROLE
										</TableHead>
										<TableHead
											scope="col"
											className="px-4 font-mono text-[10px]"
										>
											FACULTY
										</TableHead>
										<TableHead
											scope="col"
											className="px-4 font-mono text-[10px]"
										>
											ACCOUNT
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
									{(employeesQuery.data ?? []).map((emp) => (
										<TableRow key={emp.id}>
											<TableCell className="px-4 py-2.5 font-mono font-semibold text-xs">
												{emp.employee_id}
											</TableCell>
											<TableCell className="px-4 py-2.5 font-medium text-xs">
												{emp.name}
											</TableCell>
											<TableCell className="px-4 py-2.5">
												<StatusBadge
													tone="active"
													label={emp.job_role}
													showDot={false}
												/>
											</TableCell>
											<TableCell className="px-4 py-2.5 text-muted-foreground text-xs">
												{emp.faculty_id
													? (facultyById.get(emp.faculty_id)?.code ??
														emp.faculty_id)
													: "Campus-wide"}
											</TableCell>
											<TableCell className="px-4 py-2.5">
												<StatusBadge
													tone={emp.user_id ? "success" : "warning"}
													label={emp.user_id ? "Linked" : "Unlinked"}
												/>
											</TableCell>
											<TableCell className="px-4 py-2.5 text-right">
												<div className="flex justify-end gap-1.5">
													<Button
														type="button"
														variant="outline"
														size="xs"
														onClick={() =>
															setEmployeeDialog({ open: true, item: emp })
														}
													>
														<Pencil data-icon="inline-start" />
														Edit
													</Button>
													<Button
														type="button"
														variant="destructive"
														size="xs"
														onClick={() =>
															setDeleteTarget({
																kind: "employee",
																id: emp.id,
																label: `${emp.employee_id} · ${emp.name}`,
															})
														}
													>
														<Trash2 data-icon="inline-start" />
														Delete
													</Button>
												</div>
											</TableCell>
										</TableRow>
									))}
									{(employeesQuery.data ?? []).length === 0 && (
										<EmptyRow colSpan={6} label="No employees found." />
									)}
								</TableBody>
							</Table>
						</div>
					</TabsContent>

					{/* Schedules */}
					<TabsContent value="schedules">
						<div className="overflow-hidden rounded-lg border bg-card">
							<div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
								<div className="flex flex-wrap items-center gap-2">
									<span className="font-semibold text-foreground text-sm">
										Class Schedules
									</span>
									<select
										aria-label="Filter schedules by course"
										value={courseFilter}
										onChange={(e) => setCourseFilter(e.target.value)}
										className={SELECT_FILTER_CLASS}
									>
										<option value="">All Courses</option>
										{allCourses.map((c) => (
											<option key={c.id} value={c.id}>
												{c.code}
											</option>
										))}
									</select>
									<select
										aria-label="Filter schedules by lecturer"
										value={lecturerFilter}
										onChange={(e) => setLecturerFilter(e.target.value)}
										className={SELECT_FILTER_CLASS}
									>
										<option value="">All Lecturers</option>
										{allLecturers.map((l) => (
											<option key={l.id} value={l.id}>
												{l.name}
											</option>
										))}
									</select>
									<Input
										type="search"
										value={termFilter}
										onChange={(e) => setTermFilter(e.target.value)}
										placeholder="Academic term…"
										aria-label="Filter schedules by academic term"
										className="h-8 w-40 bg-background text-xs"
									/>
								</div>
								<Button
									type="button"
									size="xs"
									onClick={() => setScheduleDialog({ open: true, item: null })}
								>
									<Plus data-icon="inline-start" />
									New Schedule
								</Button>
							</div>
							<Table
								containerProps={{
									role: "region",
									"aria-label": "Academic class schedules table",
								}}
							>
								<TableCaption className="visually-hidden">
									Class schedules
								</TableCaption>
								<TableHeader className="bg-muted">
									<TableRow className="hover:bg-transparent">
										<TableHead
											scope="col"
											className="px-4 font-mono text-[10px]"
										>
											COURSE
										</TableHead>
										<TableHead
											scope="col"
											className="px-4 font-mono text-[10px]"
										>
											SECTION / TERM
										</TableHead>
										<TableHead
											scope="col"
											className="px-4 font-mono text-[10px]"
										>
											DAY &amp; TIME
										</TableHead>
										<TableHead
											scope="col"
											className="px-4 font-mono text-[10px]"
										>
											LECTURER
										</TableHead>
										<TableHead
											scope="col"
											className="px-4 font-mono text-[10px]"
										>
											ROOM ID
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
									{schedules.map((s) => {
										const course = s.course_id
											? courseById.get(s.course_id)
											: undefined;
										const lecturer = s.lecturer_id
											? lecturerById.get(s.lecturer_id)
											: undefined;
										return (
											<TableRow key={s.id}>
												<TableCell className="px-4 py-2.5 text-xs">
													<span className="font-mono font-semibold text-foreground">
														{course ? course.code : (s.course_id ?? "—")}
													</span>
													{course && (
														<span className="block text-[11px] text-outline">
															{course.name}
														</span>
													)}
												</TableCell>
												<TableCell className="px-4 py-2.5 font-mono text-xs">
													Sec {s.section ?? "—"}
													<span className="block text-[10px] text-outline">
														{s.academic_term ?? "—"}
													</span>
												</TableCell>
												<TableCell className="px-4 py-2.5 font-mono text-xs">
													{s.day_of_week ?? "—"}
													<span className="block text-[10px] text-outline">
														{s.start_time ?? "—"}–{s.end_time ?? "—"}
													</span>
												</TableCell>
												<TableCell className="px-4 py-2.5 text-xs">
													{lecturer?.name ?? s.instructor ?? "Unassigned"}
												</TableCell>
												<TableCell className="px-4 py-2.5 font-mono text-[11px] text-outline">
													{s.room_id ?? "—"}
												</TableCell>
												<TableCell className="px-4 py-2.5 text-right">
													<div className="flex justify-end gap-1.5">
														<Button
															type="button"
															variant="outline"
															size="xs"
															onClick={() =>
																setScheduleDialog({ open: true, item: s })
															}
														>
															<Pencil data-icon="inline-start" />
															Edit
														</Button>
														<Button
															type="button"
															variant="destructive"
															size="xs"
															onClick={() =>
																setDeleteTarget({
																	kind: "schedule",
																	id: s.id,
																	label: `${course?.code ?? "Schedule"} Sec ${s.section ?? ""}`,
																})
															}
														>
															<Trash2 data-icon="inline-start" />
															Delete
														</Button>
													</div>
												</TableCell>
											</TableRow>
										);
									})}
									{schedules.length === 0 && (
										<EmptyRow colSpan={6} label="No class schedules found." />
									)}
								</TableBody>
							</Table>
						</div>
					</TabsContent>
				</Tabs>
			</div>

			{/* CRUD Dialogs */}
			<FacultyFormDialog
				open={facultyDialog.open}
				initial={facultyDialog.item}
				buildingIds={knownBuildingIds}
				isPending={createFaculty.isPending || updateFaculty.isPending}
				onOpenChange={(open) => setFacultyDialog((cur) => ({ ...cur, open }))}
				onSubmit={(values) => {
					if (facultyDialog.item) {
						updateFaculty.mutate({ id: facultyDialog.item.id, ...values });
					} else {
						createFaculty.mutate(values);
					}
				}}
			/>

			<CourseFormDialog
				open={courseDialog.open}
				initial={courseDialog.item}
				faculties={faculties}
				isPending={createCourse.isPending || updateCourse.isPending}
				onOpenChange={(open) => setCourseDialog((cur) => ({ ...cur, open }))}
				onSubmit={(values) => {
					if (courseDialog.item) {
						updateCourse.mutate({ id: courseDialog.item.id, ...values });
					} else {
						createCourse.mutate(values);
					}
				}}
			/>

			<LecturerFormDialog
				open={lecturerDialog.open}
				initial={lecturerDialog.item}
				faculties={faculties}
				isPending={createLecturer.isPending || updateLecturer.isPending}
				onOpenChange={(open) => setLecturerDialog((cur) => ({ ...cur, open }))}
				onSubmit={(values) => {
					if (lecturerDialog.item) {
						updateLecturer.mutate({ id: lecturerDialog.item.id, ...values });
					} else {
						createLecturer.mutate(values);
					}
				}}
			/>

			<EmployeeFormDialog
				open={employeeDialog.open}
				initial={employeeDialog.item}
				faculties={faculties}
				isPending={createEmployee.isPending || updateEmployee.isPending}
				onOpenChange={(open) => setEmployeeDialog((cur) => ({ ...cur, open }))}
				onSubmit={(values) => {
					if (employeeDialog.item) {
						updateEmployee.mutate({ id: employeeDialog.item.id, ...values });
					} else {
						createEmployee.mutate(values);
					}
				}}
			/>

			<ScheduleFormDialog
				open={scheduleDialog.open}
				initial={scheduleDialog.item}
				courses={allCourses}
				lecturers={allLecturers}
				roomIds={knownRoomIds}
				isPending={createSchedule.isPending || updateSchedule.isPending}
				onOpenChange={(open) => setScheduleDialog((cur) => ({ ...cur, open }))}
				onSubmit={(values) => {
					if (scheduleDialog.item) {
						updateSchedule.mutate({ id: scheduleDialog.item.id, ...values });
					} else {
						createSchedule.mutate(values);
					}
				}}
			/>

			<ConfirmDeleteDialog
				open={deleteTarget !== null}
				title="Confirm Deletion"
				description={`Are you sure you want to delete ${deleteTarget?.label ?? "this record"}? This action cannot be undone.`}
				isPending={deleting}
				onOpenChange={(open) => {
					if (!open) setDeleteTarget(null);
				}}
				onConfirm={confirmDelete}
			/>
		</div>
	);
}

function EmptyRow({ colSpan, label }: { colSpan: number; label: string }) {
	return (
		<TableRow>
			<TableCell
				colSpan={colSpan}
				className="py-8 text-center text-muted-foreground text-xs"
			>
				{label}
			</TableCell>
		</TableRow>
	);
}
