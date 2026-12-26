import { Button } from "@appsensi/ui/components/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@appsensi/ui/components/dialog";
import { Input } from "@appsensi/ui/components/input";
import { Label } from "@appsensi/ui/components/label";
import { AlertCircle, Fingerprint, KeyRound, Mail } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { z } from "zod";
import type { RegistrationAccountRow } from "#/hooks/use-passkey-registration";

export type RegisterPhase = "form" | "creating";

const emailSchema = z.email("Please enter a valid email address.");

export function RegisterDialog({
	open,
	phase,
	account,
	entityLabel = "student",
	onClose,
	onSubmit,
}: {
	open: boolean;
	phase: RegisterPhase;
	account: RegistrationAccountRow | null;
	entityLabel?: string;
	onClose: () => void;
	onSubmit: (email: string) => void;
}) {
	const emailInputId = useId();
	const emailHintId = `${emailInputId}-hint`;
	const emailErrorId = `${emailInputId}-error`;
	const emailInputRef = useRef<HTMLInputElement>(null);
	const [email, setEmail] = useState("");
	const [hasEdited, setHasEdited] = useState(false);
	const [validationError, setValidationError] = useState<string | null>(null);
	const [liveAnnouncement, setLiveAnnouncement] = useState("");

	const creating = phase === "creating";

	// Reset email form whenever the modal opens.
	useEffect(() => {
		if (open) {
			setEmail(account?.email ?? "");
			setHasEdited(false);
			setValidationError(null);
			setLiveAnnouncement("");
		}
	}, [open, account?.email]);

	const validateEmailValue = (rawValue: string): string | null => {
		const parsed = emailSchema.safeParse(rawValue.trim());
		if (parsed.success) return null;
		return (
			parsed.error.issues[0]?.message ?? "Please enter a valid email address."
		);
	};

	const handleBlur = () => {
		if (!hasEdited && !email.trim()) return;
		const errorMsg = validateEmailValue(email);
		setValidationError(errorMsg);
		setLiveAnnouncement(errorMsg ? `Email Address: ${errorMsg}` : "");
	};

	const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
		event.preventDefault();
		const parsed = emailSchema.safeParse(email.trim());
		if (!parsed.success) {
			const errorMsg =
				parsed.error.issues[0]?.message ??
				"Please enter a valid email address.";
			setValidationError(errorMsg);
			setLiveAnnouncement("");
			emailInputRef.current?.focus();
			return;
		}
		setValidationError(null);
		setLiveAnnouncement("");
		onSubmit(parsed.data);
	};

	return (
		<Dialog
			open={open}
			onOpenChange={(next) => {
				if (!next && !creating) onClose();
			}}
		>
			<DialogContent showCloseButton={!creating} className="gap-5 sm:max-w-120">
				{creating ? (
					<CreatingPasskeyStep
						accountName={account?.name ?? ""}
						username={account?.username ?? ""}
					/>
				) : (
					<form onSubmit={handleSubmit} className="grid gap-5" noValidate>
						<DialogHeader className="flex flex-row items-center gap-3 text-left">
							<div className="flex size-12 shrink-0 items-center justify-center rounded-md border bg-muted text-primary">
								<KeyRound className="size-6" />
							</div>
							<div className="grid gap-1">
								<DialogTitle className="font-bold font-display">
									Register Passkey
								</DialogTitle>
								<DialogDescription className="text-xs">
									Enter an email address to create a WebAuthn account for this{" "}
									{entityLabel}.
								</DialogDescription>
							</div>
						</DialogHeader>

						<div className="space-y-2 rounded-md border bg-muted/40 p-3.5 text-xs">
							<div className="flex items-center justify-between gap-3">
								<span className="text-muted-foreground">Name</span>
								<strong className="truncate font-medium text-foreground">
									{account?.name}
								</strong>
							</div>
							<div className="flex items-center justify-between gap-3 border-t pt-2">
								<span className="text-muted-foreground">Username</span>
								<span className="font-medium font-mono text-[11px] text-primary">
									{account?.username}
								</span>
							</div>
							{account?.jobRole && (
								<div className="flex items-center justify-between gap-3 border-t pt-2">
									<span className="text-muted-foreground">Job Role</span>
									<span className="font-mono text-[11px] text-foreground">
										{account.jobRole}
									</span>
								</div>
							)}
						</div>

						<div className="grid gap-2">
							<div className="grid gap-1">
								<Label htmlFor={emailInputId}>Email Address</Label>
								<p
									id={emailHintId}
									className="text-[11px] text-muted-foreground"
								>
									Sent with username{" "}
									<code className="rounded bg-secondary px-1 py-0.5 font-mono text-[10px] text-foreground">
										{account?.username}
									</code>{" "}
									in the request body.
								</p>
							</div>
							<div className="relative">
								<Mail className="-translate-y-1/2 pointer-events-none absolute top-1/2 left-3 size-4 text-outline" />
								<Input
									ref={emailInputRef}
									id={emailInputId}
									name="email"
									type="email"
									inputMode="email"
									autoComplete="email"
									autoCorrect="off"
									autoCapitalize="none"
									spellCheck={false}
									enterKeyHint="done"
									required
									autoFocus
									placeholder="student@university.ac.id"
									value={email}
									aria-invalid={validationError ? "true" : "false"}
									aria-describedby={
										validationError
											? `${emailHintId} ${emailErrorId}`
											: emailHintId
									}
									onChange={(event) => {
										setEmail(event.target.value);
										setHasEdited(true);
										if (validationError) {
											setValidationError(null);
											setLiveAnnouncement("");
										}
									}}
									onBlur={handleBlur}
									className="pl-9"
								/>
							</div>
							{validationError && (
								<p
									id={emailErrorId}
									className="flex items-center gap-1.5 font-medium text-destructive text-xs"
								>
									<AlertCircle
										aria-hidden="true"
										className="size-3.5 shrink-0"
									/>
									<span>{validationError}</span>
								</p>
							)}
							<div
								aria-live="polite"
								aria-atomic="true"
								className="visually-hidden"
							>
								{liveAnnouncement}
							</div>
						</div>

						<DialogFooter className="border-t pt-4">
							<Button type="button" variant="outline" onClick={onClose}>
								Cancel
							</Button>
							<Button
								type="submit"
								className="font-semibold active:scale-[0.98]"
							>
								<Fingerprint />
								Register
							</Button>
						</DialogFooter>
					</form>
				)}
			</DialogContent>
		</Dialog>
	);
}

function CreatingPasskeyStep({
	accountName,
	username,
}: {
	accountName: string;
	username: string;
}) {
	return (
		<div
			className="flex flex-col items-center gap-6 px-4 py-6 text-center"
			aria-live="polite"
		>
			<div className="relative flex size-24 items-center justify-center">
				<div className="absolute inset-0 animate-aura rounded-full bg-primary/10 motion-reduce:animate-none" />
				<progress
					aria-label="Creating passkey"
					className="loading-spinner size-20"
				/>
				<Fingerprint className="absolute size-8 text-primary" />
			</div>
			<div className="space-y-2">
				<DialogTitle className="font-bold font-display text-lg">
					Creating your passkey…
				</DialogTitle>
				<DialogDescription className="mx-auto max-w-[340px] text-xs">
					Follow your device or browser prompt to save a passkey for{" "}
					<strong>{accountName}</strong> (
					<span className="font-mono">{username}</span>).
				</DialogDescription>
			</div>
		</div>
	);
}
