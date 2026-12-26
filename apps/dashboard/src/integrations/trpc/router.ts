import {
	dashboardUserContextSchema,
	lecturerDeleteAttendanceResultSchema,
	lecturerMarkAttendanceResultSchema,
	pingResponseSchema,
} from "@appsensi/shared/dashboard-api-schemas";
import {
	dashboardAttendanceHubResponseSchema,
	dashboardOverviewResponseSchema,
	dashboardScheduleResponseSchema,
	dashboardSessionLogResponseSchema,
	dashboardStudentProfileResponseSchema,
	dashboardStudentsListResponseSchema,
	dashboardViewRoleSchema,
} from "@appsensi/shared/dashboard-schemas";
import { sessionDateSchema } from "@appsensi/shared/date";
import { fetchAppsensiServer } from "@appsensi/shared/server-client";
import { TRPCError, type TRPCRouterRecord } from "@trpc/server";
import { z } from "zod";
import { createTRPCRouter, protectedProcedure, publicProcedure } from "./init";
import {
	loadAttendanceHubData,
	loadOverviewData,
	loadScheduleData,
	loadSessionLogData,
	loadStudentProfileData,
	loadStudentsData,
} from "./live-adapter";

const overviewInputSchema = z
	.object({
		filter: z.string().optional(),
		previewRole: dashboardViewRoleSchema.optional(),
	})
	.optional();

const scheduleInputSchema = z
	.object({
		filter: z.enum(["all", "labs", "flagged"]).optional(),
		scopeFilter: z.string().optional(),
		day: z.string().optional(),
		previewRole: dashboardViewRoleSchema.optional(),
	})
	.optional();

const attendanceHubInputSchema = z
	.object({
		query: z.string().optional(),
		date: z.string().optional(),
		status: z
			.enum(["all", "active", "audit_pending", "completed", "scheduled"])
			.optional(),
		scopeFilter: z.string().optional(),
		page: z.number().int().positive().optional(),
		pageSize: z.number().int().positive().max(25).optional(),
		previewRole: dashboardViewRoleSchema.optional(),
	})
	.optional();

const sessionLogInputSchema = z.object({
	sessionId: z.string().min(1),
	date: sessionDateSchema.optional(),
	previewRole: dashboardViewRoleSchema.optional(),
});

const studentsInputSchema = z
	.object({
		query: z.string().optional(),
		filter: z.string().optional(),
		passkey: z.enum(["all", "registered", "pending"]).optional(),
		previewRole: dashboardViewRoleSchema.optional(),
	})
	.optional();

const studentProfileInputSchema = z.object({
	studentId: z.string().min(1),
	previewRole: dashboardViewRoleSchema.optional(),
});

const dashboardRouter = {
	overview: publicProcedure
		.input(overviewInputSchema)
		.output(dashboardOverviewResponseSchema)
		.query(({ ctx, input }) =>
			loadOverviewData({
				sessionToken: ctx.sessionToken,
				previewRole: input?.previewRole,
				filter: input?.filter,
			}),
		),

	schedule: publicProcedure
		.input(scheduleInputSchema)
		.output(dashboardScheduleResponseSchema)
		.query(({ ctx, input }) =>
			loadScheduleData({
				sessionToken: ctx.sessionToken,
				previewRole: input?.previewRole,
				scopeFilter: input?.scopeFilter,
				filter: input?.filter,
				day: input?.day,
			}),
		),

	attendanceHub: publicProcedure
		.input(attendanceHubInputSchema)
		.output(dashboardAttendanceHubResponseSchema)
		.query(({ ctx, input }) =>
			loadAttendanceHubData({
				sessionToken: ctx.sessionToken,
				previewRole: input?.previewRole,
				scopeFilter: input?.scopeFilter,
				query: input?.query,
				date: input?.date,
				status: input?.status,
				page: input?.page,
				pageSize: input?.pageSize,
			}),
		),

	sessionLog: publicProcedure
		.input(sessionLogInputSchema)
		.output(dashboardSessionLogResponseSchema)
		.query(({ ctx, input }) =>
			loadSessionLogData({
				sessionToken: ctx.sessionToken,
				previewRole: input.previewRole,
				sessionId: input.sessionId,
				date: input.date,
			}),
		),

	students: publicProcedure
		.input(studentsInputSchema)
		.output(dashboardStudentsListResponseSchema)
		.query(({ ctx, input }) =>
			loadStudentsData({
				sessionToken: ctx.sessionToken,
				previewRole: input?.previewRole,
				filter: input?.filter,
				query: input?.query,
				passkey: input?.passkey,
			}),
		),

	studentProfile: publicProcedure
		.input(studentProfileInputSchema)
		.output(dashboardStudentProfileResponseSchema)
		.query(({ ctx, input }) =>
			loadStudentProfileData({
				sessionToken: ctx.sessionToken,
				previewRole: input.previewRole,
				studentId: input.studentId,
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

const lecturerRouter = {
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
				body: {
					studentId: input.studentId,
					...(input.date ? { date: input.date } : {}),
				},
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
	lecturer: lecturerRouter,
});
export type TRPCRouter = typeof trpcRouter;
