import { Button } from "@appsensi/ui/components/button";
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
import {
	Activity,
	AlertTriangle,
	BadgeCheck,
	BookOpen,
	CheckCircle2,
	ChevronRight,
	Clock,
	Download,
	Fingerprint,
	GraduationCap,
	History,
	KeyRound,
	Mail,
	MapPin,
	User,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { QueryErrorCard } from "#/components/dashboard/query-error-card";
import { StatTile } from "#/components/dashboard/stat-tile";
import { StatusBadge } from "#/components/dashboard/status-badge";
import { useTRPC } from "#/integrations/trpc/react";
import { downloadCsv } from "#/lib/csv";

export const Route = createFileRoute("/students/$studentId")({
	loader: async ({ context, params }) => {
		await context.queryClient.prefetchQuery(
			context.trpc.dashboard.studentProfile.queryOptions({
				studentId: params.studentId,
			}),
		);
	},
	head: ({ params }) => ({
		meta: [{ title: `Student ${params.studentId} · Appsensi Ops` }],
	}),
	component: StudentProfilePage,
});

function StudentProfilePage() {
	const { studentId } = Route.useParams();
	const trpc = useTRPC();

	const queryResult = useQuery({
		...trpc.dashboard.studentProfile.queryOptions({
			studentId,
		}),
		placeholderData: keepPreviousData,
	});
	const profile = queryResult.data;
	const [pinging, setPinging] = useState(false);

	if (queryResult.isError) {
		return (
			<QueryErrorCard
				title="Unable to load student profile"
				error={queryResult.error}
				redirectPath="/students"
				backLink={{ to: "/students", label: "Back to Students" }}
				onRetry={() => void queryResult.refetch()}
			/>
		);
	}

	if (!profile) {
		return (
			<div className="p-6 text-muted-foreground text-xs">
				Loading student profile…
			</div>
		);
	}

	const handleExportTranscript = () => {
		downloadCsv(
			`appsensi-transcript-${profile.student.studentId}`,
			[
				"Course Code",
				"Course Name",
				"Instructor",
				"Sessions",
				"Attended",
				"Rate %",
				"Status",
			],
			profile.courses.map((c) => [
				c.courseCode,
				c.courseName,
				c.instructor,
				c.sessionsTotal,
				c.attended,
				c.rate,
				c.statusLabel,
			]),
		);
	};

	const handlePing = () => {
		setPinging(true);
		window.setTimeout(() => {
			setPinging(false);
			toast.success(
				profile.student.passkeyRegistered
					? "Authenticator healthy"
					: "Passkey not registered",
				{
					description: profile.student.passkeyRegistered
						? `RP ${profile.authenticator.rpId} · sign_count #${profile.authenticator.signCount}`
						: "Direct student to /register to enroll a device passkey.",
				},
			);
		}, 450);
	};

	return (
		<div className="flex flex-col">
			{/* Breadcrumb strip */}
			<section className="flex flex-wrap items-center justify-between gap-3 border-b bg-card px-4 py-3 lg:px-6">
				<nav
					aria-label="Breadcrumb"
					className="flex flex-wrap items-center gap-2 text-xs"
				>
					<Link
						to="/students"
						className="inline-flex items-center gap-1 text-muted-foreground hover:text-primary"
					>
						<GraduationCap aria-hidden="true" className="size-3.5" />
						Students
					</Link>
					<span aria-hidden="true" className="font-mono text-outline-variant">
						/
					</span>
					<span className="font-mono text-[11px] text-outline">
						{profile.student.studentId}
					</span>
					<span aria-hidden="true" className="font-mono text-outline-variant">
						/
					</span>
					<span className="font-semibold text-foreground">
						{profile.student.name}
					</span>
				</nav>

				<div className="flex items-center gap-2">
					<Button
						type="button"
						variant="outline"
						size="sm"
						onClick={() =>
							toast.info("Alert summary", {
								description: `${profile.student.excusedCount} excused absence(s) on record this term.`,
							})
						}
					>
						<AlertTriangle data-icon="inline-start" />
						Alerts
					</Button>
					<Button
						type="button"
						size="sm"
						onClick={() =>
							toast.success("Message queued", {
								description: `Notification drafted for ${profile.student.email}`,
							})
						}
					>
						<Mail data-icon="inline-start" />
						Message Student
					</Button>
				</div>
			</section>

			<div className="flex flex-col gap-5 p-4 lg:p-6">
				{/* Detail Header Card */}
				<section className="flex flex-col justify-between gap-5 rounded-lg border bg-card p-5 lg:flex-row lg:items-center">
					<div className="flex items-start gap-4">
						<div className="relative shrink-0">
							{profile.student.photoUrl ? (
								<img
									src={profile.student.photoUrl}
									alt={profile.student.name}
									className="size-20 rounded border object-cover"
								/>
							) : (
								<div className="flex size-20 items-center justify-center rounded border bg-primary-soft font-bold font-mono text-2xl text-primary">
									{profile.student.initials}
								</div>
							)}
							<span
								aria-hidden="true"
								className={cn(
									"absolute -right-1 -bottom-1 size-4 rounded-full border-2 border-card",
									profile.student.passkeyRegistered
										? "bg-success"
										: "bg-warning",
								)}
							/>
						</div>

						<div className="flex min-w-0 flex-col gap-1">
							<div className="flex flex-wrap items-center gap-2">
								<h1 className="font-semibold text-2xl text-foreground tracking-tight">
									{profile.student.name}
								</h1>
								<StatusBadge
									tone={
										profile.student.passkeyRegistered ? "success" : "warning"
									}
									label={profile.student.passkeyLabel}
								/>
								<span className="rounded border bg-muted px-1.5 py-0.5 font-mono text-[10px] text-outline">
									ID: {profile.student.studentId}
								</span>
							</div>
							<p className="text-muted-foreground text-xs">
								{profile.student.programLabel}
							</p>
							<div className="mt-1 flex flex-wrap items-center gap-4 text-muted-foreground text-xs">
								<span className="inline-flex items-center gap-1">
									<MapPin
										aria-hidden="true"
										className="size-3.5 text-outline"
									/>
									{profile.student.roomLabel}
								</span>
								<span className="inline-flex items-center gap-1">
									<User aria-hidden="true" className="size-3.5 text-outline" />
									Advisor: {profile.student.advisor}
								</span>
								<span className="inline-flex items-center gap-1 text-primary">
									<Fingerprint aria-hidden="true" className="size-3.5" />
									{profile.student.passkeyRegistered
										? "WebAuthn Synced"
										: "Enrollment Pending"}
								</span>
							</div>
						</div>
					</div>

					<div className="flex flex-wrap items-center gap-2.5 border-t pt-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-5">
						<div className="min-w-24 rounded border bg-muted px-3 py-2 text-center">
							<span className="block font-mono font-semibold text-lg text-primary">
								{profile.student.attendanceRate.toFixed(1)}%
							</span>
							<span className="block font-mono text-[10px] text-outline uppercase">
								Attendance
							</span>
						</div>
						<div className="min-w-24 rounded border bg-muted px-3 py-2 text-center">
							<span className="block font-mono font-semibold text-lg text-warning">
								{profile.student.excusedCount}
							</span>
							<span className="block font-mono text-[10px] text-outline uppercase">
								Excused
							</span>
						</div>
						<div className="min-w-24 rounded border bg-muted px-3 py-2 text-center">
							<span className="block font-mono font-semibold text-foreground text-lg">
								{profile.student.creditsCompleted}
							</span>
							<span className="block font-mono text-[10px] text-outline uppercase">
								Credits
							</span>
						</div>
					</div>
				</section>

				{/* 4 Stat Tiles with progress bars */}
				<section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
					{profile.stats.map((tile) => (
						<StatTile key={tile.id} tile={tile} mode="progress" />
					))}
				</section>

				{/* 2-Column Split */}
				<div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
					{/* Left 8 cols */}
					<div className="flex flex-col gap-5 lg:col-span-8">
						<section className="overflow-hidden rounded-lg border bg-card">
							<div className="flex flex-wrap items-center justify-between gap-2 border-b bg-muted/60 px-4 py-2.5">
								<div className="flex items-center gap-2">
									<BookOpen
										aria-hidden="true"
										className="size-4 text-primary"
									/>
									<h2
										id="student-courses-heading"
										className="font-semibold text-sm text-foreground"
									>
										Course Breakdown
									</h2>
									<span className="rounded border bg-card px-1.5 py-0.5 font-mono text-[10px]">
										{profile.courses.length}
									</span>
								</div>
								<Button
									type="button"
									variant="ghost"
									size="xs"
									onClick={handleExportTranscript}
									className="text-primary"
								>
									<Download data-icon="inline-start" />
									Export Transcript
								</Button>
							</div>

							<Table
								containerProps={{
									role: "region",
									"aria-labelledby": "student-courses-heading",
								}}
							>
								<TableCaption className="visually-hidden">
									Student course attendance breakdown
								</TableCaption>
								<TableHeader className="bg-muted">
									<TableRow className="hover:bg-transparent">
										<TableHead
											scope="col"
											className="h-9 px-4 text-[11px] uppercase"
										>
											Course &amp; Instructor
										</TableHead>
										<TableHead
											scope="col"
											className="h-9 px-4 text-[11px] uppercase"
										>
											Code
										</TableHead>
										<TableHead
											scope="col"
											className="h-9 px-4 text-right text-[11px] uppercase"
										>
											Sessions
										</TableHead>
										<TableHead
											scope="col"
											className="h-9 px-4 text-right text-[11px] uppercase"
										>
											Attended
										</TableHead>
										<TableHead
											scope="col"
											className="h-9 px-4 text-right text-[11px] uppercase"
										>
											Rate
										</TableHead>
										<TableHead
											scope="col"
											className="h-9 px-4 text-right text-[11px] uppercase"
										>
											Status
										</TableHead>
									</TableRow>
								</TableHeader>
								<TableBody>
									{profile.courses.map((course) => (
										<TableRow key={course.sessionId}>
											<TableCell className="px-4 py-2.5">
												<Link
													to="/attendance/$sessionId"
													params={{ sessionId: course.sessionId }}
													className="flex flex-col hover:text-primary"
												>
													<span className="font-medium text-foreground text-xs">
														{course.courseName}
													</span>
													<span className="text-[11px] text-outline">
														{course.instructor}
													</span>
												</Link>
											</TableCell>
											<TableCell className="px-4 font-mono text-xs text-muted-foreground">
												{course.courseCode}
											</TableCell>
											<TableCell className="px-4 text-right font-mono text-xs">
												{course.sessionsTotal}
											</TableCell>
											<TableCell className="px-4 text-right font-mono text-xs">
												{course.attended}
											</TableCell>
											<TableCell
												className={cn(
													"px-4 text-right font-mono font-semibold text-xs",
													course.status === "warning"
														? "text-warning"
														: course.status === "critical"
															? "text-danger"
															: "text-success",
												)}
											>
												{course.rate.toFixed(1)}%
											</TableCell>
											<TableCell className="px-4 text-right">
												<div className="flex justify-end">
													<StatusBadge
														tone={
															course.status === "warning"
																? "warning"
																: course.status === "critical"
																	? "danger"
																	: "success"
														}
														showDot={false}
														label={course.statusLabel}
													/>
												</div>
											</TableCell>
										</TableRow>
									))}
								</TableBody>
							</Table>
						</section>

						{/* Recent Attendance Log */}
						<section className="overflow-hidden rounded-lg border bg-card">
							<div className="flex items-center justify-between gap-2 border-b bg-muted/60 px-4 py-2.5">
								<div className="flex items-center gap-2">
									<Activity
										aria-hidden="true"
										className="size-4 text-primary"
									/>
									<h2 className="font-semibold text-sm text-foreground">
										Recent Attendance Log
									</h2>
									<span className="rounded border bg-card px-1.5 py-0.5 font-mono text-[10px]">
										{profile.recentLogs.length}
									</span>
								</div>
								<Button
									asChild
									variant="ghost"
									size="xs"
									className="text-primary"
								>
									<Link to="/attendance">
										View All Logs
										<ChevronRight data-icon="inline-end" />
									</Link>
								</Button>
							</div>

							<div className="divide-y">
								{profile.recentLogs.map((entry) => (
									<Link
										key={entry.id}
										to="/attendance/$sessionId"
										params={{ sessionId: entry.sessionId }}
										className="flex flex-col justify-between gap-2 p-4 transition-colors hover:bg-muted/50 sm:flex-row sm:items-center"
									>
										<div className="flex min-w-0 items-start gap-3">
											{entry.status === "present" ? (
												<CheckCircle2
													aria-hidden="true"
													className="mt-0.5 size-4 shrink-0 text-success"
												/>
											) : (
												<Clock
													aria-hidden="true"
													className="mt-0.5 size-4 shrink-0 text-warning"
												/>
											)}
											<div className="min-w-0">
												<p className="truncate font-medium text-foreground text-xs">
													{entry.title}
												</p>
												<p className="truncate font-mono text-[11px] text-outline">
													{entry.location} · {entry.timeLabel}
												</p>
											</div>
										</div>
										<div className="flex shrink-0 items-center gap-3 self-end sm:self-center">
											<span className="font-mono text-[10px] text-outline">
												{entry.dateLabel}
											</span>
											<StatusBadge
												tone={
													entry.status === "present"
														? "success"
														: entry.status === "excused"
															? "tertiary"
															: entry.status === "absent"
																? "danger"
																: "warning"
												}
												showDot={false}
												label={entry.statusLabel}
											/>
										</div>
									</Link>
								))}
							</div>
						</section>
					</div>

					{/* Right 4 cols */}
					<div className="flex flex-col gap-5 lg:col-span-4">
						<section className="overflow-hidden rounded-lg border bg-card">
							<div className="flex items-center gap-2 border-b bg-muted/60 px-4 py-2.5">
								<BadgeCheck
									aria-hidden="true"
									className="size-4 text-primary"
								/>
								<h2 className="font-semibold text-sm text-foreground">
									Administrative Profile
								</h2>
							</div>
							<dl className="flex flex-col gap-3 p-4">
								{profile.adminProfile.map((field) => (
									<div key={field.label} className="flex flex-col gap-0.5">
										<dt className="font-mono text-[10px] text-outline uppercase tracking-wider">
											{field.label}
										</dt>
										<dd
											className={cn(
												"text-xs",
												field.mono && "font-mono",
												field.tone === "success"
													? "font-medium text-success"
													: field.tone === "warning"
														? "font-medium text-warning"
														: field.tone === "primary"
															? "font-medium text-primary"
															: "text-foreground",
											)}
										>
											{field.value}
										</dd>
									</div>
								))}
							</dl>
						</section>

						<section className="overflow-hidden rounded-lg border bg-card">
							<div className="flex items-center justify-between gap-2 border-b bg-muted/60 px-4 py-2.5">
								<div className="flex items-center gap-2">
									<History aria-hidden="true" className="size-4 text-primary" />
									<h2 className="font-semibold text-sm text-foreground">
										Activity Timeline
									</h2>
								</div>
								<span className="font-mono text-[10px] text-outline">Feed</span>
							</div>

							<div className="p-4">
								<ol className="relative flex flex-col gap-4 border-border border-l pl-4">
									{profile.timeline.map((event) => (
										<li
											key={event.id}
											className="relative flex flex-col gap-0.5"
										>
											<span
												aria-hidden="true"
												className={cn(
													"absolute top-1.5 -left-[21px] size-2 rounded-full ring-4 ring-card",
													event.tone === "success"
														? "bg-success"
														: event.tone === "warning"
															? "bg-warning"
															: event.tone === "tertiary"
																? "bg-tertiary"
																: "bg-primary",
												)}
											/>
											<div className="flex items-center justify-between gap-2">
												<span className="font-semibold text-foreground text-xs">
													{event.actor}
												</span>
												<span className="font-mono text-[10px] text-outline">
													{event.timeAgo}
												</span>
											</div>
											<p className="text-muted-foreground text-xs">
												{event.summary}
											</p>
											<p className="font-mono text-[10px] text-outline">
												{event.detail}
											</p>
										</li>
									))}
								</ol>
							</div>
						</section>

						{/* Passkey Authenticator Card */}
						<section className="flex items-center justify-between gap-3 rounded-lg border bg-muted p-4">
							<div className="flex min-w-0 items-center gap-3">
								<KeyRound
									aria-hidden="true"
									className={cn(
										"size-5 shrink-0",
										profile.authenticator.status === "active"
											? "text-success"
											: "text-warning",
									)}
								/>
								<div className="min-w-0">
									<p className="truncate font-medium text-foreground text-xs">
										{profile.authenticator.label}
									</p>
									<p className="truncate font-mono text-[10px] text-outline">
										{profile.authenticator.detail}
									</p>
								</div>
							</div>
							<Button
								type="button"
								variant="outline"
								size="xs"
								disabled={pinging}
								onClick={handlePing}
							>
								{pinging ? "Checking…" : "Ping"}
							</Button>
						</section>
					</div>
				</div>
			</div>
		</div>
	);
}
