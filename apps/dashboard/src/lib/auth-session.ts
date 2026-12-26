import { SESSION_COOKIE_NAME } from "@appsensi/shared/server-client";

const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24;
const listeners = new Set<() => void>();

function notifyListeners() {
	for (const listener of listeners) {
		listener();
	}
}

export function getClientSessionToken(): string | null {
	if (typeof document === "undefined") return null;
	const parts = document.cookie.split(";");
	for (const part of parts) {
		const [rawKey, ...rawValueParts] = part.trim().split("=");
		if (rawKey === SESSION_COOKIE_NAME) {
			const rawValue = rawValueParts.join("=").trim();
			if (!rawValue) return null;
			try {
				const decoded = decodeURIComponent(rawValue).trim();
				return decoded || null;
			} catch {
				return rawValue;
			}
		}
	}
	return null;
}

export function setClientSessionToken(token: string): void {
	if (typeof document === "undefined") return;
	const trimmed = token.trim();
	if (!trimmed) return;
	const isHttps =
		typeof window !== "undefined" && window.location.protocol === "https:";
	const cookieParts = [
		`${SESSION_COOKIE_NAME}=${encodeURIComponent(trimmed)}`,
		"Path=/",
		`Max-Age=${SESSION_MAX_AGE_SECONDS}`,
		"SameSite=Lax",
	];
	if (isHttps) {
		cookieParts.push("Secure");
	}
	// biome-ignore lint/suspicious/noDocumentCookie: Needed to share session token with SSR and tRPC requests across browser tabs.
	document.cookie = cookieParts.join("; ");
	notifyListeners();
}

export function clearClientSessionToken(): void {
	if (typeof document === "undefined") return;
	// biome-ignore lint/suspicious/noDocumentCookie: Needed to clear the dashboard session cookie on sign-out.
	document.cookie = `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; SameSite=Lax`;
	notifyListeners();
}

export function subscribeSessionToken(listener: () => void): () => void {
	listeners.add(listener);
	return () => {
		listeners.delete(listener);
	};
}
