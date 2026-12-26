import {
	academicCourseInputSchema,
	academicCourseSchema,
	academicCoursesListSchema,
	academicDeleteResponseSchema,
	academicEmployeeInputSchema,
	academicEmployeeSchema,
	academicEmployeesListSchema,
	academicFacultiesListSchema,
	academicFacultyInputSchema,
	academicFacultySchema,
	academicLecturerInputSchema,
	academicLecturerSchema,
	academicLecturersListSchema,
	academicScheduleInputSchema,
	academicScheduleSchema,
	academicSchedulesListSchema,
	academicSummarySchema,
	dashboardUserContextSchema,
	employeeJobRoleSchema,
	financeStudentsListSchema,
	financeSummarySchema,
	lecturerAttendanceSheetSchema,
	lecturerDeleteAttendanceResultSchema,
	lecturerMarkAttendanceResultSchema,
	lecturerScheduleStudentsListSchema,
	lecturerSchedulesListSchema,
	lecturerSummarySchema,
	pingResponseSchema,
	publicCatalogListSchema,
	studentAffairsAttendanceListSchema,
	studentAffairsDropResponseSchema,
	studentAffairsEnrollmentSchema,
	studentAffairsEnrollmentsListSchema,
	studentAffairsStudentInputSchema,
	studentAffairsStudentSchema,
	studentAffairsStudentsListSchema,
	studentAffairsSummarySchema,
} from "@appsensi/shared/dashboard-api-schemas";
import {
	dashboardAnalyticsResponseSchema,
	dashboardAnalyticsSchema,
	dashboardAttendanceHubResponseSchema,
	dashboardAttendanceHubSchema,
	dashboardOverviewResponseSchema,
	dashboardOverviewSchema,
	dashboardScheduleResponseSchema,
	dashboardScheduleSchema,
	dashboardSessionLogResponseSchema,
	dashboardSessionLogSchema,
	dashboardStudentProfileResponseSchema,
	dashboardStudentProfileSchema,
	dashboardStudentsListResponseSchema,
	dashboardStudentsListSchema,
	facultyCodeSchema,
} from "@appsensi/shared/dashboard-schemas";
import { sessionDateSchema } from "@appsensi/shared/date";
import {
	fetchAppsensiServer,
	fetchAppsensiServerWithFallback,
} from "@appsensi/shared/server-client";
import { TRPCError, type TRPCRouterRecord } from "@trpc/server";
import { z } from "zod";
import {
	getFallbackAnalytics,
	getFallbackAttendanceHub,
	getFallbackOverview,
	getFallbackSchedule,
	getFallbackSessionLog,
	getFallbackStudentProfile,
	getFallbackStudents,
} from "./fallback-data";
import { createTRPCRouter, protectedProcedure, publicProcedure } from "./init";

function compactObject<T extends Record<string, unknown>>(
	input: T,
): Record<string, unknown> {
	const result: Record<string, unknown> = {};
	for (const [key, value] of Object.entries(input)) {
		if (value === undefined) continue;
		if (typeof value === "string" && value.trim() === "") continue;
		result[key] = value;
	}
	return result;
}

const overviewInputSchema = z
	.object({
		faculty: facultyCodeSchema.optional(),
	})
	.optional();

const scheduleInputSchema = z
	.object({
		filter: z.enum(["all", "labs", "gedung-h", "flagged"]).optional(),
		day: z.string().optional(),
	})
	.optional();

const analyticsInputSchema = z
	.object({
		scope: z
			.enum(["all", "stem", "below-target", "critical", "week-12"])
			.optional(),
	})
	.optional();

const attendanceHubInputSchema = z
	.object({
		query: z.string().optional(),
		date: z.string().optional(),
		status: z
			.enum(["all", "active", "audit_pending", "completed", "scheduled"])
			.optional(),
		page: z.number().int().positive().optional(),
		pageSize: z.number().int().positive().max(25).optional(),
	})
	.optional();

const sessionLogInputSchema = z.object({
	sessionId: z.string().min(1),
});

const studentsInputSchema = z
	.object({
		query: z.string().optional(),
		faculty: facultyCodeSchema.optional(),
		passkey: z.enum(["all", "registered", "pending"]).optional(),
	})
	.optional();

const studentProfileInputSchema = z.object({
	studentId: z.string().min(1),
});

const idParamSchema = z.object({
	id: z.string().min(1),
});

const dashboardRouter = {
	overview: publicProcedure
		.input(overviewInputSchema)
		.output(dashboardOverviewResponseSchema)
		.query(({ ctx, input }) =>
			fetchAppsensiServerWithFallback({
				path: "/dashboard/overview",
				query: { faculty: input?.faculty },
				sessionToken: ctx.sessionToken,
				schema: dashboardOverviewSchema,
				fallbackError: "Failed to load dashboard overview",
				fallback: () => getFallbackOverview(input?.faculty),
			}),
		),

	schedule: publicProcedure
		.input(scheduleInputSchema)
		.output(dashboardScheduleResponseSchema)
		.query(({ ctx, input }) =>
			fetchAppsensiServerWithFallback({
				path: "/dashboard/schedule",
				query: { filter: input?.filter, day: input?.day },
				sessionToken: ctx.sessionToken,
				schema: dashboardScheduleSchema,
				fallbackError: "Failed to load dashboard schedule",
				fallback: () =>
					getFallbackSchedule({
						filter: input?.filter,
						day: input?.day,
					}),
			}),
		),

	analytics: publicProcedure
		.input(analyticsInputSchema)
		.output(dashboardAnalyticsResponseSchema)
		.query(({ ctx, input }) =>
			fetchAppsensiServerWithFallback({
				path: "/dashboard/analytics",
				query: { scope: input?.scope },
				sessionToken: ctx.sessionToken,
				schema: dashboardAnalyticsSchema,
				fallbackError: "Failed to load dashboard analytics",
				fallback: () => getFallbackAnalytics({ scope: input?.scope }),
			}),
		),

	attendanceHub: publicProcedure
		.input(attendanceHubInputSchema)
		.output(dashboardAttendanceHubResponseSchema)
		.query(({ ctx, input }) =>
			fetchAppsensiServerWithFallback({
				path: "/dashboard/attendance-hub",
				query: {
					query: input?.query,
					date: input?.date,
					status: input?.status,
					page: input?.page !== undefined ? String(input.page) : undefined,
					pageSize:
						input?.pageSize !== undefined ? String(input.pageSize) : undefined,
				},
				sessionToken: ctx.sessionToken,
				schema: dashboardAttendanceHubSchema,
				fallbackError: "Failed to load attendance log hub",
				fallback: () =>
					getFallbackAttendanceHub({
						query: input?.query,
						date: input?.date,
						status: input?.status,
						page: input?.page,
						pageSize: input?.pageSize,
					}),
			}),
		),

	sessionLog: publicProcedure
		.input(sessionLogInputSchema)
		.output(dashboardSessionLogResponseSchema)
		.query(({ ctx, input }) =>
			fetchAppsensiServerWithFallback({
				path: `/dashboard/sessions/${encodeURIComponent(input.sessionId)}`,
				sessionToken: ctx.sessionToken,
				schema: dashboardSessionLogSchema,
				fallbackError: "Failed to load session log",
				fallback: () => getFallbackSessionLog(input.sessionId),
			}),
		),

	students: publicProcedure
		.input(studentsInputSchema)
		.output(dashboardStudentsListResponseSchema)
		.query(({ ctx, input }) =>
			fetchAppsensiServerWithFallback({
				path: "/dashboard/students",
				query: {
					query: input?.query,
					faculty: input?.faculty,
					passkey: input?.passkey,
				},
				sessionToken: ctx.sessionToken,
				schema: dashboardStudentsListSchema,
				fallbackError: "Failed to load students directory",
				fallback: () =>
					getFallbackStudents({
						query: input?.query,
						faculty: input?.faculty,
						passkey: input?.passkey,
					}),
			}),
		),

	studentProfile: publicProcedure
		.input(studentProfileInputSchema)
		.output(dashboardStudentProfileResponseSchema)
		.query(({ ctx, input }) =>
			fetchAppsensiServerWithFallback({
				path: `/dashboard/students/${encodeURIComponent(input.studentId)}`,
				sessionToken: ctx.sessionToken,
				schema: dashboardStudentProfileSchema,
				fallbackError: "Failed to load student profile",
				fallback: () => getFallbackStudentProfile(input.studentId),
			}),
		),
} satisfies TRPCRouterRecord;

const healthRouter = {
	ping: publicProcedure.query(async () => {
		try {
			const res = await fetchAppsensiServer({
				path: "/ping",
				schema: pingResponseSchema,
				fallbackError: "Server health check failed",
			});
			return { ok: true, message: res.message };
		} catch {
			return { ok: false, message: "Offline" };
		}
	}),
} satisfies TRPCRouterRecord;

const authRouter = {
	me: publicProcedure
		.output(dashboardUserContextSchema.nullable())
		.query(async ({ ctx }) => {
			if (!ctx.sessionToken) return null;
			try {
				return await fetchAppsensiServer({
					path: "/dashboard/me",
					sessionToken: ctx.sessionToken,
					schema: dashboardUserContextSchema,
					fallbackError: "Failed to load authenticated user",
				});
			} catch (error) {
				if (
					error instanceof TRPCError &&
					(error.code === "UNAUTHORIZED" ||
						(error.code === "INTERNAL_SERVER_ERROR" &&
							error.message.startsWith("Cannot reach appsensi-server")))
				) {
					return null;
				}
				throw error;
			}
		}),
} satisfies TRPCRouterRecord;

const financeRouter = {
	summary: protectedProcedure
		.input(z.object({ academicTerm: z.string().optional() }).optional())
		.output(financeSummarySchema)
		.query(({ ctx, input }) =>
			fetchAppsensiServer({
				path: "/dashboard/finance/summary",
				query: { academicTerm: input?.academicTerm || undefined },
				sessionToken: ctx.sessionToken,
				schema: financeSummarySchema,
				fallbackError: "Failed to load finance summary",
			}),
		),

	students: protectedProcedure
		.input(
			z
				.object({
					facultyId: z.string().optional(),
					academicTerm: z.string().optional(),
					search: z.string().optional(),
				})
				.optional(),
		)
		.output(financeStudentsListSchema)
		.query(({ ctx, input }) =>
			fetchAppsensiServer({
				path: "/dashboard/finance/students",
				query: {
					facultyId: input?.facultyId || undefined,
					academicTerm: input?.academicTerm || undefined,
					search: input?.search || undefined,
				},
				sessionToken: ctx.sessionToken,
				schema: financeStudentsListSchema,
				fallbackError: "Failed to load finance students",
			}),
		),
} satisfies TRPCRouterRecord;

const academicRouter = {
	summary: protectedProcedure.output(academicSummarySchema).query(({ ctx }) =>
		fetchAppsensiServer({
			path: "/dashboard/academic/summary",
			sessionToken: ctx.sessionToken,
			schema: academicSummarySchema,
			fallbackError: "Failed to load academic summary",
		}),
	),

	faculties: protectedProcedure
		.output(academicFacultiesListSchema)
		.query(({ ctx }) =>
			fetchAppsensiServer({
				path: "/dashboard/academic/faculties",
				sessionToken: ctx.sessionToken,
				schema: academicFacultiesListSchema,
				fallbackError: "Failed to load faculties",
			}),
		),

	createFaculty: protectedProcedure
		.input(academicFacultyInputSchema)
		.output(academicFacultySchema)
		.mutation(({ ctx, input }) =>
			fetchAppsensiServer({
				method: "POST",
				path: "/dashboard/academic/faculties",
				body: compactObject(input),
				sessionToken: ctx.sessionToken,
				schema: academicFacultySchema,
				fallbackError: "Failed to create faculty",
			}),
		),

	updateFaculty: protectedProcedure
		.input(academicFacultyInputSchema.extend({ id: z.string().min(1) }))
		.output(academicFacultySchema)
		.mutation(({ ctx, input }) => {
			const { id, ...body } = input;
			return fetchAppsensiServer({
				method: "PUT",
				path: `/dashboard/academic/faculties/${encodeURIComponent(id)}`,
				body: compactObject(body),
				sessionToken: ctx.sessionToken,
				schema: academicFacultySchema,
				fallbackError: "Failed to update faculty",
			});
		}),

	courses: protectedProcedure
		.input(z.object({ facultyId: z.string().optional() }).optional())
		.output(academicCoursesListSchema)
		.query(({ ctx, input }) =>
			fetchAppsensiServer({
				path: "/dashboard/academic/courses",
				query: { facultyId: input?.facultyId || undefined },
				sessionToken: ctx.sessionToken,
				schema: academicCoursesListSchema,
				fallbackError: "Failed to load courses",
			}),
		),

	createCourse: protectedProcedure
		.input(academicCourseInputSchema)
		.output(academicCourseSchema)
		.mutation(({ ctx, input }) =>
			fetchAppsensiServer({
				method: "POST",
				path: "/dashboard/academic/courses",
				body: compactObject(input),
				sessionToken: ctx.sessionToken,
				schema: academicCourseSchema,
				fallbackError: "Failed to create course",
			}),
		),

	updateCourse: protectedProcedure
		.input(academicCourseInputSchema.extend({ id: z.string().min(1) }))
		.output(academicCourseSchema)
		.mutation(({ ctx, input }) => {
			const { id, ...body } = input;
			return fetchAppsensiServer({
				method: "PUT",
				path: `/dashboard/academic/courses/${encodeURIComponent(id)}`,
				body: compactObject(body),
				sessionToken: ctx.sessionToken,
				schema: academicCourseSchema,
				fallbackError: "Failed to update course",
			});
		}),

	deleteCourse: protectedProcedure
		.input(idParamSchema)
		.output(academicDeleteResponseSchema)
		.mutation(({ ctx, input }) =>
			fetchAppsensiServer({
				method: "DELETE",
				path: `/dashboard/academic/courses/${encodeURIComponent(input.id)}`,
				sessionToken: ctx.sessionToken,
				schema: academicDeleteResponseSchema,
				fallbackError: "Failed to delete course",
			}),
		),

	lecturers: protectedProcedure
		.input(z.object({ facultyId: z.string().optional() }).optional())
		.output(academicLecturersListSchema)
		.query(({ ctx, input }) =>
			fetchAppsensiServer({
				path: "/dashboard/academic/lecturers",
				query: { facultyId: input?.facultyId || undefined },
				sessionToken: ctx.sessionToken,
				schema: academicLecturersListSchema,
				fallbackError: "Failed to load lecturers",
			}),
		),

	createLecturer: protectedProcedure
		.input(academicLecturerInputSchema)
		.output(academicLecturerSchema)
		.mutation(({ ctx, input }) =>
			fetchAppsensiServer({
				method: "POST",
				path: "/dashboard/academic/lecturers",
				body: compactObject(input),
				sessionToken: ctx.sessionToken,
				schema: academicLecturerSchema,
				fallbackError: "Failed to create lecturer",
			}),
		),

	updateLecturer: protectedProcedure
		.input(academicLecturerInputSchema.extend({ id: z.string().min(1) }))
		.output(academicLecturerSchema)
		.mutation(({ ctx, input }) => {
			const { id, ...body } = input;
			return fetchAppsensiServer({
				method: "PUT",
				path: `/dashboard/academic/lecturers/${encodeURIComponent(id)}`,
				body: compactObject(body),
				sessionToken: ctx.sessionToken,
				schema: academicLecturerSchema,
				fallbackError: "Failed to update lecturer",
			});
		}),

	deleteLecturer: protectedProcedure
		.input(idParamSchema)
		.output(academicDeleteResponseSchema)
		.mutation(({ ctx, input }) =>
			fetchAppsensiServer({
				method: "DELETE",
				path: `/dashboard/academic/lecturers/${encodeURIComponent(input.id)}`,
				sessionToken: ctx.sessionToken,
				schema: academicDeleteResponseSchema,
				fallbackError: "Failed to delete lecturer",
			}),
		),

	employees: protectedProcedure
		.input(
			z
				.object({
					facultyId: z.string().optional(),
					jobRole: employeeJobRoleSchema.optional(),
				})
				.optional(),
		)
		.output(academicEmployeesListSchema)
		.query(({ ctx, input }) =>
			fetchAppsensiServer({
				path: "/dashboard/academic/employees",
				query: {
					facultyId: input?.facultyId || undefined,
					jobRole: input?.jobRole || undefined,
				},
				sessionToken: ctx.sessionToken,
				schema: academicEmployeesListSchema,
				fallbackError: "Failed to load employees",
			}),
		),

	createEmployee: protectedProcedure
		.input(academicEmployeeInputSchema)
		.output(academicEmployeeSchema)
		.mutation(({ ctx, input }) =>
			fetchAppsensiServer({
				method: "POST",
				path: "/dashboard/academic/employees",
				body: compactObject(input),
				sessionToken: ctx.sessionToken,
				schema: academicEmployeeSchema,
				fallbackError: "Failed to create employee",
			}),
		),

	updateEmployee: protectedProcedure
		.input(academicEmployeeInputSchema.safeExtend({ id: z.string().min(1) }))
		.output(academicEmployeeSchema)
		.mutation(({ ctx, input }) => {
			const { id, ...body } = input;
			return fetchAppsensiServer({
				method: "PUT",
				path: `/dashboard/academic/employees/${encodeURIComponent(id)}`,
				body: compactObject(body),
				sessionToken: ctx.sessionToken,
				schema: academicEmployeeSchema,
				fallbackError: "Failed to update employee",
			});
		}),

	deleteEmployee: protectedProcedure
		.input(idParamSchema)
		.output(academicDeleteResponseSchema)
		.mutation(({ ctx, input }) =>
			fetchAppsensiServer({
				method: "DELETE",
				path: `/dashboard/academic/employees/${encodeURIComponent(input.id)}`,
				sessionToken: ctx.sessionToken,
				schema: academicDeleteResponseSchema,
				fallbackError: "Failed to delete employee",
			}),
		),

	schedules: protectedProcedure
		.input(
			z
				.object({
					courseId: z.string().optional(),
					lecturerId: z.string().optional(),
					academicTerm: z.string().optional(),
				})
				.optional(),
		)
		.output(academicSchedulesListSchema)
		.query(({ ctx, input }) =>
			fetchAppsensiServer({
				path: "/dashboard/academic/schedules",
				query: {
					courseId: input?.courseId || undefined,
					lecturerId: input?.lecturerId || undefined,
					academicTerm: input?.academicTerm || undefined,
				},
				sessionToken: ctx.sessionToken,
				schema: academicSchedulesListSchema,
				fallbackError: "Failed to load class schedules",
			}),
		),

	createSchedule: protectedProcedure
		.input(academicScheduleInputSchema)
		.output(academicScheduleSchema)
		.mutation(({ ctx, input }) =>
			fetchAppsensiServer({
				method: "POST",
				path: "/dashboard/academic/schedules",
				body: compactObject(input),
				sessionToken: ctx.sessionToken,
				schema: academicScheduleSchema,
				fallbackError: "Failed to create schedule",
			}),
		),

	updateSchedule: protectedProcedure
		.input(academicScheduleInputSchema.extend({ id: z.string().min(1) }))
		.output(academicScheduleSchema)
		.mutation(({ ctx, input }) => {
			const { id, ...body } = input;
			return fetchAppsensiServer({
				method: "PUT",
				path: `/dashboard/academic/schedules/${encodeURIComponent(id)}`,
				body: compactObject(body),
				sessionToken: ctx.sessionToken,
				schema: academicScheduleSchema,
				fallbackError: "Failed to update schedule",
			});
		}),

	deleteSchedule: protectedProcedure
		.input(idParamSchema)
		.output(academicDeleteResponseSchema)
		.mutation(({ ctx, input }) =>
			fetchAppsensiServer({
				method: "DELETE",
				path: `/dashboard/academic/schedules/${encodeURIComponent(input.id)}`,
				sessionToken: ctx.sessionToken,
				schema: academicDeleteResponseSchema,
				fallbackError: "Failed to delete schedule",
			}),
		),
} satisfies TRPCRouterRecord;

const studentAffairsRouter = {
	summary: protectedProcedure
		.output(studentAffairsSummarySchema)
		.query(({ ctx }) =>
			fetchAppsensiServer({
				path: "/dashboard/student-affairs/summary",
				sessionToken: ctx.sessionToken,
				schema: studentAffairsSummarySchema,
				fallbackError: "Failed to load student affairs summary",
			}),
		),

	students: protectedProcedure
		.input(
			z
				.object({
					search: z.string().optional(),
					department: z.string().optional(),
				})
				.optional(),
		)
		.output(studentAffairsStudentsListSchema)
		.query(({ ctx, input }) =>
			fetchAppsensiServer({
				path: "/dashboard/student-affairs/students",
				query: {
					search: input?.search || undefined,
					department: input?.department || undefined,
				},
				sessionToken: ctx.sessionToken,
				schema: studentAffairsStudentsListSchema,
				fallbackError: "Failed to load faculty students",
			}),
		),

	createStudent: protectedProcedure
		.input(studentAffairsStudentInputSchema)
		.output(studentAffairsStudentSchema)
		.mutation(({ ctx, input }) =>
			fetchAppsensiServer({
				method: "POST",
				path: "/dashboard/student-affairs/students",
				body: compactObject(input),
				sessionToken: ctx.sessionToken,
				schema: studentAffairsStudentSchema,
				fallbackError: "Failed to create student",
			}),
		),

	updateStudent: protectedProcedure
		.input(studentAffairsStudentInputSchema.extend({ id: z.string().min(1) }))
		.output(studentAffairsStudentSchema)
		.mutation(({ ctx, input }) => {
			const { id, ...body } = input;
			return fetchAppsensiServer({
				method: "PUT",
				path: `/dashboard/student-affairs/students/${encodeURIComponent(id)}`,
				body: compactObject(body),
				sessionToken: ctx.sessionToken,
				schema: studentAffairsStudentSchema,
				fallbackError: "Failed to update student",
			});
		}),

	deleteStudent: protectedProcedure
		.input(idParamSchema)
		.output(academicDeleteResponseSchema)
		.mutation(({ ctx, input }) =>
			fetchAppsensiServer({
				method: "DELETE",
				path: `/dashboard/student-affairs/students/${encodeURIComponent(input.id)}`,
				sessionToken: ctx.sessionToken,
				schema: academicDeleteResponseSchema,
				fallbackError: "Failed to delete student",
			}),
		),

	studentSchedules: protectedProcedure
		.input(idParamSchema)
		.output(studentAffairsEnrollmentsListSchema)
		.query(({ ctx, input }) =>
			fetchAppsensiServer({
				path: `/dashboard/student-affairs/students/${encodeURIComponent(input.id)}/schedules`,
				sessionToken: ctx.sessionToken,
				schema: studentAffairsEnrollmentsListSchema,
				fallbackError: "Failed to load student enrollments",
			}),
		),

	enrollStudentSchedule: protectedProcedure
		.input(
			z.object({
				studentId: z.string().min(1),
				classScheduleId: z.uuid("Select a valid class schedule UUID"),
			}),
		)
		.output(studentAffairsEnrollmentSchema)
		.mutation(({ ctx, input }) =>
			fetchAppsensiServer({
				method: "POST",
				path: `/dashboard/student-affairs/students/${encodeURIComponent(input.studentId)}/schedules`,
				body: { classScheduleId: input.classScheduleId },
				sessionToken: ctx.sessionToken,
				schema: studentAffairsEnrollmentSchema,
				fallbackError: "Failed to enroll student in schedule",
			}),
		),

	dropStudentSchedule: protectedProcedure
		.input(
			z.object({
				studentId: z.string().min(1),
				scheduleId: z.string().min(1),
			}),
		)
		.output(studentAffairsDropResponseSchema)
		.mutation(({ ctx, input }) =>
			fetchAppsensiServer({
				method: "DELETE",
				path: `/dashboard/student-affairs/students/${encodeURIComponent(input.studentId)}/schedules/${encodeURIComponent(input.scheduleId)}`,
				sessionToken: ctx.sessionToken,
				schema: studentAffairsDropResponseSchema,
				fallbackError: "Failed to drop student enrollment",
			}),
		),

	attendance: protectedProcedure
		.input(
			z
				.object({
					scheduleId: z.string().optional(),
					studentId: z.string().optional(),
					date: sessionDateSchema.optional(),
				})
				.optional(),
		)
		.output(studentAffairsAttendanceListSchema)
		.query(({ ctx, input }) =>
			fetchAppsensiServer({
				path: "/dashboard/student-affairs/attendance",
				query: {
					scheduleId: input?.scheduleId || undefined,
					studentId: input?.studentId || undefined,
					date: input?.date || undefined,
				},
				sessionToken: ctx.sessionToken,
				schema: studentAffairsAttendanceListSchema,
				fallbackError: "Failed to load faculty attendance records",
			}),
		),

	catalogSchedules: protectedProcedure
		.output(publicCatalogListSchema)
		.query(() =>
			fetchAppsensiServer({
				path: "/attendance/demo-catalog",
				schema: publicCatalogListSchema,
				fallbackError: "Failed to load available campus schedules",
			}),
		),
} satisfies TRPCRouterRecord;

const lecturerRouter = {
	summary: protectedProcedure.output(lecturerSummarySchema).query(({ ctx }) =>
		fetchAppsensiServer({
			path: "/dashboard/lecturer/summary",
			sessionToken: ctx.sessionToken,
			schema: lecturerSummarySchema,
			fallbackError: "Failed to load lecturer summary",
		}),
	),

	schedules: protectedProcedure
		.input(
			z
				.object({
					academicTerm: z.string().optional(),
					dayOfWeek: z.string().optional(),
				})
				.optional(),
		)
		.output(lecturerSchedulesListSchema)
		.query(({ ctx, input }) =>
			fetchAppsensiServer({
				path: "/dashboard/lecturer/schedules",
				query: {
					academicTerm: input?.academicTerm || undefined,
					dayOfWeek: input?.dayOfWeek || undefined,
				},
				sessionToken: ctx.sessionToken,
				schema: lecturerSchedulesListSchema,
				fallbackError: "Failed to load lecturer schedules",
			}),
		),

	scheduleStudents: protectedProcedure
		.input(z.object({ scheduleId: z.string().min(1) }))
		.output(lecturerScheduleStudentsListSchema)
		.query(({ ctx, input }) =>
			fetchAppsensiServer({
				path: `/dashboard/lecturer/schedules/${encodeURIComponent(input.scheduleId)}/students`,
				sessionToken: ctx.sessionToken,
				schema: lecturerScheduleStudentsListSchema,
				fallbackError: "Failed to load enrolled students",
			}),
		),

	scheduleAttendance: protectedProcedure
		.input(
			z.object({
				scheduleId: z.string().min(1),
				date: sessionDateSchema.optional(),
			}),
		)
		.output(lecturerAttendanceSheetSchema)
		.query(({ ctx, input }) =>
			fetchAppsensiServer({
				path: `/dashboard/lecturer/schedules/${encodeURIComponent(input.scheduleId)}/attendance`,
				query: { date: input.date || undefined },
				sessionToken: ctx.sessionToken,
				schema: lecturerAttendanceSheetSchema,
				fallbackError: "Failed to load attendance sheet",
			}),
		),

	markAttendance: protectedProcedure
		.input(
			z.object({
				scheduleId: z.string().min(1),
				studentId: z.string().min(1),
				date: sessionDateSchema.optional(),
			}),
		)
		.output(lecturerMarkAttendanceResultSchema)
		.mutation(({ ctx, input }) =>
			fetchAppsensiServer({
				method: "POST",
				path: `/dashboard/lecturer/schedules/${encodeURIComponent(input.scheduleId)}/attendance`,
				body: compactObject({
					studentId: input.studentId,
					date: input.date,
				}),
				sessionToken: ctx.sessionToken,
				schema: lecturerMarkAttendanceResultSchema,
				fallbackError: "Failed to mark attendance",
			}),
		),

	deleteAttendance: protectedProcedure
		.input(
			z.object({
				scheduleId: z.string().min(1),
				studentId: z.string().min(1),
				date: sessionDateSchema,
			}),
		)
		.output(lecturerDeleteAttendanceResultSchema)
		.mutation(({ ctx, input }) =>
			fetchAppsensiServer({
				method: "DELETE",
				path: `/dashboard/lecturer/schedules/${encodeURIComponent(input.scheduleId)}/attendance/${encodeURIComponent(input.studentId)}`,
				query: { date: input.date },
				sessionToken: ctx.sessionToken,
				schema: lecturerDeleteAttendanceResultSchema,
				fallbackError: "Failed to remove attendance record",
			}),
		),
} satisfies TRPCRouterRecord;

export const trpcRouter = createTRPCRouter({
	dashboard: dashboardRouter,
	health: healthRouter,
	auth: authRouter,
	finance: financeRouter,
	academic: academicRouter,
	studentAffairs: studentAffairsRouter,
	lecturer: lecturerRouter,
});
export type TRPCRouter = typeof trpcRouter;
