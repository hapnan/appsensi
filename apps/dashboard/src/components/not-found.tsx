import { Button } from "@appsensi/ui/components/button";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, Compass } from "lucide-react";

export function NotFound() {
	return (
		<div className="flex min-h-[70dvh] flex-col items-center justify-center p-6 text-center">
			<div className="mb-4 flex size-14 items-center justify-center rounded-lg border bg-card text-muted-foreground">
				<Compass aria-hidden="true" className="size-6" />
			</div>
			<h1 className="font-semibold text-foreground text-xl tracking-tight">
				View Not Found
			</h1>
			<p className="mt-1.5 mb-6 max-w-sm text-muted-foreground text-sm">
				The requested dashboard telemetry route does not exist or may have been
				moved.
			</p>
			<Button asChild variant="outline" size="sm">
				<Link to="/">
					<ArrowLeft data-icon="inline-start" />
					Back to Overview
				</Link>
			</Button>
		</div>
	);
}
