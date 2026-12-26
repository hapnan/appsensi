import {
	dashboardUserContextSchema,
	lecturerDeleteAttendanceResultSchema,
	lecturerMarkAttendanceResultSchema,
	logoutResponseSchema,
	manualAttendanceStatusSchema,
	pingResponseSchema,
} from "@appsensi/shared/dashboard-api-schemas";
import {
	dashboardAttendanceHubSchema,
	dashboardOverviewSchema,
	dashboardScheduleSchema,
	dashboardSessionLogSchema,
	dashboardStudentProfileSchema,
	dashboardStudentsListSchema,
} from "@appsensi/shared/dashboard-schemas";
import { sessionDateSchema } from "@appsensi/shared/date";
import { fetchAppsensiServer } from "@appsensi/shared/server-client";
import { TRPCError, type TRPCRouterRecord } from "@trpc/server";
import { z } from "zod";
import { createTRPCRouter, protectedProcedure, publicProcedure } from "./init";

const overviewInputSchema = z
	.object({
		filter: z.string().optional(),
	})
	.optional();

const scheduleInputSchema = z
	.object({
		filter: z.enum(["all", "labs", "flagged"]).optional(),
		scopeFilter: z.string().optional(),
		day: z.string().optional(),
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
	})
	.optional();

const sessionLogInputSchema = z.object({
	sessionId: z.string().min(1),
	date: sessionDateSchema.optional(),
});

const studentsInputSchema = z
	.object({
		query: z.string().optional(),
		filter: z.string().optional(),
		passkey: z.enum(["all", "registered", "pending"]).optional(),
	})
	.optional();

const studentProfileInputSchema = z.object({
	studentId: z.string().min(1),
});

const dashboardRouter = {
	overview: protectedProcedure
		.input(overviewInputSchema)
		.output(dashboardOverviewSchema)
		.query(({ ctx, input }) =>
			fetchAppsensiServer({
				path: "/dashboard/overview",
				query: { filter: input?.filter?.trim() || undefined },
				sessionToken: ctx.sessionToken,
				schema: dashboardOverviewSchema,
				fallbackError: "Failed to load dashboard overview",
			}),
		),

	schedule: protectedProcedure
		.input(scheduleInputSchema)
		.output(dashboardScheduleSchema)
		.query(({ ctx, input }) =>
			fetchAppsensiServer({
				path: "/dashboard/schedule",
				query: {
					filter:
						input?.filter && input.filter !== "all" ? input.filter : undefined,
					scope: input?.scopeFilter?.trim() || undefined,
					day: input?.day?.trim() || undefined,
				},
				sessionToken: ctx.sessionToken,
				schema: dashboardScheduleSchema,
				fallbackError: "Failed to load schedule",
			}),
		),

	attendanceHub: protectedProcedure
		.input(attendanceHubInputSchema)
		.output(dashboardAttendanceHubSchema)
		.query(({ ctx, input }) =>
			fetchAppsensiServer({
				path: "/dashboard/attendance-hub",
				query: {
					query: input?.query?.trim() || undefined,
					date: input?.date?.trim() || undefined,
					status:
						input?.status && input.status !== "all" ? input.status : undefined,
					scope: input?.scopeFilter?.trim() || undefined,
					page: input?.page ? String(input.page) : undefined,
					pageSize: input?.pageSize ? String(input.pageSize) : undefined,
				},
				sessionToken: ctx.sessionToken,
				schema: dashboardAttendanceHubSchema,
				fallbackError: "Failed to load attendance hub",
			}),
		),

	sessionLog: protectedProcedure
		.input(sessionLogInputSchema)
		.output(dashboardSessionLogSchema)
		.query(({ ctx, input }) =>
			fetchAppsensiServer({
				path: `/dashboard/sessions/${encodeURIComponent(input.sessionId)}`,
				query: { date: input.date?.trim() || undefined },
				sessionToken: ctx.sessionToken,
				schema: dashboardSessionLogSchema,
				fallbackError: "Failed to load session log",
			}),
		),

	students: protectedProcedure
		.input(studentsInputSchema)
		.output(dashboardStudentsListSchema)
		.query(({ ctx, input }) =>
			fetchAppsensiServer({
				path: "/dashboard/students",
				query: {
					query: input?.query?.trim() || undefined,
					filter: input?.filter?.trim() || undefined,
					passkey:
						input?.passkey && input.passkey !== "all"
							? input.passkey
							: undefined,
				},
				sessionToken: ctx.sessionToken,
				schema: dashboardStudentsListSchema,
				fallbackError: "Failed to load students directory",
			}),
		),

	studentProfile: protectedProcedure
		.input(studentProfileInputSchema)
		.output(dashboardStudentProfileSchema)
		.query(({ ctx, input }) =>
			fetchAppsensiServer({
				path: `/dashboard/students/${encodeURIComponent(input.studentId)}`,
				sessionToken: ctx.sessionToken,
				schema: dashboardStudentProfileSchema,
				fallbackError: "Failed to load student profile",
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

	logout: publicProcedure
		.output(z.object({ revoked: z.boolean() }))
		.mutation(async ({ ctx }) => {
			if (!ctx.sessionToken) return { revoked: false };
			try {
				await fetchAppsensiServer({
					method: "POST",
					path: "/logout",
					sessionToken: ctx.sessionToken,
					schema: logoutResponseSchema,
					fallbackError: "Failed to sign out",
				});
				return { revoked: true };
			} catch (error) {
				if (
					error instanceof TRPCError &&
					(error.code === "UNAUTHORIZED" ||
						error.code === "NOT_FOUND" ||
						(error.code === "INTERNAL_SERVER_ERROR" &&
							error.message.startsWith("Cannot reach appsensi-server")))
				) {
					return { revoked: false };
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
				status: manualAttendanceStatusSchema.optional(),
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
					...(input.status ? { status: input.status } : {}),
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
