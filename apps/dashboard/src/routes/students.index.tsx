import { Button } from "@appsensi/ui/components/button";
import { Input } from "@appsensi/ui/components/input";
import {
	Table,
	TableBody,
	TableCaption,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@appsensi/ui/components/table";
import { cn } from "@appsensi/ui/lib/utils";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronRight, Search } from "lucide-react";
import { useState } from "react";
import { z } from "zod";
import { QueryErrorCard } from "#/components/dashboard/query-error-card";
import { StatusBadge } from "#/components/dashboard/status-badge";
import { useTRPC } from "#/integrations/trpc/react";

const studentsSearchSchema = z.object({
	q: z.string().optional().catch(undefined),
	filter: z.string().optional().catch(undefined),
	passkey: z.enum(["all", "registered", "pending"]).optional().catch(undefined),
});

export const Route = createFileRoute("/students/")({
	validateSearch: studentsSearchSchema,
	loaderDeps: ({ search: { q, filter, passkey } }) => ({
		q,
		filter,
		passkey,
	}),
	loader: async ({ context, deps }) => {
		await context.queryClient.prefetchQuery(
			context.trpc.dashboard.students.queryOptions({
				query: deps.q,
				filter: deps.filter,
				passkey: deps.passkey,
			}),
		);
	},
	head: () => ({
		meta: [{ title: "Students · Appsensi Ops" }],
	}),
	component: StudentsDirectoryPage,
});

function StudentsDirectoryPage() {
	const { q = "", filter, passkey = "all" } = Route.useSearch();
	const navigate = Route.useNavigate();
	const trpc = useTRPC();
	const [draft, setDraft] = useState(q);

	const queryResult = useQuery({
		...trpc.dashboard.students.queryOptions({
			query: q || undefined,
			filter,
			passkey,
		}),
		placeholderData: keepPreviousData,
	});
	const directory = queryResult.data;

	const updateSearch = (next: {
		q?: string;
		filter?: string | undefined;
		passkey?: "all" | "registered" | "pending";
	}) => {
		const nextQ = next.q !== undefined ? next.q : q;
		const nextFilter = "filter" in next ? next.filter : filter;
		const nextPasskey = next.passkey ?? passkey;
		void navigate({
			to: "/students",
			search: {
				q: nextQ.trim() ? nextQ.trim() : undefined,
				filter: nextFilter,
				passkey: nextPasskey === "all" ? undefined : nextPasskey,
			},
			replace: true,
		});
	};

	if (queryResult.isError) {
		return (
			<QueryErrorCard
				title="Unable to load students directory"
				error={queryResult.error}
				redirectPath="/students"
				onRetry={() => void queryResult.refetch()}
			/>
		);
	}

	if (!directory) {
		return (
			<div className="p-6 text-muted-foreground text-xs">
				Loading students directory…
			</div>
		);
	}

	const allChipLabel =
		directory.filterMode === "code" ? "All Courses" : "All Faculties";

	return (
		<div className="flex flex-col gap-5 p-4 lg:p-6">
			<section className="flex flex-col gap-3 rounded-lg border bg-card p-4 md:flex-row md:items-center md:justify-between">
				<div className="flex flex-col gap-0.5">
					<div className="flex flex-wrap items-center gap-2">
						<h1 className="font-semibold text-foreground text-xl tracking-tight">
							Students Directory
						</h1>
						<StatusBadge
							tone="active"
							showDot={false}
							label={directory.scopeLabel}
						/>
					</div>
					<p className="text-muted-foreground text-xs">
						Student roster scoped to your role with WebAuthn passkey
						registration status and attendance standing.
					</p>
				</div>

				<div className="flex flex-wrap items-center gap-2">
					<div className="relative">
						<Search
							aria-hidden="true"
							className="-translate-y-1/2 pointer-events-none absolute top-1/2 left-2.5 size-3.5 text-outline"
						/>
						<Input
							type="search"
							value={draft}
							onChange={(e) => {
								setDraft(e.target.value);
								updateSearch({ q: e.target.value });
							}}
							placeholder="Search name, student ID, or email…"
							aria-label="Search students"
							className="h-8 w-64 bg-muted/60 pl-8 text-xs"
						/>
					</div>
				</div>
			</section>

			{/* Summary ribbon */}
			<section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
				<div className="rounded-lg border bg-card p-3.5">
					<span className="block font-mono text-[10px] text-outline uppercase">
						Matching Students
					</span>
					<span className="font-bold font-mono text-2xl text-foreground">
						{directory.totalCount}
					</span>
				</div>
				<div className="rounded-lg border bg-card p-3.5">
					<span className="block font-mono text-[10px] text-outline uppercase">
						Passkeys Registered
					</span>
					<span className="font-bold font-mono text-2xl text-success">
						{directory.registeredCount}
					</span>
				</div>
				<div className="rounded-lg border bg-card p-3.5">
					<span className="block font-mono text-[10px] text-outline uppercase">
						Average Attendance
					</span>
					<span className="font-bold font-mono text-2xl text-primary">
						{directory.averageRate.toFixed(1)}%
					</span>
				</div>
				<div className="rounded-lg border bg-card p-3.5">
					<span className="block font-mono text-[10px] text-outline uppercase">
						Below 88% Watchlist
					</span>
					<span className="font-bold font-mono text-2xl text-warning">
						{directory.warningCount}
					</span>
				</div>
			</section>

			{/* Dynamic role-adaptive filters */}
			<div className="flex flex-wrap items-center justify-between gap-3">
				<fieldset
					aria-label={`Filter students by ${directory.filterLabel.toLowerCase()}`}
					className="m-0 flex flex-wrap items-center gap-1 border-0 p-0"
				>
					<span className="mr-1 font-mono text-[10px] text-outline uppercase tracking-wider">
						{directory.filterLabel}:
					</span>
					<button
						type="button"
						aria-pressed={!directory.selectedFilter}
						onClick={() => updateSearch({ filter: undefined })}
						className={cn(
							"h-7 rounded border px-2.5 font-medium text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
							!directory.selectedFilter
								? "border-primary bg-primary text-primary-foreground"
								: "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground",
						)}
					>
						{allChipLabel}
					</button>
					{directory.filterOptions.map((opt) => {
						const active =
							directory.selectedFilter?.toLowerCase() ===
							opt.value.toLowerCase();
						return (
							<button
								key={opt.value}
								type="button"
								aria-pressed={active}
								onClick={() => updateSearch({ filter: opt.value })}
								className={cn(
									"h-7 rounded border px-2.5 font-medium text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
									active
										? "border-primary bg-primary text-primary-foreground"
										: "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground",
								)}
							>
								{opt.label}
							</button>
						);
					})}
				</fieldset>

				<fieldset
					aria-label="Filter by passkey registration"
					className="m-0 flex items-center gap-1 border-0 p-0"
				>
					{(["all", "registered", "pending"] as const).map((state) => {
						const active = passkey === state;
						return (
							<button
								key={state}
								type="button"
								aria-pressed={active}
								onClick={() => updateSearch({ passkey: state })}
								className={cn(
									"h-7 rounded border px-2.5 font-mono text-[11px] capitalize transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
									active
										? "border-primary bg-primary-soft font-medium text-primary"
										: "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground",
								)}
							>
								{state === "all" ? "All Keys" : state}
							</button>
						);
					})}
				</fieldset>
			</div>

			{/* Directory Table */}
			<section className="overflow-hidden rounded-lg border bg-card">
				<Table
					containerProps={{
						role: "region",
						"aria-label": "Students directory",
					}}
				>
					<TableCaption className="visually-hidden">
						University student directory with passkey status
					</TableCaption>
					<TableHeader className="bg-muted">
						<TableRow className="hover:bg-transparent">
							<TableHead scope="col" className="h-9 px-4 text-[11px] uppercase">
								Student
							</TableHead>
							<TableHead scope="col" className="h-9 px-4 text-[11px] uppercase">
								Student ID
							</TableHead>
							<TableHead scope="col" className="h-9 px-4 text-[11px] uppercase">
								Faculty
							</TableHead>
							<TableHead
								scope="col"
								className="h-9 px-4 text-right text-[11px] uppercase"
							>
								Rate
							</TableHead>
							<TableHead scope="col" className="h-9 px-4 text-[11px] uppercase">
								Passkey Status
							</TableHead>
							<TableHead
								scope="col"
								className="h-9 px-4 text-right text-[11px] uppercase"
							>
								Profile
							</TableHead>
						</TableRow>
					</TableHeader>
					<TableBody>
						{directory.students.length === 0 ? (
							<TableRow>
								<TableCell
									colSpan={6}
									className="py-12 text-center text-muted-foreground text-xs"
								>
									No students match the selected filters.
								</TableCell>
							</TableRow>
						) : (
							directory.students.map((student) => (
								<TableRow key={student.id}>
									<TableCell className="px-4 py-2.5">
										<div className="flex items-center gap-2.5">
											{student.photoUrl ? (
												<img
													src={student.photoUrl}
													alt={student.name}
													className="size-8 shrink-0 rounded-full border object-cover"
												/>
											) : (
												<span className="flex size-8 shrink-0 items-center justify-center rounded-full border bg-primary-soft font-mono font-semibold text-[11px] text-primary">
													{student.initials}
												</span>
											)}
											<div className="flex min-w-0 flex-col">
												<span className="truncate font-medium text-foreground text-xs">
													{student.name}
												</span>
												<span className="truncate font-mono text-[10px] text-outline">
													{student.email}
												</span>
											</div>
										</div>
									</TableCell>
									<TableCell className="px-4 font-mono text-xs">
										{student.studentId}
									</TableCell>
									<TableCell className="px-4 text-xs">
										<span className="font-medium text-foreground">
											{student.facultyCode} · {student.facultyName}
										</span>
									</TableCell>
									<TableCell
										className={cn(
											"px-4 text-right font-mono font-semibold text-xs",
											student.attendanceRate >= 90
												? "text-success"
												: student.attendanceRate >= 85
													? "text-warning"
													: "text-danger",
										)}
									>
										{student.attendanceRate.toFixed(1)}%
									</TableCell>
									<TableCell className="px-4">
										<StatusBadge
											tone={student.passkeyRegistered ? "success" : "warning"}
											label={student.passkeyRegistered ? "Verified" : "Pending"}
										/>
									</TableCell>
									<TableCell className="px-4 text-right">
										<Button asChild variant="outline" size="xs">
											<Link
												to="/students/$studentId"
												params={{ studentId: student.studentId }}
											>
												View
												<ChevronRight data-icon="inline-end" />
											</Link>
										</Button>
									</TableCell>
								</TableRow>
							))
						)}
					</TableBody>
				</Table>
			</section>
		</div>
	);
}
