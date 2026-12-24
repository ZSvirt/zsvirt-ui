import type { DocumentNode } from "graphql";

/**
 * window.g_main 由宿主壳在启动时挂载 apolloClient。
 * 全局 `any` 声明由宿主侧持有(zsphere/shared/components/src/external.d.ts),
 * 本包不做同名全局声明,避免 interface merging 时 `any` 与具体类型冲突,统一走此窄化访问器。
 */
export interface GqlApolloClient {
  query<TData>(options: {
    query: DocumentNode;
    variables?: Record<string, unknown>;
    fetchPolicy?: string;
  }): Promise<{ data?: TData }>;
}

type WindowWithGmain = typeof window & {
  g_main?: { apolloClient?: GqlApolloClient };
};

export const getGmainApolloClient = (): GqlApolloClient | undefined =>
  typeof window === "undefined"
    ? undefined
    : (window as WindowWithGmain).g_main?.apolloClient;
