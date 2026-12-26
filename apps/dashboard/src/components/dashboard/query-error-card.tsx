import { Button } from "@appsensi/ui/components/button";
import { Link } from "@tanstack/react-router";
import { AlertTriangle, Fingerprint } from "lucide-react";

type RedirectPath = "/" | "/attendance" | "/schedule" | "/students";

function getErrorCode(error: unknown): string | undefined {
	if (!error || typeof error !== "object") return undefined;
	const data = (error as { data?: unknown }).data;
	if (!data || typeof data !== "object") return undefined;
	const code = (data as { code?: unknown }).code;
	return typeof code === "string" ? code : undefined;
}

export function QueryErrorCard({
	title,
	error,
	onRetry,
	backLink,
	redirectPath,
}: {
	title: string;
	error: unknown;
	onRetry: () => void;
	backLink?: {
		to: "/attendance" | "/students";
		label: string;
	};
	redirectPath?: RedirectPath;
}) {
	const isUnauthorized = getErrorCode(error) === "UNAUTHORIZED";
	const message =
		error instanceof Error
			? error.message
			: isUnauthorized
				? "Sign in with a passkey to access this dashboard."
				: "Unable to load live data from appsensi-server.";

	if (isUnauthorized) {
		return (
			<div className="p-6">
				<output
					aria-live="polite"
					className="flex max-w-lg flex-col gap-3 rounded-lg border bg-card p-5"
				>
					<div className="flex items-center gap-2 text-primary">
						<Fingerprint aria-hidden="true" className="size-4 shrink-0" />
						<h1 className="font-semibold text-foreground text-sm">
							Sign in required
						</h1>
					</div>
					<p className="text-muted-foreground text-xs">{message}</p>
					<div className="flex flex-wrap items-center gap-2">
						<Button asChild size="xs">
							<Link
								to="/login"
								search={redirectPath ? { redirect: redirectPath } : undefined}
							>
								<Fingerprint data-icon="inline-start" />
								Sign in with Passkey
							</Link>
						</Button>
						<Button type="button" variant="outline" size="xs" onClick={onRetry}>
							Retry
						</Button>
					</div>
				</output>
			</div>
		);
	}

	return (
		<div className="p-6">
			<div
				role="alert"
				className="flex max-w-lg flex-col gap-3 rounded-lg border border-danger/30 bg-card p-5"
			>
				<div className="flex items-center gap-2 text-danger">
					<AlertTriangle aria-hidden="true" className="size-4 shrink-0" />
					<h1 className="font-semibold text-sm">{title}</h1>
				</div>
				<p className="text-muted-foreground text-xs">{message}</p>
				<div className="flex flex-wrap items-center gap-2">
					{backLink && (
						<Button asChild variant="outline" size="xs">
							<Link to={backLink.to}>{backLink.label}</Link>
						</Button>
					)}
					<Button type="button" size="xs" onClick={onRetry}>
						Retry
					</Button>
					<Button asChild variant="outline" size="xs">
						<Link
							to="/login"
							search={redirectPath ? { redirect: redirectPath } : undefined}
						>
							Sign in
						</Link>
					</Button>
				</div>
			</div>
		</div>
	);
}
