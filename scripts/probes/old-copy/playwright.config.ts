import base from "../../../playwright.config";

export default { ...base, webServer: undefined, testDir: ".", testMatch: "*.probe.ts", use: { ...base.use, baseURL: "http://localhost:3300", serviceWorkers: "allow" as const } };
