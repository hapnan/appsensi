import { afterEach, beforeEach, describe, expect, it } from "bun:test";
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

describe("unified role-scoped dashboard tRPC router", () => {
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

	it("scopes fallback overview, attendance, schedule, and students by role", async () => {
		const caller = trpcRouter.createCaller({});

		const academic = await caller.dashboard.overview({
			previewRole: "academic",
		});
		expect(academic.source).toBe("fallback");
		expect(academic.data.filterMode).toBe("faculty");
		expect(academic.data.filterLabel).toBe("Faculty");
		expect(academic.data.breakdownItems.length).toBe(6);

		const admin = await caller.dashboard.overview({
			previewRole: "admin",
			filter: "FCS-104",
		});
		expect(admin.data.filterMode).toBe("code");
		expect(admin.data.filterLabel).toBe("Code");
		expect(admin.data.selectedFilter).toBe("FCS-104");
		expect(admin.data.breakdownItems.map((i) => i.code)).toEqual(["FCS-104"]);

		const lecturer = await caller.dashboard.overview({
			previewRole: "lecturer",
		});
		expect(lecturer.data.filterMode).toBe("code");
		expect(lecturer.data.filterLabel).toBe("Code");
		expect(lecturer.data.filterOptions.map((o) => o.value)).toEqual([
			"FCS-101",
			"FCS-102",
			"FCS-103",
			"FCS-106",
		]);

		const lecHub = await caller.dashboard.attendanceHub({
			previewRole: "lecturer",
		});
		expect(
			lecHub.data.rows.every((r) =>
				["FCS-101", "FCS-102", "FCS-103", "FCS-106"].includes(r.courseCode),
			),
		).toBe(true);

		const adminSched = await caller.dashboard.schedule({
			previewRole: "admin",
		});
		expect(adminSched.data.sessions.every((s) => s.facultyCode === "FCS")).toBe(
			true,
		);

		const lecStudents = await caller.dashboard.students({
			previewRole: "lecturer",
			filter: "FCS-102",
		});
		expect(lecStudents.data.filterMode).toBe("code");
		expect(lecStudents.data.totalCount).toBeGreaterThan(0);

		const adminStudents = await caller.dashboard.students({
			previewRole: "admin",
			filter: "FCS-104",
		});
		expect(adminStudents.data.filterMode).toBe("code");
		expect(adminStudents.data.totalCount).toBeGreaterThan(0);
		expect(
			adminStudents.data.students.every((s) => s.facultyCode === "FCS"),
		).toBe(true);
	});

	it("composes live Lecturer views and enables inline attendance marking", async () => {
		upstreamHandler = (req) => {
			if (req.url.endsWith("/dashboard/me")) {
				return Response.json({
					userId: SAMPLE_UUID_1,
					username: "LEC-FCS-001",
					email: "siti@appsensi.ac.id",
					displayName: "Dr. Siti",
					userType: "lecturer",
					profileId: SAMPLE_UUID_2,
				});
			}
			if (req.url.endsWith("/dashboard/lecturer/summary")) {
				return Response.json({
					lecturerId: SAMPLE_UUID_2,
					lecturerName: "Dr. Siti",
					totalSchedules: 1,
					totalEnrolled: 2,
					totalAttendances: 1,
				});
			}
			if (req.url.endsWith("/dashboard/lecturer/schedules")) {
				return Response.json([
					{
						id: SAMPLE_UUID_3,
						scheduleId: SAMPLE_UUID_3,
						courseCode: "FCS-102",
						courseName: "Algorithms",
						section: "A",
						roomCode: "H.2.4",
						dayOfWeek: "Tuesday",
						startTime: "13:00",
						endTime: "15:30",
						enrolledCount: 2,
						attendanceCount: 1,
					},
				]);
			}
			if (req.url.includes(`/schedules/${SAMPLE_UUID_3}/attendance`)) {
				if (req.method === "POST") {
					return Response.json(
						{
							id: SAMPLE_UUID_1,
							scheduleId: SAMPLE_UUID_3,
							studentId: SAMPLE_UUID_2,
							sessionDate: "2026-11-25",
							checkedInAt: "2026-11-25T06:00:00Z",
						},
						{ status: 201 },
					);
				}
				if (req.method === "DELETE") {
					return Response.json({ deleted: true });
				}
				return Response.json({
					scheduleId: SAMPLE_UUID_3,
					sessionDate: "2026-11-25",
					total: 2,
					present: 1,
					absent: 1,
					students: [
						{
							studentId: SAMPLE_UUID_2,
							studentBadgeId: "STU-FCS-001",
							name: "David Kim",
							department: "Informatics",
							status: "present",
							checkedInAt: "2026-11-25T06:01:00Z",
						},
					],
				});
			}
			return Response.json({ error: "Not found" }, { status: 404 });
		};

		const client = createEndToEndClient("lec-tok");
		const overview = await client.dashboard.overview.query({});
		expect(overview.source).toBe("live");
		expect(overview.data.filterMode).toBe("code");
		expect(overview.data.breakdownItems[0]?.code).toBe("FCS-102");

		const log = await client.dashboard.sessionLog.query({
			sessionId: SAMPLE_UUID_3,
			date: "2026-11-25",
		});
		expect(log.source).toBe("live");
		expect(log.data.canMarkAttendance).toBe(true);
		expect(log.data.students[0]?.name).toBe("David Kim");

		const marked = await client.lecturer.markAttendance.mutate({
			scheduleId: SAMPLE_UUID_3,
			studentId: SAMPLE_UUID_2,
			date: "2026-11-25",
		});
		expect(marked.sessionDate).toBe("2026-11-25");

		const deleted = await client.lecturer.deleteAttendance.mutate({
			scheduleId: SAMPLE_UUID_3,
			studentId: SAMPLE_UUID_2,
			date: "2026-11-25",
		});
		expect(deleted.deleted).toBe(true);
	});

	it("composes live Admin Staff and Academic Division views", async () => {
		upstreamHandler = (req) => {
			const token = req.headers.get("authorization");
			if (req.url.endsWith("/dashboard/me")) {
				if (token === "Bearer admin-tok") {
					return Response.json({
						userId: SAMPLE_UUID_1,
						username: "EMP-SA-001",
						email: "sa@appsensi.ac.id",
						userType: "employee",
						jobRole: "student_affairs",
						facultyId: SAMPLE_UUID_2,
						facultyCode: "FCS",
						facultyName: "Computer Science",
					});
				}
				return Response.json({
					userId: SAMPLE_UUID_1,
					username: "EMP-AC-001",
					email: "ac@appsensi.ac.id",
					userType: "employee",
					jobRole: "academic_affairs",
				});
			}
			if (req.url.endsWith("/dashboard/student-affairs/summary")) {
				return Response.json({
					facultyId: SAMPLE_UUID_2,
					facultyCode: "FCS",
					facultyName: "Computer Science",
					totalStudents: 2,
					registeredStudents: 1,
					totalCourses: 4,
					totalEnrollments: 6,
					totalAttendances: 12,
				});
			}
			if (req.url.includes("/dashboard/student-affairs/students")) {
				return Response.json([
					{
						id: SAMPLE_UUID_3,
						studentId: "STU-FCS-001",
						name: "David Kim",
						department: "Informatics",
						isRegistered: true,
						enrolledCourses: 3,
						attendanceCount: 12,
					},
				]);
			}
			if (req.url.includes("/dashboard/student-affairs/attendance")) {
				return Response.json([
					{
						id: SAMPLE_UUID_1,
						courseCode: "FCS-101",
						courseName: "Logika Informatika",
						roomCode: "H.2.4",
						sessionDate: "2026-11-25",
					},
				]);
			}
			if (req.url.endsWith("/attendance/demo-catalog")) {
				return Response.json([
					{
						code: "h.2.4",
						floor: 2,
						roomNumber: "4",
						buildingCode: "H",
						buildingName: "Gedung H",
						facultyCode: "FCS",
						facultyName: "Computer Science",
						schedules: [
							{
								id: SAMPLE_UUID_1,
								courseCode: "FCS-101",
								courseName: "Logika Informatika",
								section: "A",
								dayOfWeek: "Monday",
								startTime: "09:00",
								endTime: "11:30",
							},
						],
					},
				]);
			}
			if (req.url.endsWith("/dashboard/academic/summary")) {
				return Response.json({
					totalFaculties: 1,
					totalBuildings: 9,
					totalRooms: 42,
					totalCourses: 1,
					totalLecturers: 1,
					totalEmployees: 1,
					totalClassSchedules: 1,
					totalStudents: 1,
				});
			}
			if (req.url.endsWith("/dashboard/academic/faculties")) {
				return Response.json([
					{ id: SAMPLE_UUID_2, code: "FCS", name: "Computer Science" },
				]);
			}
			if (req.url.endsWith("/dashboard/academic/courses")) {
				return Response.json([
					{
						id: SAMPLE_UUID_3,
						code: "FCS-101",
						name: "Logic",
						credits: 3,
						faculty_id: SAMPLE_UUID_2,
					},
				]);
			}
			if (req.url.endsWith("/dashboard/academic/schedules")) {
				return Response.json([
					{
						id: SAMPLE_UUID_1,
						course_id: SAMPLE_UUID_3,
						start_time: "09:00",
					},
				]);
			}
			if (req.url.endsWith("/registration/list")) {
				return Response.json([
					{
						id: SAMPLE_UUID_3,
						name: "David Kim",
						username: "STU-FCS-001",
						department: "Informatics",
						isRegistered: true,
					},
				]);
			}
			return Response.json({ error: "Not found" }, { status: 404 });
		};

		const adminClient = createEndToEndClient("admin-tok");
		const adminOverview = await adminClient.dashboard.overview.query({});
		expect(adminOverview.source).toBe("live");
		expect(adminOverview.data.filterMode).toBe("code");
		expect(adminOverview.data.breakdownItems[0]?.code).toBe("FCS-101");

		const academicClient = createEndToEndClient("acad-tok");
		const acadOverview = await academicClient.dashboard.overview.query({});
		expect(acadOverview.source).toBe("live");
		expect(acadOverview.data.filterMode).toBe("faculty");
		expect(acadOverview.data.breakdownItems[0]?.code).toBe("FCS");

		const acadStudents = await academicClient.dashboard.students.query({});
		expect(acadStudents.source).toBe("live");
		expect(acadStudents.data.students[0]?.studentId).toBe("STU-FCS-001");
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
