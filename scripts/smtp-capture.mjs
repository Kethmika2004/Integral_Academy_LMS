// Local loopback-only SMTP capture server for end-to-end email verification and outage simulation.
// Never sends external mail. Binds strictly to 127.0.0.1.
//
// CLI usage:
//   node scripts/smtp-capture.mjs [--port 1025]
import net from "node:net";
import { resolve } from "node:path";

function decodeMimeSubject(raw) {
  const m = String(raw || "").match(/^=\?UTF-8\?B\?([^?]+)\?=$/i);
  if (!m) return raw;
  try {
    return Buffer.from(m[1], "base64").toString("utf8");
  } catch {
    return raw;
  }
}

function parseCapturedMessage(rawData) {
  const unstuffed = rawData.replace(/\r\n\.\./g, "\r\n.");
  const sep = unstuffed.indexOf("\r\n\r\n");
  const head = sep >= 0 ? unstuffed.slice(0, sep) : "";
  const body = sep >= 0 ? unstuffed.slice(sep + 4) : unstuffed;
  const headers = {};
  for (const line of head.split("\r\n")) {
    const idx = line.indexOf(":");
    if (idx > 0) {
      headers[line.slice(0, idx).trim().toLowerCase()] = line.slice(idx + 1).trim();
    }
  }
  return {
    fromHeader: headers.from || "",
    toHeader: headers.to || "",
    subject: decodeMimeSubject(headers.subject || ""),
    body,
    raw: unstuffed,
  };
}

export async function startSmtpCapture({ port = 0, expectedUser = "", expectedPass = "" } = {}) {
  const messages = [];
  let failNextCount = 0;
  let failCode = 421;
  let forceOutage = false;

  const server = net.createServer((socket) => {
    if (forceOutage) {
      socket.destroy();
      return;
    }

    let inData = false;
    let dataBuf = "";
    let lineBuf = "";
    let mailFrom = "";
    let rcptTo = [];
    let authed = !expectedUser;

    socket.write("220 integral-academy-capture.local ESMTP ready\r\n");

    socket.on("data", (chunk) => {
      const str = chunk.toString("utf8");
      if (inData) {
        dataBuf += str;
        const endIdx = dataBuf.indexOf("\r\n.\r\n");
        if (endIdx >= 0) {
          const rawData = dataBuf.slice(0, endIdx);
          const remainder = dataBuf.slice(endIdx + 5);
          inData = false;
          dataBuf = "";
          if (failNextCount > 0) {
            failNextCount--;
            socket.write(`${failCode} Simulated temporary SMTP outage\r\n`);
          } else {
            const parsed = parseCapturedMessage(rawData);
            messages.push({
              id: messages.length + 1,
              receivedAt: new Date().toISOString(),
              mailFrom,
              rcptTo: [...rcptTo],
              ...parsed,
            });
            socket.write("250 2.0.0 Captured locally\r\n");
          }
          mailFrom = "";
          rcptTo = [];
          if (remainder) handleCommands(remainder);
        }
        return;
      }
      handleCommands(str);
    });

    function handleCommands(str) {
      lineBuf += str;
      for (;;) {
        const idx = lineBuf.indexOf("\r\n");
        if (idx < 0) break;
        const line = lineBuf.slice(0, idx);
        lineBuf = lineBuf.slice(idx + 2);
        const upper = line.toUpperCase();

        if (upper.startsWith("EHLO") || upper.startsWith("HELO")) {
          socket.write("250-integral-academy-capture.local\r\n250 AUTH PLAIN\r\n");
        } else if (upper.startsWith("AUTH PLAIN ")) {
          const b64 = line.slice(11).trim();
          const parts = Buffer.from(b64, "base64").toString("utf8").split("\u0000");
          const user = parts[1] || "";
          const pass = parts[2] || "";
          if (!expectedUser || (user === expectedUser && pass === expectedPass)) {
            authed = true;
            socket.write("235 2.7.0 Authentication successful\r\n");
          } else {
            socket.write("535 5.7.8 Invalid credentials\r\n");
          }
        } else if (upper.startsWith("MAIL FROM:")) {
          if (!authed) {
            socket.write("530 5.7.0 Authentication required\r\n");
          } else if (failNextCount > 0) {
            failNextCount--;
            socket.write(`${failCode} Temporary service unavailable\r\n`);
          } else {
            mailFrom = line.slice(10).trim().replace(/^<|>$/g, "");
            socket.write("250 2.1.0 Sender OK\r\n");
          }
        } else if (upper.startsWith("RCPT TO:")) {
          rcptTo.push(line.slice(8).trim().replace(/^<|>$/g, "").toLowerCase());
          socket.write("250 2.1.5 Recipient OK\r\n");
        } else if (upper === "DATA") {
          inData = true;
          socket.write("354 Start mail input; end with <CRLF>.<CRLF>\r\n");
          if (lineBuf) {
            const leftover = lineBuf;
            lineBuf = "";
            dataBuf += leftover;
          }
          break;
        } else if (upper === "RSET") {
          mailFrom = "";
          rcptTo = [];
          socket.write("250 2.0.0 Reset\r\n");
        } else if (upper === "QUIT") {
          socket.write("221 2.0.0 Bye\r\n");
          socket.end();
          break;
        } else {
          socket.write("250 OK\r\n");
        }
      }
    }
  });

  await new Promise((res, rej) => {
    server.once("error", rej);
    server.listen(port, "127.0.0.1", res);
  });
  const addr = server.address();
  const actualPort = typeof addr === "object" && addr ? addr.port : port;

  return {
    host: "127.0.0.1",
    port: actualPort,
    messages,
    clear: () => {
      messages.length = 0;
    },
    failNext: (count, code = 421) => {
      failNextCount = count;
      failCode = code;
    },
    setOutage: (down) => {
      forceOutage = Boolean(down);
    },
    close: () => new Promise((res) => server.close(() => res())),
  };
}

const isCli =
  process.argv[1] &&
  resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
if (isCli) {
  let port = 1025;
  for (let i = 2; i < process.argv.length; i++) {
    if (process.argv[i] === "--port") port = Number(process.argv[++i]) || 1025;
  }
  const cap = await startSmtpCapture({ port });
  console.log(`Local SMTP capture listening on 127.0.0.1:${cap.port} (loopback only, no external mail).`);
  setInterval(() => {
    // Keep process alive cleanly when launched manually
  }, 60000);
}
