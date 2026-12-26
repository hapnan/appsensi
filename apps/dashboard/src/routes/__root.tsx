import { Button } from "@appsensi/ui/components/button";
import { Toaster } from "@appsensi/ui/components/sonner";
import { TanStackDevtools } from "@tanstack/react-devtools";
import type { QueryClient } from "@tanstack/react-query";
import {
	createRootRouteWithContext,
	type ErrorComponentProps,
	HeadContent,
	Scripts,
	useRouter,
} from "@tanstack/react-router";
import { TanStackRouterDevtoolsPanel } from "@tanstack/react-router-devtools";
import type { TRPCOptionsProxy } from "@trpc/tanstack-react-query";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { DashboardShell } from "#/components/layout/dashboard-shell";
import { NotFound } from "#/components/not-found";
import type { TRPCRouter } from "#/integrations/trpc/router";
import TanStackQueryDevtools from "../integrations/tanstack-query/devtools";
import appCss from "../styles.css?url";

interface DashboardRouterContext {
	queryClient: QueryClient;
	trpc: TRPCOptionsProxy<TRPCRouter>;
}

export const Route = createRootRouteWithContext<DashboardRouterContext>()({
	notFoundComponent: NotFound,
	errorComponent: RootErrorBoundary,
	head: () => ({
		meta: [
			{ charSet: "utf-8" },
			{ name: "viewport", content: "width=device-width, initial-scale=1" },
			{ name: "text-scale", content: "scale" },
			{ title: "Appsensi Ops · Telemetry Dashboard" },
			{ name: "theme-color", content: "#f8f9fb" },
		],
		links: [
			{ rel: "preconnect", href: "https://fonts.googleapis.com" },
			{
				rel: "preconnect",
				href: "https://fonts.gstatic.com",
				crossOrigin: "anonymous",
			},
			{
				rel: "stylesheet",
				href: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600;700&display=swap",
			},
			{ rel: "stylesheet", href: appCss },
		],
	}),
	shellComponent: RootDocument,
});

function RootDocument({ children }: { children: React.ReactNode }) {
	return (
		<html lang="en">
			<head>
				<HeadContent />
			</head>
			<body>
				<DashboardShell>{children}</DashboardShell>
				<Toaster position="top-center" richColors />
				<TanStackDevtools
					config={{ position: "bottom-right" }}
					plugins={[
						{
							name: "Tanstack Router",
							render: <TanStackRouterDevtoolsPanel />,
						},
						TanStackQueryDevtools,
					]}
				/>
				<Scripts />
			</body>
		</html>
	);
}

function RootErrorBoundary({ error, reset }: ErrorComponentProps) {
	const router = useRouter();
	const message =
		error instanceof Error
			? error.message
			: "An unexpected error occurred while loading dashboard telemetry.";

	return (
		<div className="flex min-h-[70dvh] items-center justify-center p-6">
			<div
				role="alert"
				className="flex w-full max-w-md flex-col items-center gap-4 rounded-lg border bg-card p-6 text-center"
			>
				<div className="flex size-12 items-center justify-center rounded-lg bg-danger-soft text-danger">
					<AlertTriangle aria-hidden="true" className="size-6" />
				</div>
				<div className="flex flex-col gap-1">
					<h1 className="font-semibold text-base text-foreground">
						Unable to load dashboard view
					</h1>
					<p className="text-muted-foreground text-xs">{message}</p>
				</div>
				<Button
					type="button"
					variant="outline"
					size="sm"
					onClick={() => {
						reset();
						void router.invalidate();
					}}
				>
					<RotateCcw data-icon="inline-start" />
					Try Again
				</Button>
			</div>
		</div>
	);
}
