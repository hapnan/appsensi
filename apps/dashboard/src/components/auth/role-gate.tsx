import type { DashboardUserContext } from "@appsensi/shared/dashboard-api-schemas";
import { Button } from "@appsensi/ui/components/button";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Fingerprint, Lock, ShieldAlert } from "lucide-react";
import { type ReactNode, useCallback, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { useTRPC } from "#/integrations/trpc/react";
import {
	clearClientSessionToken,
	getClientSessionToken,
	subscribeSessionToken,
} from "#/lib/auth-session";

export type RequiredDashboardRole =
	| "finance"
	| "academic_affairs"
	| "student_affairs"
	| "lecturer";

export function getHomeRouteForUser(
	user: DashboardUserContext,
): "/finance" | "/academic" | "/student-affairs" | "/lecturer" | "/" {
	if (user.userType === "lecturer") return "/lecturer";
	if (user.jobRole === "finance") return "/finance";
	if (user.jobRole === "academic_affairs") return "/academic";
	if (user.jobRole === "student_affairs") return "/student-affairs";
	return "/";
}

export function formatRoleLabel(user: DashboardUserContext): string {
	if (user.userType === "lecturer") return "Lecturer";
	switch (user.jobRole) {
		case "finance":
			return "Finance";
		case "academic_affairs":
			return "Academic Affairs";
		case "student_affairs":
			return "Student Affairs";
		default:
			return user.userType || "User";
	}
}

export function getUserInitials(user: DashboardUserContext): string {
	const name = (user.displayName || user.username).trim();
	const parts = name.split(/\s+/).filter(Boolean);
	if (parts.length >= 2) {
		return `${parts[0]?.[0] ?? ""}${parts[1]?.[0] ?? ""}`.toUpperCase();
	}
	return name.slice(0, 2).toUpperCase() || "AP";
}

function userSatisfiesRole(
	user: DashboardUserContext,
	requiredRole: RequiredDashboardRole,
): boolean {
	if (requiredRole === "lecturer") {
		return user.userType === "lecturer" && Boolean(user.profileId);
	}
	if (requiredRole === "student_affairs") {
		return (
			user.userType === "employee" &&
			user.jobRole === "student_affairs" &&
			Boolean(user.facultyId)
		);
	}
	return user.userType === "employee" && user.jobRole === requiredRole;
}

const ROLE_LABELS: Record<RequiredDashboardRole, string> = {
	finance: "Employee · Finance",
	academic_affairs: "Employee · Academic Affairs",
	student_affairs: "Employee · Student Affairs (assigned faculty)",
	lecturer: "Lecturer (linked profile)",
};

export function useDashboardAuth() {
	const trpc = useTRPC();
	const queryClient = useQueryClient();
	const token = useSyncExternalStore(
		subscribeSessionToken,
		getClientSessionToken,
		() => null,
	);

	const meQuery = useQuery({
		...trpc.auth.me.queryOptions(),
		enabled: Boolean(token),
		staleTime: 60_000,
		retry: false,
	});

	const signOut = useCallback(() => {
		clearClientSessionToken();
		queryClient.setQueryData(trpc.auth.me.queryKey(), null);
		void queryClient.invalidateQueries({ queryKey: trpc.finance.pathKey() });
		void queryClient.invalidateQueries({ queryKey: trpc.academic.pathKey() });
		void queryClient.invalidateQueries({
			queryKey: trpc.studentAffairs.pathKey(),
		});
		void queryClient.invalidateQueries({ queryKey: trpc.lecturer.pathKey() });
		toast.success("Signed out of dashboard session");
	}, [queryClient, trpc]);

	return {
		token,
		user: token ? (meQuery.data ?? null) : null,
		isAuthenticated: Boolean(token && meQuery.data),
		isLoading: Boolean(token) && meQuery.isPending,
		signOut,
		refetchUser: meQuery.refetch,
	};
}

export function RoleGate({
	requiredRole,
	title,
	redirectPath,
	children,
}: {
	requiredRole: RequiredDashboardRole;
	title: string;
	redirectPath:
		| "/finance"
		| "/academic"
		| "/student-affairs"
		| "/lecturer"
		| "/";
	children: (user: DashboardUserContext) => ReactNode;
}) {
	const { user, isLoading, token } = useDashboardAuth();

	if (isLoading) {
		return (
			<div className="flex flex-1 items-center justify-center p-6">
				<div className="flex w-full max-w-md flex-col items-center gap-3 rounded-lg border bg-card p-6 text-center">
					<Fingerprint
						aria-hidden="true"
						className="size-8 animate-pulse text-primary"
					/>
					<p className="font-medium text-foreground text-sm">
						Verifying dashboard session…
					</p>
					<p className="text-muted-foreground text-xs">
						Checking passkey credentials with appsensi-server.
					</p>
				</div>
			</div>
		);
	}

	if (!token || !user) {
		return (
			<div className="flex flex-1 items-center justify-center p-6">
				<div className="flex w-full max-w-md flex-col items-center gap-4 rounded-lg border bg-card p-6 text-center">
					<span className="flex size-12 items-center justify-center rounded-lg bg-primary-soft text-primary">
						<Lock aria-hidden="true" className="size-6" />
					</span>
					<div className="flex flex-col gap-1">
						<h1 className="font-semibold text-base text-foreground">{title}</h1>
						<p className="text-muted-foreground text-xs">
							Sign in with your passkey to access live API data.
						</p>
						<p className="font-mono text-[11px] text-outline">
							Required: {ROLE_LABELS[requiredRole]}
						</p>
					</div>
					<Button asChild size="sm">
						<Link to="/login" search={{ redirect: redirectPath }}>
							<Fingerprint data-icon="inline-start" />
							Sign in with Passkey
						</Link>
					</Button>
				</div>
			</div>
		);
	}

	if (!userSatisfiesRole(user, requiredRole)) {
		const homeRoute = getHomeRouteForUser(user);
		return (
			<div className="flex flex-1 items-center justify-center p-6">
				<div
					role="alert"
					className="flex w-full max-w-md flex-col items-center gap-4 rounded-lg border bg-card p-6 text-center"
				>
					<span className="flex size-12 items-center justify-center rounded-lg bg-warning-soft text-warning">
						<ShieldAlert aria-hidden="true" className="size-6" />
					</span>
					<div className="flex flex-col gap-1">
						<h1 className="font-semibold text-base text-foreground">
							Access restricted
						</h1>
						<p className="text-muted-foreground text-xs">
							Signed in as <strong>{user.displayName || user.username}</strong>{" "}
							({formatRoleLabel(user)}). This workspace requires{" "}
							{ROLE_LABELS[requiredRole]}.
						</p>
					</div>
					<div className="flex flex-wrap items-center justify-center gap-2">
						{homeRoute !== redirectPath && (
							<Button asChild size="sm">
								<Link to={homeRoute}>Open My Workspace</Link>
							</Button>
						)}
						<Button asChild variant="outline" size="sm">
							<Link to="/login" search={{ redirect: redirectPath }}>
								Switch Account
							</Link>
						</Button>
					</div>
				</div>
			</div>
		);
	}

	return <>{children(user)}</>;
}
