import type { WeeklyTrendPoint } from "@appsensi/shared/dashboard-schemas";
import { useState } from "react";

export function WeeklyTrendChart({
	points,
	subtitle,
}: {
	points: WeeklyTrendPoint[];
	subtitle: string;
}) {
	const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
	const width = 700;
	const height = 200;
	const minRate = 78;
	const maxRate = 96;

	const toX = (idx: number) =>
		points.length <= 1
			? width / 2
			: 16 + (idx / (points.length - 1)) * (width - 32);
	const toY = (val: number) =>
		height - 16 - ((val - minRate) / (maxRate - minRate)) * (height - 32);

	const currentCoords = points.map((p, i) => `${toX(i)},${toY(p.currentRate)}`);
	const priorCoords = points.map((p, i) => `${toX(i)},${toY(p.priorRate)}`);
	const areaCoords = [
		...currentCoords,
		`${toX(points.length - 1)},${height - 12}`,
		`${toX(0)},${height - 12}`,
	].join(" ");
	const lastIdx = points.length - 1;
	const lastPoint = points[lastIdx];
	const targetY = toY(90);
	const activePoint = hoveredIdx !== null ? points[hoveredIdx] : lastPoint;

	return (
		<section
			aria-labelledby="weekly-trend-heading"
			className="flex flex-col justify-between gap-4 rounded-lg border bg-card p-4"
		>
			<div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
				<div className="flex flex-col gap-0.5">
					<h2
						id="weekly-trend-heading"
						className="font-semibold text-base text-foreground"
					>
						Weekly Attendance Rates
					</h2>
					<p className="text-outline text-xs">{subtitle}</p>
				</div>

				<div className="flex flex-wrap items-center gap-3 font-mono text-[10px]">
					<span className="flex items-center gap-1.5 text-muted-foreground">
						<span
							aria-hidden="true"
							className="h-0.5 w-3 rounded bg-primary-container"
						/>
						2026/2027-Odd
					</span>
					<span className="flex items-center gap-1.5 font-medium text-success">
						<span
							aria-hidden="true"
							className="h-0 w-3 border-success border-t border-dashed"
						/>
						Target (90%)
					</span>
					<span className="flex items-center gap-1.5 text-outline">
						<span
							aria-hidden="true"
							className="h-0.5 w-3 rounded bg-outline-variant"
						/>
						Prior Term
					</span>
				</div>
			</div>

			<div className="relative h-56 w-full">
				<svg
					viewBox={`0 0 ${width} ${height}`}
					preserveAspectRatio="none"
					className="size-full overflow-visible"
					role="img"
					aria-label="Weekly attendance rates trend from week 1 to week 12"
				>
					<defs>
						<linearGradient id="appsensiWeeklyGrad" x1="0" x2="0" y1="0" y2="1">
							<stop
								offset="0%"
								stopColor="var(--primary-container)"
								stopOpacity="0.18"
							/>
							<stop
								offset="100%"
								stopColor="var(--primary-container)"
								stopOpacity="0"
							/>
						</linearGradient>
					</defs>

					{[95, 90, 85, 80].map((val) => (
						<g key={val}>
							<line
								x1="0"
								x2={width}
								y1={toY(val)}
								y2={toY(val)}
								stroke={val === 90 ? "var(--success)" : "var(--border)"}
								strokeDasharray={val === 90 ? "4 4" : undefined}
								strokeOpacity={val === 90 ? 0.65 : 0.7}
								strokeWidth={val === 90 ? 1.25 : 1}
							/>
							<text
								x={width - 4}
								y={toY(val) - 5}
								textAnchor="end"
								fill={val === 90 ? "var(--success)" : "var(--outline)"}
								fontFamily="JetBrains Mono, monospace"
								fontSize="9"
								fontWeight={val === 90 ? 600 : 400}
							>
								{val === 90 ? "90% TARGET" : `${val}%`}
							</text>
						</g>
					))}

					<polyline
						fill="none"
						stroke="var(--outline-variant)"
						strokeWidth="1.75"
						points={priorCoords.join(" ")}
					/>
					<polygon fill="url(#appsensiWeeklyGrad)" points={areaCoords} />
					<polyline
						fill="none"
						stroke="var(--primary-container)"
						strokeWidth="2.25"
						strokeLinecap="round"
						strokeLinejoin="round"
						points={currentCoords.join(" ")}
					/>

					{activePoint && (
						<g>
							<circle
								cx={toX(hoveredIdx ?? lastIdx)}
								cy={toY(activePoint.currentRate)}
								r="4.5"
								fill="var(--primary-container)"
							/>
							<circle
								cx={toX(hoveredIdx ?? lastIdx)}
								cy={toY(activePoint.currentRate)}
								r="9"
								fill="var(--primary-container)"
								fillOpacity="0.16"
							/>
						</g>
					)}

					<line x1="0" x2="0" y1={targetY} y2={targetY} stroke="transparent" />
				</svg>

				<div className="pointer-events-none absolute top-1 left-2 rounded border bg-card/95 px-2 py-1 font-mono text-[10px] text-foreground">
					{activePoint ? (
						<span>
							<strong>{activePoint.week}</strong> · {activePoint.currentRate}%
							cur · {activePoint.priorRate}% prior ·{" "}
							{activePoint.absences.toLocaleString("en-US")} abs.
						</span>
					) : null}
				</div>
			</div>

			<div className="grid grid-cols-12 gap-1 text-center">
				{points.map((pt, idx) => {
					const isSelected = (hoveredIdx ?? lastIdx) === idx;
					return (
						<button
							key={pt.week}
							type="button"
							onMouseEnter={() => setHoveredIdx(idx)}
							onMouseLeave={() => setHoveredIdx(null)}
							onFocus={() => setHoveredIdx(idx)}
							onBlur={() => setHoveredIdx(null)}
							className={
								isSelected
									? "rounded bg-primary-fixed/60 py-0.5 font-bold font-mono text-[10px] text-primary outline-none focus-visible:ring-2 focus-visible:ring-ring"
									: "rounded py-0.5 font-mono text-[10px] text-outline outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
							}
						>
							{pt.week}
						</button>
					);
				})}
			</div>
		</section>
	);
}
