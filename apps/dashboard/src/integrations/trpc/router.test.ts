import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import {
	extractSessionToken,
	SESSION_COOKIE_NAME,
} from "@appsensi/shared/server-client";
import { createTRPCClient, httpBatchStreamLink } from "@trpc/client";
import { TRPCError } from "@trpc/server";
import { fetchRequestHandler } from "@trpc/server/adapters/fetch";
import superjson from "superjson";
import {
	getFallbackAnalytics,
	getFallbackAttendanceHub,
	getFallbackOverview,
	getFallbackSchedule,
	getFallbackSessionLog,
	getFallbackStudentProfile,
	getFallbackStudents,
} from "./fallback-data";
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

describe("dashboard tRPC router", () => {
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

	describe("extractSessionToken", () => {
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
	});

	describe("telemetry fallback routes", () => {
		it("returns source='live' when appsensi-server implements dashboard endpoints", async () => {
			process.env.WEBAUTHN_SERVER_URL = "http://appsensi-server:8080";
			upstreamHandler = (req) => {
				if (req.url.includes("/dashboard/overview")) {
					return Response.json(getFallbackOverview("FCS"));
				}
				if (req.url.includes("/dashboard/schedule")) {
					return Response.json(getFallbackSchedule({ filter: "labs" }));
				}
				if (req.url.includes("/dashboard/analytics")) {
					return Response.json(getFallbackAnalytics({ scope: "stem" }));
				}
				if (req.url.includes("/dashboard/attendance-hub")) {
					return Response.json(getFallbackAttendanceHub({ page: 1 }));
				}
				if (req.url.includes("/dashboard/sessions/")) {
					return Response.json(getFallbackSessionLog("ses-fcs-101"));
				}
				if (req.url.includes("/dashboard/students/STU-FCS-001")) {
					return Response.json(getFallbackStudentProfile("STU-FCS-001"));
				}
				if (req.url.includes("/dashboard/students")) {
					return Response.json(getFallbackStudents({ faculty: "FCS" }));
				}
				return Response.json({ error: "Not found" }, { status: 404 });
			};

			const client = createEndToEndClient();
			const overview = await client.dashboard.overview.query({
				faculty: "FCS",
			});
			const schedule = await client.dashboard.schedule.query({
				filter: "labs",
			});
			const analytics = await client.dashboard.analytics.query({
				scope: "stem",
			});
			const hub = await client.dashboard.attendanceHub.query({ page: 1 });
			const session = await client.dashboard.sessionLog.query({
				sessionId: "ses-fcs-101",
			});
			const students = await client.dashboard.students.query({
				faculty: "FCS",
			});
			const profile = await client.dashboard.studentProfile.query({
				studentId: "STU-FCS-001",
			});

			expect(overview.source).toBe("live");
			expect(schedule.source).toBe("live");
			expect(analytics.source).toBe("live");
			expect(hub.source).toBe("live");
			expect(session.source).toBe("live");
			expect(students.source).toBe("live");
			expect(profile.source).toBe("live");

			expect(recorded.map((r) => r.url)).toEqual([
				"http://appsensi-server:8080/dashboard/overview?faculty=FCS",
				"http://appsensi-server:8080/dashboard/schedule?filter=labs",
				"http://appsensi-server:8080/dashboard/analytics?scope=stem",
				"http://appsensi-server:8080/dashboard/attendance-hub?page=1",
				"http://appsensi-server:8080/dashboard/sessions/ses-fcs-101",
				"http://appsensi-server:8080/dashboard/students?faculty=FCS",
				"http://appsensi-server:8080/dashboard/students/STU-FCS-001",
			]);
		});

		it("falls back cleanly with source='fallback' on HTTP 404", async () => {
			upstreamHandler = () =>
				Response.json({ error: "Route not implemented" }, { status: 404 });

			const caller = trpcRouter.createCaller({});
			const res = await caller.dashboard.overview();

			expect(res.source).toBe("fallback");
			expect(res.data.faculties.length).toBe(6);
			expect(res.data.stats.length).toBe(4);
		});

		it("falls back cleanly with source='fallback' on HTTP 501", async () => {
			upstreamHandler = () =>
				Response.json({ error: "Not implemented" }, { status: 501 });

			const caller = trpcRouter.createCaller({});
			const res = await caller.dashboard.analytics({ scope: "below-target" });

			expect(res.source).toBe("fallback");
			expect(res.data.departments.every((d) => d.rate < 90)).toBe(true);
		});

		it("falls back cleanly with source='fallback' when appsensi-server is unreachable", async () => {
			globalThis.fetch = Object.assign(
				async (): Promise<Response> => {
					throw new TypeError("fetch failed");
				},
				{ preconnect: originalFetch.preconnect },
			);

			const caller = trpcRouter.createCaller({});
			const res = await caller.dashboard.studentProfile({
				studentId: "STU-FCS-001",
			});

			expect(res.source).toBe("fallback");
			expect(res.data.student.name).toBe("David Kim");
			expect(res.data.student.passkeyRegistered).toBe(true);
		});

		it("rethrows Zod contract mismatch errors instead of silently falling back", async () => {
			upstreamHandler = () => Response.json({ invalid: true }, { status: 200 });

			const caller = trpcRouter.createCaller({});
			let caught: unknown;
			try {
				await caller.dashboard.overview();
			} catch (err) {
				caught = err;
			}

			expect(caught).toBeInstanceOf(TRPCError);
			expect((caught as TRPCError).message).toContain(
				"Unexpected response format from appsensi-server",
			);
		});
	});

	describe("health, auth, and protected role routers", () => {
		it("rejects protected role procedures with UNAUTHORIZED when no token is provided", async () => {
			const caller = trpcRouter.createCaller({});
			await expect(caller.finance.summary()).rejects.toMatchObject({
				code: "UNAUTHORIZED",
			});
			await expect(caller.academic.summary()).rejects.toMatchObject({
				code: "UNAUTHORIZED",
			});
			await expect(caller.studentAffairs.summary()).rejects.toMatchObject({
				code: "UNAUTHORIZED",
			});
			await expect(caller.lecturer.summary()).rejects.toMatchObject({
				code: "UNAUTHORIZED",
			});
		});

		it("supports health.ping (online/offline) and auth.me", async () => {
			upstreamHandler = (req) => {
				if (req.url.endsWith("/ping")) {
					return Response.json({ message: "pong" });
				}
				if (req.url.endsWith("/dashboard/me")) {
					expect(req.headers.get("authorization")).toBe("Bearer sess-123");
					return Response.json({
						userId: SAMPLE_UUID_1,
						username: "EMP-FIN-001",
						email: "fin@appsensi.ac.id",
						displayName: "Finance Officer",
						userType: "employee",
						jobRole: "finance",
					});
				}
				return Response.json({ error: "Not found" }, { status: 404 });
			};

			const anon = trpcRouter.createCaller({});
			expect(await anon.auth.me()).toBeNull();
			expect(await anon.health.ping()).toEqual({ ok: true, message: "pong" });

			const authed = createEndToEndClient("sess-123");
			const me = await authed.auth.me.query();
			expect(me?.jobRole).toBe("finance");

			globalThis.fetch = Object.assign(
				async (): Promise<Response> => {
					throw new TypeError("offline");
				},
				{ preconnect: originalFetch.preconnect },
			);
			expect(await anon.health.ping()).toEqual({
				ok: false,
				message: "Offline",
			});
		});

		it("forwards Bearer token for finance summary and students", async () => {
			upstreamHandler = (req) => {
				expect(req.headers.get("authorization")).toBe("Bearer fin-tok");
				if (req.url.includes("/dashboard/finance/summary")) {
					return Response.json({
						totalStudents: 120,
						registeredStudents: 100,
						enrolledStudents: 110,
						totalCredits: 2200,
						totalFaculties: 6,
						academicTerm: "2026/2027-Odd",
						byFaculty: [
							{
								facultyId: SAMPLE_UUID_1,
								facultyCode: "FCS",
								facultyName: "Computer Science",
								totalStudents: 30,
								registeredStudents: 28,
								enrolledStudents: 30,
								totalCredits: 600,
							},
						],
					});
				}
				return Response.json([
					{
						id: SAMPLE_UUID_2,
						studentId: "STU-FCS-001",
						name: "David Kim",
						department: "CS",
						facultyId: SAMPLE_UUID_1,
						facultyCode: "FCS",
						facultyName: "Computer Science",
						enrolledCourses: 7,
						enrolledCredits: 21,
						isRegistered: true,
						createdAt: "2026-11-01T00:00:00Z",
					},
				]);
			};

			const client = createEndToEndClient("fin-tok");
			const summary = await client.finance.summary.query({
				academicTerm: "2026/2027-Odd",
			});
			const students = await client.finance.students.query({
				facultyId: SAMPLE_UUID_1,
				search: "David",
			});

			expect(summary.totalCredits).toBe(2200);
			expect(students).toHaveLength(1);
			expect(recorded[0]?.url).toContain("academicTerm=2026%2F2027-Odd");
			expect(recorded[1]?.url).toContain(`facultyId=${SAMPLE_UUID_1}`);
		});

		it("supports academic CRUD with snake_case response models and Bearer auth", async () => {
			upstreamHandler = (req) => {
				expect(req.headers.get("authorization")).toBe("Bearer acad-tok");
				if (req.url.endsWith("/dashboard/academic/summary")) {
					return Response.json({
						totalFaculties: 6,
						totalBuildings: 9,
						totalRooms: 42,
						totalCourses: 30,
						totalLecturers: 15,
						totalEmployees: 8,
						totalClassSchedules: 24,
						totalStudents: 120,
					});
				}
				if (
					req.url.endsWith("/dashboard/academic/courses") &&
					req.method === "POST"
				) {
					return Response.json({
						id: SAMPLE_UUID_1,
						code: "FCS-201",
						name: "Algorithms II",
						credits: 3,
						faculty_id: SAMPLE_UUID_2,
						created_at: "2026-11-01T00:00:00Z",
					});
				}
				if (req.method === "PUT") {
					return Response.json({
						id: SAMPLE_UUID_1,
						code: "FCS-201",
						name: "Algorithms II (Updated)",
						credits: 4,
						faculty_id: SAMPLE_UUID_2,
					});
				}
				if (req.method === "DELETE") {
					return Response.json({ deleted: true, id: SAMPLE_UUID_1 });
				}
				return Response.json([]);
			};

			const client = createEndToEndClient("acad-tok");
			const summary = await client.academic.summary.query();
			expect(summary.totalCourses).toBe(30);

			const created = await client.academic.createCourse.mutate({
				code: "FCS-201",
				name: "Algorithms II",
				credits: 3,
				facultyId: SAMPLE_UUID_2,
			});
			expect(created.faculty_id).toBe(SAMPLE_UUID_2);

			const updated = await client.academic.updateCourse.mutate({
				id: SAMPLE_UUID_1,
				code: "FCS-201",
				name: "Algorithms II (Updated)",
				credits: 4,
				facultyId: SAMPLE_UUID_2,
			});
			expect(updated.credits).toBe(4);
			expect(recorded[2]?.method).toBe("PUT");

			const deleted = await client.academic.deleteCourse.mutate({
				id: SAMPLE_UUID_1,
			});
			expect(deleted).toEqual({ deleted: true, id: SAMPLE_UUID_1 });
			expect(recorded[3]?.method).toBe("DELETE");
		});

		it("supports student affairs CRUD, enroll/drop, and lecturer attendance", async () => {
			upstreamHandler = (req) => {
				if (req.url.endsWith("/dashboard/student-affairs/summary")) {
					return Response.json({
						facultyId: SAMPLE_UUID_1,
						facultyCode: "FCS",
						facultyName: "Computer Science",
						totalStudents: 30,
						registeredStudents: 25,
						totalCourses: 10,
						totalEnrollments: 120,
						totalAttendances: 980,
					});
				}
				if (
					req.url.includes(`/students/${SAMPLE_UUID_2}/schedules`) &&
					req.method === "POST"
				) {
					return Response.json(
						{
							id: SAMPLE_UUID_3,
							studentId: SAMPLE_UUID_2,
							classScheduleId: SAMPLE_UUID_1,
							status: "enrolled",
						},
						{ status: 201 },
					);
				}
				if (
					req.url.includes(
						`/students/${SAMPLE_UUID_2}/schedules/${SAMPLE_UUID_1}`,
					) &&
					req.method === "DELETE"
				) {
					return Response.json({
						dropped: true,
						studentId: SAMPLE_UUID_2,
						classScheduleId: SAMPLE_UUID_1,
					});
				}
				if (req.url.includes("/dashboard/lecturer/summary")) {
					return Response.json({
						lecturerId: SAMPLE_UUID_1,
						lecturerName: "Dr. Siti",
						totalSchedules: 2,
						totalEnrolled: 60,
						totalAttendances: 420,
					});
				}
				if (req.url.includes("/attendance") && req.method === "POST") {
					return Response.json(
						{
							id: SAMPLE_UUID_3,
							scheduleId: SAMPLE_UUID_1,
							studentId: SAMPLE_UUID_2,
							sessionDate: "2026-11-25",
							checkedInAt: "2026-11-25T02:05:00Z",
						},
						{ status: 201 },
					);
				}
				if (req.url.includes("/attendance/") && req.method === "DELETE") {
					return Response.json({ deleted: true });
				}
				return Response.json([]);
			};

			const saClient = createEndToEndClient("sa-tok");
			const saSummary = await saClient.studentAffairs.summary.query();
			expect(saSummary.facultyCode).toBe("FCS");

			const enrolled =
				await saClient.studentAffairs.enrollStudentSchedule.mutate({
					studentId: SAMPLE_UUID_2,
					classScheduleId: SAMPLE_UUID_1,
				});
			expect(enrolled.status).toBe("enrolled");

			const dropped = await saClient.studentAffairs.dropStudentSchedule.mutate({
				studentId: SAMPLE_UUID_2,
				scheduleId: SAMPLE_UUID_1,
			});
			expect(dropped.dropped).toBe(true);

			const lecClient = createEndToEndClient("lec-tok");
			const lecSummary = await lecClient.lecturer.summary.query();
			expect(lecSummary.totalSchedules).toBe(2);

			const marked = await lecClient.lecturer.markAttendance.mutate({
				scheduleId: SAMPLE_UUID_1,
				studentId: SAMPLE_UUID_2,
				date: "2026-11-25",
			});
			expect(marked.sessionDate).toBe("2026-11-25");

			const removed = await lecClient.lecturer.deleteAttendance.mutate({
				scheduleId: SAMPLE_UUID_1,
				studentId: SAMPLE_UUID_2,
				date: "2026-11-25",
			});
			expect(removed.deleted).toBe(true);
			expect(recorded[recorded.length - 1]?.url).toContain("date=2026-11-25");
		});
	});
});
