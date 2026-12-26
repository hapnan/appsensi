import type {
	AcademicCourse,
	AcademicEmployee,
	AcademicFaculty,
	AcademicLecturer,
	AcademicSchedule,
	EmployeeJobRole,
} from "@appsensi/shared/dashboard-api-schemas";
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from "@appsensi/ui/components/alert-dialog";
import { Button } from "@appsensi/ui/components/button";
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
import { type FormEvent, useEffect, useId, useState } from "react";

const SELECT_CLASS =
	"h-9 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

const WEEKDAY_OPTIONS = [
	"Monday",
	"Tuesday",
	"Wednesday",
	"Thursday",
	"Friday",
	"Saturday",
] as const;

export function FacultyFormDialog({
	open,
	initial,
	buildingIds,
	isPending,
	onOpenChange,
	onSubmit,
}: {
	open: boolean;
	initial: AcademicFaculty | null;
	buildingIds: readonly string[];
	isPending: boolean;
	onOpenChange: (open: boolean) => void;
	onSubmit: (values: {
		code: string;
		name: string;
		buildingId?: string;
	}) => void;
}) {
	const codeId = useId();
	const nameId = useId();
	const buildingId = useId();
	const datalistId = useId();

	const [code, setCode] = useState("");
	const [name, setName] = useState("");
	const [building, setBuilding] = useState("");

	useEffect(() => {
		if (open) {
			setCode(initial?.code ?? "");
			setName(initial?.name ?? "");
			setBuilding(initial?.building_id ?? "");
		}
	}, [open, initial]);

	const handleSubmit = (e: FormEvent) => {
		e.preventDefault();
		onSubmit({
			code: code.trim(),
			name: name.trim(),
			buildingId: building.trim() || undefined,
		});
	};

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="sm:max-w-md">
				<form onSubmit={handleSubmit} className="flex flex-col gap-4">
					<DialogHeader>
						<DialogTitle>
							{initial ? "Edit Faculty" : "Create Faculty"}
						</DialogTitle>
						<DialogDescription className="text-xs">
							{initial
								? "Update faculty metadata and optional building assignment."
								: "Add a new faculty unit to Appsensi."}
						</DialogDescription>
					</DialogHeader>

					<div className="flex flex-col gap-3">
						<div className="flex flex-col gap-1.5">
							<Label htmlFor={codeId}>Code</Label>
							<Input
								id={codeId}
								required
								value={code}
								onChange={(e) => setCode(e.target.value)}
								placeholder="FCS"
							/>
						</div>
						<div className="flex flex-col gap-1.5">
							<Label htmlFor={nameId}>Name</Label>
							<Input
								id={nameId}
								required
								value={name}
								onChange={(e) => setName(e.target.value)}
								placeholder="Fakultas Ilmu Komputer"
							/>
						</div>
						<div className="flex flex-col gap-1.5">
							<Label htmlFor={buildingId}>Building UUID (optional)</Label>
							<Input
								id={buildingId}
								list={datalistId}
								value={building}
								onChange={(e) => setBuilding(e.target.value)}
								placeholder="UUID from buildings table"
							/>
							<datalist id={datalistId}>
								{buildingIds.map((id) => (
									<option key={id} value={id} />
								))}
							</datalist>
							<p className="text-[11px] text-muted-foreground">
								A dedicated buildings list API is not yet exposed; suggestions
								are derived from existing faculties.
							</p>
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
							{initial ? "Save Changes" : "Create Faculty"}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}

export function CourseFormDialog({
	open,
	initial,
	faculties,
	isPending,
	onOpenChange,
	onSubmit,
}: {
	open: boolean;
	initial: AcademicCourse | null;
	faculties: readonly AcademicFaculty[];
	isPending: boolean;
	onOpenChange: (open: boolean) => void;
	onSubmit: (values: {
		code: string;
		name: string;
		credits: number;
		description?: string;
		facultyId?: string;
	}) => void;
}) {
	const codeId = useId();
	const nameId = useId();
	const creditsId = useId();
	const facultyId = useId();
	const descId = useId();

	const [code, setCode] = useState("");
	const [name, setName] = useState("");
	const [credits, setCredits] = useState("3");
	const [faculty, setFaculty] = useState("");
	const [description, setDescription] = useState("");

	useEffect(() => {
		if (open) {
			setCode(initial?.code ?? "");
			setName(initial?.name ?? "");
			setCredits(String(initial?.credits ?? 3));
			setFaculty(initial?.faculty_id ?? "");
			setDescription(initial?.description ?? "");
		}
	}, [open, initial]);

	const handleSubmit = (e: FormEvent) => {
		e.preventDefault();
		onSubmit({
			code: code.trim(),
			name: name.trim(),
			credits: Math.max(1, Number(credits) || 1),
			description: description.trim() || undefined,
			facultyId: faculty.trim() || undefined,
		});
	};

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="sm:max-w-md">
				<form onSubmit={handleSubmit} className="flex flex-col gap-4">
					<DialogHeader>
						<DialogTitle>
							{initial ? "Edit Course" : "Create Course"}
						</DialogTitle>
						<DialogDescription className="text-xs">
							Configure course code, credit weight, and faculty ownership.
						</DialogDescription>
					</DialogHeader>

					<div className="flex flex-col gap-3">
						<div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
							<div className="flex flex-col gap-1.5 sm:col-span-2">
								<Label htmlFor={codeId}>Code</Label>
								<Input
									id={codeId}
									required
									value={code}
									onChange={(e) => setCode(e.target.value)}
									placeholder="FCS-201"
								/>
							</div>
							<div className="flex flex-col gap-1.5">
								<Label htmlFor={creditsId}>Credits</Label>
								<Input
									id={creditsId}
									type="number"
									min={1}
									required
									value={credits}
									onChange={(e) => setCredits(e.target.value)}
								/>
							</div>
						</div>
						<div className="flex flex-col gap-1.5">
							<Label htmlFor={nameId}>Course Name</Label>
							<Input
								id={nameId}
								required
								value={name}
								onChange={(e) => setName(e.target.value)}
								placeholder="Algorithms & Complexity"
							/>
						</div>
						<div className="flex flex-col gap-1.5">
							<Label htmlFor={facultyId}>Faculty</Label>
							<select
								id={facultyId}
								value={faculty}
								onChange={(e) => setFaculty(e.target.value)}
								className={SELECT_CLASS}
							>
								<option value="">Unassigned</option>
								{faculties.map((f) => (
									<option key={f.id} value={f.id}>
										{f.code} · {f.name}
									</option>
								))}
							</select>
						</div>
						<div className="flex flex-col gap-1.5">
							<Label htmlFor={descId}>Description (optional)</Label>
							<Input
								id={descId}
								value={description}
								onChange={(e) => setDescription(e.target.value)}
								placeholder="Course overview"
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
							{initial ? "Save Changes" : "Create Course"}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}

export function LecturerFormDialog({
	open,
	initial,
	faculties,
	isPending,
	onOpenChange,
	onSubmit,
}: {
	open: boolean;
	initial: AcademicLecturer | null;
	faculties: readonly AcademicFaculty[];
	isPending: boolean;
	onOpenChange: (open: boolean) => void;
	onSubmit: (values: {
		lecturerId: string;
		name: string;
		department?: string;
		facultyId?: string;
		photoUrl?: string;
	}) => void;
}) {
	const codeId = useId();
	const nameId = useId();
	const deptId = useId();
	const facultyId = useId();
	const photoId = useId();

	const [lecturerId, setLecturerId] = useState("");
	const [name, setName] = useState("");
	const [department, setDepartment] = useState("");
	const [faculty, setFaculty] = useState("");
	const [photoUrl, setPhotoUrl] = useState("");

	useEffect(() => {
		if (open) {
			setLecturerId(initial?.lecturer_id ?? "");
			setName(initial?.name ?? "");
			setDepartment(initial?.department ?? "");
			setFaculty(initial?.faculty_id ?? "");
			setPhotoUrl(initial?.photo_url ?? "");
		}
	}, [open, initial]);

	const handleSubmit = (e: FormEvent) => {
		e.preventDefault();
		onSubmit({
			lecturerId: lecturerId.trim(),
			name: name.trim(),
			department: department.trim() || undefined,
			facultyId: faculty.trim() || undefined,
			photoUrl: photoUrl.trim() || undefined,
		});
	};

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="sm:max-w-md">
				<form onSubmit={handleSubmit} className="flex flex-col gap-4">
					<DialogHeader>
						<DialogTitle>
							{initial ? "Edit Lecturer" : "Create Lecturer"}
						</DialogTitle>
						<DialogDescription className="text-xs">
							Lecturers can register passkeys via /register?tab=lecturers once
							created.
						</DialogDescription>
					</DialogHeader>

					<div className="flex flex-col gap-3">
						<div className="flex flex-col gap-1.5">
							<Label htmlFor={codeId}>Lecturer ID</Label>
							<Input
								id={codeId}
								required
								value={lecturerId}
								onChange={(e) => setLecturerId(e.target.value)}
								placeholder="LEC-FCS-001"
							/>
						</div>
						<div className="flex flex-col gap-1.5">
							<Label htmlFor={nameId}>Name</Label>
							<Input
								id={nameId}
								required
								value={name}
								onChange={(e) => setName(e.target.value)}
								placeholder="Dr. Siti Rahmawati"
							/>
						</div>
						<div className="flex flex-col gap-1.5">
							<Label htmlFor={deptId}>Department (optional)</Label>
							<Input
								id={deptId}
								value={department}
								onChange={(e) => setDepartment(e.target.value)}
								placeholder="Informatics"
							/>
						</div>
						<div className="flex flex-col gap-1.5">
							<Label htmlFor={facultyId}>Faculty</Label>
							<select
								id={facultyId}
								value={faculty}
								onChange={(e) => setFaculty(e.target.value)}
								className={SELECT_CLASS}
							>
								<option value="">Unassigned</option>
								{faculties.map((f) => (
									<option key={f.id} value={f.id}>
										{f.code} · {f.name}
									</option>
								))}
							</select>
						</div>
						<div className="flex flex-col gap-1.5">
							<Label htmlFor={photoId}>Photo URL (optional)</Label>
							<Input
								id={photoId}
								value={photoUrl}
								onChange={(e) => setPhotoUrl(e.target.value)}
								placeholder="/lecturers/photo.png"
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
							{initial ? "Save Changes" : "Create Lecturer"}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}

export function EmployeeFormDialog({
	open,
	initial,
	faculties,
	isPending,
	onOpenChange,
	onSubmit,
}: {
	open: boolean;
	initial: AcademicEmployee | null;
	faculties: readonly AcademicFaculty[];
	isPending: boolean;
	onOpenChange: (open: boolean) => void;
	onSubmit: (values: {
		employeeId: string;
		name: string;
		department?: string;
		jobRole: EmployeeJobRole;
		facultyId?: string;
		photoUrl?: string;
	}) => void;
}) {
	const codeId = useId();
	const nameId = useId();
	const roleId = useId();
	const deptId = useId();
	const facultyId = useId();
	const photoId = useId();

	const [employeeId, setEmployeeId] = useState("");
	const [name, setName] = useState("");
	const [jobRole, setJobRole] = useState<EmployeeJobRole>("finance");
	const [department, setDepartment] = useState("");
	const [faculty, setFaculty] = useState("");
	const [photoUrl, setPhotoUrl] = useState("");
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		if (open) {
			setEmployeeId(initial?.employee_id ?? "");
			setName(initial?.name ?? "");
			const role = initial?.job_role;
			setJobRole(
				role === "academic_affairs" || role === "student_affairs"
					? role
					: "finance",
			);
			setDepartment(initial?.department ?? "");
			setFaculty(initial?.faculty_id ?? "");
			setPhotoUrl(initial?.photo_url ?? "");
			setError(null);
		}
	}, [open, initial]);

	const handleSubmit = (e: FormEvent) => {
		e.preventDefault();
		if (jobRole === "student_affairs" && !faculty.trim()) {
			setError("Student Affairs employees must be assigned to a faculty.");
			return;
		}
		setError(null);
		onSubmit({
			employeeId: employeeId.trim(),
			name: name.trim(),
			department: department.trim() || undefined,
			jobRole,
			facultyId: faculty.trim() || undefined,
			photoUrl: photoUrl.trim() || undefined,
		});
	};

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="sm:max-w-md">
				<form onSubmit={handleSubmit} className="flex flex-col gap-4">
					<DialogHeader>
						<DialogTitle>
							{initial ? "Edit Employee" : "Create Employee"}
						</DialogTitle>
						<DialogDescription className="text-xs">
							Assign a dashboard role (`finance`, `academic_affairs`, or
							`student_affairs`). Student Affairs requires a faculty.
						</DialogDescription>
					</DialogHeader>

					<div className="flex flex-col gap-3">
						<div className="flex flex-col gap-1.5">
							<Label htmlFor={codeId}>Employee ID</Label>
							<Input
								id={codeId}
								required
								value={employeeId}
								onChange={(e) => setEmployeeId(e.target.value)}
								placeholder="EMP-FIN-001"
							/>
						</div>
						<div className="flex flex-col gap-1.5">
							<Label htmlFor={nameId}>Name</Label>
							<Input
								id={nameId}
								required
								value={name}
								onChange={(e) => setName(e.target.value)}
								placeholder="Budi Santoso"
							/>
						</div>
						<div className="flex flex-col gap-1.5">
							<Label htmlFor={roleId}>Job Role</Label>
							<select
								id={roleId}
								value={jobRole}
								onChange={(e) => {
									setJobRole(e.target.value as EmployeeJobRole);
									setError(null);
								}}
								className={SELECT_CLASS}
							>
								<option value="finance">finance</option>
								<option value="academic_affairs">academic_affairs</option>
								<option value="student_affairs">student_affairs</option>
							</select>
						</div>
						<div className="flex flex-col gap-1.5">
							<Label htmlFor={facultyId}>
								Faculty{" "}
								{jobRole === "student_affairs" ? "(required)" : "(optional)"}
							</Label>
							<select
								id={facultyId}
								value={faculty}
								onChange={(e) => {
									setFaculty(e.target.value);
									setError(null);
								}}
								aria-invalid={error ? "true" : "false"}
								className={SELECT_CLASS}
							>
								<option value="">
									{jobRole === "student_affairs"
										? "Select a faculty…"
										: "Campus-wide / Unassigned"}
								</option>
								{faculties.map((f) => (
									<option key={f.id} value={f.id}>
										{f.code} · {f.name}
									</option>
								))}
							</select>
							{error && (
								<p className="font-medium text-danger text-xs">{error}</p>
							)}
						</div>
						<div className="flex flex-col gap-1.5">
							<Label htmlFor={deptId}>Department (optional)</Label>
							<Input
								id={deptId}
								value={department}
								onChange={(e) => setDepartment(e.target.value)}
								placeholder="Operations"
							/>
						</div>
						<div className="flex flex-col gap-1.5">
							<Label htmlFor={photoId}>Photo URL (optional)</Label>
							<Input
								id={photoId}
								value={photoUrl}
								onChange={(e) => setPhotoUrl(e.target.value)}
								placeholder="/employees/photo.png"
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
							{initial ? "Save Changes" : "Create Employee"}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}

export function ScheduleFormDialog({
	open,
	initial,
	courses,
	lecturers,
	roomIds,
	isPending,
	onOpenChange,
	onSubmit,
}: {
	open: boolean;
	initial: AcademicSchedule | null;
	courses: readonly AcademicCourse[];
	lecturers: readonly AcademicLecturer[];
	roomIds: readonly string[];
	isPending: boolean;
	onOpenChange: (open: boolean) => void;
	onSubmit: (values: {
		courseId: string;
		roomId: string;
		lecturerId?: string;
		section: string;
		instructor?: string;
		dayOfWeek: string;
		startTime: string;
		endTime: string;
		academicTerm: string;
		maxCapacity?: number;
	}) => void;
}) {
	const courseIdField = useId();
	const roomIdField = useId();
	const roomDatalistId = useId();
	const lecturerIdField = useId();
	const sectionField = useId();
	const instructorField = useId();
	const dayField = useId();
	const startField = useId();
	const endField = useId();
	const termField = useId();
	const capField = useId();

	const [courseId, setCourseId] = useState("");
	const [roomId, setRoomId] = useState("");
	const [lecturerId, setLecturerId] = useState("");
	const [section, setSection] = useState("A");
	const [instructor, setInstructor] = useState("");
	const [dayOfWeek, setDayOfWeek] = useState("Monday");
	const [startTime, setStartTime] = useState("09:00");
	const [endTime, setEndTime] = useState("11:30");
	const [academicTerm, setAcademicTerm] = useState("2026/2027-Odd");
	const [maxCapacity, setMaxCapacity] = useState("");

	useEffect(() => {
		if (open) {
			setCourseId(initial?.course_id ?? courses[0]?.id ?? "");
			setRoomId(initial?.room_id ?? roomIds[0] ?? "");
			setLecturerId(initial?.lecturer_id ?? "");
			setSection(initial?.section ?? "A");
			setInstructor(initial?.instructor ?? "");
			setDayOfWeek(initial?.day_of_week ?? "Monday");
			setStartTime(initial?.start_time ?? "09:00");
			setEndTime(initial?.end_time ?? "11:30");
			setAcademicTerm(initial?.academic_term ?? "2026/2027-Odd");
			setMaxCapacity(initial?.max_capacity ? String(initial.max_capacity) : "");
		}
	}, [open, initial, courses, roomIds]);

	const handleSubmit = (e: FormEvent) => {
		e.preventDefault();
		const parsedCap = maxCapacity.trim() ? Number(maxCapacity) : undefined;
		onSubmit({
			courseId: courseId.trim(),
			roomId: roomId.trim(),
			lecturerId: lecturerId.trim() || undefined,
			section: section.trim(),
			instructor: instructor.trim() || undefined,
			dayOfWeek,
			startTime: startTime.trim(),
			endTime: endTime.trim(),
			academicTerm: academicTerm.trim(),
			maxCapacity:
				parsedCap && Number.isFinite(parsedCap) && parsedCap > 0
					? Math.round(parsedCap)
					: undefined,
		});
	};

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="sm:max-w-lg">
				<form onSubmit={handleSubmit} className="flex flex-col gap-4">
					<DialogHeader>
						<DialogTitle>
							{initial ? "Edit Class Schedule" : "Create Class Schedule"}
						</DialogTitle>
						<DialogDescription className="text-xs">
							Assign a course, room UUID, optional lecturer, and weekly meeting
							time.
						</DialogDescription>
					</DialogHeader>

					<div className="flex flex-col gap-3">
						<div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
							<div className="flex flex-col gap-1.5">
								<Label htmlFor={courseIdField}>Course</Label>
								<select
									id={courseIdField}
									required
									value={courseId}
									onChange={(e) => setCourseId(e.target.value)}
									className={SELECT_CLASS}
								>
									<option value="">Select a course…</option>
									{courses.map((c) => (
										<option key={c.id} value={c.id}>
											{c.code} · {c.name}
										</option>
									))}
								</select>
							</div>
							<div className="flex flex-col gap-1.5">
								<Label htmlFor={lecturerIdField}>Lecturer (optional)</Label>
								<select
									id={lecturerIdField}
									value={lecturerId}
									onChange={(e) => setLecturerId(e.target.value)}
									className={SELECT_CLASS}
								>
									<option value="">Unassigned</option>
									{lecturers.map((l) => (
										<option key={l.id} value={l.id}>
											{l.lecturer_id} · {l.name}
										</option>
									))}
								</select>
							</div>
						</div>

						<div className="flex flex-col gap-1.5">
							<Label htmlFor={roomIdField}>Room UUID</Label>
							<Input
								id={roomIdField}
								list={roomDatalistId}
								required
								value={roomId}
								onChange={(e) => setRoomId(e.target.value)}
								placeholder="Room UUID"
							/>
							<datalist id={roomDatalistId}>
								{roomIds.map((id) => (
									<option key={id} value={id} />
								))}
							</datalist>
							<p className="text-[11px] text-muted-foreground">
								A dedicated rooms list API is not yet exposed; suggestions are
								derived from existing schedules.
							</p>
						</div>

						<div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
							<div className="flex flex-col gap-1.5">
								<Label htmlFor={sectionField}>Section</Label>
								<Input
									id={sectionField}
									required
									value={section}
									onChange={(e) => setSection(e.target.value)}
								/>
							</div>
							<div className="flex flex-col gap-1.5">
								<Label htmlFor={termField}>Academic Term</Label>
								<Input
									id={termField}
									required
									value={academicTerm}
									onChange={(e) => setAcademicTerm(e.target.value)}
								/>
							</div>
							<div className="flex flex-col gap-1.5">
								<Label htmlFor={capField}>Max Capacity</Label>
								<Input
									id={capField}
									type="number"
									min={1}
									value={maxCapacity}
									onChange={(e) => setMaxCapacity(e.target.value)}
									placeholder="Optional"
								/>
							</div>
						</div>

						<div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
							<div className="flex flex-col gap-1.5">
								<Label htmlFor={dayField}>Day</Label>
								<select
									id={dayField}
									value={dayOfWeek}
									onChange={(e) => setDayOfWeek(e.target.value)}
									className={SELECT_CLASS}
								>
									{WEEKDAY_OPTIONS.map((d) => (
										<option key={d} value={d}>
											{d}
										</option>
									))}
								</select>
							</div>
							<div className="flex flex-col gap-1.5">
								<Label htmlFor={startField}>Start Time</Label>
								<Input
									id={startField}
									required
									value={startTime}
									onChange={(e) => setStartTime(e.target.value)}
									placeholder="09:00"
								/>
							</div>
							<div className="flex flex-col gap-1.5">
								<Label htmlFor={endField}>End Time</Label>
								<Input
									id={endField}
									required
									value={endTime}
									onChange={(e) => setEndTime(e.target.value)}
									placeholder="11:30"
								/>
							</div>
						</div>

						<div className="flex flex-col gap-1.5">
							<Label htmlFor={instructorField}>
								Instructor Display Name (optional)
							</Label>
							<Input
								id={instructorField}
								value={instructor}
								onChange={(e) => setInstructor(e.target.value)}
								placeholder="Dr. Siti Rahmawati"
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
							{initial ? "Save Changes" : "Create Schedule"}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}

export function ConfirmDeleteDialog({
	open,
	title,
	description,
	isPending,
	onOpenChange,
	onConfirm,
}: {
	open: boolean;
	title: string;
	description: string;
	isPending: boolean;
	onOpenChange: (open: boolean) => void;
	onConfirm: () => void;
}) {
	return (
		<AlertDialog open={open} onOpenChange={onOpenChange}>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle>{title}</AlertDialogTitle>
					<AlertDialogDescription>{description}</AlertDialogDescription>
				</AlertDialogHeader>
				<AlertDialogFooter>
					<AlertDialogCancel disabled={isPending}>Cancel</AlertDialogCancel>
					<AlertDialogAction
						disabled={isPending}
						onClick={onConfirm}
						className="bg-danger text-white hover:bg-danger/90"
					>
						{isPending ? "Deleting…" : "Delete"}
					</AlertDialogAction>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	);
}
