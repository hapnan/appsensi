import { cn } from "@appsensi/ui/lib/utils";

export type TelemetryTone =
	| "success"
	| "warning"
	| "danger"
	| "active"
	| "neutral"
	| "tertiary";

const toneClasses: Record<TelemetryTone, string> = {
	success: "border-success/20 bg-success-soft text-success",
	warning: "border-warning/20 bg-warning-soft text-warning",
	danger: "border-danger/20 bg-danger-soft text-danger",
	active: "border-primary/20 bg-primary-soft text-primary",
	neutral: "border-border bg-muted text-muted-foreground",
	tertiary: "border-tertiary/20 bg-tertiary-fixed/50 text-tertiary",
};

const dotClasses: Record<TelemetryTone, string> = {
	success: "bg-success",
	warning: "bg-warning",
	danger: "bg-danger",
	active: "bg-primary",
	neutral: "bg-outline",
	tertiary: "bg-tertiary",
};

export function StatusBadge({
	tone,
	label,
	pulse = false,
	showDot = true,
	className,
}: {
	tone: TelemetryTone;
	label: string;
	pulse?: boolean;
	showDot?: boolean;
	className?: string;
}) {
	return (
		<span
			className={cn(
				"inline-flex h-5 shrink-0 items-center gap-1.5 rounded border px-1.5 font-medium font-mono text-[10px] leading-none whitespace-nowrap",
				toneClasses[tone],
				className,
			)}
		>
			{showDot && (
				<span
					aria-hidden="true"
					className={cn(
						"size-1.5 shrink-0 rounded-full",
						dotClasses[tone],
						pulse && "animate-pulse",
					)}
				/>
			)}
			<span>{label}</span>
		</span>
	);
}
