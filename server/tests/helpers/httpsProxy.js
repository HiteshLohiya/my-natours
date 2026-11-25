// TLS ends at an ephemeral loopback proxy exactly as it would at the deployment edge.
const http = require("node:http");
const https = require("node:https");
const path = require("node:path");
const fs = require("node:fs/promises");
const { execFile } = require("node:child_process");
const { promisify } = require("node:util");
const { once } = require("node:events");

module.exports = async function httpsProxy(t, dir, backendPort) {
  const keyFile = path.join(dir, "local-test.key");
  const certFile = path.join(dir, "local-test.crt");
  await promisify(execFile)("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "1",
    "-subj", "/CN=localhost", "-keyout", keyFile, "-out", certFile]);
  const proxy = https.createServer({ key: await fs.readFile(keyFile), cert: await fs.readFile(certFile) }, (req, res) => {
    const upstream = http.request({ host: "127.0.0.1", port: backendPort, method: req.method, path: req.url,
      headers: { ...req.headers, "x-forwarded-proto": "https", "x-forwarded-for": req.socket.remoteAddress } }, reply => {
      res.writeHead(reply.statusCode, reply.headers);
      reply.pipe(res);
    });
    upstream.on("error", () => { res.writeHead(502); res.end(); });
    req.pipe(upstream);
  });
  proxy.listen(0, "127.0.0.1");
  await once(proxy, "listening");
  t.after(() => new Promise(resolve => { proxy.close(resolve); proxy.closeAllConnections(); }));
  return "https://127.0.0.1:" + proxy.address().port;
};
