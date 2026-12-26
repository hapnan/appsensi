import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@appsensi/ui/components/dialog";
import { Input } from "@appsensi/ui/components/input";
import { Separator } from "@appsensi/ui/components/separator";
import { useNavigate } from "@tanstack/react-router";
import {
	ArrowRight,
	BarChart3,
	Briefcase,
	Building2,
	Calculator,
	CalendarDays,
	ClipboardCheck,
	Fingerprint,
	GraduationCap,
	LayoutDashboard,
	Search,
	User,
	UserCheck,
} from "lucide-react";
import { useMemo, useState } from "react";

interface QuickItem {
	id: string;
	label: string;
	subtitle: string;
	group: "Workspaces" | "Pages" | "Sessions" | "Students";
	to:
		| "/"
		| "/attendance"
		| "/schedule"
		| "/analytics"
		| "/students"
		| "/finance"
		| "/academic"
		| "/student-affairs"
		| "/lecturer"
		| "/login"
		| "/attendance/$sessionId"
		| "/students/$studentId";
	params?: Record<string, string>;
}

const QUICK_ITEMS: QuickItem[] = [
	{
		id: "ws-finance",
		label: "Finance Dashboard",
		subtitle: "Enrollment & credit totals by faculty",
		group: "Workspaces",
		to: "/finance",
	},
	{
		id: "ws-academic",
		label: "Academic Affairs",
		subtitle: "Manage faculties, courses, staff & schedules",
		group: "Workspaces",
		to: "/academic",
	},
	{
		id: "ws-student-affairs",
		label: "Student Affairs",
		subtitle: "Faculty students, enrollments & attendance",
		group: "Workspaces",
		to: "/student-affairs",
	},
	{
		id: "ws-lecturer",
		label: "Lecturer Dashboard",
		subtitle: "Class rosters & daily attendance sheets",
		group: "Workspaces",
		to: "/lecturer",
	},
	{
		id: "ws-login",
		label: "Passkey Sign In",
		subtitle: "Authenticate for role-scoped API access",
		group: "Workspaces",
		to: "/login",
	},
	{
		id: "pg-overview",
		label: "Overview",
		subtitle: "Cross-campus passkey telemetry",
		group: "Pages",
		to: "/",
	},
	{
		id: "pg-attendance",
		label: "Attendance Log Hub",
		subtitle: "Active sessions & anomaly stream",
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
		id: "pg-analytics",
		label: "Analytics",
		subtitle: "12-week trends & faculty compliance",
		group: "Pages",
		to: "/analytics",
	},
	{
		id: "pg-students",
		label: "Students",
		subtitle: "Master roster & passkey status",
		group: "Pages",
		to: "/students",
	},
	{
		id: "ses-fcs-103",
		label: "FCS-103 · Pemrograman Berbasis Objek",
		subtitle: "Room H.2.4 · Active Scan",
		group: "Sessions",
		to: "/attendance/$sessionId",
		params: { sessionId: "ses-fcs-103" },
	},
	{
		id: "ses-fcs-101",
		label: "FCS-101 · Logika Informatika",
		subtitle: "Room H.2.4 · Gedung H",
		group: "Sessions",
		to: "/attendance/$sessionId",
		params: { sessionId: "ses-fcs-101" },
	},
	{
		id: "ses-feb-103",
		label: "FEB-103 · Akuntansi",
		subtitle: "Room C.2.2 · Variance Flagged",
		group: "Sessions",
		to: "/attendance/$sessionId",
		params: { sessionId: "ses-feb-103" },
	},
	{
		id: "stu-001",
		label: "David Kim (STU-FCS-001)",
		subtitle: "Fakultas Ilmu Komputer · Verified",
		group: "Students",
		to: "/students/$studentId",
		params: { studentId: "STU-FCS-001" },
	},
	{
		id: "stu-002",
		label: "Siddharth Anand (STU-FCS-002)",
		subtitle: "Fakultas Ilmu Komputer · Verified",
		group: "Students",
		to: "/students/$studentId",
		params: { studentId: "STU-FCS-002" },
	},
	{
		id: "stu-003",
		label: "Thais Lindqvist (STU-FCS-003)",
		subtitle: "Fakultas Ilmu Komputer · Verified",
		group: "Students",
		to: "/students/$studentId",
		params: { studentId: "STU-FCS-003" },
	},
	{
		id: "stu-006",
		label: "Bima Arya Wijaya (STU-FCS-006)",
		subtitle: "Fakultas Ilmu Komputer · No Passkey",
		group: "Students",
		to: "/students/$studentId",
		params: { studentId: "STU-FCS-006" },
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
		case "/finance":
			return <Calculator aria-hidden="true" className="size-4 text-primary" />;
		case "/academic":
			return <Building2 aria-hidden="true" className="size-4 text-primary" />;
		case "/student-affairs":
			return <Briefcase aria-hidden="true" className="size-4 text-primary" />;
		case "/lecturer":
			return <UserCheck aria-hidden="true" className="size-4 text-primary" />;
		case "/login":
			return <Fingerprint aria-hidden="true" className="size-4 text-primary" />;
		case "/attendance":
			return (
				<ClipboardCheck aria-hidden="true" className="size-4 text-outline" />
			);
		case "/schedule":
			return (
				<CalendarDays aria-hidden="true" className="size-4 text-outline" />
			);
		case "/analytics":
			return <BarChart3 aria-hidden="true" className="size-4 text-outline" />;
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
	const [query, setQuery] = useState("");

	const filtered = useMemo(() => {
		const term = query.trim().toLowerCase();
		if (!term) return QUICK_ITEMS;
		return QUICK_ITEMS.filter(
			(item) =>
				item.label.toLowerCase().includes(term) ||
				item.subtitle.toLowerCase().includes(term) ||
				item.group.toLowerCase().includes(term),
		);
	}, [query]);

	const groups: Array<"Workspaces" | "Pages" | "Sessions" | "Students"> = [
		"Workspaces",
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
					{filtered.length === 0 ? (
						<p className="py-8 text-center text-muted-foreground text-xs">
							No matching views, sessions, or students for “{query.trim()}”.
						</p>
					) : (
						groups.map((group) => {
							const items = filtered.filter((i) => i.group === group);
							if (items.length === 0) return null;
							return (
								<div
									key={group}
									className="mb-2 flex flex-col gap-0.5 last:mb-0"
								>
									<div className="px-2 py-1 font-medium font-mono text-[10px] text-outline uppercase tracking-wider">
										{group}
									</div>
									{items.map((item) => (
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
