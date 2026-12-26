import type { FinanceByFaculty } from "@appsensi/shared/dashboard-api-schemas";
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
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { AlertCircle, Download, RefreshCw, Search, X } from "lucide-react";
import { useState } from "react";
import { RoleGate } from "#/components/auth/role-gate";
import { StatusBadge } from "#/components/dashboard/status-badge";
import { useTRPC } from "#/integrations/trpc/react";
import { downloadCsv } from "#/lib/csv";

export const Route = createFileRoute("/finance")({
	head: () => ({
		meta: [{ title: "Finance Dashboard · Appsensi Ops" }],
	}),
	component: FinanceRoutePage,
});

function FinanceRoutePage() {
	return (
		<RoleGate
			requiredRole="finance"
			title="Finance Dashboard"
			redirectPath="/finance"
		>
			{() => <FinanceWorkspace />}
		</RoleGate>
	);
}

function FinanceWorkspace() {
	const trpc = useTRPC();
	const [academicTerm, setAcademicTerm] = useState("");
	const [search, setSearch] = useState("");
	const [selectedFaculty, setSelectedFaculty] =
		useState<FinanceByFaculty | null>(null);

	const trimmedTerm = academicTerm.trim() || undefined;
	const trimmedSearch = search.trim() || undefined;

	const summaryQuery = useQuery({
		...trpc.finance.summary.queryOptions({ academicTerm: trimmedTerm }),
		retry: false,
	});

	const studentsQuery = useQuery({
		...trpc.finance.students.queryOptions({
			facultyId: selectedFaculty?.facultyId,
			academicTerm: trimmedTerm,
			search: trimmedSearch,
		}),
		retry: false,
	});

	const summary = summaryQuery.data;
	const students = studentsQuery.data ?? [];

	const handleExport = () => {
		downloadCsv(
			`appsensi-finance-students-${trimmedTerm ?? "all-terms"}`,
			[
				"Student ID",
				"Name",
				"Faculty Code",
				"Faculty",
				"Department",
				"Enrolled Courses",
				"Enrolled Credits",
				"Passkey Registered",
			],
			students.map((s) => [
				s.studentId,
				s.name,
				s.facultyCode ?? "",
				s.facultyName ?? "",
				s.department ?? "",
				s.enrolledCourses,
				s.enrolledCredits,
				s.isRegistered ? "Yes" : "No",
			]),
		);
	};

	const refreshAll = () => {
		void summaryQuery.refetch();
		void studentsQuery.refetch();
	};

	return (
		<div className="flex flex-col">
			{/* Top command strip */}
			<section className="flex flex-col gap-3 border-b bg-background px-4 py-4 sm:flex-row sm:items-center sm:justify-between lg:px-6">
				<div className="flex flex-col gap-0.5">
					<div className="flex items-center gap-1.5 font-mono text-[10px] text-outline">
						<span>Appsensi Ops</span>
						<span aria-hidden="true">/</span>
						<span className="font-medium text-primary">Finance</span>
					</div>
					<div className="flex flex-wrap items-center gap-2">
						<h1 className="font-semibold text-foreground text-xl tracking-tight">
							Finance Dashboard
						</h1>
						{summary?.academicTerm && (
							<StatusBadge
								tone="neutral"
								label={summary.academicTerm}
								showDot={false}
							/>
						)}
					</div>
					<p className="text-muted-foreground text-xs">
						Live student enrollment counts, passkey registration coverage, and
						billable credit totals across faculties.
					</p>
				</div>

				<div className="flex flex-wrap items-center gap-2">
					<Input
						type="search"
						value={academicTerm}
						onChange={(e) => setAcademicTerm(e.target.value)}
						placeholder="Academic term (e.g. 2026/2027-Odd)"
						aria-label="Filter by academic term"
						className="h-8 w-56 bg-card text-xs"
					/>
					<Button
						type="button"
						variant="outline"
						size="sm"
						onClick={refreshAll}
					>
						<RefreshCw data-icon="inline-start" />
						Refresh
					</Button>
					<Button
						type="button"
						size="sm"
						disabled={students.length === 0}
						onClick={handleExport}
					>
						<Download data-icon="inline-start" />
						Export CSV
					</Button>
				</div>
			</section>

			{summaryQuery.isError && (
				<div
					role="alert"
					className="m-4 flex items-center gap-2 rounded border border-danger/30 bg-danger-soft/60 p-3 text-danger text-xs lg:mx-6"
				>
					<AlertCircle aria-hidden="true" className="size-4 shrink-0" />
					<span>
						{summaryQuery.error instanceof Error
							? summaryQuery.error.message
							: "Failed to load finance summary."}
					</span>
				</div>
			)}

			{/* 5-column KPI ribbon */}
			<section className="grid grid-cols-2 divide-x divide-y border-b bg-card md:grid-cols-3 lg:grid-cols-5 lg:divide-y-0">
				<KpiCell
					label="Total Students"
					value={summary ? summary.totalStudents.toLocaleString("en-US") : "—"}
					hint="Active student records"
				/>
				<KpiCell
					label="Passkeys Registered"
					value={
						summary ? summary.registeredStudents.toLocaleString("en-US") : "—"
					}
					hint={
						summary && summary.totalStudents > 0
							? `${((summary.registeredStudents / summary.totalStudents) * 100).toFixed(1)}% coverage`
							: "WebAuthn verified"
					}
				/>
				<KpiCell
					label="Enrolled Students"
					value={
						summary ? summary.enrolledStudents.toLocaleString("en-US") : "—"
					}
					hint="With active schedules"
				/>
				<KpiCell
					label="Total Credits"
					value={summary ? summary.totalCredits.toLocaleString("en-US") : "—"}
					hint="Total SKS billed"
					accent
				/>
				<KpiCell
					label="Faculties"
					value={summary ? summary.totalFaculties.toLocaleString("en-US") : "—"}
					hint="Reporting units"
				/>
			</section>

			<div className="flex flex-col gap-5 p-4 lg:p-6">
				{/* Faculty breakdown table */}
				<section className="overflow-hidden rounded-lg border bg-card">
					<div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
						<div>
							<h2 className="font-semibold text-foreground text-sm">
								Enrollment &amp; Credits by Faculty
							</h2>
							<p className="text-muted-foreground text-xs">
								Select a faculty row to filter the student ledger below.
							</p>
						</div>
						{selectedFaculty && (
							<Button
								type="button"
								variant="outline"
								size="xs"
								onClick={() => setSelectedFaculty(null)}
							>
								<X data-icon="inline-start" />
								Clear {selectedFaculty.facultyCode}
							</Button>
						)}
					</div>
					<Table
						containerProps={{
							role: "region",
							"aria-label": "Finance enrollment breakdown by faculty",
						}}
					>
						<TableCaption className="visually-hidden">
							Student counts and total credits aggregated by faculty
						</TableCaption>
						<TableHeader className="bg-muted">
							<TableRow className="hover:bg-transparent">
								<TableHead scope="col" className="px-4 font-mono text-[10px]">
									FACULTY
								</TableHead>
								<TableHead
									scope="col"
									className="px-4 text-right font-mono text-[10px]"
								>
									STUDENTS
								</TableHead>
								<TableHead
									scope="col"
									className="px-4 text-right font-mono text-[10px]"
								>
									PASSKEYS
								</TableHead>
								<TableHead
									scope="col"
									className="px-4 text-right font-mono text-[10px]"
								>
									ENROLLED
								</TableHead>
								<TableHead
									scope="col"
									className="px-4 text-right font-mono text-[10px]"
								>
									TOTAL CREDITS
								</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>
							{summaryQuery.isPending ? (
								<TableRow>
									<TableCell
										colSpan={5}
										className="py-8 text-center text-muted-foreground text-xs"
									>
										Loading faculty totals…
									</TableCell>
								</TableRow>
							) : (summary?.byFaculty ?? []).length === 0 ? (
								<TableRow>
									<TableCell
										colSpan={5}
										className="py-8 text-center text-muted-foreground text-xs"
									>
										No faculty finance summaries found for this term.
									</TableCell>
								</TableRow>
							) : (
								(summary?.byFaculty ?? []).map((row) => {
									const isSelected =
										selectedFaculty?.facultyId === row.facultyId;
									return (
										<TableRow
											key={row.facultyId}
											onClick={() =>
												setSelectedFaculty(isSelected ? null : row)
											}
											className={cn(
												"cursor-pointer",
												isSelected && "bg-primary-soft/60",
											)}
										>
											<TableCell className="px-4 py-2.5">
												<div className="flex items-center gap-2">
													<span className="rounded border bg-muted px-1.5 py-0.5 font-mono font-semibold text-[10px] text-foreground">
														{row.facultyCode}
													</span>
													<span className="font-medium text-foreground text-xs">
														{row.facultyName}
													</span>
												</div>
											</TableCell>
											<TableCell className="px-4 py-2.5 text-right font-mono text-xs">
												{row.totalStudents.toLocaleString("en-US")}
											</TableCell>
											<TableCell className="px-4 py-2.5 text-right font-mono text-xs">
												{row.registeredStudents.toLocaleString("en-US")}
											</TableCell>
											<TableCell className="px-4 py-2.5 text-right font-mono text-xs">
												{row.enrolledStudents.toLocaleString("en-US")}
											</TableCell>
											<TableCell className="px-4 py-2.5 text-right font-mono font-semibold text-primary text-xs">
												{row.totalCredits.toLocaleString("en-US")}
											</TableCell>
										</TableRow>
									);
								})
							)}
						</TableBody>
					</Table>
				</section>

				{/* Student Enrollment & Credits ledger */}
				<section className="overflow-hidden rounded-lg border bg-card">
					<div className="flex flex-col gap-3 border-b px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
						<div>
							<h2 className="font-semibold text-foreground text-sm">
								Student Enrollment &amp; Credits
							</h2>
							<p className="text-muted-foreground text-xs">
								{selectedFaculty
									? `Filtered to ${selectedFaculty.facultyCode} · ${selectedFaculty.facultyName}`
									: "Showing students across all faculties."}
							</p>
						</div>

						<div className="relative w-full sm:w-72">
							<Search
								aria-hidden="true"
								className="-translate-y-1/2 pointer-events-none absolute top-1/2 left-2.5 size-3.5 text-outline"
							/>
							<Input
								type="search"
								value={search}
								onChange={(e) => setSearch(e.target.value)}
								placeholder="Search student ID or name…"
								aria-label="Search finance students"
								className="h-8 bg-background pl-8 text-xs"
							/>
						</div>
					</div>

					{studentsQuery.isError && (
						<div
							role="alert"
							className="m-4 flex items-center gap-2 rounded border border-danger/30 bg-danger-soft/60 p-3 text-danger text-xs"
						>
							<AlertCircle aria-hidden="true" className="size-4 shrink-0" />
							<span>
								{studentsQuery.error instanceof Error
									? studentsQuery.error.message
									: "Failed to load finance student records."}
							</span>
						</div>
					)}

					<Table
						containerProps={{
							role: "region",
							"aria-label": "Finance student credits ledger",
						}}
					>
						<TableCaption className="visually-hidden">
							Per-student enrolled courses, credits, and passkey status
						</TableCaption>
						<TableHeader className="bg-muted">
							<TableRow className="hover:bg-transparent">
								<TableHead scope="col" className="px-4 font-mono text-[10px]">
									STUDENT ID
								</TableHead>
								<TableHead scope="col" className="px-4 font-mono text-[10px]">
									NAME
								</TableHead>
								<TableHead scope="col" className="px-4 font-mono text-[10px]">
									FACULTY
								</TableHead>
								<TableHead scope="col" className="px-4 font-mono text-[10px]">
									DEPARTMENT
								</TableHead>
								<TableHead
									scope="col"
									className="px-4 text-right font-mono text-[10px]"
								>
									COURSES
								</TableHead>
								<TableHead
									scope="col"
									className="px-4 text-right font-mono text-[10px]"
								>
									CREDITS
								</TableHead>
								<TableHead scope="col" className="px-4 font-mono text-[10px]">
									PASSKEY
								</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>
							{studentsQuery.isPending ? (
								<TableRow>
									<TableCell
										colSpan={7}
										className="py-8 text-center text-muted-foreground text-xs"
									>
										Loading student ledger…
									</TableCell>
								</TableRow>
							) : students.length === 0 ? (
								<TableRow>
									<TableCell
										colSpan={7}
										className="py-8 text-center text-muted-foreground text-xs"
									>
										No student records match the current filters.
									</TableCell>
								</TableRow>
							) : (
								students.map((student) => (
									<TableRow key={student.id}>
										<TableCell className="px-4 py-2.5 font-mono text-xs">
											{student.studentId}
										</TableCell>
										<TableCell className="px-4 py-2.5 font-medium text-foreground text-xs">
											{student.name}
										</TableCell>
										<TableCell className="px-4 py-2.5 text-muted-foreground text-xs">
											{student.facultyCode ?? "—"}
										</TableCell>
										<TableCell className="px-4 py-2.5 text-muted-foreground text-xs">
											{student.department ?? "—"}
										</TableCell>
										<TableCell className="px-4 py-2.5 text-right font-mono text-xs">
											{student.enrolledCourses}
										</TableCell>
										<TableCell className="px-4 py-2.5 text-right font-mono font-semibold text-foreground text-xs">
											{student.enrolledCredits}
										</TableCell>
										<TableCell className="px-4 py-2.5">
											<StatusBadge
												tone={student.isRegistered ? "success" : "warning"}
												label={student.isRegistered ? "Registered" : "Pending"}
											/>
										</TableCell>
									</TableRow>
								))
							)}
						</TableBody>
					</Table>
				</section>
			</div>
		</div>
	);
}

function KpiCell({
	label,
	value,
	hint,
	accent = false,
}: {
	label: string;
	value: string;
	hint: string;
	accent?: boolean;
}) {
	return (
		<div className="flex flex-col gap-1 p-4">
			<span className="font-medium text-[11px] text-muted-foreground uppercase tracking-wider">
				{label}
			</span>
			<span
				className={cn(
					"font-bold font-mono text-2xl",
					accent ? "text-primary" : "text-foreground",
				)}
			>
				{value}
			</span>
			<span className="font-mono text-[10px] text-outline">{hint}</span>
		</div>
	);
}
