import base from "../../../playwright.config";

const config = { ...base, webServer: undefined, testDir: ".", testMatch: "*.probe.ts", use: { ...base.use, baseURL: "http://localhost:3400" } };
export default config;
