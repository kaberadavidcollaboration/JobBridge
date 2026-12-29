import assert from "node:assert/strict";
import { once } from "node:events";
import net from "node:net";
import test from "node:test";
import { createPostgresProxyStreamFactory } from "../src/lib/postgres-proxy.js";

async function createProxyServer(handler) {
  const server = net.createServer(handler);
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  return {
    server,
    url: `http://127.0.0.1:${server.address().port}`,
    close: () => new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    }),
  };
}

test("PostgreSQL proxy stream opens a CONNECT tunnel and relays data", async () => {
  let connectRequest = "";
  let tunnelReady = false;
  const proxy = await createProxyServer((socket) => {
    socket.on("data", (chunk) => {
      if (tunnelReady) {
        socket.write("server response");
        return;
      }

      connectRequest += chunk.toString("ascii");
      const end = connectRequest.indexOf("\r\n\r\n");
      if (end < 0) return;
      tunnelReady = true;
      socket.write("HTTP/1.1 200 Connection established\r\n\r\n");
    });
  });

  const stream = createPostgresProxyStreamFactory(proxy.url)();
  try {
    const connected = once(stream, "connect");
    stream.connect(5432, "db.example.test");
    await connected;
    assert.match(connectRequest, /^CONNECT db\.example\.test:5432 HTTP\/1\.1\r\n/);

    const response = once(stream, "data");
    stream.write("client request");
    const [data] = await response;
    assert.equal(data.toString(), "server response");
  } finally {
    stream.destroy();
    await proxy.close();
  }
});

test("PostgreSQL proxy stream reports a rejected tunnel", async () => {
  const proxy = await createProxyServer((socket) => {
    socket.once("data", () => {
      socket.write("HTTP/1.1 403 Forbidden\r\nContent-Length: 0\r\n\r\n");
    });
  });

  const stream = createPostgresProxyStreamFactory(proxy.url)();
  try {
    const failure = once(stream, "error");
    stream.connect(5432, "db.example.test");
    const [error] = await failure;
    assert.match(error.message, /refused the PostgreSQL tunnel \(HTTP 403\)/);
  } finally {
    stream.destroy();
    await proxy.close();
  }
});

test("PostgreSQL proxy URLs reject embedded credentials", () => {
  assert.throws(
    () => createPostgresProxyStreamFactory("http://user:password@proxy.example:8080"),
    /Do not include credentials/,
  );
});
