if (process.env.NODE_ENV && process.env.NODE_ENV !== "development") {
  throw new Error("The API development command requires NODE_ENV=development.");
}

process.env.NODE_ENV = "development";
await import("../src/index.js");
