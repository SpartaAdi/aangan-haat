import base from "../../../playwright.config";

const config = { ...base, webServer: undefined, testDir: ".", testMatch: "*.probe.ts", use: { ...base.use, baseURL: "http://localhost:3300", serviceWorkers: "allow" as const } };
export default config;
