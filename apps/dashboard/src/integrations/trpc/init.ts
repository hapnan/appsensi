import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";

export interface TRPCContext {
	sessionToken?: string;
}

const t = initTRPC.context<TRPCContext>().create({
	transformer: superjson,
});

export const createTRPCRouter = t.router;
export const publicProcedure = t.procedure;

export const protectedProcedure = t.procedure.use(({ ctx, next }) => {
	const token = ctx.sessionToken?.trim();
	if (!token) {
		throw new TRPCError({
			code: "UNAUTHORIZED",
			message: "Sign in with a passkey to access this dashboard.",
		});
	}
	return next({
		ctx: {
			...ctx,
			sessionToken: token,
		},
	});
});
