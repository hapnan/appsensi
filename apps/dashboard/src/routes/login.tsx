import { Button } from "@appsensi/ui/components/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardFooter,
	CardHeader,
	CardTitle,
} from "@appsensi/ui/components/card";
import { Input } from "@appsensi/ui/components/input";
import { Label } from "@appsensi/ui/components/label";
import { Separator } from "@appsensi/ui/components/separator";
import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import {
	AlertCircle,
	Briefcase,
	Building2,
	ExternalLink,
	Fingerprint,
	GraduationCap,
	ShieldCheck,
} from "lucide-react";
import { type FormEvent, useId, useRef, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import {
	formatRoleLabel,
	useDashboardAuth,
} from "#/components/auth/dashboard-auth";
import { env } from "#/env";
import { useTRPC } from "#/integrations/trpc/react";
import { setClientSessionToken } from "#/lib/auth-session";
import { describeLoginError, performPasskeyLogin } from "#/lib/webauthn";

const loginSearchSchema = z.object({
	redirect: z.string().optional().catch(undefined),
});

export const Route = createFileRoute("/login")({
	validateSearch: loginSearchSchema,
	head: () => ({
		meta: [{ title: "Passkey Sign In · Appsensi Ops" }],
	}),
	component: LoginPage,
});

const ROLE_CARDS = [
	{
		label: "Academic Division",
		requirement: 'jobRole: "academic_affairs"',
		scope: "Full campus view · filter by Faculty",
		icon: Building2,
	},
	{
		label: "Administrative Staff",
		requirement: 'jobRole: "student_affairs" + faculty',
		scope: "Faculty-scoped · filter by Course Code",
		icon: Briefcase,
	},
	{
		label: "Lecturer",
		requirement: "lecturer account + linked profile",
		scope: "Taught courses & students · filter by Code",
		icon: GraduationCap,
	},
] as const;

function sanitizeRedirect(
	raw: string | undefined,
): "/" | "/attendance" | "/schedule" | "/students" | null {
	if (!raw) return null;
	if (
		raw === "/" ||
		raw === "/attendance" ||
		raw === "/schedule" ||
		raw === "/students"
	) {
		return raw;
	}
	return null;
}

function LoginPage() {
	const { redirect } = Route.useSearch();
	const navigate = useNavigate();
	const queryClient = useQueryClient();
	const trpc = useTRPC();
	const { user, signOut } = useDashboardAuth();

	const headingId = useId();
	const hintId = useId();
	const errorId = useId();
	const usernameId = useId();
	const usernameRef = useRef<HTMLInputElement>(null);

	const [username, setUsername] = useState("");
	const [hasEdited, setHasEdited] = useState(false);
	const [validationError, setValidationError] = useState<string | null>(null);
	const [serverError, setServerError] = useState<string | null>(null);
	const [liveAnnouncement, setLiveAnnouncement] = useState("");
	const [isPending, setIsPending] = useState(false);

	const kioskUrl = env.VITE_WEB_APP_URL ?? "http://localhost:3000";

	const validateUsername = (raw: string): string | null => {
		if (!raw.trim()) return "Enter your employee or lecturer username.";
		return null;
	};

	const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
		event.preventDefault();
		const err = validateUsername(username);
		if (err) {
			setValidationError(err);
			setLiveAnnouncement("");
			usernameRef.current?.focus();
			return;
		}

		setValidationError(null);
		setServerError(null);
		setIsPending(true);
		try {
			const result = await performPasskeyLogin({ username });
			setClientSessionToken(result.sessionToken);
			queryClient.setQueryData(trpc.auth.me.queryKey(), result.user);
			await queryClient.invalidateQueries();
			toast.success(
				`Signed in as ${result.user.displayName || result.user.username}`,
				{
					description: formatRoleLabel(result.user),
				},
			);
			const target = sanitizeRedirect(redirect) ?? "/";
			void navigate({ to: target });
		} catch (error) {
			const message = describeLoginError(error);
			setServerError(message);
			setLiveAnnouncement(`Sign in error: ${message}`);
		} finally {
			setIsPending(false);
		}
	};

	return (
		<div className="flex flex-1 flex-col items-center justify-center p-4 lg:p-8">
			<div className="grid w-full max-w-4xl grid-cols-1 gap-5 lg:grid-cols-12">
				<Card className="lg:col-span-7">
					<CardHeader>
						<div className="flex items-center gap-3">
							<span className="flex size-10 shrink-0 items-center justify-center rounded bg-primary text-primary-foreground">
								<Fingerprint aria-hidden="true" className="size-5" />
							</span>
							<div className="flex flex-col gap-0.5">
								<CardTitle id={headingId} className="text-lg">
									Sign in with Passkey
								</CardTitle>
								<CardDescription id={hintId} className="text-xs">
									Employees and faculty authenticate via WebAuthn to access the
									unified dashboard.
								</CardDescription>
							</div>
						</div>
					</CardHeader>

					<CardContent className="flex flex-col gap-4">
						{user && (
							<div className="flex flex-wrap items-center justify-between gap-2 rounded border bg-primary-soft/60 p-3 text-xs">
								<div className="flex items-center gap-2">
									<ShieldCheck
										aria-hidden="true"
										className="size-4 shrink-0 text-primary"
									/>
									<span>
										Currently signed in as{" "}
										<strong>{user.displayName || user.username}</strong> (
										{formatRoleLabel(user)}).
									</span>
								</div>
								<Button
									type="button"
									variant="outline"
									size="xs"
									onClick={signOut}
								>
									Sign out
								</Button>
							</div>
						)}

						<form
							onSubmit={(e) => void handleSubmit(e)}
							noValidate
							className="flex flex-col gap-4"
						>
							<div className="flex flex-col gap-1.5">
								<Label htmlFor={usernameId}>Username</Label>
								<Input
									ref={usernameRef}
									id={usernameId}
									name="username"
									type="text"
									autoComplete="username webauthn"
									autoCorrect="off"
									autoCapitalize="none"
									spellCheck={false}
									enterKeyHint="done"
									autoFocus
									required
									value={username}
									disabled={isPending}
									placeholder="e.g. EMP-AC-001 or LEC-FCS-001"
									aria-invalid={validationError ? "true" : "false"}
									aria-describedby={
										validationError
											? `${headingId} ${hintId} ${errorId}`
											: `${headingId} ${hintId}`
									}
									onChange={(event) => {
										setUsername(event.target.value);
										setHasEdited(true);
										if (validationError) setValidationError(null);
										if (serverError) setServerError(null);
									}}
									onBlur={() => {
										if (!hasEdited && !username.trim()) return;
										const err = validateUsername(username);
										setValidationError(err);
										setLiveAnnouncement(err ? `Username: ${err}` : "");
									}}
								/>
								{validationError && (
									<p
										id={errorId}
										className="flex items-center gap-1.5 font-medium text-danger text-xs"
									>
										<AlertCircle aria-hidden="true" className="size-3.5" />
										<span>{validationError}</span>
									</p>
								)}
							</div>

							{serverError && (
								<div
									role="alert"
									className="flex items-start gap-2 rounded border border-danger/30 bg-danger-soft/60 p-3 text-danger text-xs"
								>
									<AlertCircle
										aria-hidden="true"
										className="mt-0.5 size-4 shrink-0"
									/>
									<span>{serverError}</span>
								</div>
							)}

							<output
								aria-live="polite"
								aria-atomic="true"
								className="visually-hidden"
							>
								{liveAnnouncement}
							</output>

							<Button
								type="submit"
								disabled={isPending}
								className="w-full sm:w-fit"
							>
								<Fingerprint data-icon="inline-start" />
								{isPending
									? "Waiting for Passkey Prompt…"
									: "Sign in with Passkey"}
							</Button>
						</form>
					</CardContent>

					<CardFooter className="flex flex-wrap items-center justify-between gap-2 border-t pt-4 text-xs">
						<span className="text-muted-foreground">
							Need to register an employee or lecturer passkey?
						</span>
						<a
							href={`${kioskUrl}/register?tab=employees`}
							target="_blank"
							rel="noreferrer"
							className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
						>
							Open Registration Directory
							<ExternalLink aria-hidden="true" className="size-3.5" />
						</a>
					</CardFooter>
				</Card>

				<Card className="lg:col-span-5">
					<CardHeader>
						<CardTitle className="text-sm">Unified Role Scoping</CardTitle>
						<CardDescription className="text-xs">
							Every role shares the same interface — data and filters adapt
							automatically after sign-in.
						</CardDescription>
					</CardHeader>
					<CardContent className="flex flex-col gap-2.5">
						{ROLE_CARDS.map((role) => {
							const Icon = role.icon;
							return (
								<div
									key={role.label}
									className="flex items-start gap-2.5 rounded border bg-muted/40 p-2.5"
								>
									<Icon
										aria-hidden="true"
										className="mt-0.5 size-4 shrink-0 text-primary"
									/>
									<div className="flex min-w-0 flex-col">
										<span className="font-medium text-foreground text-xs">
											{role.label}
										</span>
										<span className="truncate font-mono text-[10px] text-outline">
											{role.requirement}
										</span>
										<span className="text-[11px] text-muted-foreground">
											{role.scope}
										</span>
									</div>
								</div>
							);
						})}
						<Separator />
						<p className="text-[11px] text-muted-foreground">
							Login gating before accessing dashboard pages will be enforced
							once you confirm.
						</p>
					</CardContent>
				</Card>
			</div>
		</div>
	);
}
