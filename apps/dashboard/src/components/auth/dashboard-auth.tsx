import type { DashboardUserContext } from "@appsensi/shared/dashboard-api-schemas";
import type { DashboardViewRole } from "@appsensi/shared/dashboard-schemas";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { useTRPC } from "#/integrations/trpc/react";
import {
	clearClientSessionToken,
	getClientSessionToken,
	subscribeSessionToken,
} from "#/lib/auth-session";

const PREVIEW_ROLE_KEY = "appsensi_preview_role";
const previewListeners = new Set<() => void>();

export const ROLE_DISPLAY_LABELS: Record<DashboardViewRole, string> = {
	academic: "Academic Division",
	admin: "Admin Staff",
	lecturer: "Lecturer",
};

function notifyPreviewListeners() {
	for (const listener of previewListeners) {
		listener();
	}
}

export function getPreviewRole(): DashboardViewRole {
	if (typeof window === "undefined") return "academic";
	try {
		const raw = window.sessionStorage.getItem(PREVIEW_ROLE_KEY);
		if (raw === "lecturer" || raw === "admin" || raw === "academic") {
			return raw;
		}
	} catch {
		// Ignore storage access errors in private/restricted browsers.
	}
	return "academic";
}

export function setPreviewRole(next: DashboardViewRole): void {
	if (typeof window === "undefined") return;
	try {
		window.sessionStorage.setItem(PREVIEW_ROLE_KEY, next);
	} catch {
		// Ignore storage access errors.
	}
	notifyPreviewListeners();
}

function subscribePreviewRole(listener: () => void): () => void {
	previewListeners.add(listener);
	return () => {
		previewListeners.delete(listener);
	};
}

export function roleFromUser(user: DashboardUserContext): DashboardViewRole {
	if (user.userType === "lecturer") return "lecturer";
	if (user.userType === "employee" && user.jobRole === "student_affairs") {
		return "admin";
	}
	return "academic";
}

export function formatRoleLabel(user: DashboardUserContext): string {
	if (user.userType === "lecturer") return "Lecturer";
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
	const previewRole = useSyncExternalStore(
		subscribePreviewRole,
		getPreviewRole,
		() => "academic" as DashboardViewRole,
	);

	const meQuery = useQuery({
		...trpc.auth.me.queryOptions(),
		enabled: Boolean(token),
		staleTime: 60_000,
		retry: false,
	});

	const user = token ? (meQuery.data ?? null) : null;
	const isAuthenticated = Boolean(user);
	const effectiveRole: DashboardViewRole = user
		? roleFromUser(user)
		: previewRole;

	const updatePreviewRole = useCallback(
		(next: DashboardViewRole) => {
			setPreviewRole(next);
			void queryClient.invalidateQueries({
				queryKey: trpc.dashboard.pathKey(),
			});
		},
		[queryClient, trpc],
	);

	const signOut = useCallback(() => {
		clearClientSessionToken();
		queryClient.setQueryData(trpc.auth.me.queryKey(), null);
		void queryClient.invalidateQueries({ queryKey: trpc.dashboard.pathKey() });
		toast.success("Signed out of dashboard session");
	}, [queryClient, trpc]);

	return {
		token,
		user,
		isAuthenticated,
		isLoading: Boolean(token) && meQuery.isPending,
		effectiveRole,
		previewRole,
		setPreviewRole: updatePreviewRole,
		signOut,
	};
}
