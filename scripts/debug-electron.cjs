const { spawn } = require("node:child_process");

const environment = {
  ...process.env,
  ELECTRON_ENABLE_LOGGING: "1",
  ELECTRON_ENABLE_STACK_DUMPING: "1",
};
delete environment.ELECTRON_RUN_AS_NODE;
delete environment.ELECTRON_NO_ATTACH_CONSOLE;

const npm = process.platform === "win32" ? "npm.cmd" : "npm";
console.log("[cashierOS] Starting with terminal logging enabled...");

const child = spawn(npm, ["run", "dev"], {
  cwd: process.cwd(),
  env: environment,
  stdio: "inherit",
});

child.on("error", (error) => {
  console.error("[cashierOS] Could not start the debug process", error);
  process.exitCode = 1;
});

child.on("exit", (code, signal) => {
  if (signal) console.error(`[cashierOS] Debug process stopped: ${signal}`);
  process.exitCode = code ?? 1;
});
