import { z } from "zod";

export const dataSourceSchema = z.enum(["live", "fallback"]);
export type DataSourceKind = z.output<typeof dataSourceSchema>;

export function withDataSourceSchema<TSchema extends z.ZodType>(
	dataSchema: TSchema,
) {
	return z.object({
		data: dataSchema,
		source: dataSourceSchema,
		syncedAt: z.string(),
	});
}

export const facultyCodeSchema = z.enum([
	"FCS",
	"FEB",
	"FIB",
	"FTE",
	"FBM",
	"FTI",
]);
export type FacultyCode = z.output<typeof facultyCodeSchema>;

export const trendDirectionSchema = z.enum(["up", "down", "flat"]);
export type TrendDirection = z.output<typeof trendDirectionSchema>;

export const statTileSchema = z.object({
	id: z.string(),
	label: z.string(),
	value: z.string(),
	unit: z.string(),
	delta: z.string(),
	deltaDirection: trendDirectionSchema,
	deltaTone: z.enum(["positive", "negative", "warning", "neutral"]),
	footerLabel: z.string(),
	footerValue: z.string(),
	sparkline: z.array(z.number()),
	progressPercent: z.number().min(0).max(100).optional(),
});
export type StatTileData = z.output<typeof statTileSchema>;

// --- Screen 1: Overview ---
export const hourlyAttendancePointSchema = z.object({
	hour: z.string(),
	morning: z.number().min(0).max(100),
	labs: z.number().min(0).max(100),
	seminars: z.number().min(0).max(100),
});
export type HourlyAttendancePoint = z.output<
	typeof hourlyAttendancePointSchema
>;

export const facultyComplianceItemSchema = z.object({
	code: facultyCodeSchema,
	name: z.string(),
	buildingCode: z.string(),
	buildingName: z.string(),
	rate: z.number().min(0).max(100),
	deltaWeek: z.number(),
	enrolled: z.number().int().nonnegative(),
	roomsCount: z.number().int().nonnegative(),
	passkeyRate: z.number().min(0).max(100),
});
export type FacultyComplianceItem = z.output<
	typeof facultyComplianceItemSchema
>;

export const dashboardOverviewSchema = z.object({
	termLabel: z.string(),
	dateLabel: z.string(),
	timezoneLabel: z.string(),
	selectedFaculty: z.string().nullable(),
	operationalStatus: z.string(),
	advisory: z.object({
		title: z.string(),
		badge: z.string(),
		message: z.string(),
		actionLabel: z.string(),
		actionHref: z.string(),
	}),
	stats: z.array(statTileSchema),
	hourlyCurve: z.array(hourlyAttendancePointSchema),
	peakDensityLabel: z.string(),
	systemStateLabel: z.string(),
	faculties: z.array(facultyComplianceItemSchema),
	targetBenchmark: z.number(),
});
export type DashboardOverviewData = z.output<typeof dashboardOverviewSchema>;
export const dashboardOverviewResponseSchema = withDataSourceSchema(
	dashboardOverviewSchema,
);

// --- Screen 2: Schedule ---
export const scheduleCategorySchema = z.enum(["lecture", "lab", "seminar"]);
export type ScheduleCategory = z.output<typeof scheduleCategorySchema>;

export const scheduleStateSchema = z.enum([
	"active",
	"variance",
	"scheduled",
	"completed",
]);
export type ScheduleOperationalState = z.output<typeof scheduleStateSchema>;

export const scheduleSessionItemSchema = z.object({
	sessionId: z.string(),
	courseCode: z.string(),
	courseName: z.string(),
	section: z.string(),
	instructor: z.string(),
	roomCode: z.string(),
	buildingCode: z.string(),
	buildingName: z.string(),
	facultyCode: facultyCodeSchema,
	category: scheduleCategorySchema,
	dayOfWeek: z.string(),
	startTime: z.string(),
	endTime: z.string(),
	durationMinutes: z.number().int().positive(),
	checkedInCount: z.number().int().nonnegative(),
	enrolledCount: z.number().int().nonnegative(),
	capacity: z.number().int().positive(),
	yieldPercent: z.number().min(0).max(100).nullable(),
	state: scheduleStateSchema,
	isFlagged: z.boolean(),
	stateLabel: z.string(),
	note: z.string(),
});
export type ScheduleSessionItem = z.output<typeof scheduleSessionItemSchema>;

export const roomTerminalLoadSchema = z.object({
	roomCode: z.string(),
	buildingCode: z.string(),
	loadPercent: z.number().min(0).max(100),
	tone: z.enum(["primary", "warning", "success"]),
});

export const scheduleDayHeaderSchema = z.object({
	dayName: z.string(),
	shortLabel: z.string(),
	date: z.string(),
	isToday: z.boolean(),
	isSelected: z.boolean(),
});

export const dashboardScheduleSchema = z.object({
	termLabel: z.string(),
	weekLabel: z.string(),
	monthLabel: z.string(),
	enrolledActive: z.number().int().nonnegative(),
	windowTitle: z.string(),
	targetRate: z.number(),
	currentRate: z.number(),
	varianceRate: z.number(),
	windowClosesIn: z.string(),
	timezoneLabel: z.string(),
	selectedDay: z.string(),
	dayHeaders: z.array(scheduleDayHeaderSchema),
	timeSlots: z.array(z.string()),
	roomLoads: z.array(roomTerminalLoadSchema),
	sessions: z.array(scheduleSessionItemSchema),
	selectedDaySessionCount: z.number().int().nonnegative(),
	totalSessionsCount: z.number().int().nonnegative(),
});
export type DashboardScheduleData = z.output<typeof dashboardScheduleSchema>;
export const dashboardScheduleResponseSchema = withDataSourceSchema(
	dashboardScheduleSchema,
);

// --- Screen 3: Analytics ---
export const weeklyTrendPointSchema = z.object({
	week: z.string(),
	currentRate: z.number().min(0).max(100),
	priorRate: z.number().min(0).max(100),
	targetRate: z.number().min(0).max(100),
	absences: z.number().int().nonnegative(),
});
export type WeeklyTrendPoint = z.output<typeof weeklyTrendPointSchema>;

export const absenceShareGroupSchema = z.object({
	id: z.string(),
	label: z.string(),
	subtitle: z.string(),
	percent: z.number().min(0).max(100),
	count: z.number().int().nonnegative(),
	tone: z.enum(["primary", "tertiary", "secondary"]),
});

export const departmentBreakdownRowSchema = z.object({
	id: z.string(),
	facultyCode: facultyCodeSchema,
	department: z.string(),
	buildingCode: z.string(),
	buildingName: z.string(),
	status: z.enum(["target_met", "warning", "critical"]),
	statusLabel: z.string(),
	enrolled: z.number().int().nonnegative(),
	rate: z.number().min(0).max(100),
	absences: z.number().int().nonnegative(),
	passkeyRate: z.number().min(0).max(100),
	chairName: z.string(),
	chairInitials: z.string(),
});
export type DepartmentBreakdownRow = z.output<
	typeof departmentBreakdownRowSchema
>;

export const dashboardAnalyticsSchema = z.object({
	termCode: z.string(),
	termLabel: z.string(),
	enrolledTotal: z.number().int().nonnegative(),
	scope: z.string(),
	belowTargetCount: z.number().int().nonnegative(),
	criticalCount: z.number().int().nonnegative(),
	stats: z.array(statTileSchema),
	weeklyTrend: z.array(weeklyTrendPointSchema),
	absenceTotal: z.number().int().nonnegative(),
	absenceGroups: z.array(absenceShareGroupSchema),
	departments: z.array(departmentBreakdownRowSchema),
	syncLatencyMs: z.number().int().nonnegative(),
	snapshotHash: z.string(),
});
export type DashboardAnalyticsData = z.output<typeof dashboardAnalyticsSchema>;
export const dashboardAnalyticsResponseSchema = withDataSourceSchema(
	dashboardAnalyticsSchema,
);

// --- Screen 6: Attendance Log Hub ---
export const attendanceHubRowSchema = z.object({
	sessionId: z.string(),
	courseCode: z.string(),
	section: z.string(),
	courseName: z.string(),
	roomCode: z.string(),
	buildingName: z.string(),
	capacity: z.number().int().positive(),
	facultyCode: facultyCodeSchema,
	facultyName: z.string(),
	instructor: z.string(),
	attendingCount: z.number().int().nonnegative(),
	enrolledCount: z.number().int().nonnegative(),
	rate: z.number().min(0).max(100),
	scheduleLabel: z.string(),
	status: z.enum(["active", "audit_pending", "completed", "scheduled"]),
	statusLabel: z.string(),
	anomalyReason: z.string().nullable(),
});
export type AttendanceHubRow = z.output<typeof attendanceHubRowSchema>;

export const dashboardAttendanceHubSchema = z.object({
	streamVersion: z.string(),
	date: z.string(),
	dateLabel: z.string(),
	weekLabel: z.string(),
	kpis: z.object({
		totalLogsToday: z.number().int().nonnegative(),
		logsDelta: z.string(),
		peakTimeLabel: z.string(),
		logsProgressPercent: z.number().min(0).max(100),
		webAuthnHandshakes: z.number().int().nonnegative(),
		handshakeRate: z.string(),
		platformCount: z.number().int().nonnegative(),
		roamingCount: z.number().int().nonnegative(),
		manualOverrideCount: z.number().int().nonnegative(),
		flaggedAnomalies: z.number().int().nonnegative(),
		anomalyRate: z.string(),
		signCountWarnings: z.number().int().nonnegative(),
		duplicateTapCount: z.number().int().nonnegative(),
		avgLatencyMs: z.number().int().nonnegative(),
		activeRooms: z.number().int().nonnegative(),
		totalRooms: z.number().int().nonnegative(),
		packetDropLabel: z.string(),
	}),
	rows: z.array(attendanceHubRowSchema),
	pagination: z.object({
		page: z.number().int().positive(),
		pageSize: z.number().int().positive(),
		totalItems: z.number().int().nonnegative(),
		totalPages: z.number().int().positive(),
	}),
});
export type DashboardAttendanceHubData = z.output<
	typeof dashboardAttendanceHubSchema
>;
export const dashboardAttendanceHubResponseSchema = withDataSourceSchema(
	dashboardAttendanceHubSchema,
);

// --- Screen 4: Session Log ---
export const histogramBucketSchema = z.object({
	timeLabel: z.string(),
	onTime: z.number().int().nonnegative(),
	late: z.number().int().nonnegative(),
	absent: z.number().int().nonnegative(),
	tooltip: z.string(),
});
export type HistogramBucket = z.output<typeof histogramBucketSchema>;

export const sessionLedgerStudentSchema = z.object({
	studentUuid: z.string(),
	studentId: z.string(),
	name: z.string(),
	initials: z.string(),
	photoUrl: z.string().nullable(),
	department: z.string(),
	authenticatorType: z.string(),
	checkedInAt: z.string().nullable(),
	status: z.enum(["present", "late", "absent", "excused"]),
	statusLabel: z.string(),
	lateMinutes: z.number().int().nonnegative().nullable(),
	verificationHash: z.string().nullable(),
	signCount: z.number().int().nonnegative().nullable(),
});
export type SessionLedgerStudent = z.output<typeof sessionLedgerStudentSchema>;

export const dashboardSessionLogSchema = z.object({
	sessionId: z.string(),
	courseCode: z.string(),
	courseName: z.string(),
	section: z.string(),
	instructor: z.string(),
	roomCode: z.string(),
	buildingName: z.string(),
	terminalId: z.string(),
	dateLabel: z.string(),
	samplingWindow: z.string(),
	streamActive: z.boolean(),
	verificationBadge: z.string(),
	summary: z.object({
		present: z.number().int().nonnegative(),
		late: z.number().int().nonnegative(),
		absent: z.number().int().nonnegative(),
		enrolled: z.number().int().nonnegative(),
		quorumPercent: z.number().min(0).max(100),
	}),
	histogram: z.array(histogramBucketSchema),
	telemetry: z.array(
		z.object({
			label: z.string(),
			value: z.string(),
			tone: z.enum(["default", "primary", "success", "warning"]).optional(),
		}),
	),
	gatewayHealth: z.object({
		hardwareRev: z.string(),
		packetDropLabel: z.string(),
		healthPercent: z.number().min(0).max(100),
		handshakeLatency: z.string(),
		uptime: z.string(),
		verifiedByLabel: z.string(),
	}),
	students: z.array(sessionLedgerStudentSchema),
	totalVerified: z.number().int().nonnegative(),
});
export type DashboardSessionLogData = z.output<
	typeof dashboardSessionLogSchema
>;
export const dashboardSessionLogResponseSchema = withDataSourceSchema(
	dashboardSessionLogSchema,
);

// --- Supporting Directory: Students List ---
export const dashboardStudentSummarySchema = z.object({
	id: z.string(),
	studentId: z.string(),
	name: z.string(),
	initials: z.string(),
	photoUrl: z.string().nullable(),
	email: z.string(),
	facultyCode: facultyCodeSchema,
	facultyName: z.string(),
	cohort: z.string(),
	passkeyRegistered: z.boolean(),
	attendanceRate: z.number().min(0).max(100),
	enrolledCourses: z.number().int().nonnegative(),
	lastCheckInAt: z.string().nullable(),
	status: z.enum(["good_standing", "warning", "pending_passkey"]),
	statusLabel: z.string(),
});
export type DashboardStudentSummary = z.output<
	typeof dashboardStudentSummarySchema
>;

export const dashboardStudentsListSchema = z.object({
	totalCount: z.number().int().nonnegative(),
	registeredCount: z.number().int().nonnegative(),
	averageRate: z.number().min(0).max(100),
	warningCount: z.number().int().nonnegative(),
	students: z.array(dashboardStudentSummarySchema),
});
export type DashboardStudentsListData = z.output<
	typeof dashboardStudentsListSchema
>;
export const dashboardStudentsListResponseSchema = withDataSourceSchema(
	dashboardStudentsListSchema,
);

// --- Screen 5: Student Profile ---
export const studentCourseBreakdownSchema = z.object({
	sessionId: z.string(),
	courseCode: z.string(),
	courseName: z.string(),
	instructor: z.string(),
	sessionsTotal: z.number().int().nonnegative(),
	attended: z.number().int().nonnegative(),
	rate: z.number().min(0).max(100),
	status: z.enum(["excellent", "good_standing", "warning", "critical"]),
	statusLabel: z.string(),
});

export const studentAttendanceEntrySchema = z.object({
	id: z.string(),
	sessionId: z.string(),
	title: z.string(),
	location: z.string(),
	timeLabel: z.string(),
	dateLabel: z.string(),
	status: z.enum(["present", "late", "excused", "absent"]),
	statusLabel: z.string(),
});

export const studentActivityItemSchema = z.object({
	id: z.string(),
	actor: z.string(),
	timeAgo: z.string(),
	summary: z.string(),
	detail: z.string(),
	tone: z.enum(["success", "warning", "tertiary", "primary"]),
});

export const dashboardStudentProfileSchema = z.object({
	student: z.object({
		id: z.string(),
		studentId: z.string(),
		name: z.string(),
		initials: z.string(),
		photoUrl: z.string().nullable(),
		email: z.string(),
		facultyCode: facultyCodeSchema,
		facultyName: z.string(),
		programLabel: z.string(),
		roomLabel: z.string(),
		advisor: z.string(),
		passkeyRegistered: z.boolean(),
		passkeyLabel: z.string(),
		academicStatusLabel: z.string(),
		attendanceRate: z.number().min(0).max(100),
		excusedCount: z.number().int().nonnegative(),
		creditsCompleted: z.number().int().nonnegative(),
	}),
	stats: z.array(statTileSchema),
	courses: z.array(studentCourseBreakdownSchema),
	recentLogs: z.array(studentAttendanceEntrySchema),
	adminProfile: z.array(
		z.object({
			label: z.string(),
			value: z.string(),
			mono: z.boolean().optional(),
			tone: z.enum(["default", "success", "warning", "primary"]).optional(),
		}),
	),
	timeline: z.array(studentActivityItemSchema),
	authenticator: z.object({
		status: z.enum(["active", "pending"]),
		label: z.string(),
		detail: z.string(),
		rpId: z.string(),
		signCount: z.number().int().nonnegative(),
		lastVerifiedAt: z.string().nullable(),
	}),
});
export type DashboardStudentProfileData = z.output<
	typeof dashboardStudentProfileSchema
>;
export const dashboardStudentProfileResponseSchema = withDataSourceSchema(
	dashboardStudentProfileSchema,
);
