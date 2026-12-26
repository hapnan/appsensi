import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@appsensi/ui/components/dialog";
import { Input } from "@appsensi/ui/components/input";
import { Separator } from "@appsensi/ui/components/separator";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import {
	ArrowRight,
	CalendarDays,
	ClipboardCheck,
	Fingerprint,
	GraduationCap,
	LayoutDashboard,
	Search,
	User,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useDashboardAuth } from "#/components/auth/dashboard-auth";
import { useTRPC } from "#/integrations/trpc/react";

interface QuickItem {
	id: string;
	label: string;
	subtitle: string;
	group: "Pages" | "Sessions" | "Students";
	to:
		| "/"
		| "/attendance"
		| "/schedule"
		| "/students"
		| "/login"
		| "/attendance/$sessionId"
		| "/students/$studentId";
	params?: Record<string, string>;
}

const PAGE_ITEMS: QuickItem[] = [
	{
		id: "pg-overview",
		label: "Overview",
		subtitle: "Role-scoped passkey telemetry",
		group: "Pages",
		to: "/",
	},
	{
		id: "pg-attendance",
		label: "Attendance Log Hub",
		subtitle: "Active sessions & attendance stream",
		group: "Pages",
		to: "/attendance",
	},
	{
		id: "pg-schedule",
		label: "Schedule",
		subtitle: "Weekly timetable & room loads",
		group: "Pages",
		to: "/schedule",
	},
	{
		id: "pg-students",
		label: "Students",
		subtitle: "Scoped roster & passkey status",
		group: "Pages",
		to: "/students",
	},
	{
		id: "pg-login",
		label: "Passkey Sign In",
		subtitle: "Sign in as staff or lecturer",
		group: "Pages",
		to: "/login",
	},
];

function ItemIcon({ item }: { item: QuickItem }) {
	if (item.group === "Students")
		return <User aria-hidden="true" className="size-4 text-outline" />;
	if (item.group === "Sessions")
		return (
			<ClipboardCheck aria-hidden="true" className="size-4 text-primary" />
		);
	switch (item.to) {
		case "/":
			return (
				<LayoutDashboard aria-hidden="true" className="size-4 text-outline" />
			);
		case "/attendance":
			return (
				<ClipboardCheck aria-hidden="true" className="size-4 text-outline" />
			);
		case "/schedule":
			return (
				<CalendarDays aria-hidden="true" className="size-4 text-outline" />
			);
		case "/login":
			return <Fingerprint aria-hidden="true" className="size-4 text-primary" />;
		default:
			return (
				<GraduationCap aria-hidden="true" className="size-4 text-outline" />
			);
	}
}

export function CommandPalette({
	open,
	onOpenChange,
}: {
	open: boolean;
	onOpenChange: (next: boolean) => void;
}) {
	const navigate = useNavigate();
	const trpc = useTRPC();
	const { isAuthenticated } = useDashboardAuth();
	const [query, setQuery] = useState("");
	const trimmedQuery = query.trim();

	const sessionsQuery = useQuery({
		...trpc.dashboard.attendanceHub.queryOptions({
			query: trimmedQuery || undefined,
			pageSize: 5,
		}),
		enabled: open && isAuthenticated,
		staleTime: 15_000,
	});

	const studentsQuery = useQuery({
		...trpc.dashboard.students.queryOptions({
			query: trimmedQuery || undefined,
		}),
		enabled: open && isAuthenticated,
		staleTime: 15_000,
	});

	const items = useMemo<QuickItem[]>(() => {
		const term = trimmedQuery.toLowerCase();
		const pages = term
			? PAGE_ITEMS.filter(
					(item) =>
						item.label.toLowerCase().includes(term) ||
						item.subtitle.toLowerCase().includes(term) ||
						item.group.toLowerCase().includes(term),
				)
			: PAGE_ITEMS;

		const sessions: QuickItem[] = (sessionsQuery.data?.rows ?? [])
			.slice(0, 5)
			.map((row) => ({
				id: `ses-${row.sessionId}`,
				label: `${row.courseCode} · ${row.courseName}`,
				subtitle: `Room ${row.roomCode} · ${row.statusLabel}`,
				group: "Sessions",
				to: "/attendance/$sessionId",
				params: { sessionId: row.sessionId },
			}));

		const students: QuickItem[] = (studentsQuery.data?.students ?? [])
			.slice(0, 5)
			.map((student) => ({
				id: `stu-${student.id}`,
				label: `${student.name} (${student.studentId})`,
				subtitle: `${student.facultyCode} · ${student.statusLabel}`,
				group: "Students",
				to: "/students/$studentId",
				params: { studentId: student.studentId },
			}));

		return [...pages, ...sessions, ...students];
	}, [trimmedQuery, sessionsQuery.data?.rows, studentsQuery.data?.students]);

	const groups: Array<"Pages" | "Sessions" | "Students"> = [
		"Pages",
		"Sessions",
		"Students",
	];

	const go = (item: QuickItem) => {
		onOpenChange(false);
		setQuery("");
		if (item.to === "/attendance/$sessionId" && item.params?.sessionId) {
			void navigate({
				to: "/attendance/$sessionId",
				params: { sessionId: item.params.sessionId },
			});
			return;
		}
		if (item.to === "/students/$studentId" && item.params?.studentId) {
			void navigate({
				to: "/students/$studentId",
				params: { studentId: item.params.studentId },
			});
			return;
		}
		void navigate({ to: item.to });
	};

	return (
		<Dialog
			open={open}
			onOpenChange={(next) => {
				onOpenChange(next);
				if (!next) setQuery("");
			}}
		>
			<DialogContent className="gap-0 overflow-hidden p-0 sm:max-w-lg">
				<DialogHeader className="sr-only">
					<DialogTitle>Quick Lookup</DialogTitle>
					<DialogDescription>
						Search dashboard views, active course sessions, and student
						profiles.
					</DialogDescription>
				</DialogHeader>

				<div className="flex items-center gap-2 px-3 py-2.5">
					<Search aria-hidden="true" className="size-4 shrink-0 text-outline" />
					<Input
						type="search"
						autoFocus
						value={query}
						onChange={(e) => setQuery(e.target.value)}
						placeholder="Search pages, room codes, courses, or students…"
						aria-label="Quick lookup search"
						className="h-8 border-0 bg-transparent px-1 text-sm shadow-none focus-visible:ring-0"
					/>
					<kbd className="rounded border bg-muted px-1.5 py-0.5 font-mono text-[10px] text-outline">
						ESC
					</kbd>
				</div>

				<Separator />

				<div className="max-h-80 overflow-y-auto p-2">
					{items.length === 0 ? (
						<p className="py-8 text-center text-muted-foreground text-xs">
							No matching views, sessions, or students for “{trimmedQuery}”.
						</p>
					) : (
						groups.map((group) => {
							const groupItems = items.filter((i) => i.group === group);
							if (groupItems.length === 0) return null;
							return (
								<div
									key={group}
									className="mb-2 flex flex-col gap-0.5 last:mb-0"
								>
									<div className="px-2 py-1 font-medium font-mono text-[10px] text-outline uppercase tracking-wider">
										{group}
									</div>
									{groupItems.map((item) => (
										<button
											key={item.id}
											type="button"
											onClick={() => go(item)}
											className="flex w-full items-center justify-between gap-2 rounded px-2.5 py-2 text-left transition-colors hover:bg-primary-soft focus-visible:bg-primary-soft focus-visible:outline-none"
										>
											<div className="flex min-w-0 items-center gap-2.5">
												<ItemIcon item={item} />
												<div className="flex min-w-0 flex-col">
													<span className="truncate font-medium text-foreground text-xs">
														{item.label}
													</span>
													<span className="truncate text-[11px] text-outline">
														{item.subtitle}
													</span>
												</div>
											</div>
											<ArrowRight
												aria-hidden="true"
												className="size-3.5 shrink-0 text-outline"
											/>
										</button>
									))}
								</div>
							);
						})
					)}
				</div>
			</DialogContent>
		</Dialog>
	);
}
