import {
	academicCoursesListSchema,
	academicFacultiesListSchema,
	academicSchedulesListSchema,
	academicSummarySchema,
	type DashboardUserContext,
	dashboardUserContextSchema,
	type LecturerSchedule,
	lecturerAttendanceSheetSchema,
	lecturerScheduleStudentsListSchema,
	lecturerSchedulesListSchema,
	lecturerSummarySchema,
	publicCatalogListSchema,
	publicRegistrationStudentsListSchema,
	studentAffairsAttendanceListSchema,
	studentAffairsEnrollmentsListSchema,
	studentAffairsStudentsListSchema,
	studentAffairsSummarySchema,
} from "@appsensi/shared/dashboard-api-schemas";
import type {
	AttendanceHubRow,
	DashboardAttendanceHubData,
	DashboardOverviewData,
	DashboardScheduleData,
	DashboardSessionLogData,
	DashboardStudentProfileData,
	DashboardStudentSummary,
	DashboardStudentsListData,
	DashboardViewRole,
	FilterOption,
	OverviewBreakdownItem,
	ScheduleSessionItem,
	SessionLedgerStudent,
} from "@appsensi/shared/dashboard-schemas";
import {
	dashboardOverviewSchema,
	dashboardSessionLogSchema,
	dashboardStudentProfileSchema,
} from "@appsensi/shared/dashboard-schemas";
import { formatDisplayDate, todaySessionDate } from "@appsensi/shared/date";
import {
	type FallbackResult,
	fetchAppsensiServer,
} from "@appsensi/shared/server-client";
import { TRPCError } from "@trpc/server";
import {
	getFallbackAttendanceHub,
	getFallbackOverview,
	getFallbackSchedule,
	getFallbackSessionLog,
	getFallbackStudentProfile,
	getFallbackStudents,
} from "./fallback-data";

const TERM_LABEL = "2026/2027-Odd · Week 12";
const DAY_ORDER = [
	"Monday",
	"Tuesday",
	"Wednesday",
	"Thursday",
	"Friday",
] as const;

export function resolveUserRole(
	user: DashboardUserContext,
): DashboardViewRole | null {
	if (user.userType === "lecturer") return "lecturer";
	if (user.userType === "employee" && user.jobRole === "student_affairs") {
		return "admin";
	}
	if (user.userType === "employee" && user.jobRole === "academic_affairs") {
		return "academic";
	}
	return null;
}

export async function resolveDashboardRoleAndUser(
	sessionToken?: string,
	previewRole?: DashboardViewRole,
): Promise<{
	user: DashboardUserContext | null;
	role: DashboardViewRole;
	isAuthenticated: boolean;
}> {
	if (sessionToken) {
		try {
			const user = await fetchAppsensiServer({
				path: "/dashboard/me",
				sessionToken,
				schema: dashboardUserContextSchema,
				fallbackError: "Failed to load user context",
			});
			return {
				user,
				role: resolveUserRole(user) ?? "academic",
				isAuthenticated: true,
			};
		} catch (error) {
			if (
				error instanceof TRPCError &&
				(error.code === "UNAUTHORIZED" ||
					(error.code === "INTERNAL_SERVER_ERROR" &&
						error.message.startsWith("Cannot reach appsensi-server")))
			) {
				return {
					user: null,
					role: previewRole ?? "academic",
					isAuthenticated: false,
				};
			}
			throw error;
		}
	}

	return {
		user: null,
		role: previewRole ?? "academic",
		isAuthenticated: false,
	};
}

function isFallbackableError(error: unknown): boolean {
	return (
		error instanceof TRPCError &&
		(error.code === "NOT_FOUND" ||
			error.code === "NOT_IMPLEMENTED" ||
			(error.code === "INTERNAL_SERVER_ERROR" &&
				error.message.startsWith("Cannot reach appsensi-server")))
	);
}

function initialsOf(name: string): string {
	const parts = name.trim().split(/\s+/).filter(Boolean);
	if (parts.length >= 2) {
		return `${parts[0]?.[0] ?? ""}${parts[1]?.[0] ?? ""}`.toUpperCase();
	}
	return name.trim().slice(0, 2).toUpperCase() || "ST";
}

function scheduleKey(s: LecturerSchedule): string {
	return s.scheduleId ?? s.id ?? "";
}

function buildHourlyCurve(times: readonly (string | null | undefined)[]) {
	const buckets = [
		{ hour: "08:00", morning: 0, labs: 0, seminars: 0 },
		{ hour: "10:00", morning: 0, labs: 0, seminars: 0 },
		{ hour: "12:00", morning: 0, labs: 0, seminars: 0 },
		{ hour: "14:00", morning: 0, labs: 0, seminars: 0 },
		{ hour: "16:00", morning: 0, labs: 0, seminars: 0 },
		{ hour: "18:00", morning: 0, labs: 0, seminars: 0 },
	];
	for (const time of times) {
		const h = Number.parseInt((time ?? "09:00").split(":")[0] ?? "9", 10);
		const idx =
			h < 9 ? 0 : h < 11 ? 1 : h < 13 ? 2 : h < 15 ? 3 : h < 17 ? 4 : 5;
		const bucket = buckets[idx];
		if (bucket) {
			bucket.morning = Math.min(100, bucket.morning + 25);
			bucket.labs = Math.min(100, bucket.labs + 15);
			bucket.seminars = Math.min(100, bucket.seminars + 10);
		}
	}
	return buckets;
}

function inferFacultyFromUsername(username: string): string {
	const parts = username.split("-");
	return parts[1]?.toUpperCase() || "GEN";
}

function makeDayHeaders(selectedDay: string) {
	return DAY_ORDER.map((dayName, idx) => ({
		dayName,
		shortLabel: `${dayName.slice(0, 3)} ${idx + 1}`,
		date: todaySessionDate(),
		isToday: dayName === "Wednesday",
		isSelected: dayName === selectedDay,
	}));
}

function live<T>(data: T): FallbackResult<T> {
	return { data, source: "live", syncedAt: new Date().toISOString() };
}

function fallbackResult<T>(data: T): FallbackResult<T> {
	return { data, source: "fallback", syncedAt: new Date().toISOString() };
}

export async function loadOverviewData({
	sessionToken,
	previewRole,
	filter,
}: {
	sessionToken?: string;
	previewRole?: DashboardViewRole;
	filter?: string;
}): Promise<FallbackResult<DashboardOverviewData>> {
	const { user, role, isAuthenticated } = await resolveDashboardRoleAndUser(
		sessionToken,
		previewRole,
	);
	const cleanFilter = filter?.trim() || null;

	if (!isAuthenticated || !sessionToken) {
		return fallbackResult(
			getFallbackOverview({ role, filter: cleanFilter ?? undefined }),
		);
	}

	try {
		if (role === "lecturer") {
			const [summary, schedules] = await Promise.all([
				fetchAppsensiServer({
					path: "/dashboard/lecturer/summary",
					sessionToken,
					schema: lecturerSummarySchema,
					fallbackError: "Failed to load lecturer summary",
				}),
				fetchAppsensiServer({
					path: "/dashboard/lecturer/schedules",
					sessionToken,
					schema: lecturerSchedulesListSchema,
					fallbackError: "Failed to load lecturer schedules",
				}),
			]);

			const optionsMap = new Map<string, FilterOption>();
			for (const s of schedules) {
				const code = s.courseCode?.trim();
				if (code && !optionsMap.has(code)) {
					optionsMap.set(code, { value: code, label: code });
				}
			}
			const filterOptions = Array.from(optionsMap.values());
			const activeCode =
				cleanFilter &&
				filterOptions.some(
					(o) => o.value.toLowerCase() === cleanFilter.toLowerCase(),
				)
					? cleanFilter
					: null;
			const filtered = activeCode
				? schedules.filter(
						(s) =>
							(s.courseCode ?? "").toLowerCase() === activeCode.toLowerCase(),
					)
				: schedules;

			const breakdownItems: OverviewBreakdownItem[] = filtered.map((s) => {
				const enrolled = s.enrolledCount ?? 0;
				const attendances = s.attendanceCount ?? 0;
				const rate =
					enrolled > 0
						? Math.min(100, Number(((attendances / enrolled) * 100).toFixed(1)))
						: 0;
				return {
					key: scheduleKey(s) || s.courseCode || "course",
					code: s.courseCode ?? "COURSE",
					name: s.courseName ?? "Class Schedule",
					metaLabel: `${enrolled} enrolled · ${attendances} check-ins · ${s.roomCode ?? "TBD"}`,
					rate,
					deltaWeek: 0,
					enrolled,
				};
			});

			const totalEnrolled = activeCode
				? filtered.reduce((acc, s) => acc + (s.enrolledCount ?? 0), 0)
				: summary.totalEnrolled;
			const totalAttendances = activeCode
				? filtered.reduce((acc, s) => acc + (s.attendanceCount ?? 0), 0)
				: summary.totalAttendances;
			const avgRate =
				breakdownItems.length > 0
					? breakdownItems.reduce((sum, i) => sum + i.rate, 0) /
						breakdownItems.length
					: 0;

			return live({
				role: "lecturer",
				scopeLabel: summary.lecturerName
					? `Lecturer · ${summary.lecturerName}`
					: "Lecturer · Taught Courses",
				filterMode: "code",
				filterLabel: "Code",
				selectedFilter: activeCode,
				filterOptions,
				termLabel: TERM_LABEL,
				dateLabel: formatDisplayDate(todaySessionDate()),
				timezoneLabel: "WIB UTC+07:00",
				stats: [
					{
						id: "attendance-rate",
						label: activeCode ? `${activeCode} Rate` : "Course Attendance",
						value: `${avgRate.toFixed(1)}%`,
						unit: "AVG",
						delta: "LIVE",
						deltaDirection: "flat",
						deltaTone: "neutral",
						footerLabel: "vs daily target",
						footerValue: "90.0% Target",
						sparkline: [avgRate, avgRate, avgRate, avgRate],
					},
					{
						id: "taught-schedules",
						label: "Taught Schedules",
						value: String(filtered.length),
						unit: "CLASSES",
						delta: `${summary.totalSchedules}`,
						deltaDirection: "flat",
						deltaTone: "neutral",
						footerLabel: "assigned total",
						footerValue: "Lecturer Scope",
						sparkline: [filtered.length || 1],
					},
					{
						id: "enrolled-students",
						label: "Taught Students",
						value: totalEnrolled.toLocaleString("en-US"),
						unit: "REGS",
						delta: "LIVE",
						deltaDirection: "flat",
						deltaTone: "neutral",
						footerLabel: "enrolled total",
						footerValue: summary.facultyCode ?? "Assigned",
						sparkline: [totalEnrolled || 1],
					},
					{
						id: "total-checkins",
						label: "Total Check-Ins",
						value: totalAttendances.toLocaleString("en-US"),
						unit: "LOGS",
						delta: "FIDO2",
						deltaDirection: "up",
						deltaTone: "positive",
						footerLabel: "recorded",
						footerValue: "WebAuthn Verified",
						sparkline: [totalAttendances || 1],
					},
				],
				hourlyCurve: buildHourlyCurve(filtered.map((s) => s.startTime)),
				peakDensityLabel: `${filtered.length} assigned schedules loaded live`,
				systemStateLabel: "LIVE LECTURER API",
				breakdownTitle: "Attendance Rate by Course",
				breakdownSubtitle: "Live courses assigned to your lecturer account",
				breakdownItems,
				targetBenchmark: 90,
			});
		}

		if (role === "admin") {
			const [summary, students, attendance, catalog] = await Promise.all([
				fetchAppsensiServer({
					path: "/dashboard/student-affairs/summary",
					sessionToken,
					schema: studentAffairsSummarySchema,
					fallbackError: "Failed to load student affairs summary",
				}),
				fetchAppsensiServer({
					path: "/dashboard/student-affairs/students",
					sessionToken,
					schema: studentAffairsStudentsListSchema,
					fallbackError: "Failed to load faculty students",
				}),
				fetchAppsensiServer({
					path: "/dashboard/student-affairs/attendance",
					sessionToken,
					schema: studentAffairsAttendanceListSchema,
					fallbackError: "Failed to load faculty attendance",
				}),
				fetchAppsensiServer({
					path: "/attendance/demo-catalog",
					sessionToken,
					schema: publicCatalogListSchema,
					fallbackError: "Failed to load campus catalog",
				}).catch(() => []),
			]);

			const targetFacultyCode = summary.facultyCode ?? user?.facultyCode;
			const courseMetaMap = new Map<
				string,
				{ code: string; name: string; roomCode: string; checkIns: number }
			>();

			for (const room of catalog) {
				if (targetFacultyCode && room.facultyCode !== targetFacultyCode) {
					continue;
				}
				for (const s of room.schedules) {
					const code = s.courseCode.trim();
					if (!code) continue;
					if (!courseMetaMap.has(code)) {
						courseMetaMap.set(code, {
							code,
							name: s.courseName,
							roomCode: room.code.toUpperCase(),
							checkIns: 0,
						});
					}
				}
			}

			for (const row of attendance) {
				const code = row.courseCode?.trim();
				if (!code) continue;
				const existing = courseMetaMap.get(code);
				if (existing) {
					existing.checkIns += 1;
				} else {
					courseMetaMap.set(code, {
						code,
						name: row.courseName ?? code,
						roomCode: row.roomCode ?? row.room ?? "TBD",
						checkIns: 1,
					});
				}
			}

			const allCodes = Array.from(courseMetaMap.keys()).sort();
			const filterOptions = allCodes.map((code) => ({
				value: code,
				label: code,
			}));
			const activeCode =
				cleanFilter &&
				allCodes.some((c) => c.toLowerCase() === cleanFilter.toLowerCase())
					? cleanFilter
					: null;
			const targetCodes = activeCode
				? allCodes.filter((c) => c.toLowerCase() === activeCode.toLowerCase())
				: allCodes;

			const breakdownItems: OverviewBreakdownItem[] = targetCodes.map(
				(code) => {
					const meta = courseMetaMap.get(code);
					const checkIns = meta?.checkIns ?? 0;
					const rate =
						students.length > 0
							? Math.min(
									100,
									Number(((checkIns / students.length) * 100).toFixed(1)),
								)
							: 0;
					return {
						key: code,
						code,
						name: meta?.name ?? code,
						metaLabel: `${checkIns} check-ins · Room ${meta?.roomCode ?? "TBD"}`,
						rate,
						deltaWeek: 0,
						enrolled: students.length,
					};
				},
			);

			const filteredAttendance = activeCode
				? attendance.filter(
						(a) =>
							(a.courseCode ?? "").toLowerCase() === activeCode.toLowerCase(),
					)
				: attendance;
			const regCount = students.filter((s) => s.isRegistered).length;
			const passkeyPct =
				students.length > 0 ? (regCount / students.length) * 100 : 0;

			return live({
				role: "admin",
				scopeLabel: summary.facultyCode
					? `Admin Staff · ${summary.facultyCode}`
					: "Admin Staff · Faculty",
				filterMode: "code",
				filterLabel: "Code",
				selectedFilter: activeCode,
				filterOptions,
				termLabel: TERM_LABEL,
				dateLabel: formatDisplayDate(todaySessionDate()),
				timezoneLabel: "WIB UTC+07:00",
				stats: [
					{
						id: "passkey-coverage",
						label: "Passkey Coverage",
						value: `${passkeyPct.toFixed(1)}%`,
						unit: "FIDO2",
						delta: "LIVE",
						deltaDirection: "flat",
						deltaTone: "positive",
						footerLabel: "registered",
						footerValue: `${regCount} / ${students.length}`,
						sparkline: [passkeyPct],
					},
					{
						id: "faculty-courses",
						label: activeCode ? `${activeCode} Sessions` : "Faculty Courses",
						value: String(
							activeCode ? targetCodes.length : summary.totalCourses,
						),
						unit: "COURSES",
						delta: `${summary.totalEnrollments}`,
						deltaDirection: "flat",
						deltaTone: "neutral",
						footerLabel: "enrollments",
						footerValue: summary.facultyCode ?? "Scoped",
						sparkline: [summary.totalCourses || 1],
					},
					{
						id: "enrolled-students",
						label: "Faculty Students",
						value: students.length.toLocaleString("en-US"),
						unit: "REGS",
						delta: "LIVE",
						deltaDirection: "flat",
						deltaTone: "neutral",
						footerLabel: summary.facultyName ?? "Assigned Faculty",
						footerValue: `${allCodes.length} Course(s)`,
						sparkline: [students.length || 1],
					},
					{
						id: "total-attendances",
						label: activeCode ? `${activeCode} Check-Ins` : "Check-Ins",
						value: filteredAttendance.length.toLocaleString("en-US"),
						unit: "LOGS",
						delta: `${summary.totalAttendances}`,
						deltaDirection: "up",
						deltaTone: "positive",
						footerLabel: "faculty records",
						footerValue: "Live Feed",
						sparkline: [filteredAttendance.length || 1],
					},
				],
				hourlyCurve: buildHourlyCurve(
					filteredAttendance.map((a) => a.checkedInAt?.slice(11, 16)),
				),
				peakDensityLabel: `${filteredAttendance.length} attendance rows loaded live`,
				systemStateLabel: "LIVE ADMIN API",
				breakdownTitle: "Attendance by Course",
				breakdownSubtitle: summary.facultyName
					? `${summary.facultyName} courses`
					: "Assigned faculty courses",
				breakdownItems,
				targetBenchmark: 90,
			});
		}

		// Academic Division: try `/dashboard/overview` first, otherwise compose from `/dashboard/academic/*`
		try {
			const direct = await fetchAppsensiServer({
				path: "/dashboard/overview",
				query: { faculty: cleanFilter ?? undefined },
				sessionToken,
				schema: dashboardOverviewSchema,
				fallbackError: "Failed to load dashboard overview",
			});
			return live(direct);
		} catch (error) {
			if (!isFallbackableError(error)) throw error;
		}

		const [summary, faculties, courses, schedules] = await Promise.all([
			fetchAppsensiServer({
				path: "/dashboard/academic/summary",
				sessionToken,
				schema: academicSummarySchema,
				fallbackError: "Failed to load academic summary",
			}),
			fetchAppsensiServer({
				path: "/dashboard/academic/faculties",
				sessionToken,
				schema: academicFacultiesListSchema,
				fallbackError: "Failed to load faculties",
			}),
			fetchAppsensiServer({
				path: "/dashboard/academic/courses",
				sessionToken,
				schema: academicCoursesListSchema,
				fallbackError: "Failed to load courses",
			}),
			fetchAppsensiServer({
				path: "/dashboard/academic/schedules",
				sessionToken,
				schema: academicSchedulesListSchema,
				fallbackError: "Failed to load schedules",
			}),
		]);

		const filterOptions = faculties.map((f) => ({
			value: f.code,
			label: f.code,
		}));
		const activeCode =
			cleanFilter &&
			faculties.some((f) => f.code.toLowerCase() === cleanFilter.toLowerCase())
				? cleanFilter
				: null;
		const visibleFaculties = activeCode
			? faculties.filter(
					(f) => f.code.toLowerCase() === activeCode.toLowerCase(),
				)
			: faculties;

		const breakdownItems: OverviewBreakdownItem[] = visibleFaculties.map(
			(f) => {
				const fCourses = courses.filter((c) => c.faculty_id === f.id);
				const courseIds = new Set(fCourses.map((c) => c.id));
				const fSchedules = schedules.filter(
					(s) => s.course_id && courseIds.has(s.course_id),
				);
				return {
					key: f.id,
					code: f.code,
					name: f.name,
					metaLabel: `${fCourses.length} courses · ${fSchedules.length} schedules`,
					rate: 90,
					deltaWeek: 0,
					enrolled: fSchedules.length,
				};
			},
		);

		return live({
			role: "academic",
			scopeLabel: user?.facultyCode
				? `Academic Division · ${user.facultyCode}`
				: "Academic Division · All Campus",
			filterMode: "faculty",
			filterLabel: "Faculty",
			selectedFilter: activeCode,
			filterOptions,
			termLabel: TERM_LABEL,
			dateLabel: formatDisplayDate(todaySessionDate()),
			timezoneLabel: "WIB UTC+07:00",
			stats: [
				{
					id: "total-faculties",
					label: "Faculties",
					value: String(summary.totalFaculties),
					unit: "UNITS",
					delta: `${summary.totalBuildings} Bldgs`,
					deltaDirection: "flat",
					deltaTone: "neutral",
					footerLabel: "rooms",
					footerValue: `${summary.totalRooms} Rooms`,
					sparkline: [summary.totalFaculties || 1],
				},
				{
					id: "active-schedules",
					label: "Class Schedules",
					value: String(summary.totalClassSchedules),
					unit: "CLASSES",
					delta: `${summary.totalCourses} Courses`,
					deltaDirection: "flat",
					deltaTone: "positive",
					footerLabel: "across campus",
					footerValue: "Live Academic API",
					sparkline: [summary.totalClassSchedules || 1],
				},
				{
					id: "enrolled-students",
					label: "Total Students",
					value: summary.totalStudents.toLocaleString("en-US"),
					unit: "REGS",
					delta: "LIVE",
					deltaDirection: "flat",
					deltaTone: "neutral",
					footerLabel: "university roster",
					footerValue: "All Faculties",
					sparkline: [summary.totalStudents || 1],
				},
				{
					id: "staff-total",
					label: "Lecturers & Staff",
					value: String(summary.totalLecturers + summary.totalEmployees),
					unit: "USERS",
					delta: `${summary.totalLecturers} Lec`,
					deltaDirection: "flat",
					deltaTone: "neutral",
					footerLabel: "employees",
					footerValue: `${summary.totalEmployees} Staff`,
					sparkline: [summary.totalLecturers + summary.totalEmployees || 1],
				},
			],
			hourlyCurve: buildHourlyCurve(schedules.map((s) => s.start_time)),
			peakDensityLabel: `${summary.totalClassSchedules} scheduled sessions across ${summary.totalRooms} rooms`,
			systemStateLabel: "LIVE ACADEMIC API",
			breakdownTitle: "Courses & Schedules by Faculty",
			breakdownSubtitle: "Live breakdown from appsensi-server",
			breakdownItems,
			targetBenchmark: 90,
		});
	} catch (error) {
		if (isFallbackableError(error)) {
			return fallbackResult(
				getFallbackOverview({ role, filter: cleanFilter ?? undefined }),
			);
		}
		throw error;
	}
}

export async function loadAttendanceHubData({
	sessionToken,
	previewRole,
	scopeFilter,
	query,
	date,
	status,
	page = 1,
	pageSize = 8,
}: {
	sessionToken?: string;
	previewRole?: DashboardViewRole;
	scopeFilter?: string;
	query?: string;
	date?: string;
	status?: "all" | "active" | "audit_pending" | "completed" | "scheduled";
	page?: number;
	pageSize?: number;
}): Promise<FallbackResult<DashboardAttendanceHubData>> {
	const { user, role, isAuthenticated } = await resolveDashboardRoleAndUser(
		sessionToken,
		previewRole,
	);
	const cleanScope = scopeFilter?.trim() || null;
	const targetDate = date ?? todaySessionDate();

	if (!isAuthenticated || !sessionToken) {
		return fallbackResult(
			getFallbackAttendanceHub({
				role,
				scopeFilter: cleanScope ?? undefined,
				query,
				date,
				status,
				page,
				pageSize,
			}),
		);
	}

	try {
		if (role === "lecturer") {
			const schedules = await fetchAppsensiServer({
				path: "/dashboard/lecturer/schedules",
				sessionToken,
				schema: lecturerSchedulesListSchema,
				fallbackError: "Failed to load lecturer schedules",
			});

			const sheets = await Promise.all(
				schedules.map(async (s) => {
					const key = scheduleKey(s);
					if (!key) return { schedule: s, sheet: null };
					try {
						const sheet = await fetchAppsensiServer({
							path: `/dashboard/lecturer/schedules/${encodeURIComponent(key)}/attendance`,
							query: { date: targetDate },
							sessionToken,
							schema: lecturerAttendanceSheetSchema,
							fallbackError: "Failed to load sheet",
						});
						return { schedule: s, sheet };
					} catch {
						return { schedule: s, sheet: null };
					}
				}),
			);

			const filterOptions = Array.from(
				new Set(
					schedules
						.map((s) => s.courseCode?.trim())
						.filter(Boolean) as string[],
				),
			).map((code) => ({ value: code, label: code }));

			let rows: AttendanceHubRow[] = sheets.map(({ schedule: s, sheet }) => {
				const enrolled = sheet?.total ?? s.enrolledCount ?? 0;
				const present = sheet?.present ?? 0;
				const rate =
					enrolled > 0 ? Number(((present / enrolled) * 100).toFixed(1)) : 0;
				return {
					sessionId: scheduleKey(s),
					courseCode: s.courseCode ?? "COURSE",
					section: `Sec ${s.section ?? "A"}`,
					courseName: s.courseName ?? "Class Schedule",
					roomCode: s.roomCode ?? "TBD",
					buildingName: s.buildingName ?? "Campus",
					capacity: s.maxCapacity ?? Math.max(enrolled, 30),
					facultyCode: user?.facultyCode ?? "LEC",
					facultyName: user?.facultyName ?? "Lecturer",
					instructor: user?.displayName ?? user?.username ?? "Lecturer",
					attendingCount: present,
					enrolledCount: enrolled,
					rate,
					scheduleLabel: `${(s.dayOfWeek ?? "Mon").slice(0, 3)} ${s.startTime ?? ""}–${s.endTime ?? ""}`,
					status: present > 0 ? "active" : "scheduled",
					statusLabel: present > 0 ? "Active In Session" : "Scheduled",
					anomalyReason: null,
				};
			});

			if (cleanScope) {
				rows = rows.filter(
					(r) => r.courseCode.toLowerCase() === cleanScope.toLowerCase(),
				);
			}
			if (status && status !== "all") {
				rows = rows.filter((r) => r.status === status);
			}
			if (query?.trim()) {
				const needle = query.trim().toLowerCase();
				rows = rows.filter(
					(r) =>
						r.courseCode.toLowerCase().includes(needle) ||
						r.courseName.toLowerCase().includes(needle) ||
						r.roomCode.toLowerCase().includes(needle),
				);
			}

			const totalItems = rows.length;
			const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
			const safePage = Math.min(page, totalPages);
			const totalPresent = rows.reduce((a, r) => a + r.attendingCount, 0);
			const totalEnrolled = rows.reduce((a, r) => a + r.enrolledCount, 0);

			return live({
				role: "lecturer",
				scopeLabel: "My Taught Courses",
				filterMode: "code",
				filterLabel: "Code",
				selectedScopeFilter: cleanScope,
				scopeFilterOptions: filterOptions,
				streamVersion: "LIVE",
				date: targetDate,
				dateLabel: formatDisplayDate(targetDate),
				weekLabel: "Live",
				kpis: {
					totalLogsToday: totalPresent,
					logsDelta: "LIVE",
					peakTimeLabel: formatDisplayDate(targetDate),
					logsProgressPercent:
						totalEnrolled > 0
							? Math.round((totalPresent / totalEnrolled) * 100)
							: 0,
					webAuthnHandshakes: totalPresent,
					handshakeRate:
						totalEnrolled > 0
							? `${((totalPresent / totalEnrolled) * 100).toFixed(1)}%`
							: "0.0%",
					platformCount: totalPresent,
					roamingCount: 0,
					manualOverrideCount: 0,
					flaggedAnomalies: 0,
					anomalyRate: "0.0% Anomaly Rate",
					signCountWarnings: 0,
					duplicateTapCount: 0,
					avgLatencyMs: 0,
					activeRooms: new Set(rows.map((r) => r.roomCode)).size,
					totalRooms: new Set(rows.map((r) => r.roomCode)).size,
					packetDropLabel: "Live Server",
				},
				rows: rows.slice((safePage - 1) * pageSize, safePage * pageSize),
				pagination: { page: safePage, pageSize, totalItems, totalPages },
			});
		}

		// Admin Staff or Academic Division live catalog + API composition
		const catalog = await fetchAppsensiServer({
			path: "/attendance/demo-catalog",
			sessionToken,
			schema: publicCatalogListSchema,
			fallbackError: "Failed to load campus schedule catalog",
		});

		const facultyCode = role === "admin" ? user?.facultyCode : undefined;
		const filteredCatalog = facultyCode
			? catalog.filter((room) => room.facultyCode === facultyCode)
			: catalog;

		let rows: AttendanceHubRow[] = [];
		for (const room of filteredCatalog) {
			for (const s of room.schedules) {
				rows.push({
					sessionId: s.id,
					courseCode: s.courseCode,
					section: `Sec ${s.section}`,
					courseName: s.courseName,
					roomCode: room.code.toUpperCase(),
					buildingName: room.buildingName,
					capacity: 50,
					facultyCode: room.facultyCode ?? "CAMPUS",
					facultyName: room.facultyName ?? room.buildingName,
					department: room.facultyName ?? undefined,
					instructor: "Assigned Lecturer",
					attendingCount: 0,
					enrolledCount: 0,
					rate: 0,
					scheduleLabel: `${s.dayOfWeek.slice(0, 3)} ${s.startTime}–${s.endTime}`,
					status: "scheduled",
					statusLabel: "Scheduled",
					anomalyReason: null,
				});
			}
		}

		if (role === "admin") {
			const attendance = await fetchAppsensiServer({
				path: "/dashboard/student-affairs/attendance",
				query: { date: targetDate },
				sessionToken,
				schema: studentAffairsAttendanceListSchema,
				fallbackError: "Failed to load faculty attendance",
			});
			const countBySchedule = new Map<string, number>();
			for (const row of attendance) {
				const sid = row.classScheduleId ?? row.scheduleId ?? "";
				if (sid) countBySchedule.set(sid, (countBySchedule.get(sid) ?? 0) + 1);
			}
			rows = rows.map((r) => {
				const count = countBySchedule.get(r.sessionId) ?? 0;
				return {
					...r,
					attendingCount: count,
					status: count > 0 ? "active" : "scheduled",
					statusLabel: count > 0 ? "Active In Session" : "Scheduled",
				};
			});
		}

		const filterOptions = Array.from(
			new Set(
				rows.map((r) => (role === "admin" ? r.courseCode : r.facultyCode)),
			),
		)
			.filter((v): v is string => Boolean(v))
			.sort()
			.map((v) => ({ value: v, label: v }));

		if (cleanScope) {
			rows = rows.filter((r) =>
				role === "admin"
					? r.courseCode.toLowerCase() === cleanScope.toLowerCase()
					: r.facultyCode.toLowerCase() === cleanScope.toLowerCase(),
			);
		}
		if (status && status !== "all") {
			rows = rows.filter((r) => r.status === status);
		}
		if (query?.trim()) {
			const needle = query.trim().toLowerCase();
			rows = rows.filter(
				(r) =>
					r.courseCode.toLowerCase().includes(needle) ||
					r.courseName.toLowerCase().includes(needle) ||
					r.roomCode.toLowerCase().includes(needle) ||
					r.facultyCode.toLowerCase().includes(needle),
			);
		}

		const totalItems = rows.length;
		const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
		const safePage = Math.min(page, totalPages);
		const totalLogs = rows.reduce((a, r) => a + r.attendingCount, 0);

		return live({
			role,
			scopeLabel:
				role === "admin"
					? `Admin Staff · ${user?.facultyCode ?? "Faculty"}`
					: "Academic Division · All Campus",
			filterMode: role === "admin" ? "code" : "faculty",
			filterLabel: role === "admin" ? "Code" : "Faculty",
			selectedScopeFilter: cleanScope,
			scopeFilterOptions: filterOptions,
			streamVersion: "LIVE",
			date: targetDate,
			dateLabel: formatDisplayDate(targetDate),
			weekLabel: "Live",
			kpis: {
				totalLogsToday: totalLogs,
				logsDelta: "LIVE",
				peakTimeLabel: formatDisplayDate(targetDate),
				logsProgressPercent: totalLogs > 0 ? 100 : 0,
				webAuthnHandshakes: totalLogs,
				handshakeRate: "Live",
				platformCount: totalLogs,
				roamingCount: 0,
				manualOverrideCount: 0,
				flaggedAnomalies: 0,
				anomalyRate: "0.0% Anomaly Rate",
				signCountWarnings: 0,
				duplicateTapCount: 0,
				avgLatencyMs: 0,
				activeRooms: new Set(rows.map((r) => r.roomCode)).size,
				totalRooms: new Set(rows.map((r) => r.roomCode)).size,
				packetDropLabel: "Live Server",
			},
			rows: rows.slice((safePage - 1) * pageSize, safePage * pageSize),
			pagination: { page: safePage, pageSize, totalItems, totalPages },
		});
	} catch (error) {
		if (isFallbackableError(error)) {
			return fallbackResult(
				getFallbackAttendanceHub({
					role,
					scopeFilter: cleanScope ?? undefined,
					query,
					date,
					status,
					page,
					pageSize,
				}),
			);
		}
		throw error;
	}
}

export async function loadSessionLogData({
	sessionToken,
	previewRole,
	sessionId,
	date,
}: {
	sessionToken?: string;
	previewRole?: DashboardViewRole;
	sessionId: string;
	date?: string;
}): Promise<FallbackResult<DashboardSessionLogData>> {
	const { user, role, isAuthenticated } = await resolveDashboardRoleAndUser(
		sessionToken,
		previewRole,
	);
	const targetDate = date ?? todaySessionDate();

	if (!isAuthenticated || !sessionToken) {
		return fallbackResult(getFallbackSessionLog(sessionId, role));
	}

	try {
		if (role === "lecturer") {
			const [schedules, sheet] = await Promise.all([
				fetchAppsensiServer({
					path: "/dashboard/lecturer/schedules",
					sessionToken,
					schema: lecturerSchedulesListSchema,
					fallbackError: "Failed to load lecturer schedules",
				}),
				fetchAppsensiServer({
					path: `/dashboard/lecturer/schedules/${encodeURIComponent(sessionId)}/attendance`,
					query: { date: targetDate },
					sessionToken,
					schema: lecturerAttendanceSheetSchema,
					fallbackError: "Failed to load attendance sheet",
				}),
			]);

			const schedule = schedules.find((s) => scheduleKey(s) === sessionId);
			const students: SessionLedgerStudent[] = sheet.students.map((st) => ({
				studentUuid: st.studentId,
				studentId: st.studentBadgeId ?? st.studentId,
				name: st.name,
				initials: initialsOf(st.name),
				photoUrl: null,
				department: st.department ?? "—",
				authenticatorType: "WebAuthn Passkey",
				checkedInAt: st.checkedInAt ?? null,
				status: st.status,
				statusLabel: st.status === "present" ? "Present" : "Absent",
				lateMinutes: null,
				verificationHash: st.attendanceId ?? null,
				signCount: null,
			}));

			const quorumPercent =
				sheet.total > 0 ? Math.round((sheet.present / sheet.total) * 100) : 0;

			return live({
				sessionId,
				sessionDate: sheet.sessionDate,
				canMarkAttendance: true,
				courseCode: schedule?.courseCode ?? "COURSE",
				courseName: schedule?.courseName ?? "Class Session",
				section: schedule?.section ?? "A",
				instructor: user?.displayName ?? user?.username ?? "Lecturer",
				roomCode: schedule?.roomCode ?? "TBD",
				buildingName: schedule?.buildingName ?? "Campus",
				terminalId: schedule?.roomCode ?? sessionId.slice(0, 8),
				dateLabel: formatDisplayDate(sheet.sessionDate),
				samplingWindow: "Live attendance sheet",
				streamActive: true,
				verificationBadge: "Lecturer Live Mode",
				summary: {
					present: sheet.present,
					late: 0,
					absent: sheet.absent,
					enrolled: sheet.total,
					quorumPercent,
				},
				histogram: [],
				telemetry: [
					{
						label: "Course Code",
						value: schedule?.courseCode ?? "—",
						tone: "primary",
					},
					{ label: "Session Date", value: sheet.sessionDate },
					{ label: "Room", value: schedule?.roomCode ?? "—" },
					{
						label: "Schedule",
						value: `${schedule?.startTime ?? "—"}–${schedule?.endTime ?? "—"}`,
					},
				],
				gatewayHealth: {
					hardwareRev: "LIVE",
					packetDropLabel: "Connected",
					healthPercent: 100,
					handshakeLatency: "—",
					uptime: "Live",
					verifiedByLabel: "Backed by /dashboard/lecturer/schedules",
				},
				students,
				totalVerified: sheet.present,
			});
		}

		const direct = await fetchAppsensiServer({
			path: `/dashboard/sessions/${encodeURIComponent(sessionId)}`,
			sessionToken,
			schema: dashboardSessionLogSchema,
			fallbackError: "Failed to load session log",
		});
		return live(direct);
	} catch (error) {
		if (isFallbackableError(error)) {
			return fallbackResult(getFallbackSessionLog(sessionId, role));
		}
		throw error;
	}
}

export async function loadScheduleData({
	sessionToken,
	previewRole,
	scopeFilter,
	filter = "all",
	day = "Wednesday",
}: {
	sessionToken?: string;
	previewRole?: DashboardViewRole;
	scopeFilter?: string;
	filter?: "all" | "labs" | "flagged";
	day?: string;
}): Promise<FallbackResult<DashboardScheduleData>> {
	const { user, role, isAuthenticated } = await resolveDashboardRoleAndUser(
		sessionToken,
		previewRole,
	);
	const cleanScope = scopeFilter?.trim() || null;

	if (!isAuthenticated || !sessionToken) {
		return fallbackResult(
			getFallbackSchedule({
				role,
				scopeFilter: cleanScope ?? undefined,
				filter,
				day,
			}),
		);
	}

	try {
		if (role === "lecturer") {
			const schedules = await fetchAppsensiServer({
				path: "/dashboard/lecturer/schedules",
				sessionToken,
				schema: lecturerSchedulesListSchema,
				fallbackError: "Failed to load lecturer schedules",
			});

			let sessions: ScheduleSessionItem[] = schedules.map((s) => {
				const enrolled = s.enrolledCount ?? 0;
				const attendances = s.attendanceCount ?? 0;
				return {
					sessionId: scheduleKey(s),
					courseCode: s.courseCode ?? "COURSE",
					courseName: s.courseName ?? "Class Schedule",
					section: s.section ?? "A",
					instructor: user?.displayName ?? user?.username ?? "Lecturer",
					roomCode: s.roomCode ?? "TBD",
					buildingCode: (s.roomCode ?? "H").split(".")[0] ?? "H",
					buildingName: s.buildingName ?? "Campus",
					facultyCode: user?.facultyCode ?? "LEC",
					category: "lecture",
					dayOfWeek: s.dayOfWeek ?? "Monday",
					startTime: s.startTime ?? "09:00",
					endTime: s.endTime ?? "11:00",
					durationMinutes: 120,
					checkedInCount: attendances,
					enrolledCount: enrolled,
					capacity: s.maxCapacity ?? Math.max(enrolled, 30),
					yieldPercent:
						enrolled > 0
							? Math.min(
									100,
									Number(((attendances / enrolled) * 100).toFixed(1)),
								)
							: null,
					state: "scheduled",
					isFlagged: false,
					stateLabel: "Assigned",
					note: s.academicTerm ?? TERM_LABEL,
				};
			});

			const scopeFilterOptions = Array.from(
				new Set(sessions.map((s) => s.courseCode)),
			).map((code) => ({ value: code, label: code }));

			if (cleanScope) {
				sessions = sessions.filter(
					(s) => s.courseCode.toLowerCase() === cleanScope.toLowerCase(),
				);
			}
			if (filter === "labs") {
				sessions = sessions.filter((s) => s.category === "lab");
			} else if (filter === "flagged") {
				sessions = sessions.filter((s) => s.isFlagged);
			}

			return live({
				role: "lecturer",
				scopeLabel: "My Taught Courses",
				filterMode: "code",
				filterLabel: "Code",
				selectedScopeFilter: cleanScope,
				scopeFilterOptions,
				termLabel: TERM_LABEL,
				weekLabel: "Live",
				monthLabel: "Current Term",
				enrolledActive: sessions.reduce((a, s) => a + s.enrolledCount, 0),
				windowTitle: "Lecturer Class Timetable",
				targetRate: 90,
				currentRate: 0,
				varianceRate: 0,
				windowClosesIn: "Live",
				timezoneLabel: "WIB UTC+07:00",
				selectedDay: day,
				dayHeaders: makeDayHeaders(day),
				timeSlots: ["08:00", "09:30", "11:00", "13:00", "14:30", "16:00"],
				roomLoads: [],
				sessions,
				selectedDaySessionCount: sessions.filter((s) => s.dayOfWeek === day)
					.length,
				totalSessionsCount: sessions.length,
			});
		}

		// Admin Staff or Academic Division via live catalog + academic schedules
		const catalog = await fetchAppsensiServer({
			path: "/attendance/demo-catalog",
			sessionToken,
			schema: publicCatalogListSchema,
			fallbackError: "Failed to load schedules catalog",
		});

		const facultyCode = role === "admin" ? user?.facultyCode : undefined;
		const filteredCatalog = facultyCode
			? catalog.filter((room) => room.facultyCode === facultyCode)
			: catalog;

		let sessions: ScheduleSessionItem[] = [];
		for (const room of filteredCatalog) {
			for (const s of room.schedules) {
				sessions.push({
					sessionId: s.id,
					courseCode: s.courseCode,
					courseName: s.courseName,
					section: s.section,
					instructor: "Assigned Lecturer",
					roomCode: room.code.toUpperCase(),
					buildingCode: room.buildingCode,
					buildingName: room.buildingName,
					facultyCode: room.facultyCode ?? "CAMPUS",
					department: room.facultyName ?? undefined,
					category: room.buildingCode === "D" ? "lab" : "lecture",
					dayOfWeek: s.dayOfWeek,
					startTime: s.startTime,
					endTime: s.endTime,
					durationMinutes: 120,
					checkedInCount: 0,
					enrolledCount: 0,
					capacity: 50,
					yieldPercent: null,
					state: "scheduled",
					isFlagged: false,
					stateLabel: "Scheduled",
					note: room.buildingName,
				});
			}
		}

		const scopeFilterOptions = Array.from(
			new Set(
				sessions.map((s) => (role === "admin" ? s.courseCode : s.facultyCode)),
			),
		)
			.filter((v): v is string => Boolean(v))
			.sort()
			.map((v) => ({ value: v, label: v }));

		if (cleanScope) {
			sessions = sessions.filter((s) =>
				role === "admin"
					? s.courseCode.toLowerCase() === cleanScope.toLowerCase()
					: s.facultyCode.toLowerCase() === cleanScope.toLowerCase(),
			);
		}
		if (filter === "labs") {
			sessions = sessions.filter((s) => s.category === "lab");
		} else if (filter === "flagged") {
			sessions = sessions.filter((s) => s.isFlagged);
		}

		return live({
			role,
			scopeLabel:
				role === "admin"
					? `Admin Staff · ${user?.facultyCode ?? "Faculty"}`
					: "Academic Division · All Campus",
			filterMode: role === "admin" ? "code" : "faculty",
			filterLabel: role === "admin" ? "Code" : "Faculty",
			selectedScopeFilter: cleanScope,
			scopeFilterOptions,
			termLabel: TERM_LABEL,
			weekLabel: "Live",
			monthLabel: "Current Term",
			enrolledActive: 0,
			windowTitle: "Campus Class Timetable",
			targetRate: 90,
			currentRate: 0,
			varianceRate: 0,
			windowClosesIn: "Live",
			timezoneLabel: "WIB UTC+07:00",
			selectedDay: day,
			dayHeaders: makeDayHeaders(day),
			timeSlots: ["08:00", "09:30", "11:00", "13:00", "14:30", "16:00"],
			roomLoads: [],
			sessions,
			selectedDaySessionCount: sessions.filter((s) => s.dayOfWeek === day)
				.length,
			totalSessionsCount: sessions.length,
		});
	} catch (error) {
		if (isFallbackableError(error)) {
			return fallbackResult(
				getFallbackSchedule({
					role,
					scopeFilter: cleanScope ?? undefined,
					filter,
					day,
				}),
			);
		}
		throw error;
	}
}

export async function loadStudentsData({
	sessionToken,
	previewRole,
	filter,
	query,
	passkey = "all",
}: {
	sessionToken?: string;
	previewRole?: DashboardViewRole;
	filter?: string;
	query?: string;
	passkey?: "all" | "registered" | "pending";
}): Promise<FallbackResult<DashboardStudentsListData>> {
	const { user, role, isAuthenticated } = await resolveDashboardRoleAndUser(
		sessionToken,
		previewRole,
	);
	const cleanFilter = filter?.trim() || null;

	if (!isAuthenticated || !sessionToken) {
		return fallbackResult(
			getFallbackStudents({
				role,
				filter: cleanFilter ?? undefined,
				query,
				passkey,
			}),
		);
	}

	try {
		if (role === "lecturer") {
			const schedules = await fetchAppsensiServer({
				path: "/dashboard/lecturer/schedules",
				sessionToken,
				schema: lecturerSchedulesListSchema,
				fallbackError: "Failed to load lecturer schedules",
			});

			const filterOptions = Array.from(
				new Set(
					schedules
						.map((s) => s.courseCode?.trim())
						.filter(Boolean) as string[],
				),
			).map((code) => ({ value: code, label: code }));

			const targetSchedules = cleanFilter
				? schedules.filter(
						(s) =>
							(s.courseCode ?? "").toLowerCase() === cleanFilter.toLowerCase(),
					)
				: schedules;

			const studentMap = new Map<string, DashboardStudentSummary>();
			const lists = await Promise.all(
				targetSchedules.map(async (s) => {
					const key = scheduleKey(s);
					if (!key) return [];
					return fetchAppsensiServer({
						path: `/dashboard/lecturer/schedules/${encodeURIComponent(key)}/students`,
						sessionToken,
						schema: lecturerScheduleStudentsListSchema,
						fallbackError: "Failed to load enrolled students",
					});
				}),
			);

			for (const list of lists) {
				for (const st of list) {
					if (studentMap.has(st.studentId)) continue;
					studentMap.set(st.studentId, {
						id: st.studentId,
						studentId: st.studentBadgeId ?? st.studentId,
						name: st.name,
						initials: initialsOf(st.name),
						photoUrl: st.photoUrl ?? null,
						email: `${(st.studentBadgeId ?? st.studentId).toLowerCase()}@appsensi.ac.id`,
						facultyCode: user?.facultyCode ?? "LEC",
						facultyName: user?.facultyName ?? "Taught Student",
						department: st.department ?? "—",
						cohort: "Active",
						passkeyRegistered: st.isRegistered,
						attendanceRate: st.attendanceCount > 0 ? 100 : 0,
						enrolledCourses: 1,
						lastCheckInAt: null,
						status: st.isRegistered ? "good_standing" : "pending_passkey",
						statusLabel: st.isRegistered ? "Registered" : "No Passkey",
					});
				}
			}

			let students = Array.from(studentMap.values());
			if (passkey === "registered") {
				students = students.filter((s) => s.passkeyRegistered);
			} else if (passkey === "pending") {
				students = students.filter((s) => !s.passkeyRegistered);
			}
			if (query?.trim()) {
				const needle = query.trim().toLowerCase();
				students = students.filter(
					(s) =>
						s.name.toLowerCase().includes(needle) ||
						s.studentId.toLowerCase().includes(needle) ||
						s.department.toLowerCase().includes(needle),
				);
			}

			const regCount = students.filter((s) => s.passkeyRegistered).length;
			return live({
				role: "lecturer",
				scopeLabel: "My Taught Students",
				filterMode: "code",
				filterLabel: "Code",
				selectedFilter: cleanFilter,
				filterOptions,
				totalCount: students.length,
				registeredCount: regCount,
				averageRate: 0,
				warningCount: 0,
				students,
			});
		}

		if (role === "admin") {
			const [rows, catalog] = await Promise.all([
				fetchAppsensiServer({
					path: "/dashboard/student-affairs/students",
					query: {
						search: query?.trim() || undefined,
					},
					sessionToken,
					schema: studentAffairsStudentsListSchema,
					fallbackError: "Failed to load faculty students",
				}),
				fetchAppsensiServer({
					path: "/attendance/demo-catalog",
					sessionToken,
					schema: publicCatalogListSchema,
					fallbackError: "Failed to load campus catalog",
				}).catch(() => []),
			]);

			const targetFacultyCode = user?.facultyCode;
			const courseCodes = new Set<string>();
			for (const room of catalog) {
				if (targetFacultyCode && room.facultyCode !== targetFacultyCode) {
					continue;
				}
				for (const s of room.schedules) {
					if (s.courseCode.trim()) courseCodes.add(s.courseCode.trim());
				}
			}
			const filterOptions = Array.from(courseCodes)
				.sort()
				.map((code) => ({ value: code, label: code }));

			let students: DashboardStudentSummary[] = rows.map((s) => ({
				id: s.id,
				studentId: s.studentId,
				name: s.name,
				initials: initialsOf(s.name),
				photoUrl: s.photoUrl ?? null,
				email: `${s.studentId.toLowerCase()}@appsensi.ac.id`,
				facultyCode: user?.facultyCode ?? "FAC",
				facultyName: user?.facultyName ?? "Assigned Faculty",
				department: s.department ?? user?.facultyName ?? "—",
				cohort: "Active",
				passkeyRegistered: s.isRegistered,
				attendanceRate: s.attendanceCount > 0 ? 100 : 0,
				enrolledCourses: s.enrolledCourses,
				lastCheckInAt: null,
				status: s.isRegistered ? "good_standing" : "pending_passkey",
				statusLabel: s.isRegistered ? "Registered" : "No Passkey",
			}));

			if (passkey === "registered") {
				students = students.filter((s) => s.passkeyRegistered);
			} else if (passkey === "pending") {
				students = students.filter((s) => !s.passkeyRegistered);
			}

			return live({
				role: "admin",
				scopeLabel: user?.facultyCode
					? `Admin Staff · ${user.facultyCode}`
					: "Admin Staff · Faculty",
				filterMode: "code",
				filterLabel: "Code",
				selectedFilter: cleanFilter,
				filterOptions,
				totalCount: students.length,
				registeredCount: students.filter((s) => s.passkeyRegistered).length,
				averageRate: 0,
				warningCount: 0,
				students,
			});
		}

		// Academic Division: live campus student roster via GET /registration/list
		const [rows, faculties] = await Promise.all([
			fetchAppsensiServer({
				path: "/registration/list",
				sessionToken,
				schema: publicRegistrationStudentsListSchema,
				fallbackError: "Failed to load campus students",
			}),
			fetchAppsensiServer({
				path: "/dashboard/academic/faculties",
				sessionToken,
				schema: academicFacultiesListSchema,
				fallbackError: "Failed to load faculties",
			}),
		]);

		const filterOptions = faculties.map((f) => ({
			value: f.code,
			label: f.code,
		}));

		let students: DashboardStudentSummary[] = rows.map((s) => {
			const fCode = inferFacultyFromUsername(s.username);
			return {
				id: s.id,
				studentId: s.username,
				name: s.name,
				initials: initialsOf(s.name),
				photoUrl: null,
				email: s.email ?? `${s.username.toLowerCase()}@appsensi.ac.id`,
				facultyCode: fCode,
				facultyName: s.department ?? fCode,
				department: s.department ?? "—",
				cohort: "Active",
				passkeyRegistered: s.isRegistered,
				attendanceRate: s.isRegistered ? 90 : 0,
				enrolledCourses: 0,
				lastCheckInAt: null,
				status: s.isRegistered ? "good_standing" : "pending_passkey",
				statusLabel: s.isRegistered ? "Registered" : "No Passkey",
			};
		});

		if (cleanFilter) {
			students = students.filter(
				(s) => s.facultyCode.toLowerCase() === cleanFilter.toLowerCase(),
			);
		}
		if (passkey === "registered") {
			students = students.filter((s) => s.passkeyRegistered);
		} else if (passkey === "pending") {
			students = students.filter((s) => !s.passkeyRegistered);
		}
		if (query?.trim()) {
			const needle = query.trim().toLowerCase();
			students = students.filter(
				(s) =>
					s.name.toLowerCase().includes(needle) ||
					s.studentId.toLowerCase().includes(needle) ||
					s.email.toLowerCase().includes(needle) ||
					s.department.toLowerCase().includes(needle),
			);
		}

		return live({
			role: "academic",
			scopeLabel: "Academic Division · All Campus",
			filterMode: "faculty",
			filterLabel: "Faculty",
			selectedFilter: cleanFilter,
			filterOptions,
			totalCount: students.length,
			registeredCount: students.filter((s) => s.passkeyRegistered).length,
			averageRate: 0,
			warningCount: 0,
			students,
		});
	} catch (error) {
		if (isFallbackableError(error)) {
			return fallbackResult(
				getFallbackStudents({
					role,
					filter: cleanFilter ?? undefined,
					query,
					passkey,
				}),
			);
		}
		throw error;
	}
}

export async function loadStudentProfileData({
	sessionToken,
	previewRole,
	studentId,
}: {
	sessionToken?: string;
	previewRole?: DashboardViewRole;
	studentId: string;
}): Promise<FallbackResult<DashboardStudentProfileData>> {
	const { user, role, isAuthenticated } = await resolveDashboardRoleAndUser(
		sessionToken,
		previewRole,
	);

	if (!isAuthenticated || !sessionToken) {
		return fallbackResult(getFallbackStudentProfile(studentId, role));
	}

	try {
		if (role === "admin") {
			const students = await fetchAppsensiServer({
				path: "/dashboard/student-affairs/students",
				sessionToken,
				schema: studentAffairsStudentsListSchema,
				fallbackError: "Failed to load faculty students",
			});
			const needle = studentId.trim().toLowerCase();
			const match = students.find(
				(s) =>
					s.id.toLowerCase() === needle || s.studentId.toLowerCase() === needle,
			);
			if (match) {
				const [enrollments, logs] = await Promise.all([
					fetchAppsensiServer({
						path: `/dashboard/student-affairs/students/${encodeURIComponent(match.id)}/schedules`,
						sessionToken,
						schema: studentAffairsEnrollmentsListSchema,
						fallbackError: "Failed to load student enrollments",
					}),
					fetchAppsensiServer({
						path: "/dashboard/student-affairs/attendance",
						query: { studentId: match.id },
						sessionToken,
						schema: studentAffairsAttendanceListSchema,
						fallbackError: "Failed to load student attendance",
					}),
				]);
				return live({
					student: {
						id: match.id,
						studentId: match.studentId,
						name: match.name,
						initials: initialsOf(match.name),
						photoUrl: match.photoUrl ?? null,
						email: `${match.studentId.toLowerCase()}@appsensi.ac.id`,
						facultyCode: user?.facultyCode ?? "FAC",
						facultyName: user?.facultyName ?? "Assigned Faculty",
						programLabel: `${match.department ?? "General"} · ${user?.facultyName ?? ""}`,
						roomLabel: "Campus",
						advisor: "Student Affairs",
						passkeyRegistered: match.isRegistered,
						passkeyLabel: match.isRegistered
							? "PASSKEY VERIFIED"
							: "PENDING PASSKEY",
						academicStatusLabel: "Active",
						attendanceRate: match.attendanceCount > 0 ? 100 : 0,
						excusedCount: 0,
						creditsCompleted: 0,
					},
					stats: [
						{
							id: "courses",
							label: "Enrolled Courses",
							value: String(enrollments.length),
							unit: "CLASSES",
							delta: "LIVE",
							deltaDirection: "flat",
							deltaTone: "neutral",
							footerLabel: "active term",
							footerValue: "Scoped",
							sparkline: [enrollments.length],
							progressPercent: Math.min(100, enrollments.length * 14),
						},
						{
							id: "checkins",
							label: "Check-Ins",
							value: String(logs.length),
							unit: "LOGS",
							delta: "LIVE",
							deltaDirection: "flat",
							deltaTone: "positive",
							footerLabel: "recorded",
							footerValue: "WebAuthn",
							sparkline: [logs.length],
							progressPercent: Math.min(100, logs.length * 10),
						},
					],
					courses: enrollments.map((e, idx) => ({
						sessionId: e.classScheduleId ?? e.scheduleId ?? `enr-${idx}`,
						courseCode: e.courseCode ?? "COURSE",
						courseName: e.courseName ?? "Enrolled Class",
						instructor: e.instructor ?? "Assigned Lecturer",
						sessionsTotal: 0,
						attended: 0,
						rate: 0,
						status: "good_standing",
						statusLabel: e.status ?? "Enrolled",
					})),
					recentLogs: logs.slice(0, 8).map((l, idx) => ({
						id: l.id ?? `log-${idx}`,
						sessionId: l.classScheduleId ?? l.scheduleId ?? `ses-${idx}`,
						title: `${l.courseCode ?? "Class"} ${l.courseName ?? ""}`.trim(),
						location: l.roomCode ?? l.room ?? "Campus",
						timeLabel: l.checkedInAt ?? "—",
						dateLabel: l.sessionDate ?? "—",
						status: "present",
						statusLabel: "Present",
					})),
					adminProfile: [
						{ label: "Student ID", value: match.studentId, mono: true },
						{ label: "Department", value: match.department ?? "—" },
						{ label: "Faculty", value: user?.facultyName ?? "—" },
						{
							label: "Passkey",
							value: match.isRegistered ? "Registered" : "Pending",
							tone: match.isRegistered ? "success" : "warning",
						},
					],
					timeline: [],
					authenticator: {
						status: match.isRegistered ? "active" : "pending",
						label: match.isRegistered
							? "WebAuthn Passkey: ACTIVE"
							: "WebAuthn Passkey: PENDING",
						detail: match.isRegistered
							? "Linked to student user account"
							: "Registration required",
						rpId: "appsensi.ac.id",
						signCount: 0,
						lastVerifiedAt: logs[0]?.checkedInAt ?? null,
					},
				});
			}
		}

		const direct = await fetchAppsensiServer({
			path: `/dashboard/students/${encodeURIComponent(studentId)}`,
			sessionToken,
			schema: dashboardStudentProfileSchema,
			fallbackError: "Failed to load student profile",
		});
		return live(direct);
	} catch (error) {
		if (isFallbackableError(error)) {
			return fallbackResult(getFallbackStudentProfile(studentId, role));
		}
		throw error;
	}
}
