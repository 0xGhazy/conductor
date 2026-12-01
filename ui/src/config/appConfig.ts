const baseConfig = {
  appName: "Weaver",
  requestTimeoutMs: 15000,
};

const env = import.meta?.env;

export const config = {
  ...baseConfig,
  apiBaseUrl: env?.WEAVER_UI_API_BASE_URL || env?.VITE_API_BASE_URL || "",
  // Same server as apiBaseUrl; set only if workflow APIs are served from somewhere else.
  weaverApiBaseUrl:
    env?.WEAVER_UI_API_BASE_URL || env?.VITE_WEAVER_API_BASE_URL || env?.VITE_API_BASE_URL || "",
  restApiUrl: "",
  connectionsTtlMs: 300000,
  scriptsTtlMs: 300000,
  queriesTtlMs: 300000,
  builderSchemaVersion: 2,
  keycloak: {
    url: env?.WEAVER_UI_KEYCLOAK_URL || env?.VITE_KEYCLOAK_URL || "http://localhost:8085",
    realm: env?.WEAVER_UI_KEYCLOAK_REALM || env?.VITE_KEYCLOAK_REALM || "weaver",
    clientId: env?.WEAVER_UI_KEYCLOAK_CLIENT_ID || env?.VITE_KEYCLOAK_CLIENT_ID || "weaver",
  },
};
