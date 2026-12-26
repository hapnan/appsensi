import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import type {
	DashboardAttendanceHubData,
	DashboardOverviewData,
	DashboardScheduleData,
	DashboardSessionLogData,
	DashboardStudentProfileData,
	DashboardStudentsListData,
} from "@appsensi/shared/dashboard-schemas";
import {
	extractSessionToken,
	SESSION_COOKIE_NAME,
} from "@appsensi/shared/server-client";
import { createTRPCClient, httpBatchStreamLink } from "@trpc/client";
import { fetchRequestHandler } from "@trpc/server/adapters/fetch";
import superjson from "superjson";
import { type TRPCRouter, trpcRouter } from "./router";

interface RecordedRequest {
	method: string;
	url: string;
	headers: Headers;
	bodyText: string | null;
}

const SAMPLE_UUID_1 = "01960000-0000-7000-8000-000000000001";
const SAMPLE_UUID_2 = "01960000-0000-7000-8000-000000000002";
const SAMPLE_UUID_3 = "01960000-0000-7000-8000-000000000003";

const OVERVIEW_FIXTURE: DashboardOverviewData = {
	role: "academic",
	scopeLabel: "Academic Division · All Campus",
	filterMode: "faculty",
	filterLabel: "Faculty",
	selectedFilter: "FCS",
	filterOptions: [{ value: "FCS", label: "FCS · Computer Science" }],
	termLabel: "2026/2027-Odd · Week 12",
	dateLabel: "Wednesday, Nov 25, 2026",
	timezoneLabel: "WIB (UTC+7)",
	stats: [
		{
			id: "campus-rate",
			label: "Attendance Rate",
			value: "93.4%",
			unit: "AVG",
			delta: "+1.8%",
			deltaDirection: "up",
			deltaTone: "positive",
			footerLabel: "vs last week",
			footerValue: "91.6%",
			sparkline: [90, 91, 92, 93.4],
		},
	],
	hourlyCurve: [{ hour: "09:00", morning: 92, labs: 88, seminars: 80 }],
	peakDensityLabel: "09:00 WIB",
	systemStateLabel: "Nominal",
	breakdownTitle: "Faculty Breakdown",
	breakdownSubtitle: "Active term attendance by faculty",
	breakdownItems: [
		{
			key: "FCS",
			code: "FCS",
			name: "Fakultas Ilmu Komputer",
			metaLabel: "Gedung H · 30 rooms",
			rate: 93.4,
			deltaWeek: 1.8,
			enrolled: 2480,
		},
	],
	targetBenchmark: 90,
};

const ATTENDANCE_HUB_FIXTURE: DashboardAttendanceHubData = {
	role: "academic",
	scopeLabel: "Academic Division · All Campus",
	filterMode: "faculty",
	filterLabel: "Faculty",
	selectedScopeFilter: "FCS-101",
	scopeFilterOptions: [{ value: "FCS-101", label: "FCS-101" }],
	streamVersion: "v1",
	date: "2026-11-25",
	dateLabel: "Wednesday, Nov 25, 2026",
	weekLabel: "Week 12",
	kpis: {
		totalLogsToday: 24,
		logsDelta: "+4",
		peakTimeLabel: "09:00 WIB",
		logsProgressPercent: 80,
		webAuthnHandshakes: 22,
		handshakeRate: "91.7%",
		platformCount: 20,
		roamingCount: 2,
		manualOverrideCount: 2,
		flaggedAnomalies: 1,
		anomalyRate: "4.2%",
		signCountWarnings: 0,
		duplicateTapCount: 1,
		avgLatencyMs: 42,
		activeRooms: 6,
		totalRooms: 12,
		packetDropLabel: "0.0%",
	},
	rows: [
		{
			sessionId: SAMPLE_UUID_3,
			courseCode: "FCS-101",
			section: "A",
			courseName: "Logika Informatika",
			roomCode: "H.2.4",
			buildingName: "Gedung H",
			capacity: 30,
			facultyCode: "FCS",
			facultyName: "Fakultas Ilmu Komputer",
			instructor: "Dr. Budi Santoso",
			attendingCount: 24,
			enrolledCount: 28,
			rate: 85.7,
			scheduleLabel: "09:00 - 11:30",
			status: "active",
			statusLabel: "Active",
			anomalyReason: null,
		},
	],
	pagination: {
		page: 2,
		pageSize: 8,
		totalItems: 9,
		totalPages: 2,
	},
};

const SESSION_LOG_FIXTURE: DashboardSessionLogData = {
	sessionId: SAMPLE_UUID_3,
	sessionDate: "2026-11-25",
	canMarkAttendance: true,
	courseCode: "FCS-101",
	courseName: "Logika Informatika",
	section: "A",
	instructor: "Dr. Budi Santoso",
	roomCode: "H.2.4",
	buildingName: "Gedung H",
	terminalId: "TERM-H24",
	dateLabel: "Wednesday, Nov 25, 2026",
	samplingWindow: "08:50 - 09:20 WIB",
	streamActive: true,
	verificationBadge: "WEBAUTHN VERIFIED",
	summary: {
		present: 20,
		late: 2,
		absent: 2,
		enrolled: 24,
		quorumPercent: 91.7,
	},
	histogram: [
		{
			timeLabel: "09:00",
			onTime: 18,
			late: 0,
			absent: 0,
			tooltip: "18 on time",
		},
	],
	telemetry: [{ label: "Mode", value: "Live", tone: "primary" }],
	gatewayHealth: {
		hardwareRev: "rev-2",
		packetDropLabel: "0.0%",
		healthPercent: 99,
		handshakeLatency: "42 ms",
		uptime: "99.9%",
		verifiedByLabel: "WebAuthn",
	},
	students: [
		{
			studentUuid: SAMPLE_UUID_2,
			studentId: "STU-FCS-001",
			name: "David Kim",
			initials: "DK",
			photoUrl: null,
			department: "Informatics",
			authenticatorType: "Platform · Face ID",
			checkedInAt: "09:01:00 WIB",
			status: "excused",
			statusLabel: "Excused",
			lateMinutes: null,
			verificationHash: null,
			signCount: 12,
		},
	],
	totalVerified: 22,
};

const SCHEDULE_FIXTURE: DashboardScheduleData = {
	role: "admin",
	scopeLabel: "Admin Staff · FCS Faculty",
	filterMode: "code",
	filterLabel: "Code",
	selectedScopeFilter: "FCS",
	scopeFilterOptions: [{ value: "FCS-101", label: "FCS-101" }],
	termLabel: "2026/2027-Odd",
	weekLabel: "Week 12",
	monthLabel: "November 2026",
	enrolledActive: 120,
	windowTitle: "Morning Lab Block",
	targetRate: 90,
	currentRate: 92,
	varianceRate: 2,
	windowClosesIn: "18m",
	timezoneLabel: "WIB (UTC+7)",
	selectedDay: "Tuesday",
	dayHeaders: [
		{
			dayName: "Tuesday",
			shortLabel: "Tue 24",
			date: "2026-11-24",
			isToday: false,
			isSelected: true,
		},
	],
	timeSlots: ["09:00", "13:00"],
	roomLoads: [
		{ roomCode: "H.2.4", buildingCode: "H", loadPercent: 84, tone: "primary" },
	],
	sessions: [
		{
			sessionId: SAMPLE_UUID_3,
			courseCode: "FCS-101",
			courseName: "Logika Informatika",
			section: "A",
			instructor: "Dr. Budi Santoso",
			roomCode: "H.2.4",
			buildingCode: "H",
			buildingName: "Gedung H",
			facultyCode: "FCS",
			category: "lab",
			dayOfWeek: "Tuesday",
			startTime: "09:00",
			endTime: "11:30",
			durationMinutes: 150,
			checkedInCount: 24,
			enrolledCount: 28,
			capacity: 30,
			yieldPercent: 85.7,
			state: "active",
			isFlagged: false,
			stateLabel: "Active",
			note: "",
		},
	],
	selectedDaySessionCount: 1,
	totalSessionsCount: 1,
};

const STUDENTS_FIXTURE: DashboardStudentsListData = {
	role: "academic",
	scopeLabel: "Academic Division · All Campus",
	filterMode: "faculty",
	filterLabel: "Faculty",
	selectedFilter: "FCS",
	filterOptions: [{ value: "FCS", label: "FCS · Computer Science" }],
	totalCount: 1,
	registeredCount: 1,
	averageRate: 94.5,
	warningCount: 0,
	students: [
		{
			id: SAMPLE_UUID_2,
			studentId: "STU-FCS-001",
			name: "David Kim",
			initials: "DK",
			photoUrl: null,
			email: "david.kim@appsensi.ac.id",
			facultyCode: "FCS",
			facultyName: "Fakultas Ilmu Komputer",
			department: "Informatics",
			cohort: "2024 · Odd",
			passkeyRegistered: true,
			attendanceRate: 94.5,
			enrolledCourses: 7,
			lastCheckInAt: "2026-11-25 09:01:00 WIB",
			status: "good_standing",
			statusLabel: "Good Standing",
		},
	],
};

const STUDENT_PROFILE_FIXTURE: DashboardStudentProfileData = {
	student: {
		id: SAMPLE_UUID_2,
		studentId: "STU-FCS-001",
		name: "David Kim",
		initials: "DK",
		photoUrl: null,
		email: "david.kim@appsensi.ac.id",
		facultyCode: "FCS",
		facultyName: "Fakultas Ilmu Komputer",
		programLabel: "Informatics · 2024 · Odd",
		roomLabel: "Gedung H · Room H.2.4",
		advisor: "Dr. Budi Santoso",
		passkeyRegistered: true,
		passkeyLabel: "PASSKEY VERIFIED",
		academicStatusLabel: "Active",
		attendanceRate: 94.5,
		excusedCount: 0,
		creditsCompleted: 21,
	},
	stats: [
		{
			id: "rate",
			label: "Attendance Rate",
			value: "94.5%",
			unit: "AVG",
			delta: "+2.1%",
			deltaDirection: "up",
			deltaTone: "positive",
			footerLabel: "vs target",
			footerValue: "90%",
			sparkline: [90, 92, 94.5],
			progressPercent: 94.5,
		},
	],
	courses: [
		{
			sessionId: SAMPLE_UUID_3,
			courseCode: "FCS-101",
			courseName: "Logika Informatika",
			instructor: "Dr. Budi Santoso",
			sessionsTotal: 12,
			attended: 11,
			rate: 91.7,
			status: "good_standing",
			statusLabel: "Good Standing",
		},
	],
	recentLogs: [
		{
			id: SAMPLE_UUID_1,
			sessionId: SAMPLE_UUID_3,
			title: "FCS-101 Logika Informatika",
			location: "Gedung H · Room H.2.4",
			timeLabel: "09:01 WIB",
			dateLabel: "Nov 25, 2026",
			status: "present",
			statusLabel: "Present",
		},
	],
	adminProfile: [{ label: "Student ID", value: "STU-FCS-001", mono: true }],
	timeline: [],
	authenticator: {
		status: "active",
		label: "WebAuthn Passkey: ACTIVE",
		detail: "Platform · Face ID",
		rpId: "appsensi.ac.id",
		signCount: 12,
		lastVerifiedAt: "2026-11-25 09:01:00 WIB",
	},
};

describe("dashboard REST-wrapping tRPC router", () => {
	const originalFetch = globalThis.fetch;
	const originalServerUrl = process.env.VITE_WEBAUTHN_SERVER_URL;
	const originalInternalUrl = process.env.WEBAUTHN_SERVER_URL;
	let recorded: RecordedRequest[] = [];
	let upstreamHandler: (req: RecordedRequest) => Response | Promise<Response>;

	beforeEach(() => {
		recorded = [];
		delete process.env.VITE_WEBAUTHN_SERVER_URL;
		delete process.env.WEBAUTHN_SERVER_URL;

		upstreamHandler = () =>
			Response.json({ error: "Not found" }, { status: 404 });

		const mockFetch = async (
			input: RequestInfo | URL,
			init?: RequestInit,
		): Promise<Response> => {
			const request = new Request(input, init);
			const bodyText =
				request.method === "GET" || request.method === "HEAD"
					? null
					: await request.text();
			const entry: RecordedRequest = {
				method: request.method,
				url: request.url,
				headers: request.headers,
				bodyText,
			};
			recorded.push(entry);
			return upstreamHandler(entry);
		};

		globalThis.fetch = Object.assign(mockFetch, {
			preconnect: originalFetch.preconnect,
		});
	});

	afterEach(() => {
		globalThis.fetch = originalFetch;
		if (originalServerUrl === undefined) {
			delete process.env.VITE_WEBAUTHN_SERVER_URL;
		} else {
			process.env.VITE_WEBAUTHN_SERVER_URL = originalServerUrl;
		}
		if (originalInternalUrl === undefined) {
			delete process.env.WEBAUTHN_SERVER_URL;
		} else {
			process.env.WEBAUTHN_SERVER_URL = originalInternalUrl;
		}
	});

	function createEndToEndClient(sessionToken?: string) {
		return createTRPCClient<TRPCRouter>({
			links: [
				httpBatchStreamLink({
					transformer: superjson,
					url: "http://dashboard.local/api/trpc",
					headers: () =>
						sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {},
					fetch: (input, init) => {
						const req = new Request(input, init);
						return fetchRequestHandler({
							req,
							router: trpcRouter,
							endpoint: "/api/trpc",
							createContext: () => ({
								sessionToken: extractSessionToken(req),
							}),
						});
					},
				}),
			],
		});
	}

	it("extracts bearer header, X-Session-Token, and session cookie", () => {
		const bearerReq = new Request("http://dashboard.local", {
			headers: { Authorization: "Bearer tok-bearer" },
		});
		expect(extractSessionToken(bearerReq)).toBe("tok-bearer");

		const xHeaderReq = new Request("http://dashboard.local", {
			headers: { "X-Session-Token": "tok-header" },
		});
		expect(extractSessionToken(xHeaderReq)).toBe("tok-header");

		const cookieReq = new Request("http://dashboard.local", {
			headers: {
				Cookie: `foo=bar; ${SESSION_COOKIE_NAME}=tok%2Dcookie; baz=1`,
			},
		});
		expect(extractSessionToken(cookieReq)).toBe("tok-cookie");
	});

	it("rejects all 6 dashboard queries with UNAUTHORIZED when unauthenticated", async () => {
		const anon = trpcRouter.createCaller({});

		await expect(anon.dashboard.overview({})).rejects.toMatchObject({
			code: "UNAUTHORIZED",
		});
		await expect(anon.dashboard.schedule({})).rejects.toMatchObject({
			code: "UNAUTHORIZED",
		});
		await expect(anon.dashboard.attendanceHub({})).rejects.toMatchObject({
			code: "UNAUTHORIZED",
		});
		await expect(
			anon.dashboard.sessionLog({ sessionId: SAMPLE_UUID_3 }),
		).rejects.toMatchObject({ code: "UNAUTHORIZED" });
		await expect(anon.dashboard.students({})).rejects.toMatchObject({
			code: "UNAUTHORIZED",
		});
		await expect(
			anon.dashboard.studentProfile({ studentId: "STU-FCS-001" }),
		).rejects.toMatchObject({ code: "UNAUTHORIZED" });

		expect(recorded).toHaveLength(0);
	});

	it("wraps all 6 unified dashboard REST endpoints directly with Bearer token", async () => {
		upstreamHandler = (req) => {
			const parsed = new URL(req.url);
			if (parsed.pathname === "/dashboard/overview") {
				return Response.json(OVERVIEW_FIXTURE);
			}
			if (parsed.pathname === "/dashboard/attendance-hub") {
				return Response.json(ATTENDANCE_HUB_FIXTURE);
			}
			if (parsed.pathname === `/dashboard/sessions/${SAMPLE_UUID_3}`) {
				return Response.json(SESSION_LOG_FIXTURE);
			}
			if (parsed.pathname === "/dashboard/schedule") {
				return Response.json(SCHEDULE_FIXTURE);
			}
			if (parsed.pathname === "/dashboard/students") {
				return Response.json(STUDENTS_FIXTURE);
			}
			if (parsed.pathname === "/dashboard/students/STU-FCS-001") {
				return Response.json(STUDENT_PROFILE_FIXTURE);
			}
			return Response.json({ error: "Not found" }, { status: 404 });
		};

		const client = createEndToEndClient("unified-tok");

		const overview = await client.dashboard.overview.query({ filter: "FCS" });
		expect(overview.selectedFilter).toBe("FCS");
		expect(overview.breakdownItems[0]?.code).toBe("FCS");
		expect(recorded).toHaveLength(1);
		expect(recorded[0]?.headers.get("authorization")).toBe(
			"Bearer unified-tok",
		);
		expect(new URL(recorded[0]?.url ?? "").pathname).toBe(
			"/dashboard/overview",
		);
		expect(new URL(recorded[0]?.url ?? "").searchParams.get("filter")).toBe(
			"FCS",
		);

		recorded = [];
		const hub = await client.dashboard.attendanceHub.query({
			query: "FCS",
			date: "2026-11-25",
			status: "active",
			scopeFilter: "FCS-101",
			page: 2,
			pageSize: 8,
		});
		expect(hub.rows[0]?.sessionId).toBe(SAMPLE_UUID_3);
		expect(recorded).toHaveLength(1);
		const hubUrl = new URL(recorded[0]?.url ?? "");
		expect(hubUrl.pathname).toBe("/dashboard/attendance-hub");
		expect(hubUrl.searchParams.get("query")).toBe("FCS");
		expect(hubUrl.searchParams.get("date")).toBe("2026-11-25");
		expect(hubUrl.searchParams.get("status")).toBe("active");
		expect(hubUrl.searchParams.get("scope")).toBe("FCS-101");
		expect(hubUrl.searchParams.get("page")).toBe("2");
		expect(hubUrl.searchParams.get("pageSize")).toBe("8");

		recorded = [];
		const sessionLog = await client.dashboard.sessionLog.query({
			sessionId: SAMPLE_UUID_3,
			date: "2026-11-25",
		});
		expect(sessionLog.canMarkAttendance).toBe(true);
		expect(sessionLog.students[0]?.status).toBe("excused");
		expect(recorded).toHaveLength(1);
		const sessionUrl = new URL(recorded[0]?.url ?? "");
		expect(sessionUrl.pathname).toBe(`/dashboard/sessions/${SAMPLE_UUID_3}`);
		expect(sessionUrl.searchParams.get("date")).toBe("2026-11-25");

		recorded = [];
		const schedule = await client.dashboard.schedule.query({
			filter: "labs",
			scopeFilter: "FCS",
			day: "Tuesday",
		});
		expect(schedule.selectedDay).toBe("Tuesday");
		expect(schedule.sessions[0]?.category).toBe("lab");
		expect(recorded).toHaveLength(1);
		const scheduleUrl = new URL(recorded[0]?.url ?? "");
		expect(scheduleUrl.pathname).toBe("/dashboard/schedule");
		expect(scheduleUrl.searchParams.get("filter")).toBe("labs");
		expect(scheduleUrl.searchParams.get("scope")).toBe("FCS");
		expect(scheduleUrl.searchParams.get("day")).toBe("Tuesday");

		recorded = [];
		const students = await client.dashboard.students.query({
			query: "David",
			filter: "FCS",
			passkey: "registered",
		});
		expect(students.students[0]?.studentId).toBe("STU-FCS-001");
		expect(recorded).toHaveLength(1);
		const studentsUrl = new URL(recorded[0]?.url ?? "");
		expect(studentsUrl.pathname).toBe("/dashboard/students");
		expect(studentsUrl.searchParams.get("query")).toBe("David");
		expect(studentsUrl.searchParams.get("filter")).toBe("FCS");
		expect(studentsUrl.searchParams.get("passkey")).toBe("registered");

		recorded = [];
		const profile = await client.dashboard.studentProfile.query({
			studentId: "STU-FCS-001",
		});
		expect(profile.student.studentId).toBe("STU-FCS-001");
		expect(recorded).toHaveLength(1);
		expect(new URL(recorded[0]?.url ?? "").pathname).toBe(
			"/dashboard/students/STU-FCS-001",
		);
	});

	it("passes through 401, 403, 404, unreachable, and schema errors without fallback", async () => {
		const caller = trpcRouter.createCaller({ sessionToken: "scoped-tok" });

		upstreamHandler = () =>
			Response.json({ error: "Token expired" }, { status: 401 });
		await expect(caller.dashboard.overview({})).rejects.toMatchObject({
			code: "UNAUTHORIZED",
		});

		upstreamHandler = () =>
			Response.json({ error: "Access forbidden" }, { status: 403 });
		await expect(caller.dashboard.overview({})).rejects.toMatchObject({
			code: "FORBIDDEN",
		});

		upstreamHandler = () =>
			Response.json({ error: "Not found" }, { status: 404 });
		await expect(caller.dashboard.overview({})).rejects.toMatchObject({
			code: "NOT_FOUND",
		});
		await expect(
			caller.dashboard.sessionLog({ sessionId: SAMPLE_UUID_3 }),
		).rejects.toMatchObject({ code: "NOT_FOUND" });
		await expect(
			caller.dashboard.studentProfile({ studentId: "STU-FEB-999" }),
		).rejects.toMatchObject({ code: "NOT_FOUND" });

		upstreamHandler = () => Response.json({ invalid: true });
		await expect(caller.dashboard.overview({})).rejects.toMatchObject({
			code: "INTERNAL_SERVER_ERROR",
		});

		upstreamHandler = () => {
			throw new TypeError("fetch failed");
		};
		await expect(caller.dashboard.overview({})).rejects.toMatchObject({
			code: "INTERNAL_SERVER_ERROR",
			message: expect.stringContaining("Cannot reach appsensi-server"),
		});
	});

	it("wires auth.logout with POST /logout and supports 204 No Content", async () => {
		const anonCaller = trpcRouter.createCaller({});
		expect(await anonCaller.auth.logout()).toEqual({ revoked: false });
		expect(recorded).toHaveLength(0);

		upstreamHandler = () => new Response(null, { status: 204 });
		const authClient = createEndToEndClient("logout-tok");
		expect(await authClient.auth.logout.mutate()).toEqual({ revoked: true });
		expect(recorded).toHaveLength(1);
		expect(recorded[0]?.method).toBe("POST");
		expect(new URL(recorded[0]?.url ?? "").pathname).toBe("/logout");
		expect(recorded[0]?.headers.get("authorization")).toBe("Bearer logout-tok");
	});

	it("forwards optional manual attendance status and supports deleteAttendance", async () => {
		upstreamHandler = (req) => {
			if (req.url.includes(`/schedules/${SAMPLE_UUID_3}/attendance`)) {
				if (req.method === "POST") {
					const payload = JSON.parse(req.bodyText ?? "{}") as {
						status?: string;
					};
					return Response.json(
						{
							id: SAMPLE_UUID_1,
							scheduleId: SAMPLE_UUID_3,
							studentId: SAMPLE_UUID_2,
							sessionDate: "2026-11-25",
							checkedInAt: "2026-11-25T06:00:00Z",
							status: payload.status ?? "present",
							verificationMethod: "manual",
						},
						{ status: 201 },
					);
				}
				if (req.method === "DELETE") {
					return Response.json({ deleted: true });
				}
			}
			return Response.json({ error: "Not found" }, { status: 404 });
		};

		const client = createEndToEndClient("lec-tok");
		const lateResult = await client.lecturer.markAttendance.mutate({
			scheduleId: SAMPLE_UUID_3,
			studentId: SAMPLE_UUID_2,
			date: "2026-11-25",
			status: "late",
		});
		expect(lateResult.status).toBe("late");
		expect(JSON.parse(recorded[0]?.bodyText ?? "{}")).toEqual({
			studentId: SAMPLE_UUID_2,
			date: "2026-11-25",
			status: "late",
		});

		const excusedResult = await client.lecturer.markAttendance.mutate({
			scheduleId: SAMPLE_UUID_3,
			studentId: SAMPLE_UUID_2,
			date: "2026-11-25",
			status: "excused",
		});
		expect(excusedResult.status).toBe("excused");
		expect(JSON.parse(recorded[1]?.bodyText ?? "{}")).toEqual({
			studentId: SAMPLE_UUID_2,
			date: "2026-11-25",
			status: "excused",
		});

		const deleted = await client.lecturer.deleteAttendance.mutate({
			scheduleId: SAMPLE_UUID_3,
			studentId: SAMPLE_UUID_2,
			date: "2026-11-25",
		});
		expect(deleted.deleted).toBe(true);
	});

	it("supports health.ping, auth.me, and rejects unauthenticated lecturer mutations", async () => {
		upstreamHandler = (req) => {
			if (req.url.endsWith("/ping")) {
				return Response.json({ message: "pong" });
			}
			return Response.json({ error: "Not found" }, { status: 404 });
		};

		const anon = trpcRouter.createCaller({});
		expect(await anon.auth.me()).toBeNull();
		expect(await anon.health.ping()).toEqual({ ok: true, message: "pong" });
		await expect(
			anon.lecturer.markAttendance({
				scheduleId: SAMPLE_UUID_1,
				studentId: SAMPLE_UUID_2,
			}),
		).rejects.toMatchObject({ code: "UNAUTHORIZED" });
	});
});
