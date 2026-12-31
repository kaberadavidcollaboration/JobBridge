import { execFileSync } from "node:child_process";
import net from "node:net";
import { Duplex } from "node:stream";

const WINDOWS_PROXY_KEY = "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings";
const MAX_PROXY_HEADERS = 16 * 1024;

function readWindowsProxyValue(name) {
  try {
    const output = execFileSync(
      "reg.exe",
      ["query", WINDOWS_PROXY_KEY, "/v", name],
      { encoding: "utf8", windowsHide: true, stdio: ["ignore", "pipe", "ignore"] },
    );
    const match = output.match(new RegExp(`\\b${name}\\s+REG_\\w+\\s+([^\\r\\n]+)`, "i"));
    return match?.[1].trim() || null;
  } catch (error) {
    if (error.status === 1) return null;
    throw new Error(`Could not read the Windows proxy setting "${name}": ${error.message}`);
  }
}

function parseProxyAddress(value) {
  const entries = new Map(
    value.split(";").map((part) => {
      const separator = part.indexOf("=");
      return separator > 0
        ? [part.slice(0, separator).trim().toLowerCase(), part.slice(separator + 1).trim()]
        : ["default", part.trim()];
    }),
  );
  const address = entries.get("https") || entries.get("default") || entries.get("http");
  if (!address) return null;

  const url = new URL(address.includes("://") ? address : `http://${address}`);
  if (url.protocol !== "http:" || !url.hostname) {
    throw new Error("The PostgreSQL proxy must be an HTTP proxy with a host.");
  }
  if (url.username || url.password) {
    throw new Error("Do not include credentials in the PostgreSQL proxy URL.");
  }
  return url;
}

export function getDatabaseProxyUrl() {
  if (process.env.DISABLE_DATABASE_PROXY === "true") return null;

  const configuredProxy = process.env.DATABASE_PROXY
    || process.env.HTTPS_PROXY
    || process.env.https_proxy
    || process.env.HTTP_PROXY
    || process.env.http_proxy;
  if (configuredProxy) return parseProxyAddress(configuredProxy);
  if (process.platform !== "win32") return null;

  const enabled = readWindowsProxyValue("ProxyEnable");
  if (!enabled || !/^0x0*1$/i.test(enabled)) return null;
  const proxyServer = readWindowsProxyValue("ProxyServer");
  if (!proxyServer) {
    throw new Error("Windows has a proxy enabled, but no static ProxyServer is configured.");
  }
  return parseProxyAddress(proxyServer);
}

class PostgresProxyStream extends Duplex {
  constructor(proxyUrl) {
    super();
    this.proxyUrl = proxyUrl;
    this.socket = null;
    this.tunnelReady = false;
    this.remoteEnded = false;
    this.proxyHeaders = Buffer.alloc(0);
    this.noDelay = true;
    this.keepAlive = false;
    this.keepAliveInitialDelay = 0;
  }

  _read() {}

  _write(chunk, encoding, callback) {
    if (!this.socket || !this.tunnelReady) {
      callback(new Error("The PostgreSQL proxy tunnel is not connected."));
      return;
    }
    this.socket.write(chunk, encoding, callback);
  }

  _final(callback) {
    if (this.socket) this.socket.end(callback);
    else callback();
  }

  _destroy(error, callback) {
    this.socket?.destroy();
    callback(error);
  }

  setNoDelay(value) {
    this.noDelay = value;
    this.socket?.setNoDelay(value);
    return this;
  }

  setKeepAlive(value, initialDelay) {
    this.keepAlive = value;
    this.keepAliveInitialDelay = initialDelay;
    this.socket?.setKeepAlive(value, initialDelay);
    return this;
  }

  ref() {
    this.socket?.ref();
  }

  unref() {
    this.socket?.unref();
  }

  connect(targetPort, targetHost) {
    if (this.socket) throw new Error("The PostgreSQL proxy stream is already connecting.");

    this.socket = net.createConnection({
      host: this.proxyUrl.hostname,
      port: Number(this.proxyUrl.port || 80),
    });
    this.socket.setNoDelay(this.noDelay);
    this.socket.setKeepAlive(this.keepAlive, this.keepAliveInitialDelay);
    this.socket.once("connect", () => {
      const authority = net.isIP(targetHost) === 6 ? `[${targetHost}]` : targetHost;
      const headers = [
        `CONNECT ${authority}:${targetPort} HTTP/1.1`,
        `Host: ${authority}:${targetPort}`,
        "Proxy-Connection: Keep-Alive",
      ];
      this.socket.write(`${headers.join("\r\n")}\r\n\r\n`);
    });
    this.socket.on("data", (chunk) => this.handleProxyData(chunk));
    this.socket.on("end", () => {
      this.remoteEnded = true;
      this.push(null);
    });
    this.socket.on("error", (error) => this.destroy(error));
    this.socket.on("close", () => {
      if (!this.destroyed && !this.remoteEnded) {
        this.destroy(new Error("The PostgreSQL proxy connection closed unexpectedly."));
      }
    });
    return this;
  }

  handleProxyData(chunk) {
    if (this.tunnelReady) {
      this.push(chunk);
      return;
    }

    this.proxyHeaders = Buffer.concat([this.proxyHeaders, chunk]);
    if (this.proxyHeaders.length > MAX_PROXY_HEADERS) {
      this.destroy(new Error("The PostgreSQL proxy response headers are too large."));
      return;
    }
    const headerEnd = this.proxyHeaders.indexOf("\r\n\r\n");
    if (headerEnd < 0) return;

    const responseHeaders = this.proxyHeaders.subarray(0, headerEnd).toString("ascii");
    const responseStatus = responseHeaders.match(/^HTTP\/\d(?:\.\d)?\s+(\d{3})/i)?.[1];
    if (responseStatus !== "200") {
      this.destroy(new Error(
        `The network proxy refused the PostgreSQL tunnel${responseStatus ? ` (HTTP ${responseStatus})` : ""}.`,
      ));
      return;
    }

    this.tunnelReady = true;
    const remainingData = this.proxyHeaders.subarray(headerEnd + 4);
    this.proxyHeaders = Buffer.alloc(0);
    this.emit("connect");
    if (remainingData.length) this.push(remainingData);
  }
}

export function createPostgresProxyStreamFactory(proxyUrl) {
  const parsedUrl = proxyUrl instanceof URL ? proxyUrl : parseProxyAddress(proxyUrl);
  if (!parsedUrl) throw new Error("A PostgreSQL HTTP proxy URL is required.");
  return () => new PostgresProxyStream(parsedUrl);
}
