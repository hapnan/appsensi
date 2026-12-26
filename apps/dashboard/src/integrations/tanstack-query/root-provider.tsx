import { QueryClient } from "@tanstack/react-query";
import { createIsomorphicFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { createTRPCClient, httpBatchStreamLink } from "@trpc/client";
import { createTRPCOptionsProxy } from "@trpc/tanstack-react-query";
import type { ReactNode } from "react";
import superjson from "superjson";
import { TRPCProvider } from "#/integrations/trpc/react";
import type { TRPCRouter } from "#/integrations/trpc/router";
import { getClientSessionToken } from "#/lib/auth-session";

const getRequestAuthHeaders = createIsomorphicFn()
	.server((): Record<string, string> => {
		try {
			const headers: Record<string, string> = {};
			const authorization = getRequestHeader("authorization");
			const cookie = getRequestHeader("cookie");
			if (authorization) headers.Authorization = authorization;
			if (cookie) headers.Cookie = cookie;
			return headers;
		} catch {
			return {};
		}
	})
	.client((): Record<string, string> => {
		const token = getClientSessionToken();
		return token ? { Authorization: `Bearer ${token}` } : {};
	});

function getUrl() {
	const base = (() => {
		if (typeof window !== "undefined") return "";
		return `http://localhost:${process.env.PORT ?? 3001}`;
	})();
	return `${base}/api/trpc`;
}

export const trpcClient = createTRPCClient<TRPCRouter>({
	links: [
		httpBatchStreamLink({
			transformer: superjson,
			url: getUrl(),
			headers: () => getRequestAuthHeaders(),
		}),
	],
});

export function getContext() {
	const queryClient = new QueryClient({
		defaultOptions: {
			queries: { retry: false },
			dehydrate: { serializeData: superjson.serialize },
			hydrate: { deserializeData: superjson.deserialize },
		},
	});

	const serverHelpers = createTRPCOptionsProxy({
		client: trpcClient,
		queryClient,
	});

	return {
		queryClient,
		trpc: serverHelpers,
	};
}

export default function TanstackQueryProvider({
	children,
	context,
}: {
	children: ReactNode;
	context: ReturnType<typeof getContext>;
}) {
	return (
		<TRPCProvider trpcClient={trpcClient} queryClient={context.queryClient}>
			{children}
		</TRPCProvider>
	);
}
