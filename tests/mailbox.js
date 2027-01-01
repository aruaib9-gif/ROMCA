// A pretend mail server for tests. It keeps what it is sent and delivers nothing.
import net from "node:net";
export function mailbox(port = 0) {
  const mail = [];
  const server = net.createServer((s) => {
    let body = null, buffer = "";
    s.on("error", () => {});
    s.write("220 test\r\n");
    s.on("data", (d) => {
      buffer += d;
      for (let i; (i = buffer.indexOf("\r\n")) >= 0;) {
        const line = buffer.slice(0, i); buffer = buffer.slice(i + 2);
        if (body !== null) { if (line === ".") { mail.push(body.replace(/=\r\n/g, "").replace(/=3D/g, "=")); body = null; s.write("250 ok\r\n"); } else body += `${line}\r\n`; } else if (/^DATA/i.test(line)) { body = ""; s.write("354 go\r\n"); } else if (/^QUIT/i.test(line)) { s.end("221 bye\r\n"); } else s.write("250 ok\r\n");
      }
    });
  });
  return new Promise((done) => server.listen(port, "127.0.0.1", () => done({ mail, port: server.address().port, close: () => server.close() })));
}
