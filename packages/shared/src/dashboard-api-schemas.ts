import { z } from "zod";

// --- Health & Auth ---
export const pingResponseSchema = z.looseObject({
	message: z.string(),
});
export type PingResponse = z.output<typeof pingResponseSchema>;

export const employeeJobRoleSchema = z.enum([
	"finance",
	"academic_affairs",
	"student_affairs",
]);
export type EmployeeJobRole = z.output<typeof employeeJobRoleSchema>;

export const dashboardUserContextSchema = z.looseObject({
	userId: z.string(),
	username: z.string(),
	email: z.string(),
	displayName: z.string().nullish(),
	userType: z.string(),
	profileId: z.string().nullish(),
	jobRole: z.string().nullish(),
	department: z.string().nullish(),
	facultyId: z.string().nullish(),
	facultyCode: z.string().nullish(),
	facultyName: z.string().nullish(),
});
export type DashboardUserContext = z.output<typeof dashboardUserContextSchema>;

export const loginFinishResponseSchema = z.looseObject({
	status: z.string(),
	message: z.string().nullish(),
	sessionToken: z.string().min(1),
	user: dashboardUserContextSchema,
});
export type LoginFinishResponse = z.output<typeof loginFinishResponseSchema>;

export const logoutResponseSchema = z.looseObject({
	status: z.string().optional(),
	message: z.string().optional(),
	loggedOut: z.boolean().optional(),
	revoked: z.boolean().optional(),
});
export type LogoutResponse = z.output<typeof logoutResponseSchema>;

export const manualAttendanceStatusSchema = z.enum([
	"present",
	"late",
	"excused",
]);
export type ManualAttendanceStatus = z.output<
	typeof manualAttendanceStatusSchema
>;

export const sessionTypeSchema = z.enum(["lecture", "lab", "seminar"]);
export type SessionType = z.output<typeof sessionTypeSchema>;

// --- Public Registration Directory (Academic campus students view) ---
export const publicRegistrationStudentSchema = z.looseObject({
	id: z.string(),
	name: z.string(),
	username: z.string(),
	department: z.string().nullish(),
	userId: z.string().nullish(),
	email: z.string().nullish(),
	createdAt: z.string().nullish(),
	isRegistered: z.boolean().optional().default(false),
});
export type PublicRegistrationStudent = z.output<
	typeof publicRegistrationStudentSchema
>;
export const publicRegistrationStudentsListSchema = z.array(
	publicRegistrationStudentSchema,
);

// --- Academic Affairs Dashboard (snake_case models per backend handoff) ---
export const academicSummarySchema = z.looseObject({
	totalFaculties: z.number(),
	totalBuildings: z.number(),
	totalRooms: z.number(),
	totalCourses: z.number(),
	totalLecturers: z.number(),
	totalEmployees: z.number(),
	totalClassSchedules: z.number(),
	totalStudents: z.number(),
});
export type AcademicSummary = z.output<typeof academicSummarySchema>;

export const academicDeleteResponseSchema = z.looseObject({
	deleted: z.boolean(),
	id: z.string(),
});
export type AcademicDeleteResponse = z.output<
	typeof academicDeleteResponseSchema
>;

export const academicFacultySchema = z.looseObject({
	id: z.string(),
	code: z.string(),
	name: z.string(),
	building_id: z.string().nullish(),
	created_at: z.string().nullish(),
});
export type AcademicFaculty = z.output<typeof academicFacultySchema>;
export const academicFacultiesListSchema = z.array(academicFacultySchema);

export const academicCourseSchema = z.looseObject({
	id: z.string(),
	code: z.string(),
	name: z.string(),
	credits: z.number(),
	description: z.string().nullish(),
	faculty_id: z.string().nullish(),
	created_at: z.string().nullish(),
});
export type AcademicCourse = z.output<typeof academicCourseSchema>;
export const academicCoursesListSchema = z.array(academicCourseSchema);

export const academicLecturerSchema = z.looseObject({
	id: z.string(),
	lecturer_id: z.string(),
	name: z.string(),
	department: z.string().nullish(),
	faculty_id: z.string().nullish(),
	photo_url: z.string().nullish(),
	user_id: z.string().nullish(),
	created_at: z.string().nullish(),
});
export type AcademicLecturer = z.output<typeof academicLecturerSchema>;
export const academicLecturersListSchema = z.array(academicLecturerSchema);

export const academicEmployeeSchema = z.looseObject({
	id: z.string(),
	employee_id: z.string(),
	name: z.string(),
	department: z.string().nullish(),
	job_role: z.string(),
	faculty_id: z.string().nullish(),
	photo_url: z.string().nullish(),
	user_id: z.string().nullish(),
	created_at: z.string().nullish(),
});
export type AcademicEmployee = z.output<typeof academicEmployeeSchema>;
export const academicEmployeesListSchema = z.array(academicEmployeeSchema);

export const academicScheduleSchema = z.looseObject({
	id: z.string(),
	course_id: z.string().nullish(),
	room_id: z.string().nullish(),
	lecturer_id: z.string().nullish(),
	section: z.string().nullish(),
	session_type: sessionTypeSchema.nullish(),
	instructor: z.string().nullish(),
	day_of_week: z.string().nullish(),
	start_time: z.string().nullish(),
	end_time: z.string().nullish(),
	academic_term: z.string().nullish(),
	max_capacity: z.number().nullish(),
	created_at: z.string().nullish(),
});
export type AcademicSchedule = z.output<typeof academicScheduleSchema>;
export const academicSchedulesListSchema = z.array(academicScheduleSchema);

export const academicFacultyInputSchema = z.object({
	code: z.string().trim().min(1, "Faculty code is required"),
	name: z.string().trim().min(1, "Faculty name is required"),
	buildingId: z.string().trim().optional(),
});
export type AcademicFacultyInput = z.output<typeof academicFacultyInputSchema>;

export const academicCourseInputSchema = z.object({
	code: z.string().trim().min(1, "Course code is required"),
	name: z.string().trim().min(1, "Course name is required"),
	credits: z.coerce.number().int().positive("Credits must be positive"),
	description: z.string().trim().optional(),
	facultyId: z.string().trim().optional(),
});
export type AcademicCourseInput = z.output<typeof academicCourseInputSchema>;

export const academicLecturerInputSchema = z.object({
	lecturerId: z.string().trim().min(1, "Lecturer ID is required"),
	name: z.string().trim().min(1, "Name is required"),
	department: z.string().trim().optional(),
	facultyId: z.string().trim().optional(),
	photoUrl: z.string().trim().optional(),
});
export type AcademicLecturerInput = z.output<
	typeof academicLecturerInputSchema
>;

export const academicEmployeeInputSchema = z
	.object({
		employeeId: z.string().trim().min(1, "Employee ID is required"),
		name: z.string().trim().min(1, "Name is required"),
		department: z.string().trim().optional(),
		jobRole: employeeJobRoleSchema,
		facultyId: z.string().trim().optional(),
		photoUrl: z.string().trim().optional(),
	})
	.refine(
		(val) =>
			val.jobRole !== "student_affairs" ||
			(typeof val.facultyId === "string" && val.facultyId.trim().length > 0),
		{
			message: "Student Affairs employees must be assigned to a faculty.",
			path: ["facultyId"],
		},
	);
export type AcademicEmployeeInput = z.output<
	typeof academicEmployeeInputSchema
>;

export const academicScheduleInputSchema = z.object({
	courseId: z.uuid("Select a valid course UUID"),
	roomId: z.uuid("Enter a valid room UUID"),
	lecturerId: z.string().trim().optional(),
	section: z.string().trim().min(1, "Section is required"),
	sessionType: sessionTypeSchema.optional(),
	instructor: z.string().trim().optional(),
	dayOfWeek: z.string().trim().min(1, "Day of week is required"),
	startTime: z.string().trim().min(1, "Start time is required"),
	endTime: z.string().trim().min(1, "End time is required"),
	academicTerm: z.string().trim().min(1, "Academic term is required"),
	maxCapacity: z.coerce.number().int().positive().optional(),
});
export type AcademicScheduleInput = z.output<
	typeof academicScheduleInputSchema
>;

// --- Student Affairs Dashboard ---
export const studentAffairsSummarySchema = z.looseObject({
	facultyId: z.string().nullish(),
	facultyCode: z.string().nullish(),
	facultyName: z.string().nullish(),
	totalStudents: z.number(),
	registeredStudents: z.number(),
	totalCourses: z.number(),
	totalEnrollments: z.number(),
	totalAttendances: z.number(),
});
export type StudentAffairsSummary = z.output<
	typeof studentAffairsSummarySchema
>;

export const studentAffairsStudentSchema = z.looseObject({
	id: z.string(),
	studentId: z.string(),
	name: z.string(),
	department: z.string().nullish(),
	facultyId: z.string().nullish(),
	photoUrl: z.string().nullish(),
	userId: z.string().nullish(),
	isRegistered: z.boolean().optional().default(false),
	enrolledCourses: z.number().optional().default(0),
	attendanceCount: z.number().optional().default(0),
	createdAt: z.string().nullish(),
});
export type StudentAffairsStudent = z.output<
	typeof studentAffairsStudentSchema
>;
export const studentAffairsStudentsListSchema = z.array(
	studentAffairsStudentSchema,
);

export const studentAffairsStudentInputSchema = z.object({
	studentId: z.string().trim().min(1, "Student ID is required"),
	name: z.string().trim().min(1, "Name is required"),
	department: z.string().trim().optional(),
	photoUrl: z.string().trim().optional(),
});
export type StudentAffairsStudentInput = z.output<
	typeof studentAffairsStudentInputSchema
>;

export const studentAffairsEnrollmentSchema = z.looseObject({
	id: z.string().optional(),
	studentId: z.string().optional(),
	classScheduleId: z.string().optional(),
	scheduleId: z.string().optional(),
	courseCode: z.string().nullish(),
	courseName: z.string().nullish(),
	section: z.string().nullish(),
	roomCode: z.string().nullish(),
	dayOfWeek: z.string().nullish(),
	startTime: z.string().nullish(),
	endTime: z.string().nullish(),
	academicTerm: z.string().nullish(),
	instructor: z.string().nullish(),
	status: z.string().nullish(),
	enrolledAt: z.string().nullish(),
});
export type StudentAffairsEnrollment = z.output<
	typeof studentAffairsEnrollmentSchema
>;
export const studentAffairsEnrollmentsListSchema = z.array(
	studentAffairsEnrollmentSchema,
);

export const studentAffairsDropResponseSchema = z.looseObject({
	dropped: z.boolean(),
	studentId: z.string(),
	classScheduleId: z.string(),
});
export type StudentAffairsDropResponse = z.output<
	typeof studentAffairsDropResponseSchema
>;

export const studentAffairsAttendanceRowSchema = z.looseObject({
	id: z.string().optional(),
	studentId: z.string().nullish(),
	studentBadgeId: z.string().nullish(),
	studentName: z.string().nullish(),
	name: z.string().nullish(),
	classScheduleId: z.string().nullish(),
	scheduleId: z.string().nullish(),
	courseCode: z.string().nullish(),
	courseName: z.string().nullish(),
	section: z.string().nullish(),
	roomCode: z.string().nullish(),
	room: z.string().nullish(),
	sessionDate: z.string().nullish(),
	checkedInAt: z.string().nullish(),
});
export type StudentAffairsAttendanceRow = z.output<
	typeof studentAffairsAttendanceRowSchema
>;
export const studentAffairsAttendanceListSchema = z.array(
	studentAffairsAttendanceRowSchema,
);

// --- Lecturer Dashboard ---
export const lecturerSummarySchema = z.looseObject({
	lecturerId: z.string().nullish(),
	lecturerName: z.string().nullish(),
	facultyId: z.string().nullish(),
	facultyCode: z.string().nullish(),
	facultyName: z.string().nullish(),
	totalSchedules: z.number(),
	totalEnrolled: z.number(),
	totalAttendances: z.number(),
});
export type LecturerSummary = z.output<typeof lecturerSummarySchema>;

export const lecturerScheduleSchema = z.looseObject({
	id: z.string().optional(),
	scheduleId: z.string().optional(),
	courseId: z.string().nullish(),
	courseCode: z.string().nullish(),
	courseName: z.string().nullish(),
	section: z.string().nullish(),
	roomId: z.string().nullish(),
	roomCode: z.string().nullish(),
	buildingName: z.string().nullish(),
	dayOfWeek: z.string().nullish(),
	startTime: z.string().nullish(),
	endTime: z.string().nullish(),
	academicTerm: z.string().nullish(),
	maxCapacity: z.number().nullish(),
	enrolledCount: z.number().nullish(),
	attendanceCount: z.number().nullish(),
});
export type LecturerSchedule = z.output<typeof lecturerScheduleSchema>;
export const lecturerSchedulesListSchema = z.array(lecturerScheduleSchema);

export const lecturerScheduleStudentSchema = z.looseObject({
	studentId: z.string(),
	studentBadgeId: z.string().nullish(),
	name: z.string(),
	department: z.string().nullish(),
	photoUrl: z.string().nullish(),
	isRegistered: z.boolean().optional().default(false),
	enrolledAt: z.string().nullish(),
	attendanceCount: z.number().optional().default(0),
});
export type LecturerScheduleStudent = z.output<
	typeof lecturerScheduleStudentSchema
>;
export const lecturerScheduleStudentsListSchema = z.array(
	lecturerScheduleStudentSchema,
);

export const lecturerAttendanceStudentSchema = z.looseObject({
	studentId: z.string(),
	studentBadgeId: z.string().nullish(),
	name: z.string(),
	department: z.string().nullish(),
	status: z.enum(["present", "absent"]),
	attendanceId: z.string().nullish(),
	checkedInAt: z.string().nullish(),
});
export type LecturerAttendanceStudent = z.output<
	typeof lecturerAttendanceStudentSchema
>;

export const lecturerAttendanceSheetSchema = z.looseObject({
	scheduleId: z.string(),
	sessionDate: z.string(),
	total: z.number(),
	present: z.number(),
	absent: z.number(),
	students: z.array(lecturerAttendanceStudentSchema),
});
export type LecturerAttendanceSheet = z.output<
	typeof lecturerAttendanceSheetSchema
>;

export const lecturerMarkAttendanceResultSchema = z.looseObject({
	id: z.string(),
	scheduleId: z.string(),
	studentId: z.string(),
	sessionDate: z.string(),
	checkedInAt: z.string(),
	status: manualAttendanceStatusSchema.optional(),
	verificationMethod: z.string().optional(),
	recordedByUserId: z.string().nullish(),
});
export type LecturerMarkAttendanceResult = z.output<
	typeof lecturerMarkAttendanceResultSchema
>;

export const lecturerDeleteAttendanceResultSchema = z.looseObject({
	deleted: z.boolean(),
});
export type LecturerDeleteAttendanceResult = z.output<
	typeof lecturerDeleteAttendanceResultSchema
>;

// --- Public Demo Catalog (schedule picker helper) ---
export const publicCatalogScheduleSchema = z.looseObject({
	id: z.string(),
	courseCode: z.string(),
	courseName: z.string(),
	section: z.string(),
	dayOfWeek: z.string(),
	startTime: z.string(),
	endTime: z.string(),
});
export type PublicCatalogSchedule = z.output<
	typeof publicCatalogScheduleSchema
>;

export const publicCatalogRoomSchema = z.looseObject({
	code: z.string(),
	floor: z.number().int(),
	roomNumber: z.string(),
	buildingCode: z.string(),
	buildingName: z.string(),
	facultyCode: z.string().nullish(),
	facultyName: z.string().nullish(),
	schedules: z.array(publicCatalogScheduleSchema),
});
export type PublicCatalogRoom = z.output<typeof publicCatalogRoomSchema>;
export const publicCatalogListSchema = z.array(publicCatalogRoomSchema);
