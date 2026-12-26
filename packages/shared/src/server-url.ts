export const DEFAULT_WEBAUTHN_SERVER_URL = "http://localhost:8080";

function normalizeServerUrl(url: string): string {
	const trimmed = url.trim().replace(/\/+$/, "");
	if (!trimmed) return "";
	if (/^https?:\/\//i.test(trimmed)) {
		return trimmed;
	}
	return `http://${trimmed}`;
}

function getImportMetaEnvVar(key: string): string | undefined {
	const env = (import.meta as { env?: Record<string, string | undefined> }).env;
	return env?.[key]?.trim();
}

/** Resolves the configured external WebAuthn server base URL without trailing slashes. */
export function getWebAuthnServerUrl(): string {
	const processUrl =
		typeof process !== "undefined"
			? process.env?.VITE_WEBAUTHN_SERVER_URL
			: undefined;
	const raw =
		processUrl?.trim() ||
		getImportMetaEnvVar("VITE_WEBAUTHN_SERVER_URL") ||
		DEFAULT_WEBAUTHN_SERVER_URL;
	return normalizeServerUrl(raw);
}

/**
 * Resolves the backend `appsensi-server` base URL for server-side requests.
 * Prioritizes `WEBAUTHN_SERVER_URL` (e.g. Render private network `host:port`)
 * over `VITE_WEBAUTHN_SERVER_URL` so server-to-server calls can bypass public
 * CDN/WAF proxies while browser WebAuthn ceremonies continue using the public URL.
 */
export function getAppsensiServerUrl(): string {
	const internalUrl =
		typeof process !== "undefined"
			? process.env?.WEBAUTHN_SERVER_URL?.trim()
			: undefined;
	if (internalUrl) {
		return normalizeServerUrl(internalUrl);
	}
	return getWebAuthnServerUrl();
}

/** Extracts a readable error message from a JSON error response or falls back to HTTP status. */
export async function readServerError(
	response: Response,
	fallback: string,
): Promise<string> {
	try {
		const data = (await response.json()) as {
			error?: string;
			message?: string;
		};
		if (typeof data.error === "string" && data.error.trim().length > 0) {
			return data.error;
		}
		if (typeof data.message === "string" && data.message.trim().length > 0) {
			return data.message;
		}
	} catch {
		// Ignore non-JSON error bodies and return fallback below.
	}
	return `${fallback} (HTTP ${response.status})`;
}
