import type { DashboardUserContext } from "@appsensi/shared/dashboard-api-schemas";
import type { DashboardViewRole } from "@appsensi/shared/dashboard-schemas";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { useTRPC } from "#/integrations/trpc/react";
import {
	clearClientSessionToken,
	getClientSessionToken,
	subscribeSessionToken,
} from "#/lib/auth-session";

export function roleFromUser(user: DashboardUserContext): DashboardViewRole {
	if (user.userType === "lecturer") return "lecturer";
	if (user.userType === "employee" && user.jobRole === "student_affairs") {
		return "admin";
	}
	return "academic";
}

export function formatRoleLabel(user: DashboardUserContext): string {
	if (user.userType === "lecturer") return "Lecturer";
	if (user.jobRole === "finance") return "Finance";
	if (user.jobRole === "student_affairs") return "Admin Staff";
	if (user.jobRole === "academic_affairs") return "Academic Division";
	return user.userType || "Staff";
}

export function getUserInitials(user: DashboardUserContext): string {
	const name = (user.displayName || user.username).trim();
	const parts = name.split(/\s+/).filter(Boolean);
	if (parts.length >= 2) {
		return `${parts[0]?.[0] ?? ""}${parts[1]?.[0] ?? ""}`.toUpperCase();
	}
	return name.slice(0, 2).toUpperCase() || "AP";
}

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

	const user = token ? (meQuery.data ?? null) : null;
	const isAuthenticated = Boolean(user);
	const role: DashboardViewRole | null = user ? roleFromUser(user) : null;

	const { mutateAsync: logoutAsync } = useMutation(
		trpc.auth.logout.mutationOptions(),
	);

	const signOut = useCallback(() => {
		const activeToken = getClientSessionToken();
		void (async () => {
			try {
				if (activeToken) {
					await logoutAsync();
				}
			} catch {
				// Always clear local session even if server logout fails.
			} finally {
				clearClientSessionToken();
				queryClient.setQueryData(trpc.auth.me.queryKey(), null);
				void queryClient.invalidateQueries({
					queryKey: trpc.dashboard.pathKey(),
				});
				toast.success("Signed out of dashboard session");
			}
		})();
	}, [logoutAsync, queryClient, trpc]);

	return {
		token,
		user,
		role,
		isAuthenticated,
		isLoading: Boolean(token) && meQuery.isPending,
		signOut,
	};
}
