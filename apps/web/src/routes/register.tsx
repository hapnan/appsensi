import { sessionDateSchema } from "@appsensi/shared/date";
import { parseRoom, roomCodeSchema } from "@appsensi/shared/room";
import { Badge } from "@appsensi/ui/components/badge";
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
import {
	Tabs,
	TabsContent,
	TabsList,
	TabsTrigger,
} from "@appsensi/ui/components/tabs";
import {
	useQuery,
	useQueryClient,
	useSuspenseQuery,
} from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
	ArrowLeft,
	Briefcase,
	CheckCircle2,
	Clock,
	Fingerprint,
	GraduationCap,
	Search,
	Users,
	UserX,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import {
	RegisterDialog,
	type RegisterPhase,
} from "#/components/registration/register-dialog";
import {
	describeRegistrationError,
	type RegistrationAccountRow,
	type RegistrationEmployee,
	type RegistrationEntityKind,
	type RegistrationLecturer,
	type RegistrationStudent,
	usePasskeyRegistration,
} from "#/hooks/use-passkey-registration";
import { useTRPC } from "#/integrations/trpc/react";

const registerTabSchema = z.enum(["students", "employees", "lecturers"]);

const registerSearchSchema = z.object({
	q: z.string().optional().catch(undefined),
	room: roomCodeSchema.optional().catch(undefined),
	date: sessionDateSchema.optional().catch(undefined),
	from: z.enum(["home", "attendance"]).optional().catch(undefined),
	tab: registerTabSchema.optional().catch(undefined),
});

export const Route = createFileRoute("/register")({
	validateSearch: registerSearchSchema,
	loader: async ({ context }) => {
		await context.queryClient.ensureQueryData(
			context.trpc.registration.list.queryOptions(),
		);
	},
	head: () => ({
		meta: [{ title: "Passkey Registration · PassKey Attend" }],
	}),
	component: RegistrationPage,
});

type DialogState = {
	open: boolean;
	phase: RegisterPhase;
	entityType: RegistrationEntityKind;
	account: RegistrationAccountRow | null;
};

const createdAtFormatter = new Intl.DateTimeFormat("en-US", {
	year: "numeric",
	month: "short",
	day: "2-digit",
	hour: "2-digit",
	minute: "2-digit",
});

function formatCreatedAt(value: Date | string | null | undefined) {
	if (!value) return "—";
	const date = value instanceof Date ? value : new Date(value);
	if (Number.isNaN(date.getTime())) return "—";
	return createdAtFormatter.format(date);
}

function RegistrationPage() {
	const {
		q,
		room: returnRoom,
		date: returnDate,
		from,
		tab = "students",
	} = Route.useSearch();
	const navigate = Route.useNavigate();
	const trpc = useTRPC();
	const queryClient = useQueryClient();

	const studentsOptions = trpc.registration.list.queryOptions();
	const employeesOptions = trpc.registration.employees.queryOptions();
	const lecturersOptions = trpc.registration.lecturers.queryOptions();

	const { data: students } = useSuspenseQuery(studentsOptions);
	const employeesQuery = useQuery({
		...employeesOptions,
		retry: false,
	});
	const lecturersQuery = useQuery({
		...lecturersOptions,
		retry: false,
	});

	const registerPasskey = usePasskeyRegistration();

	const [search, setSearch] = useState(q ?? "");
	const [dialog, setDialog] = useState<DialogState>({
		open: false,
		phase: "form",
		entityType: "student",
		account: null,
	});
	const searchRef = useRef<HTMLInputElement>(null);

	useEffect(() => {
		if (q !== undefined) {
			setSearch(q);
		}
	}, [q]);

	// ⌘K / Ctrl+K focuses the search box.
	useEffect(() => {
		const onKeyDown = (event: KeyboardEvent) => {
			if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
				event.preventDefault();
				searchRef.current?.focus();
			}
		};
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, []);

	const employees = employeesQuery.data ?? [];
	const lecturers = lecturersQuery.data ?? [];

	const activeList = useMemo(() => {
		if (tab === "employees") return employees;
		if (tab === "lecturers") return lecturers;
		return students;
	}, [tab, students, employees, lecturers]);

	const registeredCount = useMemo(
		() => activeList.filter((item) => item.isRegistered).length,
		[activeList],
	);

	const filterRows = useCallback(
		<T extends RegistrationAccountRow>(rows: readonly T[]) => {
			const query = search.trim().toLowerCase();
			if (!query) return rows;
			return rows.filter(
				(row) =>
					row.name.toLowerCase().includes(query) ||
					row.username.toLowerCase().includes(query) ||
					(row.jobRole ?? "").toLowerCase().includes(query) ||
					(row.facultyCode ?? "").toLowerCase().includes(query) ||
					(row.department ?? "").toLowerCase().includes(query),
			);
		},
		[search],
	);

	const visibleStudents = useMemo(
		() => filterRows(students),
		[filterRows, students],
	);
	const visibleEmployees = useMemo(
		() => filterRows(employees),
		[filterRows, employees],
	);
	const visibleLecturers = useMemo(
		() => filterRows(lecturers),
		[filterRows, lecturers],
	);

	const closeDialog = useCallback(
		() => setDialog((current) => ({ ...current, open: false, phase: "form" })),
		[],
	);

	const handleTabChange = (nextTab: string) => {
		const parsed = registerTabSchema.safeParse(nextTab);
		if (!parsed.success) return;
		void navigate({
			to: "/register",
			search: {
				q: search.trim() ? search.trim() : undefined,
				room: returnRoom,
				date: returnDate,
				from,
				tab: parsed.data === "students" ? undefined : parsed.data,
			},
			replace: true,
		});
	};

	const handleRegisterSubmit = async (email: string) => {
		const target = dialog.account;
		if (!target) return;

		try {
			const result = await registerPasskey({
				entityType: dialog.entityType,
				entityId: target.id,
				username: target.username,
				email,
				onCreatingPasskey: () =>
					setDialog((current) => ({ ...current, phase: "creating" })),
			});

			if (dialog.entityType === "student") {
				queryClient.setQueryData<RegistrationStudent[]>(
					studentsOptions.queryKey,
					(current) =>
						current?.map((row) =>
							row.id === target.id
								? {
										...row,
										userId: result.userId,
										email: result.email,
										createdAt: result.createdAt,
										isRegistered: true,
									}
								: row,
						),
				);
				void queryClient.invalidateQueries({
					queryKey: studentsOptions.queryKey,
				});
				void queryClient.invalidateQueries(trpc.attendance.roster.pathFilter());
			} else if (dialog.entityType === "employee") {
				queryClient.setQueryData<RegistrationEmployee[]>(
					employeesOptions.queryKey,
					(current) =>
						current?.map((row) =>
							row.id === target.id
								? {
										...row,
										userId: result.userId,
										email: result.email,
										createdAt: result.createdAt,
										isRegistered: true,
									}
								: row,
						),
				);
				void queryClient.invalidateQueries({
					queryKey: employeesOptions.queryKey,
				});
			} else {
				queryClient.setQueryData<RegistrationLecturer[]>(
					lecturersOptions.queryKey,
					(current) =>
						current?.map((row) =>
							row.id === target.id
								? {
										...row,
										userId: result.userId,
										email: result.email,
										createdAt: result.createdAt,
										isRegistered: true,
									}
								: row,
						),
				);
				void queryClient.invalidateQueries({
					queryKey: lecturersOptions.queryKey,
				});
			}

			closeDialog();
			toast.success(`Registered ${target.name}`, {
				description: `Username ${target.username} (${result.email})`,
			});
		} catch (error) {
			setDialog((current) => ({ ...current, phase: "form" }));
			toast.error("Registration failed", {
				description: describeRegistrationError(error),
			});
			void queryClient.invalidateQueries({
				queryKey: studentsOptions.queryKey,
			});
			void queryClient.invalidateQueries({
				queryKey: employeesOptions.queryKey,
			});
			void queryClient.invalidateQueries({
				queryKey: lecturersOptions.queryKey,
			});
			void queryClient.invalidateQueries(trpc.attendance.roster.pathFilter());
		}
	};

	return (
		<div className="flex min-h-dvh flex-col [overflow-anchor:none]">
			<a
				href="#register-main"
				className="visually-hidden focus-visible:fixed focus-visible:top-3 focus-visible:left-3 focus-visible:z-50 focus-visible:rounded-md focus-visible:bg-primary focus-visible:px-3 focus-visible:py-2 focus-visible:font-semibold focus-visible:text-primary-foreground focus-visible:text-xs focus-visible:shadow-md"
			>
				Skip to main content
			</a>
			<header className="sticky-page-header sticky top-0 z-20">
				<div className="sticky-page-header-bar border-b bg-background/80 backdrop-blur-md">
					<div className="mx-auto flex w-full max-w-360 flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
						<div className="flex w-full max-w-3xl items-center gap-2">
							<Button
								asChild
								variant="ghost"
								size="icon"
								className="shrink-0 rounded-full"
							>
								{returnRoom && from !== "home" ? (
									<Link
										to="/attendance/$roomId"
										params={{ roomId: returnRoom }}
										search={{ date: returnDate }}
										aria-label={`Back to Room ${parseRoom(returnRoom).label}`}
									>
										<ArrowLeft />
									</Link>
								) : (
									<Link
										to="/"
										search={{ room: returnRoom, date: returnDate }}
										aria-label="Back to home"
									>
										<ArrowLeft />
									</Link>
								)}
							</Button>
							<search className="relative flex-1">
								<Search className="-translate-y-1/2 pointer-events-none absolute top-1/2 left-4 size-4 text-outline" />
								<Input
									ref={searchRef}
									type="search"
									name="q"
									autoComplete="off"
									autoCorrect="off"
									autoCapitalize="none"
									spellCheck={false}
									value={search}
									onChange={(event) => setSearch(event.target.value)}
									placeholder="Search by name, username, role, or faculty…"
									aria-label="Search accounts"
									className="h-10 rounded-full bg-card pr-16 pl-11 shadow-sm"
								/>
								<kbd className="-translate-y-1/2 pointer-events-none absolute top-1/2 right-3 hidden rounded border bg-secondary px-2 py-0.5 font-mono text-[10px] text-outline sm:inline-flex">
									⌘K
								</kbd>
							</search>
						</div>

						<div className="flex shrink-0 items-center gap-2 self-end sm:self-center">
							<div className="flex items-center gap-2 rounded-full border bg-card px-3 py-1.5 shadow-sm">
								<span className="size-2 rounded-full bg-primary" />
								<span className="font-medium font-mono text-[11px]">
									WebAuthn Registration
								</span>
							</div>
							<div className="rounded-full border bg-secondary px-3 py-1.5 font-medium font-mono text-[11px] text-muted-foreground">
								{registeredCount} / {activeList.length} Registered
							</div>
						</div>
					</div>
				</div>
			</header>

			<main
				id="register-main"
				className="mx-auto flex w-full max-w-360 flex-1 flex-col gap-6 px-4 py-6 sm:px-6"
			>
				<div className="flex flex-col gap-1">
					<h1
						id="register-heading"
						className="font-bold font-display text-2xl text-foreground tracking-tight"
					>
						Passkey Registration Directory
					</h1>
					<p className="text-muted-foreground text-sm">
						Register WebAuthn credentials for students, staff employees, and
						lecturers so they can check in or sign in to role dashboards.
					</p>
				</div>

				<Tabs value={tab} onValueChange={handleTabChange}>
					<TabsList>
						<TabsTrigger value="students">
							<Users />
							Students ({students.length})
						</TabsTrigger>
						<TabsTrigger value="employees">
							<Briefcase />
							Employees ({employees.length})
						</TabsTrigger>
						<TabsTrigger value="lecturers">
							<GraduationCap />
							Lecturers ({lecturers.length})
						</TabsTrigger>
					</TabsList>

					<TabsContent value="students">
						<RegistrationTable
							caption="Student WebAuthn passkey registration directory"
							emptyTitle="No students found"
							emptyBody="The student table has no records yet. Run bun run db:seed to populate student records."
							search={search}
							rows={visibleStudents}
							totalCount={students.length}
							onRegister={(account) =>
								setDialog({
									open: true,
									phase: "form",
									entityType: "student",
									account,
								})
							}
						/>
					</TabsContent>

					<TabsContent value="employees">
						{employeesQuery.isError ? (
							<EmptyTableState
								icon={<Briefcase className="size-8" />}
								title="Unable to load employees"
								body={
									employeesQuery.error instanceof Error
										? employeesQuery.error.message
										: "Ensure appsensi-server exposes GET /registration/employees."
								}
							/>
						) : employeesQuery.isPending ? (
							<div className="rounded-xl border bg-card p-8 text-center text-muted-foreground text-sm">
								Loading employees…
							</div>
						) : (
							<RegistrationTable
								caption="Employee WebAuthn passkey registration directory"
								emptyTitle="No employees found"
								emptyBody="Add employee records via Academic Affairs or seed the database."
								search={search}
								rows={visibleEmployees}
								totalCount={employees.length}
								showRole
								showFaculty
								onRegister={(account) =>
									setDialog({
										open: true,
										phase: "form",
										entityType: "employee",
										account,
									})
								}
							/>
						)}
					</TabsContent>

					<TabsContent value="lecturers">
						{lecturersQuery.isError ? (
							<EmptyTableState
								icon={<GraduationCap className="size-8" />}
								title="Unable to load lecturers"
								body={
									lecturersQuery.error instanceof Error
										? lecturersQuery.error.message
										: "Ensure appsensi-server exposes GET /registration/lecturers."
								}
							/>
						) : lecturersQuery.isPending ? (
							<div className="rounded-xl border bg-card p-8 text-center text-muted-foreground text-sm">
								Loading lecturers…
							</div>
						) : (
							<RegistrationTable
								caption="Lecturer WebAuthn passkey registration directory"
								emptyTitle="No lecturers found"
								emptyBody="Add lecturer records via Academic Affairs or seed the database."
								search={search}
								rows={visibleLecturers}
								totalCount={lecturers.length}
								showFaculty
								onRegister={(account) =>
									setDialog({
										open: true,
										phase: "form",
										entityType: "lecturer",
										account,
									})
								}
							/>
						)}
					</TabsContent>
				</Tabs>
			</main>

			<RegisterDialog
				key={`${dialog.entityType}-${dialog.account?.id ?? "register-dialog"}`}
				open={dialog.open}
				phase={dialog.phase}
				account={dialog.account}
				entityLabel={dialog.entityType}
				onClose={closeDialog}
				onSubmit={handleRegisterSubmit}
			/>
		</div>
	);
}

function RegistrationTable({
	caption,
	emptyTitle,
	emptyBody,
	search,
	rows,
	totalCount,
	showRole = false,
	showFaculty = false,
	onRegister,
}: {
	caption: string;
	emptyTitle: string;
	emptyBody: string;
	search: string;
	rows: readonly RegistrationAccountRow[];
	totalCount: number;
	showRole?: boolean;
	showFaculty?: boolean;
	onRegister: (account: RegistrationAccountRow) => void;
}) {
	if (totalCount === 0) {
		return (
			<EmptyTableState
				icon={<Users className="size-8" />}
				title={emptyTitle}
				body={emptyBody}
			/>
		);
	}
	if (rows.length === 0) {
		return (
			<EmptyTableState
				icon={<UserX className="size-8" />}
				title="No matching accounts"
				body={`No record matches “${search.trim()}”.`}
			/>
		);
	}

	return (
		<div className="overflow-hidden rounded-xl border bg-card shadow-xs">
			<Table
				containerProps={{
					"aria-labelledby": "register-heading",
				}}
			>
				<TableCaption className="visually-hidden">{caption}</TableCaption>
				<TableHeader className="bg-muted/60">
					<TableRow className="hover:bg-transparent">
						<TableHead
							scope="col"
							className="w-16 px-4 text-center font-mono text-xs"
						>
							No.
						</TableHead>
						<TableHead scope="col" className="px-4 font-semibold">
							Name
						</TableHead>
						<TableHead scope="col" className="px-4 font-semibold">
							Username
						</TableHead>
						{showRole && (
							<TableHead scope="col" className="px-4 font-semibold">
								Role
							</TableHead>
						)}
						{showFaculty && (
							<TableHead scope="col" className="px-4 font-semibold">
								Faculty
							</TableHead>
						)}
						<TableHead scope="col" className="px-4 font-semibold">
							Created At
						</TableHead>
						<TableHead
							scope="col"
							className="w-28 px-4 text-center font-semibold"
						>
							Status
						</TableHead>
						<TableHead
							scope="col"
							className="w-36 px-4 text-right font-semibold"
						>
							Action
						</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					{rows.map((row, index) => (
						<TableRow
							key={row.id}
							className={index >= 12 ? "defer-row-render" : undefined}
						>
							<TableCell className="px-4 text-center font-mono text-muted-foreground text-xs">
								{index + 1}
							</TableCell>
							<th
								scope="row"
								data-slot="table-cell"
								className="px-4 py-3 text-left align-middle font-medium whitespace-nowrap text-foreground"
							>
								{row.name}
							</th>
							<TableCell className="px-4 py-3 font-mono text-xs">
								{row.username}
							</TableCell>
							{showRole && (
								<TableCell className="px-4 py-3">
									<Badge variant="outline" className="font-mono text-[10px]">
										{row.jobRole ?? "—"}
									</Badge>
								</TableCell>
							)}
							{showFaculty && (
								<TableCell className="px-4 py-3 text-muted-foreground text-xs">
									{row.facultyCode
										? `${row.facultyCode}${row.facultyName ? ` · ${row.facultyName}` : ""}`
										: "Campus-wide"}
								</TableCell>
							)}
							<TableCell className="px-4 py-3 font-mono text-muted-foreground text-xs">
								{formatCreatedAt(row.createdAt)}
							</TableCell>
							<TableCell className="px-4 py-3 text-center">
								<div className="flex items-center justify-center">
									{row.isRegistered ? (
										<Badge
											variant="secondary"
											className="gap-1 bg-success/12 font-mono text-[10px] text-emerald-700"
										>
											<CheckCircle2 aria-hidden="true" className="size-3" />
											Registered
										</Badge>
									) : (
										<Badge
											variant="outline"
											className="gap-1 font-mono text-[10px] text-muted-foreground"
										>
											<Clock aria-hidden="true" className="size-3" />
											Pending
										</Badge>
									)}
								</div>
							</TableCell>
							<TableCell className="px-4 py-3 text-right">
								<Button
									type="button"
									size="sm"
									disabled={row.isRegistered}
									aria-label={`Register ${row.name}`}
									onClick={() => onRegister(row)}
									className="font-semibold"
								>
									<Fingerprint data-icon="inline-start" />
									Register
								</Button>
							</TableCell>
						</TableRow>
					))}
				</TableBody>
			</Table>
		</div>
	);
}

function EmptyTableState({
	icon,
	title,
	body,
}: {
	icon: React.ReactNode;
	title: string;
	body: string;
}) {
	return (
		<div className="fade-in-0 zoom-in-95 flex animate-in flex-col items-center justify-center gap-4 rounded-xl border bg-card py-20 text-center duration-300">
			<div className="flex size-16 items-center justify-center rounded-full bg-secondary text-muted-foreground">
				{icon}
			</div>
			<div className="flex flex-col gap-1 px-4">
				<h2 className="font-display font-semibold text-xl">{title}</h2>
				<p className="max-w-md text-muted-foreground text-sm">{body}</p>
			</div>
		</div>
	);
}
