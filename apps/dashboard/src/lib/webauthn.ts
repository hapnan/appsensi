import {
	type LoginFinishResponse,
	loginFinishResponseSchema,
} from "@appsensi/shared/dashboard-api-schemas";
import {
	DEFAULT_WEBAUTHN_SERVER_URL,
	getAppsensiServerUrl,
	getWebAuthnServerUrl,
	readServerError,
} from "@appsensi/shared/server-url";
import {
	type AuthenticationResponseJSON,
	browserSupportsWebAuthn,
	type PublicKeyCredentialRequestOptionsJSON,
	startAuthentication,
} from "@simplewebauthn/browser";

export {
	DEFAULT_WEBAUTHN_SERVER_URL,
	getAppsensiServerUrl,
	getWebAuthnServerUrl,
	readServerError,
};

interface PublicKeyCredentialStaticWithModernAPIs {
	getClientCapabilities?: () => Promise<Record<string, boolean>>;
	parseRequestOptionsFromJSON?: (
		options: PublicKeyCredentialRequestOptionsJSON,
	) => PublicKeyCredentialRequestOptions;
	signalUnknownCredential?: (options: {
		rpId: string;
		credentialId: string;
	}) => Promise<void>;
}

type PublicKeyCredentialWithToJSON = Omit<PublicKeyCredential, "toJSON"> & {
	toJSON?: () => AuthenticationResponseJSON;
};

function getModernPublicKeyCredential():
	| PublicKeyCredentialStaticWithModernAPIs
	| undefined {
	if (typeof globalThis.PublicKeyCredential === "undefined") {
		return undefined;
	}
	return globalThis.PublicKeyCredential as unknown as PublicKeyCredentialStaticWithModernAPIs;
}

export async function ensurePasskeySupported(): Promise<void> {
	const pkc = getModernPublicKeyCredential();
	if (typeof pkc?.getClientCapabilities === "function") {
		try {
			const capabilities = await pkc.getClientCapabilities();
			if (
				capabilities.passkeyPlatformAuthenticator === false &&
				capabilities.conditionalGet === false
			) {
				throw new Error("This device does not support WebAuthn passkeys.");
			}
			return;
		} catch (error) {
			if (error instanceof Error && error.message.includes("WebAuthn")) {
				throw error;
			}
		}
	}

	if (!browserSupportsWebAuthn()) {
		throw new Error("This browser does not support WebAuthn passkeys.");
	}
}

export async function getPasskeyAssertion(
	optionsJSON: PublicKeyCredentialRequestOptionsJSON,
	signal?: AbortSignal,
): Promise<AuthenticationResponseJSON> {
	const pkc = getModernPublicKeyCredential();
	if (
		typeof pkc?.parseRequestOptionsFromJSON === "function" &&
		typeof navigator !== "undefined" &&
		navigator.credentials?.get
	) {
		const publicKey = pkc.parseRequestOptionsFromJSON(optionsJSON);
		const credential = (await navigator.credentials.get({
			publicKey,
			signal,
		})) as PublicKeyCredentialWithToJSON | null;
		if (!credential) {
			throw new Error("Passkey verification returned no credential.");
		}
		if (typeof credential.toJSON === "function") {
			return credential.toJSON();
		}
	}

	return startAuthentication({ optionsJSON });
}

export async function signalUnknownPasskey({
	rpId,
	credentialId,
}: {
	rpId: string | undefined;
	credentialId: string | undefined;
}): Promise<void> {
	const trimmedRpId = rpId?.trim();
	const trimmedCredentialId = credentialId?.trim();
	if (!trimmedRpId || !trimmedCredentialId) return;

	const pkc = getModernPublicKeyCredential();
	if (typeof pkc?.signalUnknownCredential === "function") {
		try {
			await pkc.signalUnknownCredential({
				rpId: trimmedRpId,
				credentialId: trimmedCredentialId,
			});
		} catch {
			// Signal API synchronization is best-effort.
		}
	}
}

export function unwrapPublicKeyOptions<T extends object>(
	raw: { publicKey?: T } | T,
): T {
	if ("publicKey" in raw && raw.publicKey) {
		return raw.publicKey;
	}
	return raw as T;
}

/**
 * Runs the passkey login ceremony against `appsensi-server`:
 * 1. `POST /login/begin` with `{ username }`
 * 2. Browser WebAuthn assertion via `PublicKeyCredential.parseRequestOptionsFromJSON`
 * 3. `POST /login/finish` with `{ username, ...credential }` at the top level
 */
export async function performPasskeyLogin({
	username,
	signal,
}: {
	username: string;
	signal?: AbortSignal;
}): Promise<LoginFinishResponse> {
	await ensurePasskeySupported();

	const trimmedUsername = username.trim();
	if (!trimmedUsername) {
		throw new Error("Enter your username to sign in.");
	}

	const serverUrl = getWebAuthnServerUrl();

	const beginRes = await fetch(`${serverUrl}/login/begin`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ username: trimmedUsername }),
		signal,
	});

	if (!beginRes.ok) {
		throw new Error(
			await readServerError(beginRes, "Failed to start passkey sign-in"),
		);
	}

	const rawOptions = (await beginRes.json()) as
		| { publicKey: PublicKeyCredentialRequestOptionsJSON }
		| PublicKeyCredentialRequestOptionsJSON;
	const optionsJSON = unwrapPublicKeyOptions(rawOptions);

	const credential = await getPasskeyAssertion(optionsJSON, signal);

	const finishRes = await fetch(`${serverUrl}/login/finish`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({
			username: trimmedUsername,
			...credential,
		}),
		signal,
	});

	if (!finishRes.ok) {
		if (finishRes.status === 404) {
			await signalUnknownPasskey({
				rpId: optionsJSON.rpId,
				credentialId: credential.id,
			});
		}
		throw new Error(
			await readServerError(finishRes, "Failed to verify passkey assertion"),
		);
	}

	const rawPayload: unknown = await finishRes.json();
	const parsed = loginFinishResponseSchema.safeParse(rawPayload);
	if (!parsed.success) {
		throw new Error("Unexpected login response format from appsensi-server.");
	}

	return parsed.data;
}

export function describeLoginError(error: unknown): string {
	if (error instanceof Error) {
		switch (error.name) {
			case "NotAllowedError":
				return "The passkey prompt was cancelled or timed out.";
			case "AbortError":
				return "The passkey sign-in request was cancelled.";
			case "SecurityError":
				return "Passkeys require HTTPS or localhost on a matching origin.";
			case "TypeError":
				return `Cannot reach WebAuthn server at ${getWebAuthnServerUrl()}. Ensure appsensi-server is running and CORS is configured.`;
		}
		if (error.message) return error.message;
	}
	return "Sign-in failed. Please try again.";
}
