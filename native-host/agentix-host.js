const { spawn } = require("child_process");
const path = require("path");

function readBytes(stream, n) {
  return new Promise((resolve, reject) => {
    const buf = stream.read(n);
    if (buf) return resolve(buf);
    const onReadable = () => {
      const b = stream.read(n);
      if (b) { cleanup(); resolve(b); }
    };
    const onEnd = () => { cleanup(); reject(new Error("stdin closed")); };
    const onError = (e) => { cleanup(); reject(e); };
    const cleanup = () => {
      stream.removeListener("readable", onReadable);
      stream.removeListener("end", onEnd);
      stream.removeListener("error", onError);
    };
    stream.on("readable", onReadable);
    stream.on("end", onEnd);
    stream.on("error", onError);
  });
}

async function readMessage() {
  const header = await readBytes(process.stdin, 4);
  const len = header.readUInt32LE(0);
  if (len === 0 || len > 1048576) throw new Error("Bad length: " + len);
  const body = await readBytes(process.stdin, len);
  return JSON.parse(body.toString("utf-8"));
}

function sendMessage(obj) {
  const json = Buffer.from(JSON.stringify(obj), "utf-8");
  const hdr = Buffer.alloc(4);
  hdr.writeUInt32LE(json.length, 0);
  process.stdout.write(hdr);
  process.stdout.write(json);
}

const PROJECT_ROOT = path.resolve(__dirname, "..");
let backendProcess = null;

function handleStartBackend() {
  if (backendProcess && !backendProcess.killed) {
    sendMessage({ ok: true, status: "already_running", pid: backendProcess.pid });
    return;
  }
  try {
    const isWin = process.platform === "win32";
    const child = isWin
      ? spawn("cmd.exe", ["/c", "pnpm", "--filter", "api", "dev"], {
          cwd: PROJECT_ROOT, detached: true, stdio: "ignore", windowsHide: false,
        })
      : spawn("pnpm", ["--filter", "api", "dev"], {
          cwd: PROJECT_ROOT, detached: true, stdio: "ignore",
        });
    child.unref();
    backendProcess = child;
    sendMessage({ ok: true, status: "started", pid: child.pid });
  } catch (err) {
    sendMessage({ ok: false, error: err.message });
  }
}

async function main() {
  while (true) {
    try {
      const msg = await readMessage();
      switch (msg.command) {
        case "start_backend": handleStartBackend(); break;
        case "ping": sendMessage({ ok: true, pong: true }); break;
        default: sendMessage({ ok: false, error: "Unknown command: " + msg.command });
      }
    } catch (e) {
      process.exit(0);
    }
  }
}
main();
