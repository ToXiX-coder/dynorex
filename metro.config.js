const path = require("node:path");
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

// zod's entry file pulls in its error messages in about 50 languages (~350 KB). The app only uses English, which zod
// loads separately, so the list of languages resolves to just that one.
const ZOD_LOCALES = /[\\/]zod[\\/]v4[\\/]/;
const ENGLISH = path.join(path.dirname(require.resolve("zod/package.json")), "v4/locales/en.js");
config.resolver.resolveRequest = (context, moduleName, platform) =>
  moduleName === "../locales/index.js" && ZOD_LOCALES.test(context.originModulePath)
    ? { type: "sourceFile", filePath: ENGLISH }
    : context.resolveRequest(context, moduleName, platform);

module.exports = config;
