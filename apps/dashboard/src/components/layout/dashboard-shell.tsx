import { Button } from "@appsensi/ui/components/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@appsensi/ui/components/dialog";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "@appsensi/ui/components/popover";
import { Separator } from "@appsensi/ui/components/separator";
import { cn } from "@appsensi/ui/lib/utils";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useRouterState } from "@tanstack/react-router";
import {
	BarChart3,
	Bell,
	Briefcase,
	Building2,
	Calculator,
	CalendarDays,
	ClipboardCheck,
	ExternalLink,
	Fingerprint,
	GraduationCap,
	LayoutDashboard,
	LogOut,
	Menu,
	RefreshCw,
	Search,
	UserCheck,
} from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { toast } from "sonner";
import {
	formatRoleLabel,
	getHomeRouteForUser,
	getUserInitials,
	useDashboardAuth,
} from "#/components/auth/role-gate";
import { StatusBadge } from "#/components/dashboard/status-badge";
import { CommandPalette } from "#/components/layout/command-palette";
import { env } from "#/env";
import { useTRPC } from "#/integrations/trpc/react";

const TELEMETRY_NAV_ITEMS = [
	{
		label: "Overview",
		to: "/" as const,
		icon: LayoutDashboard,
		matchPrefix: null,
	},
	{
		label: "Attendance",
		to: "/attendance" as const,
		icon: ClipboardCheck,
		matchPrefix: "/attendance",
	},
	{
		label: "Schedule",
		to: "/schedule" as const,
		icon: CalendarDays,
		matchPrefix: "/schedule",
	},
	{
		label: "Analytics",
		to: "/analytics" as const,
		icon: BarChart3,
		matchPrefix: "/analytics",
	},
	{
		label: "Students",
		to: "/students" as const,
		icon: GraduationCap,
		matchPrefix: "/students",
	},
];

const ROLE_NAV_ITEMS = [
	{
		label: "Finance",
		to: "/finance" as const,
		icon: Calculator,
	},
	{
		label: "Academic Affairs",
		to: "/academic" as const,
		icon: Building2,
	},
	{
		label: "Student Affairs",
		to: "/student-affairs" as const,
		icon: Briefcase,
	},
	{
		label: "Lecturer",
		to: "/lecturer" as const,
		icon: UserCheck,
	},
];

const ROLE_ROUTE_PREFIXES = [
	"/finance",
	"/academic",
	"/student-affairs",
	"/lecturer",
	"/login",
];

function isRouteActive(
	pathname: string,
	to: string,
	matchPrefix: string | null,
) {
	if (matchPrefix === null) return pathname === to;
	return pathname === matchPrefix || pathname.startsWith(`${matchPrefix}/`);
}

function SidebarContent({
	pathname,
	onOpenSearch,
	onNavigate,
}: {
	pathname: string;
	onOpenSearch: () => void;
	onNavigate?: () => void;
}) {
	const kioskUrl = env.VITE_WEB_APP_URL ?? "http://localhost:3000";
	const { user, signOut } = useDashboardAuth();
	const userHome = user ? getHomeRouteForUser(user) : null;

	return (
		<div className="flex h-full flex-col justify-between bg-background">
			<div className="flex flex-1 flex-col overflow-y-auto">
				<div className="flex h-14 shrink-0 items-center gap-2.5 border-b px-3.5">
					<span className="flex size-8 shrink-0 items-center justify-center rounded bg-primary text-primary-foreground">
						<Fingerprint aria-hidden="true" className="size-4" />
					</span>
					<div className="flex min-w-0 flex-col leading-tight">
						<span className="truncate font-semibold text-foreground text-sm tracking-tight">
							Appsensi Ops
						</span>
						<span className="truncate font-mono text-[10px] text-outline">
							Slate Instrument
						</span>
					</div>
				</div>

				<div className="p-3">
					<button
						type="button"
						onClick={onOpenSearch}
						className="flex h-8 w-full items-center justify-between gap-2 rounded border bg-card px-2.5 text-muted-foreground transition-colors hover:border-outline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
					>
						<span className="flex items-center gap-1.5 text-xs">
							<Search aria-hidden="true" className="size-3.5" />
							Search…
						</span>
						<kbd className="rounded border bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
							⌘ K
						</kbd>
					</button>
				</div>

				<div className="px-3.5 pb-1 font-medium font-mono text-[10px] text-outline uppercase tracking-wider">
					Telemetry
				</div>

				<nav
					aria-label="Primary telemetry"
					className="flex flex-col gap-0.5 px-2"
				>
					{TELEMETRY_NAV_ITEMS.map((item) => {
						const active = isRouteActive(pathname, item.to, item.matchPrefix);
						const Icon = item.icon;
						return (
							<Link
								key={item.to}
								to={item.to}
								onClick={onNavigate}
								aria-current={active ? "page" : undefined}
								className={cn(
									"flex items-center gap-2.5 rounded px-3 py-2 text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
									active
										? "border-primary border-l-2 bg-primary-soft font-medium text-primary"
										: "border-transparent border-l-2 text-muted-foreground hover:bg-muted hover:text-foreground",
								)}
							>
								<Icon aria-hidden="true" className="size-4 shrink-0" />
								<span className="truncate">{item.label}</span>
							</Link>
						);
					})}
				</nav>

				<div className="mt-4 px-3.5 pb-1 font-medium font-mono text-[10px] text-outline uppercase tracking-wider">
					Role Workspaces
				</div>

				<nav
					aria-label="Role workspaces"
					className="flex flex-col gap-0.5 px-2"
				>
					{ROLE_NAV_ITEMS.map((item) => {
						const active = isRouteActive(pathname, item.to, item.to);
						const isMine = userHome === item.to;
						const Icon = item.icon;
						return (
							<Link
								key={item.to}
								to={item.to}
								onClick={onNavigate}
								aria-current={active ? "page" : undefined}
								className={cn(
									"flex items-center justify-between gap-2 rounded px-3 py-2 text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
									active
										? "border-primary border-l-2 bg-primary-soft font-medium text-primary"
										: "border-transparent border-l-2 text-muted-foreground hover:bg-muted hover:text-foreground",
								)}
							>
								<span className="flex min-w-0 items-center gap-2.5">
									<Icon aria-hidden="true" className="size-4 shrink-0" />
									<span className="truncate">{item.label}</span>
								</span>
								{isMine && (
									<span
										title="Your assigned workspace"
										className="size-1.5 shrink-0 rounded-full bg-success"
									/>
								)}
							</Link>
						);
					})}
				</nav>
			</div>

			<div className="flex shrink-0 flex-col gap-2 border-t bg-card/60 p-3">
				<a
					href={kioskUrl}
					target="_blank"
					rel="noreferrer"
					className="flex h-8 items-center justify-between gap-2 rounded border bg-card px-2.5 font-medium text-foreground text-xs transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
				>
					<span className="truncate">Open Passkey Kiosk</span>
					<ExternalLink
						aria-hidden="true"
						className="size-3.5 shrink-0 text-outline"
					/>
				</a>

				<Separator />

				{user ? (
					<div className="flex items-center justify-between gap-2 overflow-hidden">
						<div className="flex min-w-0 items-center gap-2.5">
							<span className="flex size-8 shrink-0 items-center justify-center rounded-full border bg-primary-soft font-mono font-semibold text-primary text-xs">
								{getUserInitials(user)}
							</span>
							<div className="flex min-w-0 flex-col leading-tight">
								<span className="truncate font-medium text-foreground text-xs">
									{user.displayName || user.username}
								</span>
								<span className="truncate font-mono text-[10px] text-outline">
									{formatRoleLabel(user)}
									{user.facultyCode ? ` · ${user.facultyCode}` : ""}
								</span>
							</div>
						</div>
						<Button
							type="button"
							variant="ghost"
							size="icon-xs"
							aria-label="Sign out"
							title="Sign out"
							onClick={signOut}
						>
							<LogOut />
						</Button>
					</div>
				) : (
					<Button asChild size="sm" className="w-full">
						<Link to="/login" onClick={onNavigate}>
							<Fingerprint data-icon="inline-start" />
							Sign in with Passkey
						</Link>
					</Button>
				)}
			</div>
		</div>
	);
}

export function DashboardShell({ children }: { children: ReactNode }) {
	const pathname = useRouterState({
		select: (state) => state.location.pathname,
	});
	const trpc = useTRPC();
	const queryClient = useQueryClient();
	const { user } = useDashboardAuth();
	const [commandOpen, setCommandOpen] = useState(false);
	const [mobileNavOpen, setMobileNavOpen] = useState(false);
	const [syncing, setSyncing] = useState(false);

	const pingQuery = useQuery({
		...trpc.health.ping.queryOptions(),
		staleTime: 30_000,
		retry: false,
	});

	useEffect(() => {
		const onKeyDown = (event: KeyboardEvent) => {
			if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
				event.preventDefault();
				setCommandOpen(true);
			}
		};
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, []);

	const handleSync = async () => {
		setSyncing(true);
		try {
			await queryClient.invalidateQueries();
			toast.success("Dashboard synced", {
				description: "Checked appsensi-server for latest records.",
			});
		} finally {
			setSyncing(false);
		}
	};

	const onRoleRoute = ROLE_ROUTE_PREFIXES.some(
		(prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
	);
	const serverOnline = pingQuery.data?.ok === true;

	const dataMode = queryClient
		.getQueryCache()
		.getAll()
		.some((q) => {
			const data = q.state.data as { source?: string } | undefined;
			return data?.source === "live";
		})
		? "live"
		: "fallback";

	const badgeTone = onRoleRoute
		? serverOnline
			? "active"
			: "danger"
		: dataMode === "live"
			? "active"
			: "warning";

	const badgeLabel = onRoleRoute
		? serverOnline
			? "LIVE API"
			: "SERVER OFFLINE"
		: dataMode === "live"
			? "LIVE TELEMETRY"
			: serverOnline
				? "FALLBACK · API ONLINE"
				: "LOCAL FALLBACK";

	return (
		<div className="min-h-dvh bg-background text-foreground">
			<a
				href="#dashboard-main"
				className="visually-hidden focus-visible:fixed focus-visible:top-3 focus-visible:left-3 focus-visible:z-50 focus-visible:rounded focus-visible:bg-primary focus-visible:px-3 focus-visible:py-2 focus-visible:font-medium focus-visible:text-primary-foreground focus-visible:text-xs"
			>
				Skip to main content
			</a>

			{/* Desktop fixed sidebar */}
			<aside className="fixed inset-y-0 left-0 z-40 hidden w-60 border-r lg:block">
				<SidebarContent
					pathname={pathname}
					onOpenSearch={() => setCommandOpen(true)}
				/>
			</aside>

			{/* Mobile navigation drawer */}
			<Dialog open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
				<DialogContent className="top-0 left-0 h-dvh w-64 max-w-[85vw] translate-x-0 translate-y-0 gap-0 rounded-none border-r p-0">
					<DialogHeader className="sr-only">
						<DialogTitle>Navigation Menu</DialogTitle>
						<DialogDescription>
							Navigate between Appsensi dashboard sections.
						</DialogDescription>
					</DialogHeader>
					<SidebarContent
						pathname={pathname}
						onOpenSearch={() => {
							setMobileNavOpen(false);
							setCommandOpen(true);
						}}
						onNavigate={() => setMobileNavOpen(false)}
					/>
				</DialogContent>
			</Dialog>

			{/* Main content column */}
			<div className="flex min-h-dvh flex-col lg:pl-60">
				<header className="dashboard-sticky-header">
					<div className="dashboard-sticky-header-bar flex h-14 items-center justify-between gap-3 border-b bg-card/90 px-4 backdrop-blur-md lg:px-6">
						<div className="flex items-center gap-2.5">
							<Button
								type="button"
								variant="ghost"
								size="icon-sm"
								aria-label="Open navigation menu"
								onClick={() => setMobileNavOpen(true)}
								className="lg:hidden"
							>
								<Menu />
							</Button>

							<StatusBadge
								tone={badgeTone}
								pulse={badgeTone === "active"}
								label={badgeLabel}
							/>
						</div>

						<div className="flex items-center gap-2">
							<nav
								aria-label="Secondary"
								className="hidden items-center gap-4 pr-2 text-xs xl:flex"
							>
								<Link
									to="/finance"
									className="text-muted-foreground transition-colors hover:text-foreground"
								>
									Finance
								</Link>
								<Link
									to="/academic"
									className="text-muted-foreground transition-colors hover:text-foreground"
								>
									Academic
								</Link>
								<Link
									to="/student-affairs"
									className="text-muted-foreground transition-colors hover:text-foreground"
								>
									Student Affairs
								</Link>
								<Link
									to="/lecturer"
									className="text-muted-foreground transition-colors hover:text-foreground"
								>
									Lecturer
								</Link>
							</nav>

							<Popover>
								<PopoverTrigger asChild>
									<Button
										type="button"
										variant="ghost"
										size="icon-sm"
										aria-label="View telemetry alerts"
										className="relative"
									>
										<Bell />
										<span
											aria-hidden="true"
											className="absolute top-1.5 right-1.5 size-1.5 rounded-full bg-danger"
										/>
									</Button>
								</PopoverTrigger>
								<PopoverContent align="end" className="w-80 p-3">
									<div className="flex flex-col gap-2">
										<div className="flex items-center justify-between">
											<span className="font-semibold text-xs">
												Active Advisories
											</span>
											<StatusBadge
												tone="danger"
												label="3 Open"
												showDot={false}
											/>
										</div>
										<Separator />
										<Link
											to="/attendance/$sessionId"
											params={{ sessionId: "ses-feb-101" }}
											className="rounded border bg-muted/50 p-2 text-xs transition-colors hover:bg-muted"
										>
											<span className="block font-medium text-foreground">
												FEB-101 · sign_count warning
											</span>
											<span className="text-[11px] text-outline">
												Room C.1.1 · 2 counter drift alerts
											</span>
										</Link>
										<Link
											to="/attendance/$sessionId"
											params={{ sessionId: "ses-fib-101" }}
											className="rounded border bg-muted/50 p-2 text-xs transition-colors hover:bg-muted"
										>
											<span className="block font-medium text-foreground">
												FIB-101 · Duplicate assertion retry
											</span>
											<span className="text-[11px] text-outline">
												Room B.1.1 · Below 90% target
											</span>
										</Link>
									</div>
								</PopoverContent>
							</Popover>

							<Button
								type="button"
								variant="ghost"
								size="icon-sm"
								aria-label="Sync dashboard telemetry"
								disabled={syncing}
								onClick={() => void handleSync()}
							>
								<RefreshCw className={cn(syncing && "animate-spin")} />
							</Button>

							<Separator orientation="vertical" className="h-4" />

							{user ? (
								<Link
									to={getHomeRouteForUser(user)}
									title={`${user.displayName || user.username} (${formatRoleLabel(user)})`}
									className="flex size-8 items-center justify-center rounded-full border bg-primary-soft font-mono font-semibold text-primary text-xs transition-colors hover:bg-primary/15"
								>
									{getUserInitials(user)}
								</Link>
							) : (
								<Button asChild variant="outline" size="xs">
									<Link to="/login">Sign in</Link>
								</Button>
							)}
						</div>
					</div>
				</header>

				<main id="dashboard-main" className="flex flex-1 flex-col">
					{children}
				</main>
			</div>

			<CommandPalette open={commandOpen} onOpenChange={setCommandOpen} />
		</div>
	);
}
