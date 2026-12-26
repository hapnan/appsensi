import type { StatTileData } from "@appsensi/shared/dashboard-schemas";
import { cn } from "@appsensi/ui/lib/utils";
import { Minus, TrendingDown, TrendingUp } from "lucide-react";

const deltaToneClass: Record<StatTileData["deltaTone"], string> = {
	positive: "border-success/20 bg-success-soft text-success",
	negative: "border-danger/20 bg-danger-soft text-danger",
	warning: "border-warning/20 bg-warning-soft text-warning",
	neutral: "border-border bg-muted text-muted-foreground",
};

const strokeToneClass: Record<StatTileData["deltaTone"], string> = {
	positive: "text-primary-container",
	negative: "text-danger",
	warning: "text-warning",
	neutral: "text-secondary-ink",
};

const progressToneClass: Record<StatTileData["deltaTone"], string> = {
	positive: "bg-primary-container",
	negative: "bg-danger",
	warning: "bg-warning",
	neutral: "bg-success",
};

function buildSparklinePath(values: number[]): string {
	if (values.length === 0) return "";
	if (values.length === 1) return "M0,12 L100,12";
	const min = Math.min(...values);
	const max = Math.max(...values);
	const range = max - min || 1;

	return values
		.map((val, idx) => {
			const x = (idx / (values.length - 1)) * 100;
			const normalized = (val - min) / range;
			const y = 20 - normalized * 16;
			return `${idx === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
		})
		.join(" ");
}

export function StatTile({
	tile,
	mode = "sparkline",
}: {
	tile: StatTileData;
	mode?: "sparkline" | "progress";
}) {
	const TrendIcon =
		tile.deltaDirection === "up"
			? TrendingUp
			: tile.deltaDirection === "down"
				? TrendingDown
				: Minus;

	return (
		<article className="flex flex-col justify-between gap-2 rounded-lg border bg-card p-4 transition-colors hover:bg-muted/40">
			<div className="flex items-center justify-between gap-2">
				<h2 className="font-medium text-muted-foreground text-xs tracking-wide">
					{tile.label}
				</h2>
				<span
					className={cn(
						"inline-flex h-5 shrink-0 items-center gap-0.5 rounded border px-1.5 font-medium font-mono text-[10px]",
						deltaToneClass[tile.deltaTone],
					)}
				>
					<TrendIcon aria-hidden="true" className="size-3" />
					{tile.delta}
				</span>
			</div>

			<div className="flex items-baseline gap-1.5">
				<span className="font-bold font-mono text-[28px] text-foreground leading-tight tracking-tight">
					{tile.value}
				</span>
				<span className="font-mono text-[10px] text-outline uppercase tracking-wider">
					{tile.unit}
				</span>
			</div>

			<div className="flex flex-col gap-1.5">
				{mode === "progress" && tile.progressPercent !== undefined ? (
					<div
						className="h-1.5 w-full overflow-hidden rounded-full bg-secondary"
						role="progressbar"
						aria-label={tile.label}
						aria-valuenow={Math.round(tile.progressPercent)}
						aria-valuemin={0}
						aria-valuemax={100}
					>
						<div
							className={cn(
								"h-full rounded-full transition-all",
								progressToneClass[tile.deltaTone],
							)}
							style={{
								width: `${Math.min(100, Math.max(0, tile.progressPercent))}%`,
							}}
						/>
					</div>
				) : (
					<div
						className={cn("h-6 w-full", strokeToneClass[tile.deltaTone])}
						aria-hidden="true"
					>
						<svg
							viewBox="0 0 100 24"
							preserveAspectRatio="none"
							aria-hidden="true"
							className="size-full overflow-visible"
						>
							<path
								d={buildSparklinePath(tile.sparkline)}
								fill="none"
								stroke="currentColor"
								strokeWidth="1.75"
								strokeLinecap="round"
								strokeLinejoin="round"
							/>
						</svg>
					</div>
				)}

				<div className="flex items-center justify-between gap-2 text-xs">
					<span className="truncate text-outline">{tile.footerLabel}</span>
					<span className="shrink-0 font-medium font-mono text-[11px] text-foreground">
						{tile.footerValue}
					</span>
				</div>
			</div>
		</article>
	);
}
