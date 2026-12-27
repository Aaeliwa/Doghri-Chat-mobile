// Removes the foojay-resolver-convention plugin from React Native's Gradle plugin build.
//
// React Native asks Gradle for this plugin, which only downloads Java versions on demand
// (nothing in this app requests one). Gradle looks for it on Maven Central before the Gradle
// Plugin Portal, and when Maven Central refuses or errors the whole Android build stops with
// "Plugin foojay-resolver-convention was not found". Runs after every npm install / npm ci,
// including on the EAS build server.
const fs = require('fs');
const path = require('path');

const file = path.join(__dirname, '..', 'node_modules', '@react-native', 'gradle-plugin', 'settings.gradle.kts');
if (!fs.existsSync(file)) process.exit(0);
const src = fs.readFileSync(file, 'utf8');
const out = src.replace(/^\s*plugins\s*\{\s*id\("org\.gradle\.toolchains\.foojay-resolver-convention"\)[^\n]*\}\s*$/m, '// foojay-resolver-convention removed by scripts/drop-foojay.js');
if (out !== src) {
  fs.writeFileSync(file, out);
  console.log('[drop-foojay] removed foojay-resolver-convention from @react-native/gradle-plugin');
}
